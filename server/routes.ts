/**
 * server/routes.ts — Route Registration (Thin Layer)
 *
 * Registers all API endpoints and connects them to their handlers.
 * Intentionally thin — no business logic, no validation, no database calls.
 *
 * Route groups:
 *   - Auth: Login, logout, callback, current user (Replit Auth)
 *   - Health: Public health check for monitoring
 *   - Users: User management (admin/self)
 *   - Profiles: User profile management
 *   - Courses: Course catalog CRUD
 *   - Lessons: Lesson management within courses
 *   - Enrollments: Student enrollments
 *   - Submissions: Code submissions (triggers async processing)
 *   - Feedback: AI code review results
 *   - Recommendations: Personalized learning paths (proxied to Rust service)
 *
 * Architecture: [Routes] → Handler → Service → Repository → DB
 */

import type { Express } from "express";
import type { Server } from "http";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { userHandler } from "./handlers/user.handler";
import { profileHandler } from "./handlers/profile.handler";
import {
  courseHandler, lessonHandler, enrollmentHandler,
  submissionHandler, feedbackHandler,
} from "./handlers/learning.handler";
import { redisClient } from "./lib/redis";

/**
 * Register all application routes on the Express app.
 * Also initializes Redis for inter-service communication.
 */
export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Initialize Replit Auth (OIDC)
  await setupAuth(app);
  registerAuthRoutes(app);

  // Initialize Redis (non-blocking — app works without it)
  await redisClient.connect();

  // --- Health Check (Public) ---
  // curl http://localhost:5000/api/health
  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        redis: redisClient.isConnected() ? "connected" : "disconnected",
      },
    });
  });

  // --- User Management ---
  app.get(api.users.list.path, isAuthenticated, (req, res) => userHandler.list(req, res));
  app.get(api.users.get.path, isAuthenticated, (req, res) => userHandler.get(req, res));
  app.patch(api.users.update.path, isAuthenticated, (req, res) => userHandler.update(req, res));

  // --- Profile Management ---
  app.get(api.profiles.get.path, isAuthenticated, (req, res) => profileHandler.get(req, res));
  app.patch(api.profiles.update.path, isAuthenticated, (req, res) => profileHandler.update(req, res));

  // --- Course Management ---
  app.post(api.courses.create.path, isAuthenticated, (req, res) => courseHandler.create(req, res));
  app.get(api.courses.list.path, isAuthenticated, (req, res) => courseHandler.list(req, res));
  app.get(api.courses.get.path, isAuthenticated, (req, res) => courseHandler.get(req, res));
  app.patch(api.courses.update.path, isAuthenticated, (req, res) => courseHandler.update(req, res));

  // --- Lesson Management ---
  app.post(api.lessons.create.path, isAuthenticated, (req, res) => lessonHandler.create(req, res));
  app.get(api.lessons.list.path, isAuthenticated, (req, res) => lessonHandler.list(req, res));
  app.get(api.lessons.get.path, isAuthenticated, (req, res) => lessonHandler.get(req, res));

  // --- Lesson Completion ---
  app.post("/api/lessons/:lessonId/complete", isAuthenticated, async (req, res) => {
    const userId = (req.user as any).claims.sub;
    const { lessonId } = req.params;
    try {
      const { db } = await import("./db");
      const { progress, lessons, enrollments } = await import("@shared/schema");
      const { eq, and } = await import("drizzle-orm");

      const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId));
      if (!lesson) { res.status(404).json({ message: "Lesson not found" }); return; }

      const existing = await db.select().from(progress)
        .where(and(eq(progress.userId, userId), eq(progress.lessonId, lessonId)));
      if (existing.length > 0 && existing[0].isCompleted) {
        res.json({ message: "Already completed", progress: existing[0] }); return;
      }

      const [entry] = existing.length > 0
        ? await db.update(progress)
            .set({ isCompleted: true, completedAt: new Date() })
            .where(eq(progress.id, existing[0].id))
            .returning()
        : await db.insert(progress)
            .values({ userId, lessonId, isCompleted: true, completedAt: new Date() })
            .returning();

      const allLessons = await db.select().from(lessons).where(eq(lessons.courseId, lesson.courseId));
      const completedLessons = await db.select().from(progress)
        .where(and(eq(progress.userId, userId), eq(progress.isCompleted, true)));
      const completedInCourse = completedLessons.filter(
        p => allLessons.some(l => l.id === p.lessonId)
      );
      const newPercent = allLessons.length > 0
        ? completedInCourse.length / allLessons.length
        : 0;

      await db.update(enrollments)
        .set({
          progressPercent: newPercent,
          ...(newPercent >= 1 ? { status: "completed", completedAt: new Date() } : {}),
        })
        .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, lesson.courseId)));

      res.json({ message: "Lesson completed", progress: entry, progressPercent: newPercent });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to complete lesson" });
    }
  });

  // --- Progress per course ---
  app.get("/api/courses/:courseId/progress", isAuthenticated, async (req, res) => {
    const userId = (req.user as any).claims.sub;
    const { courseId } = req.params;
    try {
      const { db } = await import("./db");
      const { progress, lessons } = await import("@shared/schema");
      const { eq, and } = await import("drizzle-orm");

      const courseLessons = await db.select().from(lessons).where(eq(lessons.courseId, courseId));
      const lessonIds = courseLessons.map(l => l.id);
      if (lessonIds.length === 0) { res.json([]); return; }

      const allProgress = await db.select().from(progress).where(eq(progress.userId, userId));
      const courseProgress = allProgress.filter(p => lessonIds.includes(p.lessonId));
      res.json(courseProgress);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to fetch progress" });
    }
  });

  // --- Enrollment Management ---
  app.post(api.enrollments.create.path, isAuthenticated, (req, res) => enrollmentHandler.create(req, res));
  app.get(api.enrollments.list.path, isAuthenticated, (req, res) => enrollmentHandler.list(req, res));

  // --- Code Submissions ---
  app.post(api.submissions.create.path, isAuthenticated, (req, res) => submissionHandler.create(req, res));
  app.get(api.submissions.get.path, isAuthenticated, (req, res) => submissionHandler.get(req, res));
  app.get(api.submissions.listByLesson.path, isAuthenticated, (req, res) => submissionHandler.listByLesson(req, res));

  // --- Feedback ---
  app.get(api.feedback.get.path, isAuthenticated, (req, res) => feedbackHandler.get(req, res));

  // --- User Management (Proxy to Rust service) ---
  // The user_management service handles email/password registration and login
  const userMgmtUrl = process.env.USER_MANAGEMENT_URL || "http://localhost:3004";

  app.post(api.userManagement.register.path, async (req, res) => {
    try {
      const response = await fetch(`${userMgmtUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req.body),
      });
      const data = await response.json();
      res.status(response.status).json(data);
    } catch {
      res.status(503).json({ message: "User management service unavailable" });
    }
  });

  app.post(api.userManagement.login.path, async (req, res) => {
    try {
      const response = await fetch(`${userMgmtUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req.body),
      });
      const data = await response.json();
      res.status(response.status).json(data);
    } catch {
      res.status(503).json({ message: "User management service unavailable" });
    }
  });

  // --- Recommendations (Proxy to Rust service, with mock fallback) ---
  app.get(api.recommendations.get.path, isAuthenticated, async (req, res) => {
    const recommendationServiceUrl = process.env.RECOMMENDATION_SERVICE_URL || "http://localhost:3001";
    const userId = (req.user as any).claims.sub;
    try {
      const response = await fetch(`${recommendationServiceUrl}/recommendations/${userId}`);
      if (!response.ok) throw new Error("Recommendation service error");
      const data = await response.json();
      res.json(data);
    } catch {
      const { db } = await import("./db");
      const { courses } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");
      const allCourses = await db.select().from(courses).where(eq(courses.isPublished, true));

      const { enrollments } = await import("@shared/schema");
      const userEnrollments = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.userId, userId));
      const enrolledIds = new Set(userEnrollments.map(e => e.courseId));

      const iconMap: Record<string, string> = {
        security: "Shield",
        ai: "Brain",
        programming: "Code",
        frontend: "Layout",
      };

      const mockRecs = allCourses
        .filter(c => !enrolledIds.has(c.id))
        .slice(0, 4)
        .map((c, i) => ({
          courseId: c.id,
          title: c.title,
          reason: c.description?.slice(0, 120) + "..." || "Recommended based on your learning profile.",
          score: parseFloat((0.95 - i * 0.08).toFixed(2)),
          icon: iconMap[c.category] || "BookOpen",
          difficulty: c.difficulty,
          category: c.category,
          estimatedHours: (c.metadata as any)?.estimatedHours ?? null,
          tags: (c.metadata as any)?.tags ?? [],
        }));

      res.json(mockRecs);
    }
  });

  return httpServer;
}
