//! # Data Transfer Objects (DTOs)
//!
//! Request and response shapes for the HTTP API.
//! DTOs are intentionally separate from domain models to:
//! 1. Control what data is exposed to clients
//! 2. Validate input before it reaches the domain layer
//! 3. Allow the API contract to evolve independently of the database

use serde::{Deserialize, Serialize};

// ---------------------------------------------------------------------------
// Authentication DTOs
// ---------------------------------------------------------------------------

/// POST /auth/register — Create a new account with email/password.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterRequest {
    /// User's email address (must be unique)
    pub email: String,

    /// Password (minimum 8 characters)
    pub password: String,

    /// Optional first name
    pub first_name: Option<String>,

    /// Optional last name
    pub last_name: Option<String>,
}

/// POST /auth/login — Authenticate with email/password.
#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    /// User's email address
    pub email: String,

    /// User's password
    pub password: String,
}

/// Response returned after successful authentication.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthResponse {
    /// Short-lived JWT for service-to-service authentication
    pub token: String,

    /// The authenticated user's data
    pub user: UserResponse,
}

// ---------------------------------------------------------------------------
// User DTOs
// ---------------------------------------------------------------------------

/// User data returned in API responses.
///
/// Intentionally excludes sensitive fields like password hashes.
/// Uses camelCase for JSON serialization to match frontend conventions.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserResponse {
    pub id: String,
    pub email: Option<String>,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub profile_image_url: Option<String>,
    pub role: String,
    pub permissions: Option<Vec<String>>,
    pub is_email_verified: Option<bool>,
    pub is_active: Option<bool>,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
}

/// PATCH /users/:id — Update user fields (partial update).
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUserRequest {
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub role: Option<String>,
    pub is_active: Option<bool>,
}

/// Query parameters for listing users with pagination.
#[derive(Debug, Deserialize)]
pub struct ListUsersQuery {
    /// Number of records to skip (default: 0)
    pub offset: Option<i64>,

    /// Maximum number of records to return (default: 50, max: 100)
    pub limit: Option<i64>,
}

// ---------------------------------------------------------------------------
// Profile DTOs
// ---------------------------------------------------------------------------

/// Profile data returned in API responses.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileResponse {
    pub user_id: String,
    pub full_name: Option<String>,
    pub avatar_url: Option<String>,
    pub preferences: Option<serde_json::Value>,
}

/// PUT/PATCH /profiles/:userId — Update profile fields.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProfileRequest {
    pub full_name: Option<String>,
    pub avatar_url: Option<String>,
    pub preferences: Option<serde_json::Value>,
}

// ---------------------------------------------------------------------------
// Generic API Response Types
// ---------------------------------------------------------------------------

/// Standard error response shape for all error cases.
#[derive(Debug, Serialize)]
pub struct ErrorResponse {
    pub message: String,
}

/// Health check response.
#[derive(Debug, Serialize)]
pub struct HealthResponse {
    pub status: String,
    pub service: String,
    pub version: String,
}
