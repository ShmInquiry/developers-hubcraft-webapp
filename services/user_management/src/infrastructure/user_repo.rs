//! # SQLx User Repository
//!
//! Concrete implementation of the UserRepository trait using SQLx and PostgreSQL.
//! Handles all user CRUD operations against the `users` table.

use crate::domain::models::User;
use async_trait::async_trait;
use crate::domain::repository::{RepoError, UserRepository};
use sqlx::PgPool;

/// PostgreSQL-backed user repository.
///
/// Uses prepared statements and connection pooling for performance.
/// All queries use parameterized inputs to prevent SQL injection.
pub struct PgUserRepository {
    pool: PgPool,
}

impl PgUserRepository {
    /// Create a new repository instance with the given connection pool.
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl UserRepository for PgUserRepository {
    /// Insert a new user with a PostgreSQL-generated UUID.
    ///
    /// The `role` defaults to "student" if not specified.
    /// Returns the complete user record including generated `id` and timestamps.
    async fn create(
        &self,
        email: Option<&str>,
        first_name: Option<&str>,
        last_name: Option<&str>,
        role: &str,
    ) -> Result<User, RepoError> {
        sqlx::query_as::<_, User>(
            r#"INSERT INTO users (id, email, first_name, last_name, role, is_email_verified, is_active, created_at, updated_at)
               VALUES (gen_random_uuid(), $1, $2, $3, $4, false, true, NOW(), NOW())
               RETURNING id, email, first_name, last_name, profile_image_url, role, permissions,
                         is_email_verified, is_active,
                         created_at::text, updated_at::text"#,
        )
        .bind(email)
        .bind(first_name)
        .bind(last_name)
        .bind(role)
        .fetch_one(&self.pool)
        .await
        .map_err(|e| {
            if let sqlx::Error::Database(ref db_err) = e {
                if db_err.constraint() == Some("users_email_unique") {
                    return RepoError::Conflict("Email already in use".to_string());
                }
            }
            RepoError::Internal(format!("Failed to create user: {}", e))
        })
    }

    /// Look up a user by their UUID primary key.
    async fn find_by_id(&self, id: &str) -> Result<User, RepoError> {
        sqlx::query_as::<_, User>(
            r#"SELECT id, email, first_name, last_name, profile_image_url, role, permissions,
                      is_email_verified, is_active, created_at::text, updated_at::text
               FROM users WHERE id = $1"#,
        )
            .bind(id)
            .fetch_optional(&self.pool)
            .await
            .map_err(|e| RepoError::Internal(format!("DB error: {}", e)))?
            .ok_or_else(|| RepoError::NotFound(format!("User {} not found", id)))
    }

    /// Look up a user by email address (case-insensitive via LOWER()).
    async fn find_by_email(&self, email: &str) -> Result<User, RepoError> {
        sqlx::query_as::<_, User>(
            r#"SELECT id, email, first_name, last_name, profile_image_url, role, permissions,
                      is_email_verified, is_active, created_at::text, updated_at::text
               FROM users WHERE LOWER(email) = LOWER($1)"#,
        )
            .bind(email)
            .fetch_optional(&self.pool)
            .await
            .map_err(|e| RepoError::Internal(format!("DB error: {}", e)))?
            .ok_or_else(|| RepoError::NotFound(format!("User with email {} not found", email)))
    }

    /// List users with pagination support.
    ///
    /// Results are ordered by creation time (newest first).
    async fn list(&self, offset: i64, limit: i64) -> Result<Vec<User>, RepoError> {
        sqlx::query_as::<_, User>(
            r#"SELECT id, email, first_name, last_name, profile_image_url, role, permissions,
                      is_email_verified, is_active, created_at::text, updated_at::text
               FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2"#,
        )
        .bind(limit)
        .bind(offset)
        .fetch_all(&self.pool)
        .await
        .map_err(|e| RepoError::Internal(format!("DB error: {}", e)))
    }

    /// Update specific user fields using a dynamic query.
    ///
    /// Only non-None parameters are included in the UPDATE statement.
    /// Always updates `updated_at` timestamp when any field changes.
    async fn update(
        &self,
        id: &str,
        first_name: Option<&str>,
        last_name: Option<&str>,
        role: Option<&str>,
        is_active: Option<bool>,
    ) -> Result<User, RepoError> {
        // Always set all fields, using COALESCE to keep existing values when NULL
        sqlx::query_as::<_, User>(
            r#"UPDATE users
               SET first_name = COALESCE($2, first_name),
                   last_name = COALESCE($3, last_name),
                   role = COALESCE($4, role),
                   is_active = COALESCE($5, is_active),
                   updated_at = NOW()
               WHERE id = $1
               RETURNING id, email, first_name, last_name, profile_image_url, role, permissions,
                         is_email_verified, is_active, created_at::text, updated_at::text"#,
        )
        .bind(id)
        .bind(first_name)
        .bind(last_name)
        .bind(role)
        .bind(is_active)
        .fetch_optional(&self.pool)
        .await
        .map_err(|e| RepoError::Internal(format!("Failed to update user: {}", e)))?
        .ok_or_else(|| RepoError::NotFound(format!("User {} not found", id)))
    }

    /// Soft-delete a user by setting `is_active = false`.
    ///
    /// Preserves the user record for audit purposes.
    async fn deactivate(&self, id: &str) -> Result<(), RepoError> {
        let result = sqlx::query("UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(|e| RepoError::Internal(format!("Failed to deactivate user: {}", e)))?;

        if result.rows_affected() == 0 {
            return Err(RepoError::NotFound(format!("User {} not found", id)));
        }
        Ok(())
    }
}
