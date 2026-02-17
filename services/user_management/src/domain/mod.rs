//! # Domain Layer
//!
//! Contains the core business entities (User, Profile) and repository traits.
//! The domain layer has no knowledge of HTTP, databases, or external services.
//! It defines *what* the application does, not *how*.

pub mod models;
pub mod repository;
pub mod service;
