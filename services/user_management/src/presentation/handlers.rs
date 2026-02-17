//! # HTTP Request Handlers
//!
//! Axum handlers for the user management API.
//! Handlers are intentionally thin — they only handle HTTP concerns:
//! - Parse request bodies and query parameters
//! - Call the appropriate service method
//! - Map service errors to HTTP status codes
//! - Format responses as JSON
//!
//! All business logic lives in the service layer (domain/service.rs).
//!
//! ## Architecture
//! ```
//! Handler (HTTP) → Service (Business Logic) → Repository (Database)
//! ```
//!
//! ## Endpoints
//! - POST   /auth/register  — Create account with email/password
//! - POST   /auth/login     — Authenticate and receive JWT
//! - GET    /health         — Service health check
//! - GET    /users          — List all users (admin only)
//! - GET    /users/:id      — Get user by ID
//! - PATCH  /users/:id      — Update user fields
//! - DELETE /users/:id      — Deactivate user (soft delete)
//! - GET    /profiles/:id   — Get user profile
//! - PUT    /profiles/:id   — Create/update user profile

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use std::sync::Arc;

use crate::domain::repository::{ProfileRepository, RepoError};
use crate::domain::service::{AuthService, ServiceError, UserService};
use crate::presentation::dto::*;
use crate::presentation::extractors::AuthUser;
use crate::AppState;

use crate::infrastructure::jwt::create_internal_token;

// ---------------------------------------------------------------------------
// Helper: Convert domain User to UserResponse DTO
// ---------------------------------------------------------------------------

/// Transform a domain model into an API response DTO.
/// Formats timestamps as ISO 8601 strings and excludes sensitive fields.
fn to_user_response(user: crate::domain::models::User) -> UserResponse {
    UserResponse {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        profile_image_url: user.profile_image_url,
        role: user.role,
        permissions: user.permissions,
        is_email_verified: user.is_email_verified,
        is_active: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at,
    }
}

/// Map a service error to the appropriate HTTP status code and JSON response.
fn service_err_to_response(e: ServiceError) -> (StatusCode, Json<ErrorResponse>) {
    match e {
        ServiceError::Validation(msg) => (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse { message: msg }),
        ),
        ServiceError::Unauthorized(msg) => (
            StatusCode::UNAUTHORIZED,
            Json(ErrorResponse { message: msg }),
        ),
        ServiceError::Forbidden(msg) => (
            StatusCode::FORBIDDEN,
            Json(ErrorResponse { message: msg }),
        ),
        ServiceError::NotFound(msg) => (
            StatusCode::NOT_FOUND,
            Json(ErrorResponse { message: msg }),
        ),
        ServiceError::Conflict(msg) => (
            StatusCode::CONFLICT,
            Json(ErrorResponse { message: msg }),
        ),
        ServiceError::Internal(msg) => {
            tracing::error!("Internal error: {}", msg);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    message: "Internal server error".to_string(),
                }),
            )
        }
    }
}

/// Map a repository error to the appropriate HTTP status code and JSON response.
fn repo_err_to_response(e: RepoError) -> (StatusCode, Json<ErrorResponse>) {
    match e {
        RepoError::NotFound(msg) => (
            StatusCode::NOT_FOUND,
            Json(ErrorResponse { message: msg }),
        ),
        RepoError::Conflict(msg) => (
            StatusCode::CONFLICT,
            Json(ErrorResponse { message: msg }),
        ),
        RepoError::Internal(msg) => {
            tracing::error!("Internal error: {}", msg);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    message: "Internal server error".to_string(),
                }),
            )
        }
    }
}

// ---------------------------------------------------------------------------
// Health Check
// ---------------------------------------------------------------------------

/// GET /health
///
/// Returns service health status. Used by Docker health checks
/// and the Express gateway to verify this service is running.
pub async fn health_handler() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok".to_string(),
        service: "user_management".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

// ---------------------------------------------------------------------------
// Authentication Handlers (delegates to AuthService)
// ---------------------------------------------------------------------------

/// POST /auth/register
///
/// Create a new user account with email and password.
/// Delegates all validation and hashing to AuthService.
pub async fn register_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<RegisterRequest>,
) -> Result<(StatusCode, Json<AuthResponse>), (StatusCode, Json<ErrorResponse>)> {
    // Delegate to the service layer
    let result = AuthService::register(
        &state.user_repo,
        &state.credential_repo,
        &req.email,
        &req.password,
        req.first_name.as_deref(),
        req.last_name.as_deref(),
    )
    .await
    .map_err(service_err_to_response)?;

    let permissions = result.user.permissions.clone().unwrap_or_default();

    let token = issue_jwt(
        &result.user.id,
        &result.user.role,
        &permissions,
        &state.config.jwt_secret,
        state.config.jwt_expiration_secs,
    )
    .map_err(|msg| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse { message: msg }),
        )
    })?;

    Ok((
        StatusCode::CREATED,
        Json(AuthResponse {
            token,
            user: to_user_response(result.user),
        }),
    ))
}

/// POST /auth/login
///
/// Authenticate a user with email and password.
/// Delegates credential verification to AuthService.
pub async fn login_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, (StatusCode, Json<ErrorResponse>)> {
    // Delegate to the service layer
    let result = AuthService::login(
        &state.user_repo,
        &state.credential_repo,
        &req.email,
        &req.password,
    )
    .await
    .map_err(service_err_to_response)?;

    let permissions = result.user.permissions.clone().unwrap_or_default();

    let token = issue_jwt(
        &result.user.id,
        &result.user.role,
        &permissions,
        &state.config.jwt_secret,
        state.config.jwt_expiration_secs,
    )
    .map_err(|msg| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse { message: msg }),
        )
    })?;

    Ok(Json(AuthResponse {
        token,
        user: to_user_response(result.user),
    }))
}

// ---------------------------------------------------------------------------
// User CRUD Handlers (delegates to UserService)
// ---------------------------------------------------------------------------

/// GET /users
///
/// List all users with pagination. Admin-only endpoint.
/// Query params: offset (default 0), limit (default 50, max 100).
pub async fn list_users_handler(
    State(state): State<Arc<AppState>>,
    auth: AuthUser,
    Query(query): Query<ListUsersQuery>,
) -> Result<Json<Vec<UserResponse>>, (StatusCode, Json<ErrorResponse>)> {
    let offset = query.offset.unwrap_or(0);
    let limit = query.limit.unwrap_or(50);

    let users = UserService::list(&state.user_repo, &auth.role, offset, limit)
        .await
        .map_err(service_err_to_response)?;

    Ok(Json(users.into_iter().map(to_user_response).collect()))
}

/// GET /users/:id
///
/// Get a single user by ID. Users can view their own profile;
/// admins can view any user.
pub async fn get_user_handler(
    State(state): State<Arc<AppState>>,
    auth: AuthUser,
    Path(id): Path<String>,
) -> Result<Json<UserResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user = UserService::get(&state.user_repo, &auth.user_id, &auth.role, &id)
        .await
        .map_err(service_err_to_response)?;

    Ok(Json(to_user_response(user)))
}

/// PATCH /users/:id
///
/// Update user fields. Users can update their own name;
/// admins can also change roles and active status.
pub async fn update_user_handler(
    State(state): State<Arc<AppState>>,
    auth: AuthUser,
    Path(id): Path<String>,
    Json(req): Json<UpdateUserRequest>,
) -> Result<Json<UserResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user = UserService::update(
        &state.user_repo,
        &auth.user_id,
        &auth.role,
        &id,
        req.first_name.as_deref(),
        req.last_name.as_deref(),
        req.role.as_deref(),
        req.is_active,
    )
    .await
    .map_err(service_err_to_response)?;

    Ok(Json(to_user_response(user)))
}

/// DELETE /users/:id
///
/// Soft-delete a user by deactivating their account. Admin only.
/// The user record is preserved for audit purposes.
pub async fn deactivate_user_handler(
    State(state): State<Arc<AppState>>,
    auth: AuthUser,
    Path(id): Path<String>,
) -> Result<StatusCode, (StatusCode, Json<ErrorResponse>)> {
    UserService::deactivate(&state.user_repo, &auth.role, &id)
        .await
        .map_err(service_err_to_response)?;

    Ok(StatusCode::NO_CONTENT)
}

// ---------------------------------------------------------------------------
// Profile Handlers (delegates to ProfileRepository directly — simple CRUD)
// ---------------------------------------------------------------------------

/// GET /profiles/:user_id
///
/// Get a user's profile. Users can view their own profile;
/// admins can view any profile.
pub async fn get_profile_handler(
    State(state): State<Arc<AppState>>,
    auth: AuthUser,
    Path(user_id): Path<String>,
) -> Result<Json<ProfileResponse>, (StatusCode, Json<ErrorResponse>)> {
    if auth.role != "admin" && auth.user_id != user_id {
        return Err((
            StatusCode::FORBIDDEN,
            Json(ErrorResponse {
                message: "Access denied".to_string(),
            }),
        ));
    }

    let profile = state
        .profile_repo
        .find_by_user_id(&user_id)
        .await
        .map_err(repo_err_to_response)?;

    Ok(Json(ProfileResponse {
        user_id: profile.user_id,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        preferences: profile.preferences,
    }))
}

/// PUT /profiles/:user_id
///
/// Create or update a user's profile (upsert).
/// Users can only modify their own profile; admins can modify any.
pub async fn upsert_profile_handler(
    State(state): State<Arc<AppState>>,
    auth: AuthUser,
    Path(user_id): Path<String>,
    Json(req): Json<UpdateProfileRequest>,
) -> Result<Json<ProfileResponse>, (StatusCode, Json<ErrorResponse>)> {
    if auth.role != "admin" && auth.user_id != user_id {
        return Err((
            StatusCode::FORBIDDEN,
            Json(ErrorResponse {
                message: "Access denied".to_string(),
            }),
        ));
    }

    let profile = state
        .profile_repo
        .upsert(
            &user_id,
            req.full_name.as_deref(),
            req.avatar_url.as_deref(),
            req.preferences,
        )
        .await
        .map_err(repo_err_to_response)?;

    Ok(Json(ProfileResponse {
        user_id: profile.user_id,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        preferences: profile.preferences,
    }))
}

// ---------------------------------------------------------------------------
// JWT Helper — HTTP concern, lives in presentation layer
// ---------------------------------------------------------------------------

/// Issue a short-lived internal JWT for service-to-service authentication.
///
/// Uses the shared `rust_utils::jwt` crate so all microservices
/// produce and verify tokens with the same logic.
fn issue_jwt(user_id: &str, role: &str, permissions: &[String], secret: &str, expiration_secs: u64) -> Result<String, String> {
    create_internal_token(
        user_id,
        role,
        permissions.to_vec(),
        secret,
        expiration_secs,
    )
    .map_err(|e| format!("{}", e))
}
