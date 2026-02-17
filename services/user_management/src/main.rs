//! # User Management Service — Entry Point
//!
//! A Rust (Axum) microservice for NexusAdmin that handles:
//! - User registration with email/password (Argon2id hashing)
//! - Login with JWT issuance for service-to-service auth
//! - Replit Auth OIDC token validation via custom extractors
//! - User CRUD (list, get, update, deactivate)
//! - Profile management (get, upsert)
//!
//! ## Architecture
//! ```
//! Presentation (Handlers/DTOs) → Domain (Models/Traits) → Infrastructure (SQLx/Argon2)
//! ```
//!
//! ## Running
//! ```bash
//! DATABASE_URL=postgresql://... cargo run
//! ```

use axum::{routing::{delete, get, patch, post, put}, Router};
use std::sync::Arc;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;
use tracing_subscriber::EnvFilter;

mod config;
mod domain;
mod infrastructure;
mod presentation;

use config::AppConfig;
use infrastructure::credential_repo::PgCredentialRepository;
use infrastructure::profile_repo::PgProfileRepository;
use infrastructure::user_repo::PgUserRepository;
use presentation::handlers;

// ---------------------------------------------------------------------------
// Application State
// ---------------------------------------------------------------------------

/// Shared application state injected into all handlers via Axum's State extractor.
///
/// Holds repository implementations and configuration.
/// Uses `Arc` for cheap cloning across async task boundaries.
pub struct AppState {
    /// User CRUD operations
    pub user_repo: PgUserRepository,

    /// Profile CRUD operations
    pub profile_repo: PgProfileRepository,

    /// Password credential storage
    pub credential_repo: PgCredentialRepository,

    /// Application configuration
    pub config: AppConfig,
}

// ---------------------------------------------------------------------------
// Server Startup
// ---------------------------------------------------------------------------

#[tokio::main]
async fn main() {
    // Initialize structured logging with environment filter
    // Set RUST_LOG=user_management=debug for verbose output
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("user_management=info,tower_http=info")),
        )
        .init();

    // Load environment variables from .env file (if present)
    dotenvy::dotenv().ok();

    // Load typed configuration
    let config = AppConfig::from_env();
    tracing::info!("Starting user_management service on port {}", config.port);

    // Initialize database connection pool (min 5, max 20 connections)
    let pool = infrastructure::db::create_pool(&config.database_url).await;
    tracing::info!("Connected to PostgreSQL with connection pooling (min: 5, max: 20)");

    // Run database migrations to ensure tables exist
    run_migrations(&pool).await;

    // Create repository instances with the shared pool
    let state = Arc::new(AppState {
        user_repo: PgUserRepository::new(pool.clone()),
        profile_repo: PgProfileRepository::new(pool.clone()),
        credential_repo: PgCredentialRepository::new(pool.clone()),
        config: config.clone(),
    });

    // Build the Axum router with all routes
    let app = Router::new()
        // Health check (public)
        .route("/health", get(handlers::health_handler))
        // Authentication (public)
        .route("/auth/register", post(handlers::register_handler))
        .route("/auth/login", post(handlers::login_handler))
        // User management (authenticated)
        .route("/users", get(handlers::list_users_handler))
        .route("/users/{id}", get(handlers::get_user_handler))
        .route("/users/{id}", patch(handlers::update_user_handler))
        .route("/users/{id}", delete(handlers::deactivate_user_handler))
        // Profile management (authenticated)
        .route("/profiles/{user_id}", get(handlers::get_profile_handler))
        .route("/profiles/{user_id}", put(handlers::upsert_profile_handler))
        // Middleware
        .layer(TraceLayer::new_for_http())
        .layer(CorsLayer::permissive())
        .with_state(state);

    // Start the server
    let addr = format!("0.0.0.0:{}", config.port);
    tracing::info!("User management service listening on {}", addr);

    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

/// Run SQL migrations to create required tables.
///
/// Creates tables that don't exist yet:
/// - `user_credentials` — Argon2id password hashes (separate from users table)
///
/// The `users`, `user_profiles`, and `sessions` tables are managed by the
/// Express gateway's Drizzle ORM schema push, so we only create tables
/// specific to this service.
async fn run_migrations(pool: &sqlx::PgPool) {
    let migration = r#"
        CREATE TABLE IF NOT EXISTS user_credentials (
            user_id VARCHAR PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            password_hash TEXT NOT NULL,
            updated_at TIMESTAMP DEFAULT NOW()
        );
    "#;

    sqlx::query(migration)
        .execute(pool)
        .await
        .expect("Failed to run migrations");

    tracing::info!("Database migrations completed");
}
