/**
 * server/handlers/user.handler.ts — HTTP Handler Layer (Users)
 *
 * Handlers are the thinnest layer — they deal ONLY with HTTP concerns:
 *   - Extracting parameters from req (params, body, user session)
 *   - Calling the appropriate service method
 *   - Sending the response with the correct HTTP status code
 *   - Translating service errors into HTTP error responses
 *
 * Rules:
 *   - No business logic (that belongs in services)
 *   - No database calls (that belongs in repositories)
 *   - No input validation (that belongs in services)
 *
 * Architecture: [Handler] → Service → Repository → DB
 */

import type { Request, Response } from "express";
import { userService, NotFoundError, ForbiddenError } from "../service/user.service";
import { z } from "zod";

export class UserHandler {
  /**
   * GET /api/users
   * Lists all users. Delegates authorization check to UserService.
   * Returns 200 with user array, or 403 if caller is not admin.
   */
  async list(req: Request, res: Response): Promise<void> {
    try {
      const callerId = (req.user as any).claims.sub;
      const users = await userService.listAllUsers(callerId);
      res.json(users);
    } catch (err) {
      handleError(err, res);
    }
  }

  /**
   * GET /api/users/:id
   * Retrieves a single user with their profile data.
   * Returns 200 with user+profile, or 404 if not found.
   */
  async get(req: Request, res: Response): Promise<void> {
    try {
      const user = await userService.getUserWithProfile(req.params.id);
      if (!user) {
        res.status(404).json({ message: "User not found" });
        return;
      }
      res.json(user);
    } catch (err) {
      handleError(err, res);
    }
  }

  /**
   * PATCH /api/users/:id
   * Updates a user's data. Service layer handles validation and authorization.
   * Returns 200 with updated user, 403 if unauthorized, or 404 if not found.
   */
  async update(req: Request, res: Response): Promise<void> {
    try {
      const callerId = (req.user as any).claims.sub;
      const targetId = req.params.id;
      const updated = await userService.updateUser(callerId, targetId, req.body);
      res.json(updated);
    } catch (err) {
      handleError(err, res);
    }
  }
}

/**
 * Maps service-layer errors to HTTP status codes and error responses.
 *
 * Error mapping:
 *   - ZodError      → 400 (Bad Request) with field info
 *   - NotFoundError  → 404 (Not Found)
 *   - ForbiddenError → 403 (Forbidden)
 *   - Anything else  → 500 (Internal Server Error)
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
export const userHandler = new UserHandler();
