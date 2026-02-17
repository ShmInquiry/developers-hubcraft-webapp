//! # Configuration Module
//!
//! Loads environment variables and provides typed configuration
//! for the user management service.

use serde::Deserialize;

/// Application configuration loaded from environment variables.
///
/// All fields have sensible defaults so the service can start
/// with minimal configuration (only DATABASE_URL is required).
#[derive(Debug, Clone, Deserialize)]
pub struct AppConfig {
    /// PostgreSQL connection string (required)
    pub database_url: String,

    /// HTTP server port (default: 3004)
    pub port: u16,

    /// Secret key for signing short-lived JWTs (service-to-service auth)
    pub jwt_secret: String,

    /// JWT token expiration in seconds (default: 3600 = 1 hour)
    pub jwt_expiration_secs: u64,

    /// Replit Auth OIDC issuer URL for token validation
    pub issuer_url: String,
}

impl AppConfig {
    /// Load configuration from environment variables.
    ///
    /// Required: DATABASE_URL
    /// Optional (with defaults): PORT, JWT_SECRET, JWT_EXPIRATION_SECS, ISSUER_URL
    pub fn from_env() -> Self {
        Self {
            database_url: std::env::var("DATABASE_URL")
                .expect("DATABASE_URL must be set"),
            port: std::env::var("PORT")
                .unwrap_or_else(|_| "3004".to_string())
                .parse()
                .expect("PORT must be a valid number"),
            jwt_secret: std::env::var("JWT_SECRET")
                .expect("JWT_SECRET must be set — required for signing service-to-service JWTs"),
            jwt_expiration_secs: std::env::var("JWT_EXPIRATION_SECS")
                .unwrap_or_else(|_| "3600".to_string())
                .parse()
                .unwrap_or(3600),
            issuer_url: std::env::var("ISSUER_URL")
                .unwrap_or_else(|_| "https://replit.com/oidc".to_string()),
        }
    }
}
