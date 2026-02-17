//! # Domain Service Layer
//!
//! Contains business logic for user management operations.
//! Services sit between handlers (presentation) and repositories (infrastructure),
//! enforcing the Clean Architecture boundary:
//!
//! ```
//! Handler (HTTP) → Service (Business Logic) → Repository (Database)
//! ```
//!
//! Handlers parse HTTP requests and call services.
//! Services validate, authorize, and orchestrate domain operations.
//! Repositories execute database queries.

use crate::domain::models::User;
use crate::domain::repository::{CredentialRepository, RepoError, UserRepository};
use crate::infrastructure::password;

/// Errors that can occur during service operations.
#[derive(Debug)]
pub enum ServiceError {
    /// Input validation failed (email format, password length, etc.)
    Validation(String),
    /// Authentication failed (wrong email/password)
    Unauthorized(String),
    /// User lacks permission for this operation
    Forbidden(String),
    /// Requested resource not found
    NotFound(String),
    /// Conflict with existing data (e.g., duplicate email)
    Conflict(String),
    /// Internal error (database failure, hashing error, etc.)
    Internal(String),
}

/// Result of a successful authentication (register or login).
pub struct AuthResult {
    /// The authenticated user record
    pub user: User,
    /// Argon2id-hashed password (only set during registration for credential storage)
    pub password_hash: Option<String>,
}

/// Service for authentication operations (register, login).
///
/// Encapsulates all business logic for:
/// - Input validation (email format, password strength)
/// - Password hashing with Argon2id
/// - Credential verification
/// - Account status checks
pub struct AuthService;

impl AuthService {
    /// Register a new user with email and password.
    ///
    /// Business rules:
    /// 1. Email must contain '@' and not be empty
    /// 2. Password must be at least 8 characters
    /// 3. Email must not already be in use
    /// 4. Password is hashed with Argon2id before storage
    /// 5. New users get the "student" role by default
    pub async fn register(
        user_repo: &dyn UserRepository,
        credential_repo: &dyn CredentialRepository,
        email: &str,
        password_str: &str,
        first_name: Option<&str>,
        last_name: Option<&str>,
    ) -> Result<AuthResult, ServiceError> {
        // Validate email
        if email.is_empty() || !email.contains('@') {
            return Err(ServiceError::Validation("Valid email is required".to_string()));
        }

        // Validate password strength
        if password_str.len() < 8 {
            return Err(ServiceError::Validation(
                "Password must be at least 8 characters".to_string(),
            ));
        }

        // Hash the password with Argon2id (unique salt per user)
        let password_hash = password::hash_password(password_str)
            .map_err(|e| ServiceError::Internal(e))?;

        // Create the user record
        let user = user_repo
            .create(Some(email), first_name, last_name, "student")
            .await
            .map_err(|e| match e {
                RepoError::Conflict(msg) => ServiceError::Conflict(msg),
                other => ServiceError::Internal(format!("{}", other)),
            })?;

        // Store the password hash
        credential_repo
            .upsert(&user.id, &password_hash)
            .await
            .map_err(|e| ServiceError::Internal(format!("{}", e)))?;

        Ok(AuthResult {
            user,
            password_hash: None,
        })
    }

    /// Authenticate a user with email and password.
    ///
    /// Business rules:
    /// 1. User must exist with the given email
    /// 2. Account must be active (not deactivated)
    /// 3. Password must match the stored Argon2id hash
    /// 4. Comparison uses constant-time algorithm to prevent timing attacks
    pub async fn login(
        user_repo: &dyn UserRepository,
        credential_repo: &dyn CredentialRepository,
        email: &str,
        password_str: &str,
    ) -> Result<AuthResult, ServiceError> {
        // Find the user by email
        let user = user_repo
            .find_by_email(email)
            .await
            .map_err(|_| ServiceError::Unauthorized("Invalid email or password".to_string()))?;

        // Check if account is active
        if user.is_active == Some(false) {
            return Err(ServiceError::Forbidden("Account is deactivated".to_string()));
        }

        // Retrieve and verify password
        let credential = credential_repo
            .find_by_user_id(&user.id)
            .await
            .map_err(|_| ServiceError::Unauthorized("Invalid email or password".to_string()))?;

        if !password::verify_password(password_str, &credential.password_hash) {
            return Err(ServiceError::Unauthorized("Invalid email or password".to_string()));
        }

        Ok(AuthResult {
            user,
            password_hash: None,
        })
    }
}

/// Service for user management operations (CRUD).
///
/// Encapsulates authorization logic:
/// - Admin-only operations (list users, change roles, deactivate)
/// - Self-service operations (view/edit own profile)
pub struct UserService;

impl UserService {
    /// List all users. Admin-only operation.
    pub async fn list(
        user_repo: &dyn UserRepository,
        caller_role: &str,
        offset: i64,
        limit: i64,
    ) -> Result<Vec<User>, ServiceError> {
        if caller_role != "admin" {
            return Err(ServiceError::Forbidden("Admin access required".to_string()));
        }

        let clamped_offset = offset.max(0);
        let clamped_limit = limit.min(100).max(1);

        user_repo
            .list(clamped_offset, clamped_limit)
            .await
            .map_err(|e| ServiceError::Internal(format!("{}", e)))
    }

    /// Get a user by ID. Users can view themselves; admins can view anyone.
    pub async fn get(
        user_repo: &dyn UserRepository,
        caller_id: &str,
        caller_role: &str,
        target_id: &str,
    ) -> Result<User, ServiceError> {
        if caller_role != "admin" && caller_id != target_id {
            return Err(ServiceError::Forbidden("Access denied".to_string()));
        }

        user_repo
            .find_by_id(target_id)
            .await
            .map_err(|e| match e {
                RepoError::NotFound(msg) => ServiceError::NotFound(msg),
                other => ServiceError::Internal(format!("{}", other)),
            })
    }

    /// Update user fields. Users can update their own name;
    /// admins can also change roles and active status.
    pub async fn update(
        user_repo: &dyn UserRepository,
        caller_id: &str,
        caller_role: &str,
        target_id: &str,
        first_name: Option<&str>,
        last_name: Option<&str>,
        role: Option<&str>,
        is_active: Option<bool>,
    ) -> Result<User, ServiceError> {
        // Non-admins can only update their own record
        if caller_role != "admin" && caller_id != target_id {
            return Err(ServiceError::Forbidden("Access denied".to_string()));
        }

        // Non-admins cannot change role or active status
        if caller_role != "admin" && (role.is_some() || is_active.is_some()) {
            return Err(ServiceError::Forbidden(
                "Only admins can change role or active status".to_string(),
            ));
        }

        user_repo
            .update(target_id, first_name, last_name, role, is_active)
            .await
            .map_err(|e| match e {
                RepoError::NotFound(msg) => ServiceError::NotFound(msg),
                other => ServiceError::Internal(format!("{}", other)),
            })
    }

    /// Deactivate a user (soft delete). Admin-only operation.
    pub async fn deactivate(
        user_repo: &dyn UserRepository,
        caller_role: &str,
        target_id: &str,
    ) -> Result<(), ServiceError> {
        if caller_role != "admin" {
            return Err(ServiceError::Forbidden("Admin access required".to_string()));
        }

        user_repo
            .deactivate(target_id)
            .await
            .map_err(|e| match e {
                RepoError::NotFound(msg) => ServiceError::NotFound(msg),
                other => ServiceError::Internal(format!("{}", other)),
            })
    }
}
