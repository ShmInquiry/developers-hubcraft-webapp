-- Migration 001: User Credentials Table
--
-- Stores Argon2id password hashes separately from the main users table.
-- This design supports multiple authentication methods per user:
-- - Replit Auth (OIDC) — no entry in this table
-- - Email/password — Argon2id hash stored here
--
-- The users table is managed by the Express gateway's Drizzle ORM.
-- This table is specific to the user_management microservice.
--
-- Cascade delete: removing a user removes their credentials.

CREATE TABLE IF NOT EXISTS user_credentials (
    -- Foreign key to users.id — also serves as the primary key
    user_id VARCHAR PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,

    -- Argon2id password hash in PHC string format
    -- Format: $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
    password_hash TEXT NOT NULL,

    -- Timestamp of the last password change
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Index for quick lookups during login
CREATE INDEX IF NOT EXISTS idx_user_credentials_user_id ON user_credentials(user_id);
