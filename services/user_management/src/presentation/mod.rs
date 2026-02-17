//! # Presentation Layer
//!
//! HTTP handlers, request/response DTOs, and custom Axum extractors.
//! This layer knows about HTTP (status codes, JSON serialization)
//! but delegates all business logic to the domain/infrastructure layers.

pub mod dto;
pub mod extractors;
pub mod handlers;
