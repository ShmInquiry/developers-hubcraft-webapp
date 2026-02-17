//! # Recommendation Service
//!
//! A Rust microservice built with Axum that provides personalized
//! learning path recommendations for NexusAdmin users.
//!
//! ## How it works
//! 1. Reads user profiles and progress data from PostgreSQL
//! 2. Analyzes completed courses, scores, and preferences
//! 3. Returns ranked course recommendations with reasons
//!
//! ## Architecture
//! - Runs independently on port 3001 (configurable via PORT env var)
//! - Connects to the same PostgreSQL database as the Express gateway
//! - The Express gateway proxies requests from `/api/recommendations`
//!
//! ## Environment Variables
//! - `DATABASE_URL` — PostgreSQL connection string (required)
//! - `PORT` — Server port (default: 3001)
//! - `SERVICE_AUTH_SECRET` — Shared secret for service-to-service auth

use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::Json,
    routing::get,
    Router,
};
use serde::{Deserialize, Serialize};
use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;
use std::sync::Arc;
use tower_http::cors::CorsLayer;
use tracing_subscriber;

// ---------------------------------------------------------------------------
// Application State — shared across all request handlers
// ---------------------------------------------------------------------------

/// Shared application state holding the database connection pool.
struct AppState {
    db: PgPool,
}

// ---------------------------------------------------------------------------
// Data Models — mirror the PostgreSQL tables defined in shared/schema.ts
// ---------------------------------------------------------------------------

/// A course from the `courses` table.
#[derive(Debug, Serialize, Deserialize, sqlx::FromRow)]
struct Course {
    id: String,
    title: String,
    description: Option<String>,
    category: String,
    difficulty: String,
    is_published: Option<bool>,
}

/// An enrollment record from the `enrollments` table.
#[derive(Debug, Deserialize, sqlx::FromRow)]
struct Enrollment {
    course_id: String,
    status: String,
    progress_percent: Option<f32>,
}

/// Progress data from the `progress` table.
#[derive(Debug, Deserialize, sqlx::FromRow)]
struct Progress {
    lesson_id: String,
    is_completed: Option<bool>,
    score: Option<i32>,
}

/// User profile preferences from `user_profiles`.
#[derive(Debug, Deserialize, sqlx::FromRow)]
struct UserProfile {
    user_id: String,
    preferences: Option<serde_json::Value>,
}

// ---------------------------------------------------------------------------
// API Response Types
// ---------------------------------------------------------------------------

/// A single course recommendation returned to the client.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct Recommendation {
    course_id: String,
    title: String,
    reason: String,
    score: f64,
}

/// Health check response.
#[derive(Serialize)]
struct HealthResponse {
    status: String,
    service: String,
}

// ---------------------------------------------------------------------------
// Route Handlers
// ---------------------------------------------------------------------------

/// GET /health
/// Returns service health status for monitoring and Docker health checks.
async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok".to_string(),
        service: "recommendation_service".to_string(),
    })
}

/// GET /recommendations/:user_id
///
/// Generates personalized course recommendations for a specific user.
///
/// Algorithm:
/// 1. Fetch the user's enrolled courses and completed progress
/// 2. Fetch all published courses not yet enrolled
/// 3. Score each unenrolled course based on:
///    - Category match with completed courses (preference signal)
///    - Difficulty progression (recommend next level up)
///    - User's average scores in related categories
/// 4. Return top 10 recommendations sorted by score
async fn get_recommendations(
    State(state): State<Arc<AppState>>,
    Path(user_id): Path<String>,
) -> Result<Json<Vec<Recommendation>>, StatusCode> {
    // Fetch user's current enrollments
    let enrollments: Vec<Enrollment> = sqlx::query_as(
        "SELECT course_id, status, progress_percent FROM enrollments WHERE user_id = $1"
    )
    .bind(&user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch enrollments: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let enrolled_ids: Vec<String> = enrollments.iter().map(|e| e.course_id.clone()).collect();

    // Fetch user's progress to understand strengths and interests
    let progress_records: Vec<Progress> = sqlx::query_as(
        "SELECT lesson_id, is_completed, score FROM progress WHERE user_id = $1"
    )
    .bind(&user_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    // Calculate average score to gauge difficulty level
    let avg_score: f64 = if progress_records.is_empty() {
        0.0
    } else {
        let scores: Vec<f64> = progress_records
            .iter()
            .filter_map(|p| p.score.map(|s| s as f64))
            .collect();
        if scores.is_empty() {
            0.0
        } else {
            scores.iter().sum::<f64>() / scores.len() as f64
        }
    };

    // Fetch enrolled course categories to find user interests
    let enrolled_categories: Vec<String> = if enrolled_ids.is_empty() {
        vec![]
    } else {
        let query = format!(
            "SELECT DISTINCT category FROM courses WHERE id = ANY($1)"
        );
        sqlx::query_scalar(&query)
            .bind(&enrolled_ids)
            .fetch_all(&state.db)
            .await
            .unwrap_or_default()
    };

    // Fetch all published courses
    let all_courses: Vec<Course> = sqlx::query_as(
        "SELECT id, title, description, category, difficulty, is_published FROM courses WHERE is_published = true"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch courses: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Score and rank unenrolled courses
    let mut recommendations: Vec<Recommendation> = all_courses
        .into_iter()
        .filter(|c| !enrolled_ids.contains(&c.id))
        .map(|course| {
            let mut score: f64 = 50.0; // Base score
            let mut reasons: Vec<String> = vec![];

            // Boost if category matches user's interests
            if enrolled_categories.contains(&course.category) {
                score += 30.0;
                reasons.push(format!("Matches your interest in {}", course.category));
            }

            // Difficulty progression scoring
            match course.difficulty.as_str() {
                "beginner" if avg_score < 40.0 || progress_records.is_empty() => {
                    score += 20.0;
                    reasons.push("Great starting point".to_string());
                }
                "intermediate" if avg_score >= 40.0 && avg_score < 75.0 => {
                    score += 25.0;
                    reasons.push("Good next challenge".to_string());
                }
                "advanced" if avg_score >= 75.0 => {
                    score += 25.0;
                    reasons.push("Ready for advanced content".to_string());
                }
                _ => {}
            }

            // New category discovery bonus (explore new topics)
            if !enrolled_categories.contains(&course.category) && !enrolled_categories.is_empty() {
                score += 10.0;
                reasons.push(format!("Explore {} — a new topic", course.category));
            }

            let reason = if reasons.is_empty() {
                "Recommended for you".to_string()
            } else {
                reasons.join(". ")
            };

            Recommendation {
                course_id: course.id,
                title: course.title,
                reason,
                score,
            }
        })
        .collect();

    // Sort by score descending, take top 10
    recommendations.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    recommendations.truncate(10);

    Ok(Json(recommendations))
}

// ---------------------------------------------------------------------------
// Server Startup
// ---------------------------------------------------------------------------

#[tokio::main]
async fn main() {
    // Initialize structured logging
    tracing_subscriber::init();

    // Load environment variables
    dotenvy::dotenv().ok();

    // Connect to PostgreSQL (same database as the Express gateway)
    let database_url = std::env::var("DATABASE_URL")
        .expect("DATABASE_URL must be set");

    let pool = PgPoolOptions::new()
        .max_connections(5)
        .connect(&database_url)
        .await
        .expect("Failed to connect to PostgreSQL");

    tracing::info!("Connected to PostgreSQL");

    let state = Arc::new(AppState { db: pool });

    // Build the router with CORS support
    let app = Router::new()
        .route("/health", get(health))
        .route("/recommendations/{user_id}", get(get_recommendations))
        .layer(CorsLayer::permissive())
        .with_state(state);

    // Start the server
    let port = std::env::var("PORT").unwrap_or_else(|_| "3001".to_string());
    let addr = format!("0.0.0.0:{}", port);
    tracing::info!("Recommendation service listening on {}", addr);

    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
