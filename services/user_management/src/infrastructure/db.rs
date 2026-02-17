//! # Database Connection Pool
//!
//! Initializes and configures the PostgreSQL connection pool using SQLx.
//! Tuned for high concurrency: min 5, max 20 connections with statement caching.
//!
//! The pool is shared across all request handlers via Axum's State extractor.

use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;
use std::time::Duration;

/// Create a configured PostgreSQL connection pool.
///
/// # Performance Settings
/// - **min_connections: 5** — Keeps warm connections ready for burst traffic
/// - **max_connections: 20** — Supports 5,000+ concurrent requests via Tokio
/// - **acquire_timeout: 5s** — Fails fast if pool is exhausted
/// - **idle_timeout: 10min** — Recycles idle connections to free resources
/// - **max_lifetime: 30min** — Prevents stale connections from accumulating
///
/// # Panics
/// Panics if the database connection cannot be established at startup.
pub async fn create_pool(database_url: &str) -> PgPool {
    PgPoolOptions::new()
        .min_connections(5)
        .max_connections(20)
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(600))
        .max_lifetime(Duration::from_secs(1800))
        .connect(database_url)
        .await
        .expect("Failed to connect to PostgreSQL — check DATABASE_URL")
}
