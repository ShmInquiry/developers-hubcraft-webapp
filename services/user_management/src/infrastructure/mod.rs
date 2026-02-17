//! # Infrastructure Layer
//!
//! Contains concrete implementations of domain repository traits,
//! security utilities (password hashing), and database connection management.
//! This layer knows about SQLx, Argon2, and PostgreSQL specifics.

pub mod db;
pub mod jwt;
pub mod password;
pub mod user_repo;
pub mod profile_repo;
pub mod credential_repo;
