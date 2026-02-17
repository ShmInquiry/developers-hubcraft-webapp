/**
 * server/index.ts — Application Entry Point
 *
 * This is the main entry point for the NexusAdmin backend server.
 * It initializes Express, sets up middleware, registers all routes,
 * and starts the HTTP server on the configured port.
 *
 * Middleware pipeline (in order):
 *   1. JSON body parser (with raw body capture for webhooks)
 *   2. URL-encoded body parser
 *   3. Request logging (API calls only)
 *   4. Application routes (auth + API)
 *   5. Global error handler
 *   6. Static file serving (production) or Vite dev server (development)
 *
 * Port: Uses the PORT environment variable, defaults to 5000.
 * The server binds to 0.0.0.0 to be accessible from outside the container.
 */

import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";

const app = express();
const httpServer = createServer(app);

// Extend the IncomingMessage type to include rawBody (used for webhook verification)
declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// --- Body Parsing Middleware ---
// Parse JSON bodies and capture the raw buffer (needed for webhook signature verification)
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// Parse URL-encoded form bodies
app.use(express.urlencoded({ extended: false }));

/**
 * Utility function for formatted console logging.
 * Outputs timestamps with source labels for easy debugging.
 *
 * @param message — The message to log
 * @param source — The component name (default: "express")
 */
export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

// --- Request Logging Middleware ---
// Logs all API requests with method, path, status code, duration, and response body
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  // Intercept res.json() to capture the response body for logging
  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  // Log after the response is sent
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

// --- Server Startup ---
(async () => {
  // Register all API routes and auth middleware
  await registerRoutes(httpServer, app);

  // Global error handler — catches any unhandled errors in route handlers
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // In production, serve the pre-built static files from dist/public
  // In development, use Vite's dev server with Hot Module Replacement (HMR)
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // Start the server — binds to 0.0.0.0 so it's accessible from outside
  // Port 5000 is the only non-firewalled port on Replit
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
