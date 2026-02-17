/**
 * server/db.ts — Database Connection
 *
 * Establishes a connection pool to PostgreSQL using the DATABASE_URL
 * environment variable, and initializes Drizzle ORM with the shared schema.
 *
 * Exports:
 *   - pool: Raw pg Pool instance (used by connect-pg-simple for sessions)
 *   - db: Drizzle ORM instance (used by all repositories for queries)
 *
 * The DATABASE_URL is required and must point to a valid PostgreSQL database.
 * On Replit, this is automatically provisioned when you add a PostgreSQL database.
 */

import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

// Fail fast if the database URL is missing — this prevents silent failures
if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

/** Raw PostgreSQL connection pool — shared across the application */
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/** Drizzle ORM instance — use this for all database queries in repositories */
export const db = drizzle(pool, { schema });
