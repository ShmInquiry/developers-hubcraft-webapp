/**
 * server/service/learning.service.ts — Business Logic Layer (Learning Platform)
 *
 * Contains all business rules, authorization, and validation for
 * courses, lessons, enrollments, submissions, and feedback.
 *
 * Architecture: Handler → [Service] → Repository → DB
 */

import {
  courseRepository, lessonRepository, enrollmentRepository,
  progressRepository, submissionRepository, feedbackRepository,
} from "../repository/learning.repository";
import { userRepository } from "../repository/user.repository";
import { api } from "@shared/routes";
import { ForbiddenError, NotFoundError } from "./user.service";
import type { Course, Lesson, Enrollment, Submission, Feedback } from "@shared/schema";
import { redisClient } from "../lib/redis";

// ---------------------------------------------------------------------------
// Course Service
// ---------------------------------------------------------------------------

export class CourseService {
  /**
   * Create a new course. Only admins and instructors can create courses.
   *
   * @param callerId — The user creating the course
   * @param rawBody — Unvalidated request body
   */
  async createCourse(callerId: string, rawBody: unknown): Promise<Course> {
    const caller = await userRepository.findById(callerId);
    if (!caller || caller.role !== "admin") {
      throw new ForbiddenError("Only admins can create courses");
    }

    const dto = api.courses.create.input.parse(rawBody);
    return courseRepository.create({ ...dto, createdBy: callerId });
  }

  /** List all published courses (visible to all authenticated users) */
  async listCourses(): Promise<Course[]> {
    return courseRepository.findAllPublished();
  }

  /** Get a single course by ID */
  async getCourse(id: string): Promise<Course> {
    const course = await courseRepository.findById(id);
    if (!course) throw new NotFoundError("Course not found");
    return course;
  }

  /** Update course details. Admin only. */
  async updateCourse(callerId: string, courseId: string, rawBody: unknown): Promise<Course> {
    const caller = await userRepository.findById(callerId);
    if (!caller || caller.role !== "admin") {
      throw new ForbiddenError("Only admins can update courses");
    }

    const dto = api.courses.update.input.parse(rawBody);
    const updated = await courseRepository.update(courseId, dto);
    if (!updated) throw new NotFoundError("Course not found");
    return updated;
  }
}

// ---------------------------------------------------------------------------
// Lesson Service
// ---------------------------------------------------------------------------

export class LessonService {
  /** Add a lesson to a course. Admin only. */
  async createLesson(callerId: string, courseId: string, rawBody: unknown): Promise<Lesson> {
    const caller = await userRepository.findById(callerId);
    if (!caller || caller.role !== "admin") {
      throw new ForbiddenError("Only admins can create lessons");
    }

    await courseRepository.findById(courseId);
    const dto = api.lessons.create.input.parse(rawBody);
    return lessonRepository.create({ ...dto, courseId });
  }

  /** List all lessons in a course, ordered by position */
  async listLessons(courseId: string): Promise<Lesson[]> {
    return lessonRepository.findByCourseId(courseId);
  }

  /** Get a single lesson by ID */
  async getLesson(id: string): Promise<Lesson> {
    const lesson = await lessonRepository.findById(id);
    if (!lesson) throw new NotFoundError("Lesson not found");
    return lesson;
  }
}

// ---------------------------------------------------------------------------
// Enrollment Service
// ---------------------------------------------------------------------------

export class EnrollmentService {
  /**
   * Enroll the current user in a course.
   * Prevents duplicate enrollments.
   */
  async enroll(userId: string, rawBody: unknown): Promise<Enrollment> {
    const dto = api.enrollments.create.input.parse(rawBody);

    const course = await courseRepository.findById(dto.courseId);
    if (!course) throw new NotFoundError("Course not found");

    const existing = await enrollmentRepository.findByUserAndCourse(userId, dto.courseId);
    if (existing) {
      throw new ForbiddenError("Already enrolled in this course");
    }

    return enrollmentRepository.create({ userId, courseId: dto.courseId });
  }

  /** List all enrollments for the current user */
  async listEnrollments(userId: string): Promise<Enrollment[]> {
    return enrollmentRepository.findByUserId(userId);
  }
}

// ---------------------------------------------------------------------------
// Submission Service
// ---------------------------------------------------------------------------

export class SubmissionService {
  /**
   * Submit code for a coding lesson.
   * After creation, publishes a message to Redis for the
   * coding_sandbox (execution) and feedback_service (AI review).
   */
  async createSubmission(userId: string, rawBody: unknown): Promise<Submission> {
    const dto = api.submissions.create.input.parse(rawBody);

    const lesson = await lessonRepository.findById(dto.lessonId);
    if (!lesson) throw new NotFoundError("Lesson not found");
    if (lesson.type !== "coding") {
      throw new ForbiddenError("Submissions are only for coding lessons");
    }

    const submission = await submissionRepository.create({
      userId,
      lessonId: dto.lessonId,
      code: dto.code,
      language: dto.language,
      status: "pending",
    });

    // Publish to Redis for async processing by coding_sandbox and feedback_service
    await redisClient.publishSubmission(submission.id, submission.code, submission.language);

    return submission;
  }

  /** Get a submission by ID */
  async getSubmission(id: string): Promise<Submission> {
    const submission = await submissionRepository.findById(id);
    if (!submission) throw new NotFoundError("Submission not found");
    return submission;
  }

  /** List all submissions for a lesson by the current user */
  async listSubmissionsByLesson(userId: string, lessonId: string): Promise<Submission[]> {
    return submissionRepository.findByUserAndLesson(userId, lessonId);
  }
}

// ---------------------------------------------------------------------------
// Feedback Service (reading feedback data, not the microservice itself)
// ---------------------------------------------------------------------------

export class FeedbackQueryService {
  /** Get all feedback for a submission */
  async getFeedback(submissionId: string): Promise<Feedback[]> {
    return feedbackRepository.findBySubmissionId(submissionId);
  }
}

// ---------------------------------------------------------------------------
// Singleton instances
// ---------------------------------------------------------------------------
export const courseService = new CourseService();
export const lessonService = new LessonService();
export const enrollmentService = new EnrollmentService();
export const submissionService = new SubmissionService();
export const feedbackQueryService = new FeedbackQueryService();
