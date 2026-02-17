//! # Repository Traits
//!
//! Defines abstract interfaces for data access operations.
//! The domain layer uses these traits so it stays decoupled from
//! any specific database implementation (SQLx, Diesel, mock, etc.).
//!
//! Implementations live in `src/infrastructure/`.

use crate::domain::models::{User, UserCredential, UserProfile};
use async_trait::async_trait;

// We define our own async_trait since sqlx doesn't include one.
// This is a zero-cost abstraction that lets us use async in traits.

/// Errors that can occur during repository operations.
#[derive(Debug)]
pub enum RepoError {
    /// Record not found in the database
    NotFound(String),
    /// Duplicate key constraint violated (e.g., duplicate email)
    Conflict(String),
    /// Database or I/O error
    Internal(String),
}

impl std::fmt::Display for RepoError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RepoError::NotFound(msg) => write!(f, "Not found: {}", msg),
            RepoError::Conflict(msg) => write!(f, "Conflict: {}", msg),
            RepoError::Internal(msg) => write!(f, "Internal error: {}", msg),
        }
    }
}

/// Repository trait for User CRUD operations.
///
/// Implementations must handle:
/// - UUID generation for new users
/// - Unique email constraint enforcement
/// - Soft-delete via `is_active` flag (not hard delete)
#[async_trait]
pub trait UserRepository: Send + Sync {
    /// Create a new user and return the created record with generated UUID.
    async fn create(&self, email: Option<&str>, first_name: Option<&str>, last_name: Option<&str>, role: &str) -> Result<User, RepoError>;

    /// Find a user by their UUID.
    async fn find_by_id(&self, id: &str) -> Result<User, RepoError>;

    /// Find a user by their email address (case-insensitive).
    async fn find_by_email(&self, email: &str) -> Result<User, RepoError>;

    /// List all users with optional pagination (offset, limit).
    async fn list(&self, offset: i64, limit: i64) -> Result<Vec<User>, RepoError>;

    /// Update user fields. Only non-None fields are updated.
    async fn update(&self, id: &str, first_name: Option<&str>, last_name: Option<&str>, role: Option<&str>, is_active: Option<bool>) -> Result<User, RepoError>;

    /// Deactivate a user account (soft delete).
    async fn deactivate(&self, id: &str) -> Result<(), RepoError>;
}

/// Repository trait for UserProfile operations.
///
/// Profiles are linked 1:1 to users. The `user_id` column is both
/// the primary key and the foreign key to the `users` table.
#[async_trait]
pub trait ProfileRepository: Send + Sync {
    /// Get a user's profile. Returns NotFound if no profile exists.
    async fn find_by_user_id(&self, user_id: &str) -> Result<UserProfile, RepoError>;

    /// Create or update (upsert) a user's profile.
    async fn upsert(&self, user_id: &str, full_name: Option<&str>, avatar_url: Option<&str>, preferences: Option<serde_json::Value>) -> Result<UserProfile, RepoError>;
}

/// Repository trait for password credential storage.
///
/// Keeps password hashes separate from the main users table
/// to support multiple authentication methods cleanly.
#[async_trait]
pub trait CredentialRepository: Send + Sync {
    /// Store a hashed password for a user (insert or update).
    async fn upsert(&self, user_id: &str, password_hash: &str) -> Result<(), RepoError>;

    /// Retrieve the stored password hash for a user.
    async fn find_by_user_id(&self, user_id: &str) -> Result<UserCredential, RepoError>;
}

