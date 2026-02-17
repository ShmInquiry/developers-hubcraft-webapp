# NexusAdmin - Learning Platform with Microservices

## Overview

NexusAdmin is a full-stack learning management platform with user management, course catalog, code submissions, and AI-powered feedback. It uses a microservices architecture with an Express API gateway, Rust recommendation engine, Rust coding sandbox, and Node.js feedback service. All services communicate via Redis Pub/Sub and share a PostgreSQL database. Authentication is via Replit Auth (OpenID Connect).

## User Preferences

Preferred communication style: Simple, everyday language.
Architecture: Layered Clean Architecture (Handler → Service → Repository → Database).
All code must be documented with comments explaining purpose and behavior.

## System Architecture

### Monorepo Structure
```
├── client/          — React SPA (frontend)
├── server/          — Express API Gateway (Clean Architecture)
├── shared/          — Shared schema, routes, models
├── services/
│   ├── user_management/         — Rust (Axum) user registration/login/profiles
│   ├── recommendation_service/  — Rust (Axum) recommendation engine
│   ├── coding_sandbox/          — Rust (Axum) code execution sandbox
│   └── feedback_service/        — Node.js AI code review via Redis
├── docker-compose.yml           — Full stack orchestration
├── Dockerfile                   — Express gateway container
└── .env.example                 — Required environment variables
```

### Microservices Overview

| Service | Language | Port | Purpose |
|---------|----------|------|---------|
| Express Gateway | Node.js/TS | 5000 | API gateway, auth, CRUD |
| User Management | Rust (Axum) | 3004 | Registration, login, profiles, RBAC |
| Recommendation | Rust (Axum) | 3001 | Personalized course recommendations |
| Coding Sandbox | Rust (Axum) | 3002 | Isolated code execution |
| Feedback | Node.js/TS | 3003 | AI code review via Redis Pub/Sub |
| PostgreSQL | - | 5432 | Primary database |
| Redis | - | 6379 | Pub/Sub message broker |

### Backend Clean Architecture (`server/`)

The backend follows a **Layered Clean Architecture** pattern:

```
Handler (HTTP) → Service (Business Logic) → Repository (Database) → Drizzle ORM
```

**Rules:**
- Handlers know HTTP only (request/response parsing, status codes)
- Services contain business logic (authorization, validation rules)
- Repositories contain SQL/DB operations only
- No direct DB calls in handlers
- DTOs are separate from DB models

**Layer locations:**
- `server/handlers/` — HTTP request handlers (user.handler.ts, profile.handler.ts, learning.handler.ts)
- `server/service/` — Business logic layer (user.service.ts, learning.service.ts)
- `server/repository/` — Database access layer (user.repository.ts, learning.repository.ts)
- `server/dto/` — Data Transfer Objects (user.dto.ts)
- `server/lib/redis.ts` — Redis client for inter-service Pub/Sub
- `server/routes.ts` — Thin route registration, delegates to handlers

### Frontend (`client/`)
- **Framework**: React with TypeScript
- **Routing**: Wouter (lightweight client-side router)
- **State/Data Fetching**: TanStack React Query for server state management
- **UI Components**: shadcn/ui (new-york style) built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Animations**: Framer Motion for transitions and entry animations
- **Forms**: React Hook Form with Zod validation via `@hookform/resolvers`
- **Fonts**: Inter (body) and Outfit (display) via Google Fonts
- **Build**: Vite with React plugin, outputs to `dist/public`
- **Path aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Database
- **Database**: PostgreSQL (required — `DATABASE_URL` environment variable must be set)
- **ORM**: Drizzle ORM with `drizzle-zod` for schema-to-validation integration
- **Schema Location**: `shared/schema.ts` is the primary schema file
- **Migrations**: Managed via `drizzle-kit push` (schema push approach, not migration files)
- **Key Tables**:
  - `users` — Core user table with id, email, name, role, profile image, active status
  - `user_profiles` — Extended profile data (full name, avatar, JSON preferences)
  - `courses` — Course catalog (title, description, category, difficulty, metadata)
  - `lessons` — Lessons within courses (text, video, coding, quiz types)
  - `enrollments` — Student course enrollments with progress tracking
  - `progress` — Per-lesson completion and score tracking
  - `submissions` — Code submissions for coding lessons
  - `feedback` — AI-generated code review feedback
  - `refresh_tokens` — Token storage with hash and expiry
  - `sessions` — Replit Auth session persistence

### Authentication & Authorization
- **Auth Provider**: Replit Auth via OpenID Connect
- **Login Flow**: Redirect to `/api/login`, callback handled by Passport OIDC strategy
- **Session**: Server-side sessions stored in PostgreSQL, 1-week TTL, httpOnly secure cookies
- **User Roles**: `role` field on users table (values: `user`, `admin`, `student`)
- **Admin Promotion**: Script at `scripts/make_admin.ts` promotes users by email
- **Route Protection**: `isAuthenticated` middleware on server; authorization logic in service layer

### Inter-Service Communication
- **Redis Pub/Sub** channels:
  - `submission:execute` — Triggers code execution in coding_sandbox
  - `submission:review` — Triggers AI review in feedback_service
  - `submission:result` — Execution results from coding_sandbox
  - `feedback:created` — Notification when AI feedback is ready
- **Gateway Proxy**: Express gateway proxies `/api/recommendations` to Rust service
- **Graceful Degradation**: App works without Redis (async processing disabled)

### Deployment
- **docker-compose.yml**: Full microservices stack (app, db, redis, 3 services)
- **Dockerfile**: Multi-stage build for Express gateway
- **Service Dockerfiles**: Each service has its own Dockerfile in `services/*/Dockerfile`
- **Dev**: `npm run dev` — runs tsx with Vite dev server middleware (HMR enabled)
- **Build**: `npm run build` — Vite builds client, esbuild bundles server
- **Production**: `npm start` — bundled Node server serves static files

### Shared Code (`shared/`)
- `shared/schema.ts` — Drizzle table definitions and Zod insert schemas
- `shared/routes.ts` — API route paths, Zod input/output schemas, `buildUrl` helper
- `shared/models/auth.ts` — User and session table definitions for auth module

### Environment Variables Required
- `DATABASE_URL` — PostgreSQL connection string
- `SESSION_SECRET` — Secret for express-session
- `ISSUER_URL` — OpenID Connect issuer (defaults to `https://replit.com/oidc`)
- `REDIS_URL` — Redis connection string (optional, defaults to `redis://localhost:6379`)
- `RECOMMENDATION_SERVICE_URL` — Rust recommendation service URL
- `CODING_SANDBOX_URL` — Rust coding sandbox service URL
- `USER_MANAGEMENT_URL` — Rust user management service URL
- `JWT_SECRET` — Secret for service-to-service JWT signing

### API Endpoints (curl-testable)

```bash
# Health check
curl http://localhost:5000/api/health

# Courses (requires auth)
curl -b cookies.txt http://localhost:5000/api/courses
curl -X POST -H "Content-Type: application/json" -b cookies.txt \
  -d '{"title":"Intro to Python","category":"programming","difficulty":"beginner"}' \
  http://localhost:5000/api/courses

# Lessons
curl -b cookies.txt http://localhost:5000/api/courses/:courseId/lessons

# Enrollments
curl -X POST -H "Content-Type: application/json" -b cookies.txt \
  -d '{"courseId":"..."}' http://localhost:5000/api/enrollments

# Code Submissions
curl -X POST -H "Content-Type: application/json" -b cookies.txt \
  -d '{"lessonId":"...","code":"print(42)","language":"python"}' \
  http://localhost:5000/api/submissions

# User Management (proxied to Rust service — returns 503 if service is down)
curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}' \
  http://localhost:5000/api/um/register

curl -X POST -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}' \
  http://localhost:5000/api/um/login

# Recommendations
curl -b cookies.txt http://localhost:5000/api/recommendations

# Feedback
curl -b cookies.txt http://localhost:5000/api/submissions/:submissionId/feedback
```

## External Dependencies

### Database
- **PostgreSQL** — Primary data store shared by all services

### Message Broker
- **Redis** — Pub/Sub for async inter-service communication (optional)

### Authentication
- **Replit Auth (OIDC)** — OpenID Connect via `openid-client` and Passport.js
- **connect-pg-simple** — PostgreSQL session store

### Key NPM Packages
- `drizzle-orm` + `drizzle-kit` — Database ORM and schema management
- `express` + `express-session` — HTTP server and session middleware
- `passport` + `openid-client` — Authentication
- `ioredis` — Redis client for Pub/Sub
- `@tanstack/react-query` — Client-side server state
- `zod` + `drizzle-zod` — Schema validation
- `framer-motion` — Animation library
- `wouter` — Client-side routing
- `react-hook-form` — Form handling

## Recent Changes
- 2026-02-17: Added expandable lesson content viewer — click any lesson to read markdown-rendered content inline (ReactMarkdown + remark-gfm + @tailwindcss/typography prose styling)
- 2026-02-17: Seeded 23 rich lessons across 4 courses with detailed markdown content (code examples, tables, exercises, quizzes with answers)
- 2026-02-17: Added course detail page (/courses/:courseId) with lesson list, progress tracking, and confetti on completion
- 2026-02-17: Added lesson completion endpoint (POST /api/lessons/:lessonId/complete) with progress recalculation
- 2026-02-17: Added course progress endpoint (GET /api/courses/:courseId/progress)
- 2026-02-17: Added useLessons, useProgress, useCompleteLesson hooks for lesson tracking
- 2026-02-17: Dashboard enrollment cards now link to course detail page
- 2026-02-17: Course catalog cards link to detail, enrolled courses show "Continue" button
- 2026-02-17: Enriched Recommendation type with icon, difficulty, category, estimatedHours, tags
- 2026-02-17: Seeded demo enrollments for real user (leon) with progress data
- 2026-02-16: Expanded schema with learning platform tables (courses, lessons, enrollments, progress, submissions, feedback)
- 2026-02-16: Built full CRUD layer with Clean Architecture (handlers, services, repositories)
- 2026-02-16: Scaffolded Rust recommendation_service (Axum, PostgreSQL)
- 2026-02-16: Scaffolded Rust coding_sandbox (Axum, subprocess execution)
- 2026-02-16: Built Node.js feedback_service (Redis Pub/Sub, rule-based code analysis)
- 2026-02-16: Added Redis client with graceful degradation
- 2026-02-16: Docker Compose with full microservices orchestration
- 2026-02-16: All code documented with comprehensive comments
- 2026-02-16: Built Rust user_management service (Axum, Argon2id, JWT, Clean Architecture)
- 2026-02-16: Added gateway proxy routes for user management (/api/um/register, /api/um/login)
