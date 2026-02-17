/**
 * server/repository/user.repository.ts — Database Access Layer
 *
 * This is the lowest layer in the Clean Architecture stack.
 * Repositories handle ALL SQL/database operations through Drizzle ORM.
 *
 * Rules:
 *   - No business logic here — only data access (CRUD operations)
 *   - No HTTP concerns (no req/res, no status codes)
 *   - Returns raw database types (User, UserProfile, RefreshToken)
 *   - Transformation to DTOs happens in the service layer
 *
 * Architecture: Handler → Service → [Repository] → Drizzle ORM → PostgreSQL
 */

import { users, userProfiles, refreshTokens, type User, type UserProfile, type RefreshToken } from "@shared/schema";
import { db } from "../db";
import { eq, lt } from "drizzle-orm";

/**
 * UserRepository — CRUD operations for the `users` table.
 *
 * Provides methods to find, list, and update user records.
 * User creation is handled by the Replit Auth integration
 * (see server/replit_integrations/auth/storage.ts).
 */
export class UserRepository {
  /** Find a single user by their unique ID (UUID) */
  async findById(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  /** Find a single user by their email address */
  async findByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  /** Retrieve all users (used by admin list endpoint) */
  async findAll(): Promise<User[]> {
    return await db.select().from(users);
  }

  /**
   * Partially update a user record.
   * Automatically sets updatedAt to the current timestamp.
   *
   * @param id — User ID to update
   * @param data — Fields to update (only provided fields are changed)
   * @returns The updated user, or undefined if the user was not found
   */
  async update(id: string, data: Partial<User>): Promise<User | undefined> {
    const [updated] = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }
}

/**
 * ProfileRepository — CRUD operations for the `user_profiles` table.
 *
 * Profiles store extended user data (display name, avatar, preferences)
 * that is separate from the core authentication data in the users table.
 */
export class ProfileRepository {
  /** Find a profile by the owning user's ID */
  async findByUserId(userId: string): Promise<UserProfile | undefined> {
    const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
    return profile;
  }

  /**
   * Insert or update a user profile.
   * If a profile already exists for the user, it is updated (upsert).
   * If no profile exists, a new one is created.
   *
   * @param userId — The user this profile belongs to
   * @param data — Profile fields to set
   * @returns The created or updated profile
   */
  async upsert(userId: string, data: Partial<UserProfile>): Promise<UserProfile> {
    const [upserted] = await db
      .insert(userProfiles)
      .values({ userId, ...data })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: { ...data },
      })
      .returning();
    return upserted;
  }
}

/**
 * RefreshTokenRepository — CRUD operations for the `refresh_tokens` table.
 *
 * Manages hashed refresh tokens used for session refresh.
 * Tokens are stored as SHA-256 hashes — raw tokens are never persisted.
 */
export class RefreshTokenRepository {
  /** Store a new hashed refresh token */
  async create(token: RefreshToken): Promise<void> {
    await db.insert(refreshTokens).values(token);
  }

  /** Remove a specific refresh token by its ID (revoke it) */
  async delete(id: string): Promise<void> {
    await db.delete(refreshTokens).where(eq(refreshTokens.id, id));
  }

  /** Remove all expired tokens (housekeeping / cleanup) */
  async deleteExpired(): Promise<void> {
    await db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, new Date()));
  }
}

// ---------------------------------------------------------------------------
// Singleton instances — import these in services and storage
// ---------------------------------------------------------------------------
export const userRepository = new UserRepository();
export const profileRepository = new ProfileRepository();
export const refreshTokenRepository = new RefreshTokenRepository();
