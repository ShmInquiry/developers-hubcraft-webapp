/**
 * server/service/user.service.ts — Business Logic Layer
 *
 * Services sit between handlers (HTTP) and repositories (database).
 * All business rules, authorization checks, and input validation live here.
 *
 * Rules:
 *   - No HTTP concepts (no req/res, no status codes)
 *   - No direct database calls (use repositories only)
 *   - Throws typed errors (ForbiddenError, NotFoundError) for the handler
 *     to translate into HTTP status codes
 *   - Validates input using Zod schemas from shared/routes.ts
 *   - Returns DTOs, never raw database models
 *
 * Architecture: Handler → [Service] → Repository → DB
 */

import { userRepository, profileRepository } from "../repository/user.repository";
import type { UpdateUserDto, UpdateProfileDto, UserResponseDto, ProfileResponseDto, UserWithProfileDto } from "../dto/user.dto";
import { toUserResponseDto, toProfileResponseDto, toUserWithProfileDto } from "../dto/user.dto";
import { api } from "@shared/routes";
import { z } from "zod";

// ---------------------------------------------------------------------------
// User Service — Business logic for user management
// ---------------------------------------------------------------------------

export class UserService {
  /** Retrieve a single user by ID, returned as a DTO */
  async getUserById(id: string): Promise<UserResponseDto | undefined> {
    const user = await userRepository.findById(id);
    return user ? toUserResponseDto(user) : undefined;
  }

  /** Retrieve a user along with their profile data */
  async getUserWithProfile(id: string): Promise<UserWithProfileDto | undefined> {
    const user = await userRepository.findById(id);
    if (!user) return undefined;
    const profile = await profileRepository.findByUserId(id);
    return toUserWithProfileDto(user, profile ?? null);
  }

  /**
   * List all users. Admin-only operation.
   *
   * @param callerId — ID of the user making the request
   * @throws ForbiddenError if the caller is not an admin
   */
  async listAllUsers(callerId: string): Promise<UserResponseDto[]> {
    const caller = await userRepository.findById(callerId);
    if (!caller || caller.role !== "admin") {
      throw new ForbiddenError("Admin access required");
    }
    const all = await userRepository.findAll();
    return all.map(toUserResponseDto);
  }

  /**
   * Update a user's data with authorization checks.
   *
   * Authorization rules:
   *   - Users can update their own firstName and lastName
   *   - Only admins can change role or isActive status
   *   - Only admins can update other users' data
   *
   * @param callerId — ID of the user making the request
   * @param targetId — ID of the user being updated
   * @param rawBody — Unvalidated request body (validated via Zod here)
   * @throws ForbiddenError if the caller lacks permission
   * @throws NotFoundError if the target user doesn't exist
   */
  async updateUser(callerId: string, targetId: string, rawBody: unknown): Promise<UserResponseDto> {
    // Validate input against the shared Zod schema
    const dto = api.users.update.input.parse(rawBody);

    const caller = await userRepository.findById(callerId);
    if (!caller) throw new ForbiddenError("Caller not found");

    const isSelf = callerId === targetId;
    const isAdmin = caller.role === "admin";

    // Non-admins can only update themselves
    if (!isSelf && !isAdmin) {
      throw new ForbiddenError("You can only update your own account");
    }

    // Role changes are admin-only
    if (!isAdmin && dto.role) {
      throw new ForbiddenError("Only admins can change roles");
    }

    // Active status changes are admin-only
    if (!isAdmin && dto.isActive !== undefined) {
      throw new ForbiddenError("Only admins can change active status");
    }

    const updated = await userRepository.update(targetId, dto);
    if (!updated) throw new NotFoundError("User not found");
    return toUserResponseDto(updated);
  }

  /** Check if a user has the admin role */
  async isAdmin(userId: string): Promise<boolean> {
    const user = await userRepository.findById(userId);
    return user?.role === "admin";
  }
}

// ---------------------------------------------------------------------------
// Profile Service — Business logic for user profile management
// ---------------------------------------------------------------------------

export class ProfileService {
  /** Retrieve a user's profile data */
  async getProfile(userId: string): Promise<ProfileResponseDto | undefined> {
    const profile = await profileRepository.findByUserId(userId);
    return profile ? toProfileResponseDto(profile) : undefined;
  }

  /**
   * Update a user's profile with authorization checks.
   *
   * Authorization rules:
   *   - Users can update their own profile
   *   - Admins can update any user's profile
   *
   * @param callerId — ID of the user making the request
   * @param targetUserId — ID of the user whose profile is being updated
   * @param rawBody — Unvalidated request body
   * @throws ForbiddenError if the caller lacks permission
   */
  async updateProfile(callerId: string, targetUserId: string, rawBody: unknown): Promise<ProfileResponseDto> {
    // Validate input against the shared Zod schema
    const dto = api.profiles.update.input.parse(rawBody);

    const caller = await userRepository.findById(callerId);
    if (!caller) throw new ForbiddenError("Caller not found");

    const isSelf = callerId === targetUserId;
    const isAdmin = caller.role === "admin";

    if (!isSelf && !isAdmin) {
      throw new ForbiddenError("You can only update your own profile");
    }

    const updated = await profileRepository.upsert(targetUserId, dto);
    return toProfileResponseDto(updated);
  }
}

// ---------------------------------------------------------------------------
// Custom Error Types
// Handlers catch these and map them to appropriate HTTP status codes.
// ---------------------------------------------------------------------------

/** Thrown when a user tries to access a resource they don't have permission for (→ 403) */
export class ForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** Thrown when a requested resource doesn't exist (→ 404) */
export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

/** Thrown when input validation fails outside of Zod (→ 400) */
export class ValidationError extends Error {
  field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}

// ---------------------------------------------------------------------------
// Singleton instances — import these in handlers
// ---------------------------------------------------------------------------
export const userService = new UserService();
export const profileService = new ProfileService();
