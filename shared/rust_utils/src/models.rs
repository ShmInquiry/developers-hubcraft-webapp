//! # Shared Domain Models
//!
//! Common data structures used across all NexusAdmin Rust microservices.
//! These models ensure consistent JWT claim formats and service identity
//! across the recommendation_service, coding_sandbox, and user_management.

use serde::{Deserialize, Serialize};

/// JWT claims for internal service-to-service authentication.
///
/// Every internal JWT issued by the user_management service contains
/// these claims. Other microservices decode and verify these claims
/// to authenticate requests forwarded by the Express gateway.
///
/// ## Fields
/// - `sub`: The user's UUID (subject)
/// - `role`: The user's role ("student", "user", "admin")
/// - `permissions`: Fine-grained permission strings (e.g., "courses:read")
/// - `service`: Which service issued this token (e.g., "user_management")
/// - `exp`: Expiration timestamp (Unix epoch seconds)
/// - `iat`: Issued-at timestamp (Unix epoch seconds)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InternalClaims {
    /// Subject — the user's UUID
    pub sub: String,

    /// User's role for coarse-grained authorization
    pub role: String,

    /// Fine-grained permissions list (e.g., ["courses:read", "users:manage"])
    #[serde(default)]
    pub permissions: Vec<String>,

    /// Which service issued this token
    #[serde(default)]
    pub service: String,

    /// Expiration timestamp (Unix epoch seconds)
    pub exp: u64,

    /// Issued-at timestamp (Unix epoch seconds)
    pub iat: u64,
}

/// Identifies which microservice is making a request.
///
/// Used in service-to-service calls so the receiving service
/// knows which peer originated the request.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServiceIdentity {
    /// Human-readable service name (e.g., "recommendation_service")
    pub name: String,

    /// Service version (from Cargo.toml)
    pub version: String,
}

/// Standard health check response returned by all microservices.
///
/// The Express gateway polls these endpoints to monitor service availability.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthResponse {
    /// "ok" or "degraded"
    pub status: String,

    /// The service name
    pub service: String,

    /// The service version
    pub version: String,
}
