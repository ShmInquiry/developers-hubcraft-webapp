/**
 * server/dto/user.dto.ts — Data Transfer Objects
 *
 * DTOs define the shape of data sent to API consumers. They are intentionally
 * separate from database models so that internal schema changes don't
 * automatically leak to the public API.
 *
 * This file contains:
 *   - Response DTOs: shapes of JSON responses sent to clients
 *   - Update DTOs: shapes of PATCH request bodies (input)
 *   - Mapper functions: convert database models → response DTOs
 *
 * Architecture: Handler → Service → Repository → DB
 *                  ↑                                ↑
 *            Uses DTOs                        Uses DB models
 */

import type { User, UserProfile } from "@shared/schema";

// ---------------------------------------------------------------------------
// Response DTOs — What the API sends back to clients
// ---------------------------------------------------------------------------

/** User data returned by GET /api/users and GET /api/users/:id */
export interface UserResponseDto {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  role: string;
  isEmailVerified: boolean | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

/** User data combined with their profile, returned by GET /api/users/:id */
export interface UserWithProfileDto extends UserResponseDto {
  profile: ProfileResponseDto | null;
}

/** Profile data returned by GET /api/profiles/:userId */
export interface ProfileResponseDto {
  userId: string;
  fullName: string | null;
  avatarUrl: string | null;
  preferences: unknown;
}

// ---------------------------------------------------------------------------
// Input DTOs — What the API accepts from clients
// ---------------------------------------------------------------------------

/** Fields accepted by PATCH /api/users/:id */
export interface UpdateUserDto {
  firstName?: string;
  lastName?: string;
  role?: string;
  isActive?: boolean;
}

/** Fields accepted by PATCH /api/profiles/:userId */
export interface UpdateProfileDto {
  fullName?: string;
  avatarUrl?: string;
  preferences?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Mapper Functions — Convert database models to response DTOs
// These ensure internal DB fields never accidentally leak to the API.
// ---------------------------------------------------------------------------

/**
 * Convert a database User row to a UserResponseDto.
 * Strips any internal fields that shouldn't be exposed.
 */
export function toUserResponseDto(user: User): UserResponseDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    profileImageUrl: user.profileImageUrl,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/** Convert a database UserProfile row to a ProfileResponseDto */
export function toProfileResponseDto(profile: UserProfile): ProfileResponseDto {
  return {
    userId: profile.userId,
    fullName: profile.fullName,
    avatarUrl: profile.avatarUrl,
    preferences: profile.preferences,
  };
}

/** Combine a user and their profile into a single response DTO */
export function toUserWithProfileDto(user: User, profile: UserProfile | null): UserWithProfileDto {
  return {
    ...toUserResponseDto(user),
    profile: profile ? toProfileResponseDto(profile) : null,
  };
}
