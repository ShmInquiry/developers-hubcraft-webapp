//! # Shared Error Types
//!
//! Common error types used across all NexusAdmin Rust microservices.
//! Using shared errors ensures consistent error handling and HTTP status
//! code mapping across services.

use serde::Serialize;

/// Authentication and authorization errors.
///
/// Maps to HTTP status codes:
/// - `TokenCreation` → 500 Internal Server Error
/// - `TokenVerification` → 401 Unauthorized
/// - `InvalidApiKey` → 401 Unauthorized
/// - `InsufficientPermissions` → 403 Forbidden
/// - `AccountDeactivated` → 403 Forbidden
#[derive(Debug, thiserror::Error)]
pub enum AuthError {
    /// Failed to create a JWT (signing error)
    #[error("Token creation failed: {0}")]
    TokenCreation(String),

    /// JWT verification failed (expired, bad signature, malformed)
    #[error("Token verification failed: {0}")]
    TokenVerification(String),

    /// SERVICE_API_KEY did not match
    #[error("Invalid service API key")]
    InvalidApiKey,

    /// User does not have the required permissions
    #[error("Insufficient permissions: {0}")]
    InsufficientPermissions(String),

    /// User account has been deactivated by an admin
    #[error("Account is deactivated")]
    AccountDeactivated,
}

/// Standard JSON error response body.
///
/// All microservices return this shape for error responses,
/// ensuring the Express gateway and frontend can parse errors consistently.
#[derive(Debug, Clone, Serialize)]
pub struct ErrorBody {
    /// Human-readable error message
    pub message: String,

    /// Optional error code for programmatic handling (e.g., "TOKEN_EXPIRED")
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
}

impl ErrorBody {
    /// Create a simple error body with just a message.
    pub fn new(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            code: None,
        }
    }

    /// Create an error body with both a message and error code.
    pub fn with_code(message: impl Into<String>, code: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            code: Some(code.into()),
        }
    }
}
