//! # Password Hashing — Argon2id
//!
//! Provides secure password hashing and verification using the Argon2id
//! algorithm, which is resistant to both GPU-based and side-channel attacks.
//!
//! ## Security Properties
//! - Unique random salt per password (16 bytes)
//! - Argon2id variant (hybrid of Argon2i and Argon2d)
//! - PHC string format output (includes algorithm, salt, and hash)
//! - Constant-time comparison to prevent timing attacks

use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};

/// Hash a plaintext password using Argon2id with a random salt.
///
/// Returns the hash in PHC string format:
/// `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`
///
/// # Errors
/// Returns an error string if hashing fails (extremely rare).
pub fn hash_password(password: &str) -> Result<String, String> {
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();

    argon2
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|e| format!("Password hashing failed: {}", e))
}

/// Verify a plaintext password against an Argon2id hash.
///
/// Uses constant-time comparison to prevent timing attacks.
///
/// # Returns
/// - `true` if the password matches the hash
/// - `false` if it doesn't match or the hash format is invalid
pub fn verify_password(password: &str, hash: &str) -> bool {
    let parsed_hash = match PasswordHash::new(hash) {
        Ok(h) => h,
        Err(_) => return false,
    };

    Argon2::default()
        .verify_password(password.as_bytes(), &parsed_hash)
        .is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hash_and_verify() {
        let password = "secure_password_123!";
        let hash = hash_password(password).expect("Hashing should succeed");

        assert!(verify_password(password, &hash), "Correct password should verify");
        assert!(!verify_password("wrong_password", &hash), "Wrong password should not verify");
    }

    #[test]
    fn test_unique_salts() {
        let password = "same_password";
        let hash1 = hash_password(password).unwrap();
        let hash2 = hash_password(password).unwrap();

        assert_ne!(hash1, hash2, "Each hash should have a unique salt");
        assert!(verify_password(password, &hash1));
        assert!(verify_password(password, &hash2));
    }
}
