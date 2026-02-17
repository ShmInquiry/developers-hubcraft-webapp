/**
 * server/handlers/learning.handler.ts — HTTP Handler Layer (Learning Platform)
 *
 * Thin HTTP handlers for courses, lessons, enrollments, submissions, and feedback.
 * Each handler extracts request parameters and delegates to the appropriate service.
 *
 * Rules:
 *   - No business logic (services handle that)
 *   - No database calls (repositories handle that)
 *   - No input validation (services handle that via Zod)
 *
 * Architecture: [Handler] → Service → Repository → DB
 */

import type { Request, Response } from "express";
import {
  courseService, lessonService, enrollmentService,
  submissionService, feedbackQueryService,
} from "../service/learning.service";
import { NotFoundError, ForbiddenError } from "../service/user.service";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared Error Handler
// ---------------------------------------------------------------------------

function handleError(err: unknown, res: Response): void {
  if (err instanceof z.ZodError) {
    res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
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

// ---------------------------------------------------------------------------
// Course Handler
// ---------------------------------------------------------------------------

export class CourseHandler {
  /** POST /api/courses — Create a new course (admin only) */
  async create(req: Request, res: Response): Promise<void> {
    try {
      const callerId = (req.user as any).claims.sub;
      const course = await courseService.createCourse(callerId, req.body);
      res.status(201).json(course);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** GET /api/courses — List all published courses */
  async list(_req: Request, res: Response): Promise<void> {
    try {
      const courses = await courseService.listCourses();
      res.json(courses);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** GET /api/courses/:id — Get a single course */
  async get(req: Request, res: Response): Promise<void> {
    try {
      const course = await courseService.getCourse(req.params.id);
      res.json(course);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** PATCH /api/courses/:id — Update course details (admin only) */
  async update(req: Request, res: Response): Promise<void> {
    try {
      const callerId = (req.user as any).claims.sub;
      const course = await courseService.updateCourse(callerId, req.params.id, req.body);
      res.json(course);
    } catch (err) {
      handleError(err, res);
    }
  }
}

// ---------------------------------------------------------------------------
// Lesson Handler
// ---------------------------------------------------------------------------

export class LessonHandler {
  /** POST /api/courses/:courseId/lessons — Add a lesson to a course */
  async create(req: Request, res: Response): Promise<void> {
    try {
      const callerId = (req.user as any).claims.sub;
      const lesson = await lessonService.createLesson(callerId, req.params.courseId, req.body);
      res.status(201).json(lesson);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** GET /api/courses/:courseId/lessons — List all lessons in a course */
  async list(req: Request, res: Response): Promise<void> {
    try {
      const lessons = await lessonService.listLessons(req.params.courseId);
      res.json(lessons);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** GET /api/lessons/:id — Get a single lesson */
  async get(req: Request, res: Response): Promise<void> {
    try {
      const lesson = await lessonService.getLesson(req.params.id);
      res.json(lesson);
    } catch (err) {
      handleError(err, res);
    }
  }
}

// ---------------------------------------------------------------------------
// Enrollment Handler
// ---------------------------------------------------------------------------

export class EnrollmentHandler {
  /** POST /api/enrollments — Enroll in a course */
  async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req.user as any).claims.sub;
      const enrollment = await enrollmentService.enroll(userId, req.body);
      res.status(201).json(enrollment);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** GET /api/enrollments — List current user's enrollments */
  async list(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req.user as any).claims.sub;
      const enrollments = await enrollmentService.listEnrollments(userId);
      res.json(enrollments);
    } catch (err) {
      handleError(err, res);
    }
  }
}

// ---------------------------------------------------------------------------
// Submission Handler
// ---------------------------------------------------------------------------

export class SubmissionHandler {
  /** POST /api/submissions — Submit code for a coding lesson */
  async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req.user as any).claims.sub;
      const submission = await submissionService.createSubmission(userId, req.body);
      res.status(201).json(submission);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** GET /api/submissions/:id — Get a submission */
  async get(req: Request, res: Response): Promise<void> {
    try {
      const submission = await submissionService.getSubmission(req.params.id);
      res.json(submission);
    } catch (err) {
      handleError(err, res);
    }
  }

  /** GET /api/lessons/:lessonId/submissions — List submissions for a lesson */
  async listByLesson(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req.user as any).claims.sub;
      const submissions = await submissionService.listSubmissionsByLesson(userId, req.params.lessonId);
      res.json(submissions);
    } catch (err) {
      handleError(err, res);
    }
  }
}

// ---------------------------------------------------------------------------
// Feedback Handler
// ---------------------------------------------------------------------------

export class FeedbackHandler {
  /** GET /api/submissions/:submissionId/feedback — Get feedback for a submission */
  async get(req: Request, res: Response): Promise<void> {
    try {
      const feedbackList = await feedbackQueryService.getFeedback(req.params.submissionId);
      res.json(feedbackList);
    } catch (err) {
      handleError(err, res);
    }
  }
}

// ---------------------------------------------------------------------------
// Singleton instances
// ---------------------------------------------------------------------------
export const courseHandler = new CourseHandler();
export const lessonHandler = new LessonHandler();
export const enrollmentHandler = new EnrollmentHandler();
export const submissionHandler = new SubmissionHandler();
export const feedbackHandler = new FeedbackHandler();
