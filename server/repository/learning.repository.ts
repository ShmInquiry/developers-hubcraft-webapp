/**
 * server/repository/learning.repository.ts — Database Access Layer (Learning Platform)
 *
 * Repositories for all learning platform tables: courses, lessons,
 * enrollments, progress, submissions, and feedback.
 *
 * Rules:
 *   - No business logic — only CRUD operations
 *   - No HTTP concerns
 *   - Returns raw database types
 *
 * Architecture: Handler → Service → [Repository] → Drizzle ORM → PostgreSQL
 */

import {
  courses, lessons, enrollments, progress, submissions, feedback,
  type Course, type Lesson, type Enrollment, type Progress, type Submission, type Feedback,
} from "@shared/schema";
import { db } from "../db";
import { eq, and, asc } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Course Repository
// ---------------------------------------------------------------------------

export class CourseRepository {
  /** Create a new course */
  async create(data: Partial<Course>): Promise<Course> {
    const [created] = await db.insert(courses).values(data as any).returning();
    return created;
  }

  /** Find a single course by ID */
  async findById(id: string): Promise<Course | undefined> {
    const [course] = await db.select().from(courses).where(eq(courses.id, id));
    return course;
  }

  /** List all published courses */
  async findAllPublished(): Promise<Course[]> {
    return await db.select().from(courses).where(eq(courses.isPublished, true));
  }

  /** List all courses (admin view, includes unpublished) */
  async findAll(): Promise<Course[]> {
    return await db.select().from(courses);
  }

  /** Update a course by ID */
  async update(id: string, data: Partial<Course>): Promise<Course | undefined> {
    const [updated] = await db
      .update(courses)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(courses.id, id))
      .returning();
    return updated;
  }
}

// ---------------------------------------------------------------------------
// Lesson Repository
// ---------------------------------------------------------------------------

export class LessonRepository {
  /** Create a new lesson */
  async create(data: Partial<Lesson>): Promise<Lesson> {
    const [created] = await db.insert(lessons).values(data as any).returning();
    return created;
  }

  /** Find a single lesson by ID */
  async findById(id: string): Promise<Lesson | undefined> {
    const [lesson] = await db.select().from(lessons).where(eq(lessons.id, id));
    return lesson;
  }

  /** List all lessons for a course, ordered by position */
  async findByCourseId(courseId: string): Promise<Lesson[]> {
    return await db
      .select()
      .from(lessons)
      .where(eq(lessons.courseId, courseId))
      .orderBy(asc(lessons.position));
  }
}

// ---------------------------------------------------------------------------
// Enrollment Repository
// ---------------------------------------------------------------------------

export class EnrollmentRepository {
  /** Create a new enrollment */
  async create(data: Partial<Enrollment>): Promise<Enrollment> {
    const [created] = await db.insert(enrollments).values(data as any).returning();
    return created;
  }

  /** Find enrollments for a specific user */
  async findByUserId(userId: string): Promise<Enrollment[]> {
    return await db.select().from(enrollments).where(eq(enrollments.userId, userId));
  }

  /** Check if a user is already enrolled in a course */
  async findByUserAndCourse(userId: string, courseId: string): Promise<Enrollment | undefined> {
    const [enrollment] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)));
    return enrollment;
  }

  /** Update enrollment (e.g., progress percentage, status) */
  async update(id: string, data: Partial<Enrollment>): Promise<Enrollment | undefined> {
    const [updated] = await db
      .update(enrollments)
      .set(data)
      .where(eq(enrollments.id, id))
      .returning();
    return updated;
  }
}

// ---------------------------------------------------------------------------
// Progress Repository
// ---------------------------------------------------------------------------

export class ProgressRepository {
  /** Record or update progress for a lesson */
  async upsert(userId: string, lessonId: string, data: Partial<Progress>): Promise<Progress> {
    const existing = await this.findByUserAndLesson(userId, lessonId);
    if (existing) {
      const [updated] = await db
        .update(progress)
        .set({ ...data, lastAccessedAt: new Date() })
        .where(eq(progress.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db
      .insert(progress)
      .values({ userId, lessonId, ...data } as any)
      .returning();
    return created;
  }

  /** Find progress for a specific user and lesson */
  async findByUserAndLesson(userId: string, lessonId: string): Promise<Progress | undefined> {
    const [record] = await db
      .select()
      .from(progress)
      .where(and(eq(progress.userId, userId), eq(progress.lessonId, lessonId)));
    return record;
  }

  /** Get all progress records for a user (used by recommendation_service) */
  async findByUserId(userId: string): Promise<Progress[]> {
    return await db.select().from(progress).where(eq(progress.userId, userId));
  }
}

// ---------------------------------------------------------------------------
// Submission Repository
// ---------------------------------------------------------------------------

export class SubmissionRepository {
  /** Create a new code submission */
  async create(data: Partial<Submission>): Promise<Submission> {
    const [created] = await db.insert(submissions).values(data as any).returning();
    return created;
  }

  /** Find a submission by ID */
  async findById(id: string): Promise<Submission | undefined> {
    const [submission] = await db.select().from(submissions).where(eq(submissions.id, id));
    return submission;
  }

  /** List submissions for a specific lesson by a specific user */
  async findByUserAndLesson(userId: string, lessonId: string): Promise<Submission[]> {
    return await db
      .select()
      .from(submissions)
      .where(and(eq(submissions.userId, userId), eq(submissions.lessonId, lessonId)));
  }

  /** Update submission status and output (after sandbox execution) */
  async update(id: string, data: Partial<Submission>): Promise<Submission | undefined> {
    const [updated] = await db
      .update(submissions)
      .set(data)
      .where(eq(submissions.id, id))
      .returning();
    return updated;
  }
}

// ---------------------------------------------------------------------------
// Feedback Repository
// ---------------------------------------------------------------------------

export class FeedbackRepository {
  /** Create feedback for a submission */
  async create(data: Partial<Feedback>): Promise<Feedback> {
    const [created] = await db.insert(feedback).values(data as any).returning();
    return created;
  }

  /** Get all feedback for a submission */
  async findBySubmissionId(submissionId: string): Promise<Feedback[]> {
    return await db.select().from(feedback).where(eq(feedback.submissionId, submissionId));
  }
}

// ---------------------------------------------------------------------------
// Singleton instances
// ---------------------------------------------------------------------------
export const courseRepository = new CourseRepository();
export const lessonRepository = new LessonRepository();
export const enrollmentRepository = new EnrollmentRepository();
export const progressRepository = new ProgressRepository();
export const submissionRepository = new SubmissionRepository();
export const feedbackRepository = new FeedbackRepository();
