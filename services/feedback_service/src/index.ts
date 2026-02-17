/**
 * Feedback Service — Real-time AI Code Review
 *
 * A standalone Node.js microservice that subscribes to Redis Pub/Sub
 * events for new code submissions, generates AI-powered code review
 * feedback, and stores the results in PostgreSQL.
 *
 * ## How it works
 * 1. Subscribes to the "submission:review" Redis channel
 * 2. When a new submission arrives, analyzes the code
 * 3. Generates structured feedback (suggestions, rating, review text)
 * 4. Stores feedback in the `feedback` table
 * 5. Publishes a "feedback:created" event so the gateway can notify the user
 *
 * ## Architecture
 * - Runs on port 3003 (configurable via PORT)
 * - Connects to same PostgreSQL database as the gateway
 * - Subscribes to Redis for event-driven processing
 *
 * ## Environment Variables
 * - DATABASE_URL — PostgreSQL connection string (required)
 * - REDIS_URL — Redis connection string (default: redis://localhost:6379)
 * - PORT — HTTP health check port (default: 3003)
 * - LLM_API_KEY — API key for the LLM provider (optional, uses rule-based fallback)
 */

import express from "express";
import Redis from "ioredis";
import pg from "pg";

const { Pool } = pg;

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const PORT = parseInt(process.env.PORT || "3003", 10);
const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("[feedback] DATABASE_URL is required");
  process.exit(1);
}

// Redis channel names (must match server/lib/redis.ts)
const CHANNELS = {
  SUBMISSION_REVIEW: "submission:review",
  FEEDBACK_CREATED: "feedback:created",
};

// ---------------------------------------------------------------------------
// Database Connection
// ---------------------------------------------------------------------------

const pool = new Pool({ connectionString: DATABASE_URL });

/**
 * Store generated feedback in the database.
 */
async function saveFeedback(
  submissionId: string,
  content: string,
  rating: number,
  suggestions: any[]
): Promise<string> {
  const result = await pool.query(
    `INSERT INTO feedback (id, submission_id, reviewer_type, content, rating, suggestions, created_at)
     VALUES (gen_random_uuid(), $1, 'ai', $2, $3, $4, NOW())
     RETURNING id`,
    [submissionId, content, rating, JSON.stringify(suggestions)]
  );
  return result.rows[0].id;
}

/**
 * Fetch submission details from the database.
 */
async function getSubmission(submissionId: string): Promise<any> {
  const result = await pool.query(
    "SELECT id, code, language, status FROM submissions WHERE id = $1",
    [submissionId]
  );
  return result.rows[0];
}

// ---------------------------------------------------------------------------
// Code Analysis Engine
// ---------------------------------------------------------------------------

/**
 * Analyze submitted code and generate structured feedback.
 *
 * This is a rule-based analyzer that checks for common patterns.
 * In production, this would call an LLM API (OpenAI, Anthropic, etc.)
 * for more sophisticated code review.
 *
 * @param code — The submitted source code
 * @param language — Programming language
 * @returns Structured feedback with content, rating, and suggestions
 */
function analyzeCode(
  code: string,
  language: string
): { content: string; rating: number; suggestions: any[] } {
  const suggestions: any[] = [];
  let rating = 3;
  const lines = code.split("\n");

  // --- Common Code Quality Checks ---

  // Check code length (too short might be incomplete)
  if (lines.length < 3) {
    suggestions.push({
      type: "warning",
      message: "Your code is very short. Make sure it fully addresses the problem.",
      line: null,
    });
    rating = Math.max(1, rating - 1);
  }

  // Check for console.log / print debugging statements
  const debugPatterns: Record<string, RegExp> = {
    javascript: /console\.log\(/,
    python: /print\(/,
  };
  const debugPattern = debugPatterns[language];
  if (debugPattern) {
    lines.forEach((line, idx) => {
      if (debugPattern.test(line)) {
        suggestions.push({
          type: "info",
          message: `Consider removing debug output on line ${idx + 1} before submitting.`,
          line: idx + 1,
        });
      }
    });
  }

  // Check for error handling
  const errorHandlingPatterns: Record<string, RegExp> = {
    javascript: /try\s*\{|\.catch\(|catch\s*\(/,
    python: /try:|except\s/,
  };
  const errorPattern = errorHandlingPatterns[language];
  if (errorPattern && !errorPattern.test(code)) {
    suggestions.push({
      type: "suggestion",
      message: "Consider adding error handling to make your code more robust.",
      line: null,
    });
  }

  // Check for comments/documentation
  const commentPatterns: Record<string, RegExp> = {
    javascript: /\/\/|\/\*|\*\//,
    python: /#|"""|'''/,
  };
  const commentPattern = commentPatterns[language];
  if (commentPattern && !commentPattern.test(code)) {
    suggestions.push({
      type: "suggestion",
      message: "Adding comments would make your code easier to understand.",
      line: null,
    });
  }

  // Check for long lines
  lines.forEach((line, idx) => {
    if (line.length > 100) {
      suggestions.push({
        type: "style",
        message: `Line ${idx + 1} is ${line.length} characters long. Consider breaking it up for readability.`,
        line: idx + 1,
      });
    }
  });

  // Adjust rating based on findings
  if (suggestions.length === 0) {
    rating = 5;
  } else if (suggestions.length <= 2) {
    rating = 4;
  } else if (suggestions.length <= 4) {
    rating = 3;
  } else {
    rating = 2;
  }

  // Build feedback content
  const summaryParts: string[] = [];
  if (rating >= 4) {
    summaryParts.push("Good work! Your code is well-structured.");
  } else if (rating === 3) {
    summaryParts.push("Your code works but could use some improvements.");
  } else {
    summaryParts.push("There are several areas where your code could be improved.");
  }

  if (suggestions.length > 0) {
    summaryParts.push(`\n\n**${suggestions.length} suggestion(s):**`);
    suggestions.forEach((s, i) => {
      const lineRef = s.line ? ` (line ${s.line})` : "";
      summaryParts.push(`${i + 1}. ${s.message}${lineRef}`);
    });
  }

  return {
    content: summaryParts.join("\n"),
    rating,
    suggestions,
  };
}

// ---------------------------------------------------------------------------
// Redis Subscriber — Listens for new submissions
// ---------------------------------------------------------------------------

async function startRedisSubscriber(): Promise<void> {
  try {
    const subscriber = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 500, 3000);
      },
      lazyConnect: true,
    });

    const publisher = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 500, 3000);
      },
      lazyConnect: true,
    });

    await subscriber.connect();
    await publisher.connect();

    console.log("[feedback] Connected to Redis");

    // Subscribe to the submission review channel
    await subscriber.subscribe(CHANNELS.SUBMISSION_REVIEW);
    console.log(`[feedback] Subscribed to ${CHANNELS.SUBMISSION_REVIEW}`);

    subscriber.on("message", async (channel, message) => {
      if (channel !== CHANNELS.SUBMISSION_REVIEW) return;

      try {
        const { submissionId, code, language } = JSON.parse(message);
        console.log(`[feedback] Processing submission ${submissionId}`);

        // Analyze the code
        const { content, rating, suggestions } = analyzeCode(code, language);

        // Save feedback to database
        const feedbackId = await saveFeedback(submissionId, content, rating, suggestions);
        console.log(`[feedback] Created feedback ${feedbackId} for submission ${submissionId}`);

        // Notify the gateway that feedback is ready
        await publisher.publish(
          CHANNELS.FEEDBACK_CREATED,
          JSON.stringify({ submissionId, feedbackId, rating })
        );
      } catch (err) {
        console.error("[feedback] Error processing submission:", err);
      }
    });
  } catch (err) {
    console.warn("[feedback] Redis unavailable — running without subscription:", (err as Error).message);
  }
}

// ---------------------------------------------------------------------------
// Health Check HTTP Server
// ---------------------------------------------------------------------------

const app = express();

/** GET /health — Service health check */
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "feedback_service",
    timestamp: new Date().toISOString(),
  });
});

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[feedback] Health check server on port ${PORT}`);
});

startRedisSubscriber();
