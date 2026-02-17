//! # NexusAdmin Shared Rust Utilities
//!
//! A small library crate shared across all Rust microservices in NexusAdmin.
//! Prevents duplicating JWT verification logic, common models, and error types
//! in every service.
//!
//! ## Modules
//!
//! - `jwt` — Internal JWT creation and verification (HS256 with INTERNAL_JWT_SECRET)
//! - `models` — Shared domain models (InternalClaims, ServiceIdentity)
//! - `errors` — Common error types used across services

pub mod jwt;
pub mod models;
pub mod errors;
