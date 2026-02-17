//! # Internal JWT Utilities
//!
//! Provides JWT creation and verification for service-to-service authentication.
//! Uses HS256 (HMAC-SHA256) implemented directly with `hmac` + `sha2` crates
//! to avoid transitive dependency issues with edition 2024 crates.

use hmac::{Hmac, Mac};
use sha2::Sha256;
use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};

type HmacSha256 = Hmac<Sha256>;

const JWT_HEADER_B64: &str = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InternalClaims {
    pub sub: String,
    pub role: String,
    pub permissions: Vec<String>,
    pub service: String,
    pub exp: u64,
    pub iat: u64,
}

#[derive(Debug)]
pub enum JwtError {
    Creation(String),
    Verification(String),
}

impl std::fmt::Display for JwtError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            JwtError::Creation(msg) => write!(f, "JWT creation error: {}", msg),
            JwtError::Verification(msg) => write!(f, "JWT verification error: {}", msg),
        }
    }
}

fn current_timestamp() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("System clock is before UNIX epoch")
        .as_secs()
}

fn b64_encode(data: &[u8]) -> String {
    use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
    URL_SAFE_NO_PAD.encode(data)
}

fn b64_decode(data: &str) -> Result<Vec<u8>, JwtError> {
    use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
    URL_SAFE_NO_PAD
        .decode(data)
        .map_err(|_| JwtError::Verification("Invalid base64 encoding".to_string()))
}

fn sign_hs256(data: &[u8], secret: &[u8]) -> Result<Vec<u8>, JwtError> {
    let mut mac = HmacSha256::new_from_slice(secret)
        .map_err(|e| JwtError::Creation(format!("HMAC init failed: {}", e)))?;
    mac.update(data);
    Ok(mac.finalize().into_bytes().to_vec())
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

pub fn create_internal_token(
    user_id: &str,
    role: &str,
    permissions: Vec<String>,
    secret: &str,
    expiration_secs: u64,
) -> Result<String, JwtError> {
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
        .map_err(|e| JwtError::Creation(format!("Serialize failed: {}", e)))?;

    let payload_b64 = b64_encode(payload_json.as_bytes());
    let signing_input = format!("{}.{}", JWT_HEADER_B64, payload_b64);
    let signature = sign_hs256(signing_input.as_bytes(), secret.as_bytes())?;
    let signature_b64 = b64_encode(&signature);

    Ok(format!("{}.{}", signing_input, signature_b64))
}

pub fn verify_internal_token(
    token: &str,
    secret: &str,
) -> Result<InternalClaims, JwtError> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return Err(JwtError::Verification("Malformed JWT: expected 3 parts".to_string()));
    }

    let signing_input = format!("{}.{}", parts[0], parts[1]);
    let provided_signature = b64_decode(parts[2])?;
    let expected_signature = sign_hs256(signing_input.as_bytes(), secret.as_bytes())?;

    if !constant_time_eq(&provided_signature, &expected_signature) {
        return Err(JwtError::Verification("Invalid signature".to_string()));
    }

    let payload_bytes = b64_decode(parts[1])?;
    let claims: InternalClaims = serde_json::from_slice(&payload_bytes)
        .map_err(|e| JwtError::Verification(format!("Invalid claims: {}", e)))?;

    let now = current_timestamp();
    if claims.exp <= now {
        return Err(JwtError::Verification("Token expired".to_string()));
    }

    Ok(claims)
}
