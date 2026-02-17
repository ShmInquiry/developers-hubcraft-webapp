//! # SQLx Profile Repository
//!
//! Concrete implementation of the ProfileRepository trait using SQLx.
//! Handles CRUD operations on the `user_profiles` table.

use crate::domain::models::UserProfile;
use async_trait::async_trait;
use crate::domain::repository::{ProfileRepository, RepoError};
use sqlx::PgPool;

/// PostgreSQL-backed profile repository.
pub struct PgProfileRepository {
    pool: PgPool,
}

impl PgProfileRepository {
    /// Create a new repository instance with the given connection pool.
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl ProfileRepository for PgProfileRepository {
    /// Retrieve a user's profile by their user ID.
    ///
    /// Returns NotFound if no profile exists for the given user.
    async fn find_by_user_id(&self, user_id: &str) -> Result<UserProfile, RepoError> {
        sqlx::query_as::<_, UserProfile>("SELECT * FROM user_profiles WHERE user_id = $1")
            .bind(user_id)
            .fetch_optional(&self.pool)
            .await
            .map_err(|e| RepoError::Internal(format!("DB error: {}", e)))?
            .ok_or_else(|| RepoError::NotFound(format!("Profile for user {} not found", user_id)))
    }

    /// Create or update a user's profile (upsert).
    ///
    /// Uses PostgreSQL's INSERT ... ON CONFLICT ... DO UPDATE to handle
    /// both creation and updates in a single atomic operation.
    /// COALESCE preserves existing values when new values are NULL.
    async fn upsert(
        &self,
        user_id: &str,
        full_name: Option<&str>,
        avatar_url: Option<&str>,
        preferences: Option<serde_json::Value>,
    ) -> Result<UserProfile, RepoError> {
        sqlx::query_as::<_, UserProfile>(
            r#"INSERT INTO user_profiles (user_id, full_name, avatar_url, preferences)
               VALUES ($1, $2, $3, COALESCE($4, '{}'::jsonb))
               ON CONFLICT (user_id)
               DO UPDATE SET
                   full_name = COALESCE($2, user_profiles.full_name),
                   avatar_url = COALESCE($3, user_profiles.avatar_url),
                   preferences = COALESCE($4, user_profiles.preferences)
               RETURNING *"#,
        )
        .bind(user_id)
        .bind(full_name)
        .bind(avatar_url)
        .bind(preferences)
        .fetch_one(&self.pool)
        .await
        .map_err(|e| RepoError::Internal(format!("Failed to upsert profile: {}", e)))
    }
}
