/**
 * server/storage.ts — Storage Interface & Implementation
 *
 * Provides a typed interface (IStorage) for all database operations,
 * with a concrete implementation (DatabaseStorage) that delegates
 * to the repository layer.
 *
 * This file exists as a compatibility layer — the Replit Auth integration
 * and other modules use it to access the database without knowing about
 * the repository classes directly.
 *
 * Architecture: Auth Module → Storage → Repository → DB
 */

import { users, userProfiles, refreshTokens, type User, type UserProfile, type RefreshToken } from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { userRepository, profileRepository, refreshTokenRepository } from "./repository/user.repository";

/**
 * IStorage — Abstract interface for all database operations.
 *
 * Used by the auth integration and other modules that need
 * database access without coupling to the repository layer.
 */
export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;

  getProfile(userId: string): Promise<UserProfile | undefined>;
  upsertProfile(userId: string, profile: Partial<UserProfile>): Promise<UserProfile>;

  addRefreshToken(token: RefreshToken): Promise<void>;
  revokeRefreshToken(id: string): Promise<void>;
}

/**
 * DatabaseStorage — Concrete implementation of IStorage.
 *
 * Delegates all operations to the corresponding repository singleton.
 * This keeps the storage layer thin and ensures all SQL logic
 * stays in the repository layer.
 */
export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    return userRepository.findById(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return userRepository.findByEmail(email);
  }

  async getAllUsers(): Promise<User[]> {
    return userRepository.findAll();
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    return userRepository.update(id, updates);
  }

  async getProfile(userId: string): Promise<UserProfile | undefined> {
    return profileRepository.findByUserId(userId);
  }

  async upsertProfile(userId: string, profile: Partial<UserProfile>): Promise<UserProfile> {
    return profileRepository.upsert(userId, profile);
  }

  async addRefreshToken(token: RefreshToken): Promise<void> {
    return refreshTokenRepository.create(token);
  }

  async revokeRefreshToken(id: string): Promise<void> {
    return refreshTokenRepository.delete(id);
  }
}

/** Singleton storage instance — import this wherever database access is needed */
export const storage = new DatabaseStorage();
