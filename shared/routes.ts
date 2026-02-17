/**
 * shared/routes.ts — API Route Definitions & Contracts
 *
 * Defines all API endpoints, HTTP methods, URL paths, input validation
 * schemas, and response types. Shared between frontend, backend gateway,
 * and microservices to ensure API contract consistency.
 *
 * Route groups:
 *   - users: User management (CRUD, admin)
 *   - profiles: User profile management
 *   - courses: Course catalog management
 *   - lessons: Lesson management within courses
 *   - enrollments: Student course enrollments
 *   - submissions: Code submissions for coding lessons
 *   - recommendations: Personalized learning paths (from Rust service)
 *   - feedback: AI code review feedback (from feedback service)
 */

import { z } from 'zod';
import { users, userProfiles, courses, lessons, enrollments, submissions, feedback } from './schema';

// ---------------------------------------------------------------------------
// Error Response Schemas
// Standard error shapes returned by all endpoints on failure.
// ---------------------------------------------------------------------------

export const errorSchemas = {
  /** 400 — Validation error with optional field name */
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),

  /** 404 — Resource not found */
  notFound: z.object({
    message: z.string(),
  }),

  /** 500 — Internal server error */
  internal: z.object({
    message: z.string(),
  }),

  /** 401 — Not authenticated */
  unauthorized: z.object({
    message: z.string(),
  }),

  /** 403 — Authenticated but not authorized */
  forbidden: z.object({
    message: z.string(),
  }),
};

// ---------------------------------------------------------------------------
// API Route Definitions
// ---------------------------------------------------------------------------

export const api = {
  // =========================================================================
  // USER MANAGEMENT
  // =========================================================================
  users: {
    /** GET /api/auth/user — Current authenticated user */
    me: {
      method: 'GET' as const,
      path: '/api/auth/user' as const,
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },

    /** GET /api/users — List all users (admin only) */
    list: {
      method: 'GET' as const,
      path: '/api/users' as const,
      responses: {
        200: z.array(z.custom<typeof users.$inferSelect>()),
        403: errorSchemas.forbidden,
      },
    },

    /** GET /api/users/:id — Get user with profile */
    get: {
      method: 'GET' as const,
      path: '/api/users/:id' as const,
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },

    /** PATCH /api/users/:id — Update user data */
    update: {
      method: 'PATCH' as const,
      path: '/api/users/:id' as const,
      input: z.object({
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        role: z.string().optional(),
        isActive: z.boolean().optional(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        403: errorSchemas.forbidden,
        404: errorSchemas.notFound,
      },
    },
  },

  // =========================================================================
  // USER PROFILES
  // =========================================================================
  profiles: {
    /** GET /api/profiles/:userId — Get user profile */
    get: {
      method: 'GET' as const,
      path: '/api/profiles/:userId' as const,
      responses: {
        200: z.custom<typeof userProfiles.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },

    /** PATCH /api/profiles/:userId — Update user profile */
    update: {
      method: 'PATCH' as const,
      path: '/api/profiles/:userId' as const,
      input: z.object({
        fullName: z.string().optional(),
        avatarUrl: z.string().optional(),
        preferences: z.record(z.any()).optional(),
      }),
      responses: {
        200: z.custom<typeof userProfiles.$inferSelect>(),
        403: errorSchemas.forbidden,
        404: errorSchemas.notFound,
      },
    },
  },

  // =========================================================================
  // COURSES — Course catalog management
  // =========================================================================
  courses: {
    /** POST /api/courses — Create a new course (admin/instructor only) */
    create: {
      method: 'POST' as const,
      path: '/api/courses' as const,
      input: z.object({
        title: z.string().min(1),
        description: z.string().optional(),
        category: z.string().min(1),
        difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
        metadata: z.record(z.any()).optional(),
      }),
      responses: {
        201: z.custom<typeof courses.$inferSelect>(),
        403: errorSchemas.forbidden,
      },
    },

    /** GET /api/courses — List all published courses */
    list: {
      method: 'GET' as const,
      path: '/api/courses' as const,
      responses: {
        200: z.array(z.custom<typeof courses.$inferSelect>()),
      },
    },

    /** GET /api/courses/:id — Get a single course with its lessons */
    get: {
      method: 'GET' as const,
      path: '/api/courses/:id' as const,
      responses: {
        200: z.custom<typeof courses.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },

    /** PATCH /api/courses/:id — Update course details */
    update: {
      method: 'PATCH' as const,
      path: '/api/courses/:id' as const,
      input: z.object({
        title: z.string().optional(),
        description: z.string().optional(),
        category: z.string().optional(),
        difficulty: z.enum(["beginner", "intermediate", "advanced"]).optional(),
        isPublished: z.boolean().optional(),
        metadata: z.record(z.any()).optional(),
      }),
      responses: {
        200: z.custom<typeof courses.$inferSelect>(),
        403: errorSchemas.forbidden,
        404: errorSchemas.notFound,
      },
    },
  },

  // =========================================================================
  // LESSONS — Lesson management within courses
  // =========================================================================
  lessons: {
    /** POST /api/courses/:courseId/lessons — Add a lesson to a course */
    create: {
      method: 'POST' as const,
      path: '/api/courses/:courseId/lessons' as const,
      input: z.object({
        title: z.string().min(1),
        content: z.string().optional(),
        type: z.enum(["text", "video", "coding", "quiz"]).default("text"),
        position: z.number().int().positive().optional(),
        starterCode: z.string().optional(),
        language: z.string().optional(),
        testCases: z.array(z.any()).optional(),
      }),
      responses: {
        201: z.custom<typeof lessons.$inferSelect>(),
        403: errorSchemas.forbidden,
      },
    },

    /** GET /api/courses/:courseId/lessons — List all lessons in a course */
    list: {
      method: 'GET' as const,
      path: '/api/courses/:courseId/lessons' as const,
      responses: {
        200: z.array(z.custom<typeof lessons.$inferSelect>()),
      },
    },

    /** GET /api/lessons/:id — Get a single lesson */
    get: {
      method: 'GET' as const,
      path: '/api/lessons/:id' as const,
      responses: {
        200: z.custom<typeof lessons.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },

  // =========================================================================
  // ENROLLMENTS — Student course enrollments
  // =========================================================================
  enrollments: {
    /** POST /api/enrollments — Enroll in a course */
    create: {
      method: 'POST' as const,
      path: '/api/enrollments' as const,
      input: z.object({
        courseId: z.string().min(1),
      }),
      responses: {
        201: z.custom<typeof enrollments.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },

    /** GET /api/enrollments — List current user's enrollments */
    list: {
      method: 'GET' as const,
      path: '/api/enrollments' as const,
      responses: {
        200: z.array(z.custom<typeof enrollments.$inferSelect>()),
      },
    },
  },

  // =========================================================================
  // SUBMISSIONS — Code submissions for coding lessons
  // Processed by the coding_sandbox and feedback_service
  // =========================================================================
  submissions: {
    /** POST /api/submissions — Submit code for a coding lesson */
    create: {
      method: 'POST' as const,
      path: '/api/submissions' as const,
      input: z.object({
        lessonId: z.string().min(1),
        code: z.string().min(1),
        language: z.string().min(1),
      }),
      responses: {
        201: z.custom<typeof submissions.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },

    /** GET /api/submissions/:id — Get a submission with its feedback */
    get: {
      method: 'GET' as const,
      path: '/api/submissions/:id' as const,
      responses: {
        200: z.custom<typeof submissions.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },

    /** GET /api/lessons/:lessonId/submissions — List submissions for a lesson */
    listByLesson: {
      method: 'GET' as const,
      path: '/api/lessons/:lessonId/submissions' as const,
      responses: {
        200: z.array(z.custom<typeof submissions.$inferSelect>()),
      },
    },
  },

  // =========================================================================
  // RECOMMENDATIONS — Personalized learning paths (Rust microservice)
  // Gateway proxies these requests to the recommendation_service
  // =========================================================================
  recommendations: {
    /** GET /api/recommendations — Get personalized course recommendations */
    get: {
      method: 'GET' as const,
      path: '/api/recommendations' as const,
      responses: {
        200: z.array(z.object({
          courseId: z.string(),
          title: z.string(),
          reason: z.string(),
          score: z.number(),
        })),
        503: errorSchemas.internal,
      },
    },
  },

  // =========================================================================
  // USER MANAGEMENT SERVICE — Registration/login with password (Rust service)
  // Gateway proxies these to the user_management microservice on port 3004
  // =========================================================================
  userManagement: {
    /** POST /api/um/register — Register with email/password */
    register: {
      method: 'POST' as const,
      path: '/api/um/register' as const,
      input: z.object({
        email: z.string().email(),
        password: z.string().min(8),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
      }),
      responses: {
        201: z.object({
          token: z.string(),
          user: z.custom<typeof users.$inferSelect>(),
        }),
        400: errorSchemas.validation,
        409: errorSchemas.validation,
      },
    },

    /** POST /api/um/login — Login with email/password */
    login: {
      method: 'POST' as const,
      path: '/api/um/login' as const,
      input: z.object({
        email: z.string().email(),
        password: z.string(),
      }),
      responses: {
        200: z.object({
          token: z.string(),
          user: z.custom<typeof users.$inferSelect>(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
  },

  // =========================================================================
  // FEEDBACK — AI-powered code review (feedback_service via Redis Pub/Sub)
  // =========================================================================
  feedback: {
    /** GET /api/submissions/:submissionId/feedback — Get feedback for a submission */
    get: {
      method: 'GET' as const,
      path: '/api/submissions/:submissionId/feedback' as const,
      responses: {
        200: z.array(z.custom<typeof feedback.$inferSelect>()),
        404: errorSchemas.notFound,
      },
    },
  },
};

/**
 * Builds a URL by replacing :param placeholders with actual values.
 *
 * @example
 *   buildUrl('/api/courses/:id', { id: '42' })
 *   // => '/api/courses/42'
 */
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
