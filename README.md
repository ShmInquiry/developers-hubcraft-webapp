# NexusAdmin - Learning Management Platform

A full-stack learning management platform built with a microservices architecture. Features course management, interactive lessons with rich markdown content, progress tracking, AI-powered code feedback, and personalized recommendations.

## Screenshots

### Dashboard
![Dashboard](docs/screenshots/dashboard.png)
The main dashboard shows enrollment stats, active courses with progress tracking, and personalized course recommendations with match scores.

### Course Catalog
![Course Catalog](docs/screenshots/courses-catalog.png)
Browse all available courses with search, category, and difficulty filters. Each card shows the category badge, difficulty level, and a quick enroll button.

### Course Detail
![Course Detail](docs/screenshots/course-detail.png)
Drill into any course to see its full description, lesson list with type badges (Reading, Lab, Quiz), and enrollment/progress controls.

### Expandable Lessons
![Lesson Expanded](docs/screenshots/lesson-expanded.png)
Click any lesson to expand it inline. Content renders as rich markdown with headings, bold text, code blocks, tables, and exercises.

### Dark Mode
![Dark Mode](docs/screenshots/dark-mode.png)
Full dark mode support with a nebula-inspired deep plum palette. Code blocks use a dark purple background with light text for readability.

## Architecture

```
client/               React SPA (Vite + TypeScript)
server/               Express API Gateway (Clean Architecture)
shared/               Shared schema, routes, models
services/
  user_management/    Rust (Axum) - registration, login, profiles, RBAC
  recommendation/     Rust (Axum) - personalized course recommendations
  coding_sandbox/     Rust (Axum) - isolated code execution
  feedback_service/   Node.js - AI code review via Redis Pub/Sub
```

### Service Overview

| Service | Language | Port | Purpose |
|---|---|---|---|
| Express Gateway | Node.js/TS | 5000 | API gateway, auth, CRUD |
| User Management | Rust (Axum) | 3004 | Registration, login, profiles |
| Recommendation | Rust (Axum) | 3001 | Course recommendations |
| Coding Sandbox | Rust (Axum) | 3002 | Code execution |
| Feedback | Node.js/TS | 3003 | AI code review |
| PostgreSQL | - | 5432 | Primary database |
| Redis | - | 6379 | Pub/Sub message broker |

### Backend Pattern

The backend follows layered Clean Architecture:

```
Handler (HTTP) -> Service (Business Logic) -> Repository (Database) -> Drizzle ORM
```

- Handlers parse HTTP requests and return responses
- Services contain business logic and authorization
- Repositories handle all database operations
- DTOs are separate from database models

## Tech Stack

**Frontend:** React, TypeScript, Vite, TanStack Query, Wouter, shadcn/ui, Tailwind CSS, Framer Motion, React Hook Form, ReactMarkdown

**Backend:** Express, Passport.js (Replit Auth OIDC), Drizzle ORM, PostgreSQL, Redis (ioredis), Zod

**Microservices:** Rust (Axum, Tokio, SQLx, Argon2id), Node.js

## Features

- **Authentication** - Replit Auth via OpenID Connect with server-side sessions
- **Course Catalog** - Browse, search, and filter courses by category and difficulty
- **Enrollment & Progress** - Enroll in courses, track lesson completion with progress bars
- **Rich Lessons** - Expandable inline viewer with markdown rendering (code blocks, tables, exercises)
- **Code Submissions** - Submit code for execution in an isolated sandbox
- **AI Feedback** - Automated code review via Redis Pub/Sub pipeline
- **Recommendations** - Personalized course suggestions with match scores
- **Admin Panel** - User management and role-based access control
- **Dark Mode** - Nebula-inspired deep plum and warm cream color scheme
- **Responsive Design** - Collapsible sidebar with mobile support

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL database
- Redis (optional - async features disabled without it)

### Environment Variables

```bash
DATABASE_URL=          # PostgreSQL connection string
SESSION_SECRET=        # Express session secret
ISSUER_URL=            # OpenID Connect issuer (defaults to https://replit.com/oidc)
REDIS_URL=             # Redis connection (optional, defaults to redis://localhost:6379)
```

### Install & Run

```bash
npm install
npm run db:push        # Push schema to database
npm run dev            # Start development server on port 5000
```

### Seed Demo Data

```bash
npx tsx scripts/seed_demo.ts
```

This seeds 4 courses with 23 lessons containing rich educational content across Cloud Security, Applied AI, Rust Mastery, and Frontend Patterns.

## API Endpoints

```bash
# Health
GET  /api/health

# Courses
GET  /api/courses
POST /api/courses
GET  /api/courses/:id
GET  /api/courses/:id/progress

# Lessons
GET  /api/courses/:courseId/lessons
POST /api/lessons/:lessonId/complete

# Enrollments
GET  /api/enrollments
POST /api/enrollments

# Submissions & Feedback
POST /api/submissions
GET  /api/submissions/:id/feedback

# Recommendations
GET  /api/recommendations

# User Management (proxied to Rust service)
POST /api/um/register
POST /api/um/login
```

## License

MIT
