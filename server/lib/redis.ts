/**
 * server/lib/redis.ts — Redis Client & Pub/Sub Abstraction
 *
 * Provides a Redis client for publishing events between microservices.
 * The Express gateway publishes submission events; the coding_sandbox
 * and feedback_service subscribe to process them.
 *
 * Redis channels:
 *   - submission:execute — New code submission ready for sandbox execution
 *   - submission:review  — Submission ready for AI code review
 *   - submission:result  — Execution result from coding_sandbox
 *   - feedback:created   — New feedback created by feedback_service
 *
 * If Redis is unavailable, operations fail gracefully with logged warnings.
 * This allows the app to run without Redis (just without async processing).
 */

import Redis from "ioredis";

/** Redis Pub/Sub channel names */
export const CHANNELS = {
  SUBMISSION_EXECUTE: "submission:execute",
  SUBMISSION_REVIEW: "submission:review",
  SUBMISSION_RESULT: "submission:result",
  FEEDBACK_CREATED: "feedback:created",
} as const;

/**
 * RedisClient — Wrapper around ioredis with typed publish methods.
 *
 * Handles connection management and provides domain-specific
 * publish methods for inter-service communication.
 */
class RedisClientWrapper {
  private publisher: Redis | null = null;
  private subscriber: Redis | null = null;
  private connected = false;

  /**
   * Initialize the Redis connection.
   * Call this at server startup. If Redis is unavailable,
   * the app will still work — just without async processing.
   */
  async connect(): Promise<void> {
    const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

    try {
      this.publisher = new Redis(redisUrl, {
        maxRetriesPerRequest: 3,
        retryStrategy(times) {
          if (times > 3) return null;
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });
      this.publisher.on("error", () => {});

      this.subscriber = new Redis(redisUrl, {
        maxRetriesPerRequest: 3,
        retryStrategy(times) {
          if (times > 3) return null;
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });
      this.subscriber.on("error", () => {});

      await this.publisher.connect();
      await this.subscriber.connect();
      this.connected = true;
      console.log("[redis] Connected to Redis");
    } catch (err) {
      console.warn("[redis] Redis unavailable — async processing disabled:", (err as Error).message);
      this.publisher = null;
      this.subscriber = null;
      this.connected = false;
    }
  }

  /** Check if Redis is connected and available */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Publish a code submission for async processing.
   * The coding_sandbox listens on SUBMISSION_EXECUTE
   * and the feedback_service listens on SUBMISSION_REVIEW.
   */
  async publishSubmission(submissionId: string, code: string, language: string): Promise<void> {
    if (!this.publisher || !this.connected) {
      console.warn("[redis] Cannot publish — Redis not connected");
      return;
    }

    const payload = JSON.stringify({ submissionId, code, language, timestamp: Date.now() });

    try {
      await this.publisher.publish(CHANNELS.SUBMISSION_EXECUTE, payload);
      await this.publisher.publish(CHANNELS.SUBMISSION_REVIEW, payload);
    } catch (err) {
      console.error("[redis] Publish error:", (err as Error).message);
    }
  }

  /**
   * Subscribe to a channel and handle incoming messages.
   * Used by the feedback_service to listen for events.
   */
  async subscribe(channel: string, handler: (message: string) => void): Promise<void> {
    if (!this.subscriber || !this.connected) {
      console.warn("[redis] Cannot subscribe — Redis not connected");
      return;
    }

    await this.subscriber.subscribe(channel);
    this.subscriber.on("message", (ch, message) => {
      if (ch === channel) handler(message);
    });
  }

  /** Gracefully close Redis connections */
  async disconnect(): Promise<void> {
    if (this.publisher) await this.publisher.quit();
    if (this.subscriber) await this.subscriber.quit();
    this.connected = false;
  }
}

/** Singleton Redis client — import this across the application */
export const redisClient = new RedisClientWrapper();
