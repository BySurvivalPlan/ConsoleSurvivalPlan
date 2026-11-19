import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import cors from "cors";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { startPendingOrderReminderJob } from "./pending-order-reminders";
import { storage } from "./storage";

const app = express();

// Trust proxy for proper session handling behind reverse proxies
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// In production, if no CLIENT_ORIGIN is set, allow all origins (not recommended for security)
const corsOrigin =
  allowedOrigins.length > 0
    ? allowedOrigins
    : process.env.NODE_ENV === "production"
    ? true
    : true;

console.log(`[CORS] Allowed origins: ${JSON.stringify(corsOrigin)}`);
console.log(`[CORS] Environment: ${process.env.NODE_ENV}`);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 3000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "3000", 10);
  server.listen(
    {
      port,
      host: process.env.NODE_ENV === "production" ? "0.0.0.0" : "localhost",
      reusePort: process.env.NODE_ENV === "production",
    },
    () => {
      log(`serving on port ${port}`);
      startPendingOrderReminderJob();
      // Fill missing customer names (old customers saved with first/last name only)
      storage
        .backfillCustomerNames()
        .then((count) => {
          if (count > 0) log(`backfilled names for ${count} customer(s)`);
        })
        .catch((error) => console.error("Customer name backfill failed:", error));
    }
  );
})();
