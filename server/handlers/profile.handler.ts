/**
 * server/handlers/profile.handler.ts — HTTP Handler Layer (Profiles)
 *
 * Handles HTTP requests for user profile endpoints.
 * Extracts request data and delegates to ProfileService.
 *
 * Rules:
 *   - No business logic (that belongs in services)
 *   - No database calls (that belongs in repositories)
 *   - No input validation (that belongs in services)
 *
 * Architecture: [Handler] → Service → Repository → DB
 */

import type { Request, Response } from "express";
import { profileService, NotFoundError, ForbiddenError } from "../service/user.service";
import { z } from "zod";

export class ProfileHandler {
  /**
   * GET /api/profiles/:userId
   * Retrieves a user's profile data.
   * Returns 200 with profile data, or 404 if not found.
   */
  async get(req: Request, res: Response): Promise<void> {
    try {
      const profile = await profileService.getProfile(req.params.userId);
      if (!profile) {
        res.status(404).json({ message: "Profile not found" });
        return;
      }
      res.json(profile);
    } catch (err) {
      handleError(err, res);
    }
  }

  /**
   * PATCH /api/profiles/:userId
   * Updates a user's profile. Service layer handles validation and authorization.
   * Returns 200 with updated profile, or 403 if unauthorized.
   */
  async update(req: Request, res: Response): Promise<void> {
    try {
      const callerId = (req.user as any).claims.sub;
      const targetUserId = req.params.userId;
      const updated = await profileService.updateProfile(callerId, targetUserId, req.body);
      res.json(updated);
    } catch (err) {
      handleError(err, res);
    }
  }
}

/**
 * Maps service-layer errors to HTTP status codes and error responses.
 * See user.handler.ts for the full error mapping documentation.
 */
function handleError(err: unknown, res: Response): void {
  if (err instanceof z.ZodError) {
    res.status(400).json({
      message: err.errors[0].message,
      field: err.errors[0].path.join("."),
    });
    return;
  }
  if (err instanceof NotFoundError) {
    res.status(404).json({ message: err.message });
    return;
  }
  if (err instanceof ForbiddenError) {
    res.status(403).json({ message: err.message });
    return;
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Internal server error" });
}

/** Singleton handler instance — imported by routes.ts */
export const profileHandler = new ProfileHandler();
