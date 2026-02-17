//! # Custom Axum Extractors
//!
//! Provides extractors for authentication and authorization in request handlers.
//! The main extractor validates Replit Auth OIDC tokens passed from the gateway
//! or decodes short-lived JWTs for service-to-service calls.
//!
//! ## Authentication Flow
//! 1. Client authenticates via Replit Auth on the Express gateway
//! 2. Gateway forwards requests with a signed service token (X-Service-Token header)
//! 3. This extractor validates the service token before trusting the X-User-Id header
//! 4. For direct service-to-service calls, it validates a JWT Bearer token
//!
//! ## Security
//! - X-User-Id header is ONLY trusted when accompanied by a valid X-Service-Token
//! - The service token is a JWT signed with the shared INTERNAL_JWT_SECRET
//! - Direct API calls must use a Bearer JWT token
//! - Uses the shared rust_utils crate for all JWT verification

use axum::{
    extract::FromRequestParts,
    http::{request::Parts, StatusCode},
};
use async_trait::async_trait;

use crate::infrastructure::jwt::verify_internal_token;

/// Authenticated user context extracted from incoming requests.
///
/// Handlers that need authentication use this as a parameter:
/// ```rust
/// async fn handler(auth: AuthUser) -> impl IntoResponse { ... }
/// ```
///
/// Extraction succeeds if either:
/// 1. `X-User-Id` + valid `X-Service-Token` headers are present (trusted gateway call)
/// 2. `Authorization: Bearer <jwt>` header contains a valid JWT
#[derive(Debug, Clone)]
pub struct AuthUser {
    /// The authenticated user's UUID
    pub user_id: String,

    /// The user's role ("student", "user", "admin")
    pub role: String,

    /// Fine-grained permissions from the JWT claims
    pub permissions: Vec<String>,
}

#[async_trait]
impl<S> FromRequestParts<S> for AuthUser
where
    S: Send + Sync,
{
    type Rejection = (StatusCode, &'static str);

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let jwt_secret = std::env::var("JWT_SECRET")
            .expect("JWT_SECRET must be set");

        if let Some(user_id_header) = parts.headers.get("x-user-id") {
            let service_token = parts
                .headers
                .get("x-service-token")
                .ok_or((StatusCode::UNAUTHORIZED, "Missing service token for gateway call"))?;

            let token_str = service_token
                .to_str()
                .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid X-Service-Token header"))?;

            verify_internal_token(token_str, &jwt_secret)
                .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid or expired service token"))?;

            let user_id = user_id_header
                .to_str()
                .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid X-User-Id header"))?
                .to_string();

            let role = parts
                .headers
                .get("x-user-role")
                .and_then(|v| v.to_str().ok())
                .unwrap_or("student")
                .to_string();

            return Ok(AuthUser {
                user_id,
                role,
                permissions: vec![],
            });
        }

        if let Some(auth_header) = parts.headers.get("authorization") {
            let auth_str = auth_header
                .to_str()
                .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid Authorization header"))?;

            if let Some(token) = auth_str.strip_prefix("Bearer ") {
                let claims = verify_internal_token(token, &jwt_secret)
                    .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid or expired token"))?;

                return Ok(AuthUser {
                    user_id: claims.sub,
                    role: claims.role,
                    permissions: claims.permissions,
                });
            }
        }

        Err((StatusCode::UNAUTHORIZED, "Authentication required"))
    }
}
