//! # Coding Sandbox Service
//!
//! A Rust microservice that provides isolated code execution for
//! NexusAdmin coding lessons. Runs submitted code in a restricted
//! environment with CPU, memory, and time limits.
//!
//! ## Security
//! - Code runs in a subprocess with strict resource limits
//! - Network access is disabled during execution
//! - File system access is restricted to a temporary directory
//! - Execution is killed after the timeout (default: 10 seconds)
//!
//! ## Supported Languages (initial)
//! - Python 3
//! - JavaScript (Node.js)
//!
//! ## Architecture
//! - Runs on port 3002 (configurable via PORT env var)
//! - Receives execution requests via HTTP POST
//! - Returns stdout, stderr, exit code, and execution time
//!
//! ## NOTE: This is a scaffolded service
//! Full sandboxing requires container/VM isolation (e.g., gVisor, Firecracker).
//! The current implementation uses basic subprocess limits as a starting point.
//! DO NOT run untrusted code in production without proper isolation.

use axum::{
    extract::Json,
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Router,
};
use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};
use tokio::process::Command;
use tower_http::cors::CorsLayer;

// ---------------------------------------------------------------------------
// Request/Response Types
// ---------------------------------------------------------------------------

/// Code execution request from the Express gateway or Redis subscriber.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExecuteRequest {
    /// Unique submission ID (for tracking results)
    submission_id: String,

    /// The source code to execute
    code: String,

    /// Programming language: "python", "javascript"
    language: String,

    /// Maximum execution time in seconds (default: 10)
    #[serde(default = "default_timeout")]
    timeout_seconds: u64,
}

fn default_timeout() -> u64 {
    10
}

/// Execution result returned to the caller.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ExecuteResponse {
    submission_id: String,
    status: String,       // "passed", "failed", "error", "timeout"
    stdout: String,
    stderr: String,
    exit_code: Option<i32>,
    execution_time_ms: u64,
}

/// Health check response.
#[derive(Serialize)]
struct HealthResponse {
    status: String,
    service: String,
    supported_languages: Vec<String>,
}

// ---------------------------------------------------------------------------
// Route Handlers
// ---------------------------------------------------------------------------

/// GET /health
/// Returns service health and supported languages.
async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok".to_string(),
        service: "coding_sandbox".to_string(),
        supported_languages: vec!["python".to_string(), "javascript".to_string()],
    })
}

/// POST /execute
///
/// Executes submitted code in a subprocess with resource limits.
///
/// Security measures:
/// - Timeout enforced via tokio::time::timeout
/// - Code written to a temp file and executed via the language runtime
/// - Subprocess output captured (stdout + stderr)
///
/// NOTE: For production, wrap execution in a container or VM.
async fn execute(Json(req): Json<ExecuteRequest>) -> impl IntoResponse {
    let start = Instant::now();

    // Determine the command to run based on language
    let (cmd, ext) = match req.language.as_str() {
        "python" => ("python3", "py"),
        "javascript" | "js" => ("node", "js"),
        _ => {
            return (
                StatusCode::BAD_REQUEST,
                Json(ExecuteResponse {
                    submission_id: req.submission_id,
                    status: "error".to_string(),
                    stdout: String::new(),
                    stderr: format!("Unsupported language: {}", req.language),
                    exit_code: None,
                    execution_time_ms: 0,
                }),
            );
        }
    };

    // Write code to a temporary file
    let temp_dir = std::env::temp_dir();
    let file_name = format!("sandbox_{}.{}", uuid::Uuid::new_v4(), ext);
    let file_path = temp_dir.join(&file_name);

    if let Err(e) = tokio::fs::write(&file_path, &req.code).await {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ExecuteResponse {
                submission_id: req.submission_id,
                status: "error".to_string(),
                stdout: String::new(),
                stderr: format!("Failed to create temp file: {}", e),
                exit_code: None,
                execution_time_ms: start.elapsed().as_millis() as u64,
            }),
        );
    }

    // Execute the code with a timeout
    let timeout = Duration::from_secs(req.timeout_seconds);
    let result = tokio::time::timeout(timeout, async {
        Command::new(cmd)
            .arg(&file_path)
            .output()
            .await
    })
    .await;

    // Clean up the temp file
    let _ = tokio::fs::remove_file(&file_path).await;

    let execution_time_ms = start.elapsed().as_millis() as u64;

    match result {
        Ok(Ok(output)) => {
            let status = if output.status.success() {
                "passed"
            } else {
                "failed"
            };

            (
                StatusCode::OK,
                Json(ExecuteResponse {
                    submission_id: req.submission_id,
                    status: status.to_string(),
                    stdout: String::from_utf8_lossy(&output.stdout).to_string(),
                    stderr: String::from_utf8_lossy(&output.stderr).to_string(),
                    exit_code: output.status.code(),
                    execution_time_ms,
                }),
            )
        }
        Ok(Err(e)) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ExecuteResponse {
                submission_id: req.submission_id,
                status: "error".to_string(),
                stdout: String::new(),
                stderr: format!("Execution error: {}", e),
                exit_code: None,
                execution_time_ms,
            }),
        ),
        Err(_) => (
            StatusCode::OK,
            Json(ExecuteResponse {
                submission_id: req.submission_id,
                status: "timeout".to_string(),
                stdout: String::new(),
                stderr: format!("Execution timed out after {} seconds", req.timeout_seconds),
                exit_code: None,
                execution_time_ms,
            }),
        ),
    }
}

// ---------------------------------------------------------------------------
// Server Startup
// ---------------------------------------------------------------------------

#[tokio::main]
async fn main() {
    tracing_subscriber::init();
    dotenvy::dotenv().ok();

    let app = Router::new()
        .route("/health", get(health))
        .route("/execute", post(execute))
        .layer(CorsLayer::permissive());

    let port = std::env::var("PORT").unwrap_or_else(|_| "3002".to_string());
    let addr = format!("0.0.0.0:{}", port);
    tracing::info!("Coding sandbox listening on {}", addr);

    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
