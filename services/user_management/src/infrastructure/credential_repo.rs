//! # SQLx Credential Repository
//!
//! Concrete implementation of the CredentialRepository trait.
//! Manages password hashes in the `user_credentials` table, separate
//! from the main `users` table to support multiple auth methods.

use crate::domain::models::UserCredential;
use async_trait::async_trait;
use crate::domain::repository::{CredentialRepository, RepoError};
use sqlx::PgPool;

/// PostgreSQL-backed credential repository.
pub struct PgCredentialRepository {
    pool: PgPool,
}

impl PgCredentialRepository {
    /// Create a new repository instance with the given connection pool.
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl CredentialRepository for PgCredentialRepository {
    /// Store or update a user's password hash.
    ///
    /// Uses upsert to handle both initial password creation
    /// and password changes in a single operation.
    async fn upsert(&self, user_id: &str, password_hash: &str) -> Result<(), RepoError> {
        sqlx::query(
            r#"INSERT INTO user_credentials (user_id, password_hash, updated_at)
               VALUES ($1, $2, NOW())
               ON CONFLICT (user_id)
               DO UPDATE SET password_hash = $2, updated_at = NOW()"#,
        )
        .bind(user_id)
        .bind(password_hash)
        .execute(&self.pool)
        .await
        .map_err(|e| RepoError::Internal(format!("Failed to upsert credential: {}", e)))?;

        Ok(())
    }

    /// Retrieve the stored password hash for a user.
    ///
    /// Returns NotFound if the user has no password (OIDC-only account).
    async fn find_by_user_id(&self, user_id: &str) -> Result<UserCredential, RepoError> {
        sqlx::query_as::<_, UserCredential>(
            "SELECT user_id, password_hash, updated_at::text FROM user_credentials WHERE user_id = $1",
        )
        .bind(user_id)
        .fetch_optional(&self.pool)
        .await
        .map_err(|e| RepoError::Internal(format!("DB error: {}", e)))?
        .ok_or_else(|| {
            RepoError::NotFound(format!("No credentials found for user {}", user_id))
        })
    }
}
