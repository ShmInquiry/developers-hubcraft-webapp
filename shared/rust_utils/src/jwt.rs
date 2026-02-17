//! # Internal JWT Utilities
//!
//! Provides JWT creation and verification for service-to-service authentication
//! within the NexusAdmin microservices network.
//!
//! ## Design (capstone demo)
//!
//! Uses HS256 (HMAC-SHA256) with a shared `INTERNAL_JWT_SECRET` for simplicity.
//! Implemented directly with `hmac` + `sha2` crates to avoid transitive dependency
//! issues with the `jsonwebtoken` crate on older Rust versions.
//!
//! All Rust microservices (user_management, recommendation_service, coding_sandbox)
//! share the same secret so they can both issue and verify tokens.
//!
//! ## Usage
//!
//! ```rust
//! use rust_utils::jwt::{create_internal_token, verify_internal_token};
//!
//! let token = create_internal_token("user-uuid", "student", vec![], "secret", 3600).unwrap();
//! let claims = verify_internal_token(&token, "secret").unwrap();
//! ```

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::errors::AuthError;
use crate::models::InternalClaims;

/// HMAC-SHA256 type alias
type HmacSha256 = Hmac<Sha256>;

/// The fixed JWT header for HS256 tokens (base64url-encoded).
/// {"alg":"HS256","typ":"JWT"}
const JWT_HEADER_B64: &str = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";

/// Create an internal JWT for service-to-service authentication.
///
/// Called by the user_management service after successful login/registration.
/// The token is then attached by the Express gateway when proxying requests
/// to other microservices.
///
/// ## Arguments
/// - `user_id` — The authenticated user's UUID
/// - `role` — The user's role ("student", "user", "admin")
/// - `permissions` — Fine-grained permission strings
/// - `secret` — The shared INTERNAL_JWT_SECRET
/// - `expiration_secs` — Token lifetime in seconds (default: 3600 = 1 hour)
///
/// ## Returns
/// A signed JWT string, or an `AuthError` if signing fails.
pub fn create_internal_token(
    user_id: &str,
    role: &str,
    permissions: Vec<String>,
    secret: &str,
    expiration_secs: u64,
) -> Result<String, AuthError> {
    let now = current_timestamp();

    let claims = InternalClaims {
        sub: user_id.to_string(),
        role: role.to_string(),
        permissions,
        service: "user_management".to_string(),
        exp: now + expiration_secs,
        iat: now,
    };

    let payload_json = serde_json::to_string(&claims)
        .map_err(|e| AuthError::TokenCreation(format!("Failed to serialize claims: {}", e)))?;

    let payload_b64 = URL_SAFE_NO_PAD.encode(payload_json.as_bytes());

    let signing_input = format!("{}.{}", JWT_HEADER_B64, payload_b64);

    let signature = sign_hs256(signing_input.as_bytes(), secret.as_bytes())?;
    let signature_b64 = URL_SAFE_NO_PAD.encode(&signature);

    Ok(format!("{}.{}", signing_input, signature_b64))
}

/// Verify an internal JWT and extract its claims.
///
/// Called by any microservice (recommendation, coding_sandbox, feedback)
/// to authenticate requests forwarded by the Express gateway.
///
/// ## Checks performed
/// - Structural validity (three dot-separated parts)
/// - HMAC-SHA256 signature verification
/// - Expiration time (rejects expired tokens)
/// - Required claims (sub, role)
pub fn verify_internal_token(
    token: &str,
    secret: &str,
) -> Result<InternalClaims, AuthError> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return Err(AuthError::TokenVerification("Malformed JWT: expected 3 parts".to_string()));
    }

    let signing_input = format!("{}.{}", parts[0], parts[1]);
    let provided_signature = URL_SAFE_NO_PAD
        .decode(parts[2])
        .map_err(|_| AuthError::TokenVerification("Invalid signature encoding".to_string()))?;

    let expected_signature = sign_hs256(signing_input.as_bytes(), secret.as_bytes())?;

    if !constant_time_eq(&provided_signature, &expected_signature) {
        return Err(AuthError::TokenVerification("Signature mismatch".to_string()));
    }

    let payload_bytes = URL_SAFE_NO_PAD
        .decode(parts[1])
        .map_err(|_| AuthError::TokenVerification("Invalid payload encoding".to_string()))?;

    let claims: InternalClaims = serde_json::from_slice(&payload_bytes)
        .map_err(|e| AuthError::TokenVerification(format!("Invalid claims: {}", e)))?;

    let now = current_timestamp();
    if claims.exp <= now {
        return Err(AuthError::TokenVerification("Token has expired".to_string()));
    }

    if claims.sub.is_empty() {
        return Err(AuthError::TokenVerification("Missing 'sub' claim".to_string()));
    }

    Ok(claims)
}

/// Verify a SERVICE_API_KEY for simple service-to-service authentication.
///
/// Some internal calls use a static API key instead of a JWT
/// (e.g., health checks, admin operations between services).
/// Uses constant-time comparison to prevent timing attacks.
pub fn verify_service_api_key(provided: &str, expected: &str) -> Result<(), AuthError> {
    if constant_time_eq(provided.as_bytes(), expected.as_bytes()) {
        Ok(())
    } else {
        Err(AuthError::InvalidApiKey)
    }
}

/// Compute HMAC-SHA256 signature.
fn sign_hs256(data: &[u8], key: &[u8]) -> Result<Vec<u8>, AuthError> {
    let mut mac = HmacSha256::new_from_slice(key)
        .map_err(|e| AuthError::TokenCreation(format!("HMAC key error: {}", e)))?;
    mac.update(data);
    Ok(mac.finalize().into_bytes().to_vec())
}

/// Get current Unix timestamp in seconds.
fn current_timestamp() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("System clock is before Unix epoch")
        .as_secs()
}

/// Constant-time byte comparison to prevent timing attacks.
fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let result = a.iter().zip(b.iter()).fold(0u8, |acc, (x, y)| acc | (x ^ y));
    result == 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_create_and_verify_token() {
        let secret = "test-secret-for-unit-tests";
        let token = create_internal_token(
            "user-123",
            "student",
            vec!["courses:read".to_string()],
            secret,
            3600,
        )
        .expect("Token creation should succeed");

        let claims = verify_internal_token(&token, secret)
            .expect("Token verification should succeed");

        assert_eq!(claims.sub, "user-123");
        assert_eq!(claims.role, "student");
        assert_eq!(claims.permissions, vec!["courses:read"]);
        assert_eq!(claims.service, "user_management");
    }

    #[test]
    fn test_verify_with_wrong_secret() {
        let token = create_internal_token(
            "user-123", "student", vec![], "secret-a", 3600,
        ).unwrap();

        let result = verify_internal_token(&token, "secret-b");
        assert!(result.is_err());
    }

    #[test]
    fn test_expired_token_rejected() {
        let token = create_internal_token(
            "user-123", "student", vec![], "secret", 0,
        ).unwrap();

        std::thread::sleep(std::time::Duration::from_secs(2));
        let result = verify_internal_token(&token, "secret");
        assert!(result.is_err());
    }

    #[test]
    fn test_service_api_key_verification() {
        assert!(verify_service_api_key("correct-key", "correct-key").is_ok());
        assert!(verify_service_api_key("wrong-key", "correct-key").is_err());
        assert!(verify_service_api_key("short", "correct-key").is_err());
    }

    #[test]
    fn test_malformed_token_rejected() {
        let result = verify_internal_token("not.a.valid.token", "secret");
        assert!(result.is_err());

        let result = verify_internal_token("onlyonepart", "secret");
        assert!(result.is_err());
    }
}
