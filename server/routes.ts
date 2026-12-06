import express, { type Express } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool as PgPool } from "pg";
import { storage } from "./storage";
import { testDatabaseConnection } from "./db";
import {
  insertUserSchema,
  insertOrderSchema,
  insertSubOrderSchema,
  insertReportSchema,
  insertFormSchema,
  insertQuestionSchema,
  insertSectionSchema,
  insertServiceSchema,
  insertCustomerSchema,
  insertCustomerOrderSchema,
  type User,
} from "@shared/schema";
import { z } from "zod";
import { fromZodError } from "zod-validation-error";
import bcrypt from "bcryptjs";
import { describeLoginBody, logLoginStage, parseLoginBody } from "./auth-login";
import { ObjectStorageService } from "./objectStorage";
import {
  createFormImageUpload,
  publicPathForUploadToken,
  readFormResponseObject,
  saveFormImage,
  seaweedFilerUrl,
  tokenFromUploadUrl,
} from "./seaweed";
import { otpService } from "./otp-service";
import { notificationService } from "./notification-service";
import { runPendingOrderReminders } from "./pending-order-reminders";
import { smsService } from "./sms-service";
import { generateOrderReportPdf } from "./report-pdf";
import {
  buildOrderPdfData,
  isFormResponseImagePath,
  MAX_IMAGES_PER_QUESTION,
  parseAnswerImages,
  parseAnswerNotes,
} from "./report-data";
import { formatReportNumber } from "./report-number";
import jwt from "jsonwebtoken";
import {
  buildReportLink,
  verifyReportLinkToken,
  renderReportLinkPage,
  renderReportLinkError,
} from "./report-link";
import fs from "fs";
import path from "path";

// Validation schemas
const updateNotificationTokenSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
  notificationToken: z.string().min(1, "Notification token is required"),
});

const sendNotificationSchema = z.object({
  userIds: z.array(z.string()).min(1, "يجب تحديد مستخدم واحد على الأقل"),
  title: z.string().min(1, "العنوان مطلوب"),
  body: z.string().min(1, "محتوى الإشعار مطلوب"),
  data: z.record(z.string()).optional(),
});

function sanitizeSubmitNotes(notes: unknown): Record<string, string> | null {
  if (notes === undefined || notes === null) return {};
  if (typeof notes !== "object" || Array.isArray(notes)) return null;
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(notes as Record<string, unknown>)) {
    if (typeof value === "string" && value.trim()) {
      cleaned[key] = value.trim();
    }
  }
  return cleaned;
}

function sanitizeSubmitImages(
  images: unknown,
  normalize: (raw: string) => string,
): Record<string, string[]> | null {
  if (images === undefined || images === null) return {};
  if (typeof images !== "object" || Array.isArray(images)) return null;
  const cleaned: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(images as Record<string, unknown>)) {
    const list = typeof value === "string" ? [value] : Array.isArray(value) ? value : null;
    if (!list) continue;
    const paths: string[] = [];
    for (const item of list) {
      if (paths.length >= MAX_IMAGES_PER_QUESTION) break;
      if (typeof item !== "string" || !item.trim()) continue;
      let path = item.trim();
      if (path.startsWith("https://storage.googleapis.com/")) {
        try {
          path = normalize(path.split("?")[0]);
        } catch {
          continue;
        }
      }
      if (!isFormResponseImagePath(path) || paths.includes(path)) continue;
      paths.push(path);
    }
    if (paths.length > 0) cleaned[key] = paths;
  }
  return cleaned;
}

async function assertAssignedTechnician(orderId: string, technicianId: unknown): Promise<
  | { ok: true }
  | { ok: false; status: number; error: string }
> {
  if (!technicianId || typeof technicianId !== "string") {
    return { ok: false, status: 400, error: "Technician ID is required" };
  }
  const order = await storage.getCustomerOrder(orderId);
  if (!order) {
    return { ok: false, status: 404, error: "Order not found" };
  }
  if (order.technicianId !== technicianId) {
    return { ok: false, status: 403, error: "This order is not assigned to you" };
  }
  const technician = await storage.getUser(technicianId);
  if (!technician || technician.role !== "technician") {
    return { ok: false, status: 403, error: "Invalid technician" };
  }
  return { ok: true };
}

// Extend Express session type
declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}

function isAdminOrManager(user: { role: string } | undefined | null): boolean {
  return user?.role === "admin" || user?.role === "manager";
}

// Middleware to check if user is authenticated
function requireAuth(req: any, res: any, next: any) {
  // Debug: Check if session exists at all
  if (!req.session) {
    console.log(`[AUTH] ❌ No session object found`);
    return res.status(401).json({ error: "No session" });
  }

  if (!req.session.userId) {
    console.log(`[AUTH] ❌ Unauthorized access attempt - no userId in session`);
    return res.status(401).json({ error: "Unauthorized" });
  }

  console.log(`[AUTH] ✅ Authorized user: ${req.session.userId}`);
  next();
}

const PgSessionStore = connectPgSimple(session);

export async function registerRoutes(app: Express): Promise<Server> {
  // Configure session middleware with persistent store in production
  const isProduction = process.env.NODE_ENV === "production";
  const explicitSecure =
    typeof process.env.SESSION_COOKIE_SECURE === "string"
      ? process.env.SESSION_COOKIE_SECURE === "true"
      : undefined;
  const secureCookie = explicitSecure ?? isProduction;
  const sameSiteEnv = process.env.SESSION_COOKIE_SAMESITE?.toLowerCase();
  const sameSiteCookie =
    (sameSiteEnv as session.CookieOptions["sameSite"]) ||
    (isProduction ? "none" : false); // false allows cookies on localhost

  // Determine cookie security settings
  const cookieOptions: session.CookieOptions = {
    // Secure cookies only in production (HTTPS), lax for development (HTTP)
    secure: isProduction,
    httpOnly: true,
    sameSite: isProduction ? "none" : "lax",
    domain: process.env.SESSION_COOKIE_DOMAIN || undefined,
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
  };

  const sessionOptions: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "development-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: cookieOptions,
  };

  // Always use database session store if DATABASE_URL is available
  if (process.env.DATABASE_URL) {
    try {
      const pool = new PgPool({
        connectionString: process.env.DATABASE_URL,
        ssl:
          process.env.DATABASE_SSL === "true"
            ? { rejectUnauthorized: false }
            : undefined,
      });

      sessionOptions.store = new PgSessionStore({
        pool: pool,
        tableName: "user_sessions",
        createTableIfMissing: true,
        // Ensure proper serialization/deserialization
        serialize: JSON.stringify,
        unserialize: JSON.parse,
      });

      console.log(
        "[session] PostgreSQL session store initialized successfully",
      );

      // Debug session store operations
      const originalSet = sessionOptions.store.set.bind(sessionOptions.store);
      const originalGet = sessionOptions.store.get.bind(sessionOptions.store);

      // Log store errors only. Session ids and session contents are never logged.
      sessionOptions.store.set = (sid, session, callback) => {
        originalSet(sid, session, (err) => {
          if (err) {
            console.error(`[SESSION_STORE] Error setting session:`, err);
          }
          callback?.(err);
        });
      };

      sessionOptions.store.get = (sid, callback) => {
        originalGet(sid, (err, session) => {
          if (err) {
            console.error(`[SESSION_STORE] Error getting session:`, err);
          }
          callback(err, session);
        });
      };

      // Test the connection
      pool.query("SELECT 1", (err, res) => {
        if (err) {
          console.error("[session] Database connection test failed:", err);
        } else {
          console.log("[session] Database connection test successful");
        }
      });
    } catch (error) {
      console.error(
        "[session] Failed to initialize PostgreSQL session store:",
        error,
      );
      console.warn("[session] Falling back to MemoryStore");
    }
  } else {
    console.warn(
      "[session] DATABASE_URL not set; defaulting to MemoryStore. Sessions will not persist.",
    );
  }

  console.log(`[session] ===== SESSION CONFIGURATION =====`);
  console.log(`[session] Environment: NODE_ENV=${process.env.NODE_ENV}`);
  console.log(
    `[session] FORCE_HTTPS=${process.env.FORCE_HTTPS} (${typeof process.env
      .FORCE_HTTPS})`,
  );
  console.log(
    `[session] Cookie config: secure=${cookieOptions.secure}, sameSite=${cookieOptions.sameSite}, domain=${cookieOptions.domain}`,
  );
  console.log(
    `[session] Database URL: ${
      process.env.DATABASE_URL ? "configured" : "not set"
    }`,
  );
  console.log(
    `[session] Session secret: ${
      process.env.SESSION_SECRET ? "set" : "using default"
    }`,
  );
  console.log(`[session] ====================================`);

  app.use(session(sessionOptions));

  // ===== Health Check Routes =====
  // Database connection health check
  app.get("/api/health/db", async (_req, res) => {
    try {
      const isConnected = await testDatabaseConnection();
      if (isConnected) {
        res.json({ status: "ok", database: "connected" });
      } else {
        res.status(503).json({ status: "error", database: "disconnected" });
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error("[Health Check] Database error:", errorMessage);
      res.status(503).json({
        status: "error",
        database: "error",
        message:
          process.env.NODE_ENV === "development"
            ? errorMessage
            : "Database connection failed",
      });
    }
  });

  // ===== Authentication Routes =====

  // Login
  app.post("/api/auth/login", async (req, res) => {
    // Safe diagnostics only: types, lengths, field names, booleans.
    const diag: Record<string, unknown> = {
      contentType: req.headers["content-type"] ?? null,
      ...describeLoginBody(req.body),
    };
    try {
      const input = parseLoginBody(req.body);

      if (!input.ok) {
        logLoginStage("validation_failed", { ...diag, reason: input.reason });
        return res
          .status(400)
          .json({ error: "Username and password are required" });
      }
      const { password } = input;

      // Test database connection before attempting login
      const dbConnected = await testDatabaseConnection();
      if (!dbConnected) {
        logLoginStage("db_unavailable", diag);
        console.error("[Login] Database connection failed");
        return res.status(503).json({
          error: "Database unavailable",
          message:
            "Cannot connect to database. Please check your DATABASE_URL and network settings.",
        });
      }

      // 1) Exact match (unchanged behaviour).
      // 2) The mobile app may add surrounding spaces or capitalise the first
      //    letter, and it cannot be changed, so fall back to a lookup that
      //    ignores case and surrounding spaces - only when it is unambiguous.
      let user = await storage.getUserByUsername(input.username);
      let matchedBy = user ? "exact" : "none";
      if (!user) {
        const candidates = await storage.findUsersByUsernameInsensitive(
          input.trimmedUsername,
          2,
        );
        diag.caseInsensitiveMatches = candidates.length;
        if (candidates.length === 1) {
          user = candidates[0];
          matchedBy = "case_insensitive";
        }
      }
      diag.userFound = !!user;
      diag.matchedBy = matchedBy;

      if (!user) {
        logLoginStage("user_not_found", diag);
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const storedHash: unknown = user.password;
      diag.storedHashExists =
        typeof storedHash === "string" && storedHash.length > 0;
      diag.storedHashLength =
        typeof storedHash === "string" ? storedHash.length : null;

      let isValidPassword: boolean;
      try {
        isValidPassword = await bcrypt.compare(password, user.password);
      } catch (compareError) {
        logLoginStage("bcrypt_error", {
          ...diag,
          errorName:
            compareError instanceof Error ? compareError.name : typeof compareError,
        });
        throw compareError;
      }
      diag.bcryptMatch = isValidPassword;

      if (!isValidPassword) {
        logLoginStage("password_mismatch", diag);
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // Save userId to session
      req.session.userId = user.id;
      req.session.username = user.username;

      // Force session save and wait for it
      await new Promise((resolve, reject) => {
        req.session.save((err) => {
          if (err) {
            logLoginStage("session_save_failed", diag);
            console.error(`[LOGIN] Error saving session:`, err);
            reject(err);
          } else {
            resolve(true);
          }
        });
      });

      logLoginStage("success", diag);
      const { password: _, ...userWithoutPassword } = user;
      res.json({ user: userWithoutPassword });
    } catch (error) {
      logLoginStage("exception", diag);
      console.error("Login error:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      console.error("Error details:", { errorMessage, errorStack });

      // Check if it's a database connection error
      if (
        errorMessage.includes("ECONNREFUSED") ||
        errorMessage.includes("ETIMEDOUT") ||
        errorMessage.includes("connect")
      ) {
        return res.status(503).json({
          error: "Database connection failed",
          message:
            "Cannot connect to database. Please check your DATABASE_URL and ensure the database server is accessible.",
        });
      }

      res.status(500).json({
        error: "Server error",
        message:
          process.env.NODE_ENV === "development"
            ? errorMessage
            : "Internal server error",
      });
    }
  });

  // Logout
  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  // Get current user
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Get current user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Orders Routes =====

  // List all orders
  app.get("/api/orders", requireAuth, async (req, res) => {
    try {
      const orders = await storage.listOrders();
      res.json(orders);
    } catch (error) {
      console.error("List orders error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single order
  app.get("/api/orders/:id", requireAuth, async (req, res) => {
    try {
      const order = await storage.getOrder(req.params.id);

      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      res.json(order);
    } catch (error) {
      console.error("Get order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create order
  app.post("/api/orders", requireAuth, async (req, res) => {
    try {
      const validatedData = insertOrderSchema.parse(req.body);
      const order = await storage.createOrder(validatedData);
      res.status(201).json(order);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update order
  app.put("/api/orders/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertOrderSchema.partial().parse(req.body);
      const order = await storage.updateOrder(req.params.id, validatedData);

      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      res.json(order);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete order
  app.delete("/api/orders/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteOrder(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Order not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Sub-Orders Routes =====

  // List sub-orders for an order
  app.get("/api/orders/:id/sub-orders", requireAuth, async (req, res) => {
    try {
      const subOrders = await storage.listSubOrdersByOrderId(req.params.id);
      res.json(subOrders);
    } catch (error) {
      console.error("List sub-orders error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create sub-order
  app.post("/api/sub-orders", requireAuth, async (req, res) => {
    try {
      const validatedData = insertSubOrderSchema.parse(req.body);
      const subOrder = await storage.createSubOrder(validatedData);
      res.status(201).json(subOrder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create sub-order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update sub-order
  app.put("/api/sub-orders/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertSubOrderSchema.partial().parse(req.body);
      const subOrder = await storage.updateSubOrder(
        req.params.id,
        validatedData,
      );

      if (!subOrder) {
        return res.status(404).json({ error: "Sub-order not found" });
      }

      res.json(subOrder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update sub-order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete sub-order
  app.delete("/api/sub-orders/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteSubOrder(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Sub-order not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete sub-order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Reports Routes =====

  // NOTE: must be registered BEFORE "/api/reports/:id", otherwise Express
  // matches "pdf" as a report id and returns {"error":"Report not found"}.
  // Get PDF report (public - requires valid token in URL)
  app.get("/api/reports/pdf", async (req, res) => {
    try {
      const { orderId, token } = req.query;
      if (
        !orderId ||
        !token ||
        typeof orderId !== "string" ||
        typeof token !== "string"
      ) {
        return res
          .status(400)
          .json({ error: "orderId and token are required" });
      }

      const jwtSecret =
        process.env.REPORT_JWT_SECRET ||
        process.env.DATABASE_URL ||
        "report-secret";
      let decoded: { orderId: string };
      try {
        decoded = jwt.verify(token, jwtSecret) as { orderId: string };
      } catch {
        return res.status(403).json({ error: "Invalid or expired link" });
      }
      if (decoded.orderId !== orderId) {
        return res.status(403).json({ error: "Invalid token" });
      }

      const pdfData = await buildOrderPdfData(orderId);
      if (!pdfData) {
        return res.status(404).json({ error: "Order not found" });
      }

      await generateOrderReportPdf(pdfData, res);
    } catch (error) {
      console.error("Generate report PDF error:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Server error" });
      }
    }
  });

  // List all reports
  app.get("/api/reports", requireAuth, async (req, res) => {
    try {
      const reports = await storage.listReports();
      res.json(reports);
    } catch (error) {
      console.error("List reports error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single report
  app.get("/api/reports/:id", requireAuth, async (req, res) => {
    try {
      const report = await storage.getReport(req.params.id);

      if (!report) {
        return res.status(404).json({ error: "Report not found" });
      }

      res.json(report);
    } catch (error) {
      console.error("Get report error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create report
  app.post("/api/reports", requireAuth, async (req, res) => {
    try {
      const validatedData = insertReportSchema.parse(req.body);
      const report = await storage.createReport(validatedData);
      res.status(201).json(report);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create report error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update report
  app.put("/api/reports/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertReportSchema.partial().parse(req.body);
      const report = await storage.updateReport(req.params.id, validatedData);

      if (!report) {
        return res.status(404).json({ error: "Report not found" });
      }

      res.json(report);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update report error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete report
  app.delete("/api/reports/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteReport(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Report not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete report error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Forms Routes =====

  // List all forms
  app.get("/api/forms", requireAuth, async (req, res) => {
    try {
      const forms = await storage.listForms();
      res.json(forms);
    } catch (error) {
      console.error("List forms error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single form
  app.get("/api/forms/:id", requireAuth, async (req, res) => {
    try {
      const form = await storage.getForm(req.params.id);

      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }

      res.json(form);
    } catch (error) {
      console.error("Get form error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create form
  app.post("/api/forms", requireAuth, async (req, res) => {
    try {
      const validatedData = insertFormSchema.parse(req.body);
      const form = await storage.createForm(validatedData);
      res.status(201).json(form);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create form error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update form
  app.put("/api/forms/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertFormSchema.partial().parse(req.body);
      const form = await storage.updateForm(req.params.id, validatedData);

      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }

      res.json(form);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update form error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete form
  app.delete("/api/forms/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteForm(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Form not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete form error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Questions Routes =====

  // List questions for a form
  app.get("/api/forms/:id/questions", requireAuth, async (req, res) => {
    try {
      const questions = await storage.listQuestionsByFormId(req.params.id);
      res.json(questions);
    } catch (error) {
      console.error("List questions error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get questions for a report (alias to support mobile app API spec)
  app.get("/api/reports/:reportId/questions", requireAuth, async (req, res) => {
    try {
      // Fetch the report to get its associated formId
      const report = await storage.getReport(req.params.reportId);

      if (!report) {
        return res.status(404).json({ error: "Report not found" });
      }

      if (!report.formId) {
        return res.json([]); // No form associated, return empty questions
      }

      // Fetch questions for the report's form
      const questions = await storage.listQuestionsByFormId(report.formId);
      res.json(questions);
    } catch (error) {
      console.error("List report questions error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create question
  app.post("/api/questions", requireAuth, async (req, res) => {
    try {
      const validatedData = insertQuestionSchema.parse(req.body);
      const question = await storage.createQuestion(validatedData);
      res.status(201).json(question);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create question error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update question
  app.put("/api/questions/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertQuestionSchema.partial().parse(req.body);
      const question = await storage.updateQuestion(
        req.params.id,
        validatedData,
      );

      if (!question) {
        return res.status(404).json({ error: "Question not found" });
      }

      res.json(question);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update question error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete question
  app.delete("/api/questions/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteQuestion(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Question not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete question error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Users Routes =====

  // List all users
  app.get("/api/users", requireAuth, async (req, res) => {
    try {
      const users = await storage.listUsers();
      // Remove passwords from response
      const usersWithoutPasswords = users.map(({ password, ...user }) => user);
      res.json(usersWithoutPasswords);
    } catch (error) {
      console.error("List users error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single user
  app.get("/api/users/:id", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create user
  app.post("/api/users", requireAuth, async (req, res) => {
    try {
      const validatedData = insertUserSchema.parse(req.body);

      // Hash the password
      const hashedPassword = await bcrypt.hash(validatedData.password, 10);
      const userWithHashedPassword = {
        ...validatedData,
        password: hashedPassword,
      };

      const user = await storage.createUser(userWithHashedPassword);
      const { password, ...userWithoutPassword } = user;

      res.status(201).json(userWithoutPassword);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update user
  app.put("/api/users/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertUserSchema.partial().parse(req.body);

      // Hash password if it's being updated
      let updateData = validatedData;
      if (validatedData.password) {
        const hashedPassword = await bcrypt.hash(validatedData.password, 10);
        updateData = { ...validatedData, password: hashedPassword };
      }

      const user = await storage.updateUser(req.params.id, updateData);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete user
  app.delete("/api/users/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteUser(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  app.delete("/api/mobile/delete/:id", async (req, res) => {
    try {
      const userId = req.params.id;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }
      const success = await storage.deleteUser(userId);

      if (!success) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update user/customer notification token
  app.post("/api/mobile/notification-token", async (req, res) => {
    try {
      const validatedData = updateNotificationTokenSchema.parse(req.body);

      // Check if user or customer exists
      let entity;
      let isUser = false;

      // First check if it's a user
      entity = await storage.getUser(validatedData.userId);
      if (entity) {
        isUser = true;
      } else {
        // If not a user, check if it's a customer
        entity = await storage.getCustomer(validatedData.userId);
        if (entity) {
          isUser = false;
        }
      }

      if (!entity) {
        return res.status(404).json({ error: "User or customer not found" });
      }

      // Update notification token
      let updatedEntity;
      if (isUser) {
        updatedEntity = await storage.updateUser(validatedData.userId, {
          notificationToken: validatedData.notificationToken,
        });
      } else {
        updatedEntity = await storage.updateCustomer(validatedData.userId, {
          notificationToken: validatedData.notificationToken,
        });
      }

      if (!updatedEntity) {
        return res
          .status(500)
          .json({ error: "Failed to update notification token" });
      }

      res.json({
        success: true,
        message: "Notification token updated successfully",
        type: isUser ? "user" : "customer",
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: "Invalid request",
          details: error.errors,
        });
      }
      console.error("Update notification token error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Mobile logout - Clear notification token
  app.post("/api/mobile/logout", async (req, res) => {
    try {
      const { userId } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      // Check if user or customer exists
      let entity;
      let isUser = false;

      // First check if it's a user
      entity = await storage.getUser(userId);
      if (entity) {
        isUser = true;
      } else {
        // If not a user, check if it's a customer
        entity = await storage.getCustomer(userId);
        if (entity) {
          isUser = false;
        }
      }

      if (!entity) {
        return res.status(404).json({ error: "User or customer not found" });
      }

      // Clear notification token (logout action for mobile)
      let updatedEntity;
      if (isUser) {
        updatedEntity = await storage.updateUser(userId, {
          notificationToken: null,
        });
      } else {
        updatedEntity = await storage.updateCustomer(userId, {
          notificationToken: null,
        });
      }

      if (!updatedEntity) {
        return res.status(500).json({ error: "Failed to logout" });
      }

      res.json({
        success: true,
        message: "Logged out successfully",
        type: isUser ? "user" : "customer",
      });
    } catch (error) {
      console.error("Mobile logout error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Send notification to users (manual notification sending)
  app.post("/api/mobile/send-notification", async (req, res) => {
    try {
      const validatedData = sendNotificationSchema.parse(req.body);

      const result = await notificationService.sendNotificationToMultipleUsers(
        validatedData.userIds,
        validatedData.title,
        validatedData.body,
        validatedData.data,
      );

      res.json({
        success: true,
        message: `تم إرسال الإشعار لـ ${result.successful} من ${result.total} مستخدم`,
        results: result,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: "Invalid request data",
          details: error.errors,
        });
      }
      console.error("Send notification error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Object Storage Routes =====

  // Serve public objects
  app.get("/public-objects/:filePath(*)", async (req, res) => {
    const filePath = req.params.filePath;
    if (filePath.startsWith("form-responses/")) {
      try {
        const file = await readFormResponseObject(filePath);
        if (!file) {
          return res.status(404).json({ error: "File not found" });
        }
        res.set("Content-Type", file.contentType);
        res.set("Cache-Control", "public, max-age=3600");
        return res.send(file.buffer);
      } catch (error) {
        console.error("Error reading form response image:", error);
        return res.status(500).json({ error: "Internal server error" });
      }
    }
    const objectStorageService = new ObjectStorageService();
    try {
      const file = await objectStorageService.searchPublicObject(filePath);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      objectStorageService.downloadObject(file, res);
    } catch (error) {
      console.error("Error searching for public object:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get upload URL for section images
  app.post("/api/sections/upload", requireAuth, async (req, res) => {
    try {
      const { fileName } = req.body;
      if (!fileName) {
        return res.status(400).json({ error: "fileName is required" });
      }
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getUploadURL(fileName);
      res.json({ uploadURL });
    } catch (error) {
      console.error("Get upload URL error:", error);
      if (
        error instanceof Error &&
        error.message.includes("PUBLIC_OBJECT_SEARCH_PATHS")
      ) {
        return res.status(503).json({
          error:
            "Object storage not configured. Please set up PUBLIC_OBJECT_SEARCH_PATHS.",
        });
      }
      res.status(500).json({ error: "Server error" });
    }
  });

  // Normalize uploaded image URL to public path
  app.post("/api/sections/normalize-path", requireAuth, async (req, res) => {
    try {
      const { uploadUrl } = req.body;
      if (!uploadUrl) {
        return res.status(400).json({ error: "uploadUrl is required" });
      }
      const objectStorageService = new ObjectStorageService();
      const publicPath = objectStorageService.normalizePublicPath(uploadUrl);
      res.json({ publicPath });
    } catch (error) {
      console.error("Normalize path error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Sections Routes =====

  // List all sections
  app.get("/api/sections", requireAuth, async (req, res) => {
    try {
      const sections = await storage.listSections();
      res.json(sections);
    } catch (error) {
      console.error("List sections error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single section
  app.get("/api/sections/:id", requireAuth, async (req, res) => {
    try {
      const section = await storage.getSection(req.params.id);

      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }

      res.json(section);
    } catch (error) {
      console.error("Get section error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create section
  app.post("/api/sections", requireAuth, async (req, res) => {
    try {
      const validatedData = insertSectionSchema.parse(req.body);
      const section = await storage.createSection(validatedData);
      res.status(201).json(section);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create section error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update section
  app.put("/api/sections/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertSectionSchema.partial().parse(req.body);
      const section = await storage.updateSection(req.params.id, validatedData);

      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }

      res.json(section);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update section error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete section
  app.delete("/api/sections/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteSection(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Section not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete section error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Services Routes =====

  // List all services
  app.get("/api/services", requireAuth, async (req, res) => {
    try {
      const services = await storage.listServices();
      res.json(services);
    } catch (error) {
      console.error("List services error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single service
  app.get("/api/services/:id", requireAuth, async (req, res) => {
    try {
      const service = await storage.getService(req.params.id);

      if (!service) {
        return res.status(404).json({ error: "Service not found" });
      }

      res.json(service);
    } catch (error) {
      console.error("Get service error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create service
  app.post("/api/services", requireAuth, async (req, res) => {
    try {
      const validatedData = insertServiceSchema.parse(req.body);
      const service = await storage.createService(validatedData);
      res.status(201).json(service);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create service error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update service
  app.put("/api/services/:id", requireAuth, async (req, res) => {
    try {
      // For updates, we don't require the refinement check since we're doing partial updates
      const updateSchema = z.object({
        nameAr: z.string().optional(),
        nameEn: z.string().optional(),
        descriptionAr: z.string().nullable().optional(),
        descriptionEn: z.string().nullable().optional(),
        buyPrice: z.string().nullable().optional(),
        buyDescriptionAr: z.string().nullable().optional(),
        buyDescriptionEn: z.string().nullable().optional(),
        maintenancePrice: z.string().nullable().optional(),
        maintenanceDescriptionAr: z.string().nullable().optional(),
        maintenanceDescriptionEn: z.string().nullable().optional(),
        imageUrl: z.string().nullable().optional(),
        flatIconUrl: z.string().nullable().optional(),
        sectionId: z.string().optional(),
        status: z.enum(["active", "inactive"]).optional(),
      });

      const validatedData = updateSchema.parse(req.body);
      const service = await storage.updateService(req.params.id, validatedData);

      if (!service) {
        return res.status(404).json({ error: "Service not found" });
      }

      res.json(service);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update service error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete service
  app.delete("/api/services/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteService(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Service not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete service error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Customer Routes (Admin Management) =====

  // List all customers (Admin only)
  app.get("/api/customers", requireAuth, async (req, res) => {
    try {
      const customers = await storage.listCustomers();
      res.json(customers);
    } catch (error) {
      console.error("List customers error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single customer (Admin only)
  app.get("/api/customers/:id", requireAuth, async (req, res) => {
    try {
      const customer = await storage.getCustomer(req.params.id);

      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      res.json(customer);
    } catch (error) {
      console.error("Get customer error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create customer (Admin only)
  app.post("/api/customers", requireAuth, async (req, res) => {
    try {
      const validatedData = insertCustomerSchema.parse(req.body);
      const customer = await storage.createCustomer(validatedData);
      res.status(201).json(customer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Create customer error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update customer (Admin only)
  app.put("/api/customers/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertCustomerSchema.partial().parse(req.body);
      const customer = await storage.updateCustomer(
        req.params.id,
        validatedData,
      );

      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      res.json(customer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: error.errors });
      }
      console.error("Update customer error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete customer (Admin only)
  app.delete("/api/customers/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteCustomer(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Customer not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete customer error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Social Media Links Routes (Admin Management) =====

  // List all social media links (Admin only)
  app.get("/api/social-links", requireAuth, async (req, res) => {
    try {
      const links = await storage.listAllSocialMediaLinks();
      res.json(links);
    } catch (error) {
      console.error("List social media links error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get single social media link (Admin only)
  app.get("/api/social-links/:id", requireAuth, async (req, res) => {
    try {
      const link = await storage.getSocialMediaLink(req.params.id);

      if (!link) {
        return res.status(404).json({ error: "Social media link not found" });
      }

      res.json(link);
    } catch (error) {
      console.error("Get social media link error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create social media link (Admin only)
  app.post("/api/social-links", requireAuth, async (req, res) => {
    try {
      const linkData = req.body;
      const link = await storage.createSocialMediaLink(linkData);
      res.json(link);
    } catch (error) {
      console.error("Create social media link error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update social media link (Admin only)
  app.patch("/api/social-links/:id", requireAuth, async (req, res) => {
    try {
      const linkData = req.body;
      const link = await storage.updateSocialMediaLink(req.params.id, linkData);

      if (!link) {
        return res.status(404).json({ error: "Social media link not found" });
      }

      res.json(link);
    } catch (error) {
      console.error("Update social media link error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Delete social media link (Admin only)
  app.delete("/api/social-links/:id", requireAuth, async (req, res) => {
    try {
      const success = await storage.deleteSocialMediaLink(req.params.id);

      if (!success) {
        return res.status(404).json({ error: "Social media link not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete social media link error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Mobile App Customer Authentication =====

  // Request OTP - Send OTP code to phone number (No authentication required)
  app.post("/api/mobile/auth/request-otp", async (req, res) => {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🌐 [API] POST /api/mobile/auth/request-otp");
    console.log(`🌐 [API] Request body:`, JSON.stringify(req.body, null, 2));
    console.log(`🌐 [API] Request IP: ${req.ip}`);
    console.log(`🌐 [API] Request time: ${new Date().toISOString()}`);

    try {
      const { phone, firstName, lastName, accountType } = req.body;

      if (!phone) {
        console.error("❌ [API] Missing phone number in request");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        return res.status(400).json({ error: "Phone number is required" });
      }

      // accountType: '1' = موسسة, '2' = شركة, '3' = فرد
      if (accountType && !["1", "2", "3"].includes(String(accountType))) {
        return res.status(400).json({
          error: "Account type must be 1 (موسسة), 2 (شركة), or 3 (فرد)",
        });
      }

      console.log(
        `🌐 [API] Phone: ${phone}, firstName: ${firstName}, lastName: ${lastName}, accountType: ${accountType}`,
      );
      console.log(`🌐 [API] Calling otpService.requestOtp...`);

      const result = await otpService.requestOtp({
        phone,
        firstName: firstName || undefined,
        lastName: lastName || undefined,
        accountType: accountType ? String(accountType) : undefined,
      });

      console.log(`✅ [API] OTP request completed successfully`);
      console.log(`✅ [API] Expires at: ${result.expiresAt.toISOString()}`);
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

      res.json({
        success: true,
        message: "OTP sent successfully",
        expiresAt: result.expiresAt,
      });
    } catch (error: any) {
      console.error("❌ [API] Request OTP error:");
      console.error("❌ [API] Error:", error);
      console.error("❌ [API] Stack:", error.stack);
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      res.status(500).json({ error: "Server error" });
    }
  });

  // Verify OTP - Validate OTP and return customer data (No authentication required)
  app.post("/api/mobile/auth/verify-otp", async (req, res) => {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🌐 [API] POST /api/mobile/auth/verify-otp");
    console.log(
      `🌐 [API] Request body:`,
      JSON.stringify(
        { ...req.body, code: req.body.code ? "***" : undefined },
        null,
        2,
      ),
    );
    console.log(`🌐 [API] Request IP: ${req.ip}`);
    console.log(`🌐 [API] Request time: ${new Date().toISOString()}`);

    try {
      const {
        phone,
        code,
        firstName: bodyFirstName,
        lastName: bodyLastName,
        accountType: bodyAccountType,
      } = req.body;

      if (!phone || !code) {
        console.error("❌ [API] Missing phone or code in request");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        return res
          .status(400)
          .json({ error: "Phone number and OTP code are required" });
      }

      console.log(
        `🌐 [API] Phone: ${phone}, Code: ${code ? "***" : "missing"}`,
      );
      console.log(`🌐 [API] Calling otpService.verifyOtp...`);

      // Verify OTP
      const verification = await otpService.verifyOtp(phone, code);

      console.log(`🌐 [API] Verification result:`, {
        valid: verification.valid,
        error: verification.error,
      });

      if (!verification.valid) {
        console.error(
          `❌ [API] OTP verification failed: ${verification.error}`,
        );
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        return res.status(400).json({ error: verification.error });
      }

      console.log(`✅ [API] OTP verification successful`);

      const otpData = verification.otp;

      // Prefer values sent in verify request body, then fall back to OTP record.
      // Treat null/empty from OTP as "no new value" so we don't overwrite existing data with null.
      const firstName =
        (bodyFirstName && String(bodyFirstName).trim()) ||
        (otpData?.firstName ?? undefined);

      const lastName =
        (bodyLastName && String(bodyLastName).trim()) ||
        (otpData?.lastName ?? undefined);

      let accountType: string | undefined;
      if (bodyAccountType != null) {
        const at = String(bodyAccountType);
        if (!["1", "2", "3"].includes(at)) {
          return res.status(400).json({
            error: "Account type must be 1 (موسسة), 2 (شركة), or 3 (فرد)",
          });
        }
        accountType = at;
      } else if (otpData?.accountType != null) {
        accountType = otpData.accountType;
      }

      const fullName =
        [firstName, lastName]
          .map((v) => (typeof v === "string" ? v.trim() : ""))
          .filter((v) => v.length > 0)
          .join(" ") || undefined;

      // OTP is valid - get or create customer
      let customer = await storage.getCustomerByPhone(phone);

      // If customer doesn't exist, create new one with OTP/body data
      if (!customer) {
        customer = await storage.createCustomer({
          phone,
          firstName,
          lastName,
          name: fullName,
          accountType,
          status: "active",
        });
      } else if (
        firstName !== undefined ||
        lastName !== undefined ||
        accountType !== undefined
      ) {
        // Update existing customer with new data (only when we actually have values)
        const updates: Record<string, string | undefined> = {};
        if (firstName !== undefined) updates.firstName = firstName;
        if (lastName !== undefined) updates.lastName = lastName;
        if (accountType !== undefined) updates.accountType = accountType;
        // storage.updateCustomer rebuilds `name` from first + last name.

        if (Object.keys(updates).length > 0) {
          const updated = await storage.updateCustomer(customer.id, updates);
          if (updated) customer = updated;
        }
      }

      // Check if customer is blocked
      if (customer.status === "blocked") {
        return res.status(403).json({ error: "Account is blocked" });
      }

      res.json({
        success: true,
        customer,
      });
    } catch (error) {
      console.error("Verify OTP error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update customer profile (العميل يحدّث معلوماته)
  app.patch("/api/mobile/customer/profile", async (req, res) => {
    try {
      const {
        customerId,
        firstName,
        lastName,
        name,
        accountType,
        email,
        address,
      } = req.body;

      if (!customerId) {
        return res.status(400).json({ error: "Customer ID is required" });
      }

      // Verify customer exists
      const customer = await storage.getCustomer(customerId);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      if (customer.status === "blocked") {
        return res.status(403).json({ error: "Account is blocked" });
      }

      // Build update object - only include provided fields
      const updates: Record<string, string | undefined> = {};
      if (firstName !== undefined) updates.firstName = firstName;
      if (lastName !== undefined) updates.lastName = lastName;
      if (name !== undefined) updates.name = name;
      if (accountType !== undefined) {
        if (!["1", "2", "3"].includes(String(accountType))) {
          return res.status(400).json({
            error: "Account type must be 1 (موسسة), 2 (شركة), or 3 (فرد)",
          });
        }
        updates.accountType = String(accountType);
      }
      if (email !== undefined) updates.email = email;
      if (address !== undefined) updates.address = address;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid fields to update" });
      }

      const updated = await storage.updateCustomer(customerId, updates);
      if (!updated) {
        return res.status(500).json({ error: "Failed to update profile" });
      }

      res.json({
        success: true,
        customer: updated,
      });
    } catch (error) {
      console.error("Update customer profile error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Debug endpoint to get OTP from database (for testing without SMS)
  // TODO: Remove in production or add environment check
  app.get("/api/mobile/auth/debug/otp/:phone", async (req, res) => {
    try {
      const otp = await otpService.getOtpForDebug(req.params.phone);

      if (!otp) {
        return res
          .status(404)
          .json({ error: "No OTP found for this phone number" });
      }

      res.json({
        phone: otp.phone,
        code: otp.code,
        expiresAt: otp.expiresAt,
        used: otp.used,
      });
    } catch (error) {
      console.error("Get OTP debug error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // ===== Mobile App Public APIs =====

  // Get all active sections (No authentication required)
  app.get("/api/mobile/sections", async (req, res) => {
    try {
      const sections = await storage.listActiveSections();
      res.json(sections);
    } catch (error) {
      console.error("Get active sections error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get all active social media links (No authentication required)
  app.get("/api/mobile/social-links", async (req, res) => {
    try {
      const links = await storage.listActiveSocialMediaLinks();
      res.json(links);
    } catch (error) {
      console.error("Get social media links error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get section with its active services (No authentication required)
  app.get("/api/mobile/sections/:id/services", async (req, res) => {
    try {
      const section = await storage.getSection(req.params.id);

      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }

      if (section.status !== "active") {
        return res.status(404).json({ error: "Section not found" });
      }

      const services = await storage.listActiveServicesBySectionId(
        req.params.id,
      );

      res.json({
        section,
        services,
      });
    } catch (error) {
      console.error("Get section with services error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create customer order (Requires authentication - customer must be logged in)
  app.post("/api/mobile/orders", async (req, res) => {
    try {
      // For now, we expect customerId to be sent in the request body
      // In production, this would come from authenticated session
      const orderData = insertCustomerOrderSchema.parse(req.body);

      // Verify customer exists
      const customer = await storage.getCustomer(orderData.customerId);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      if (customer.status === "blocked") {
        return res.status(403).json({ error: "Account is blocked" });
      }

      // Verify service exists and is active
      const service = await storage.getService(orderData.serviceId);
      if (!service) {
        return res.status(404).json({ error: "Service not found" });
      }

      if (service.status !== "active") {
        return res.status(400).json({ error: "Service is not available" });
      }

      // Verify order type matches available pricing
      if (orderData.orderType === "buy" && !service.buyPrice) {
        return res
          .status(400)
          .json({ error: "Buy option not available for this service" });
      }

      if (orderData.orderType === "maintenance" && !service.maintenancePrice) {
        return res
          .status(400)
          .json({ error: "Maintenance option not available for this service" });
      }

      // Set the total price based on order type
      const totalPrice =
        orderData.orderType === "buy"
          ? service.buyPrice!
          : service.maintenancePrice!;

      // Convert latitude/longitude from numbers to strings for database
      const order = await storage.createCustomerOrder({
        customerId: orderData.customerId,
        serviceId: orderData.serviceId,
        orderType: orderData.orderType,
        fullAddress: orderData.fullAddress,
        city: orderData.city,
        buildingNumber: orderData.buildingNumber,
        latitude:
          orderData.latitude != null
            ? orderData.latitude.toString()
            : undefined,
        longitude:
          orderData.longitude != null
            ? orderData.longitude.toString()
            : undefined,
        paymentMethod: orderData.paymentMethod,
        totalPrice: totalPrice.toString(),
        status: orderData.status,
      } as any);

      // Send notification to all technicians about new order
      try {
        const notificationTitle = "طلب جديد";
        const notificationBody = `طلب ${service.nameAr} جديد في ${orderData.city}`;

        const notificationData = {
          orderId: order.id,
          orderType: orderData.orderType,
          customerId: orderData.customerId,
          serviceId: orderData.serviceId,
          city: orderData.city,
          action: "new_order",
        };

        // Send notification in background (don't wait for result)
        notificationService
          .sendNotificationToAllTechnicians(
            notificationTitle,
            notificationBody,
            notificationData,
          )
          .catch((error) => {
            console.error("Failed to send new order notification:", error);
          });

        console.log(
          `📢 تم إرسال إشعار طلب جديد للفنيين - رقم الطلب: ${order.id}`,
        );
      } catch (notificationError) {
        console.error("Error preparing order notification:", notificationError);
        // Don't fail the order creation if notification fails
      }

      // Send SMS message to customer about order creation
      try {
        const orderTypeText = orderData.orderType === "buy" ? "شراء" : "صيانة";
        const smsMessage = `مرحباً! تم استلام طلبكم بنجاح

Hello! Your order has been received successfully

📋 رقم الطلب: ${order.id}
Order ID: ${order.id}

🛠️ الخدمة: ${service.nameAr}
Service: ${service.nameEn}

📍 المدينة: ${orderData.city}
City: ${orderData.city}

💰 السعر الإجمالي: ${totalPrice} ريال
Total Price: ${totalPrice} SAR

📞 نوع الطلب: ${orderTypeText}
Order Type: ${orderData.orderType}

سنتواصل معكم قريباً لتأكيد الموعد
We will contact you soon to confirm the appointment

النجاة - Al-Najat`;

        // Send SMS message in background (don't wait for result)
        smsService
          .sendSmsMessage({
            to: customer.phone,
            body: smsMessage,
          })
          .catch((error) => {
            console.error("Failed to send order creation SMS message:", error);
          });

        console.log(
          `📱 تم إرسال رسالة نصية تأكيد الطلب للعميل - رقم الطلب: ${order.id}`,
        );
      } catch (smsError) {
        console.error("Error preparing order SMS message:", smsError);
        // Don't fail the order creation if SMS message fails
      }

      res.status(201).json(order);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: "Invalid order data",
          details: fromZodError(error).message,
        });
      }
      console.error("Create customer order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get customer's order history (Requires authentication)
  app.get("/api/mobile/orders/:customerId", async (req, res) => {
    try {
      const { customerId } = req.params;

      // Verify customer exists
      const customer = await storage.getCustomer(customerId);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      const orders = await storage.listCustomerOrdersByCustomerId(customerId);

      // Fetch service details for each order
      const ordersWithServices = await Promise.all(
        orders.map(async (order) => {
          const service = await storage.getService(order.serviceId);
          return {
            ...order,
            service,
          };
        }),
      );

      res.json(ordersWithServices);
    } catch (error) {
      console.error("Get customer orders error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Rate a completed order (Mobile-friendly - no auth required)
  app.post("/api/mobile/orders/:orderId/rate", async (req, res) => {
    try {
      const { orderId } = req.params;
      const { customerId, rating } = req.body;

      // Validate rating
      if (!rating || typeof rating !== "number" || rating < 1 || rating > 5) {
        return res
          .status(400)
          .json({ error: "Rating must be a number between 1 and 5" });
      }

      if (!customerId) {
        return res.status(400).json({ error: "Customer ID is required" });
      }

      // Verify order exists
      const order = await storage.getCustomerOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Verify customer owns this order
      if (order.customerId !== customerId) {
        return res
          .status(403)
          .json({ error: "You can only rate your own orders" });
      }

      // Verify order is completed
      if (order.status !== "completed") {
        return res
          .status(400)
          .json({ error: "You can only rate completed orders" });
      }

      // Check if order is already rated
      if (order.rating) {
        return res
          .status(400)
          .json({ error: "This order has already been rated" });
      }

      // Update rating
      const updatedOrder = await storage.updateCustomerOrderRating(
        orderId,
        rating,
      );

      res.json(updatedOrder);
    } catch (error) {
      console.error("Rate order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get order report/form response for customer (Mobile-friendly - no auth required)
  app.get("/api/mobile/orders/:orderId/report", async (req, res) => {
    try {
      const { orderId } = req.params;
      const { customerId } = req.query;

      if (!customerId) {
        return res.status(400).json({ error: "Customer ID is required" });
      }

      // Verify order exists
      const order = await storage.getCustomerOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Verify customer owns this order
      if (order.customerId !== customerId) {
        return res
          .status(403)
          .json({ error: "You can only view reports for your own orders" });
      }

      // Get the form response
      const formResponse = await storage.getFormResponseByOrderId(orderId);
      if (!formResponse) {
        return res
          .status(404)
          .json({ error: "No report found for this order" });
      }

      // Get the service to get the form ID
      const service = await storage.getService(order.serviceId);
      if (!service) {
        return res.status(404).json({ error: "Service not found" });
      }

      // Get the form
      const form = await storage.getForm(service.formId);
      if (!form) {
        return res.status(404).json({ error: "Form not found" });
      }

      // Get the questions
      const questions = await storage.listQuestionsByFormId(service.formId);

      // Get technician details
      const technician = formResponse.technicianId
        ? await storage.getUser(formResponse.technicianId)
        : null;

      // Parse the answers
      const answers = JSON.parse(formResponse.answers);

      res.json({
        orderId: order.id,
        orderType: order.orderType,
        status: order.status,
        completedAt: formResponse.completedAt,
        form: {
          id: form.id,
          nameAr: form.nameAr,
          nameEn: form.nameEn,
        },
        technician: technician
          ? {
              id: technician.id,
              name: technician.name,
              phone: technician.phone,
            }
          : null,
        questions,
        answers,
        notes: parseAnswerNotes(formResponse.notes),
        images: parseAnswerImages(formResponse.images),
      });
    } catch (error) {
      console.error("Get order report error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Update order status (Admin only - for future use)
  app.patch("/api/mobile/orders/:id/status", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (
        ![
          "pending",
          "confirmed",
          "on_the_way",
          "in_progress",
          "completed",
          "cancelled",
        ].includes(status)
      ) {
        return res.status(400).json({ error: "Invalid status" });
      }

      const order = await storage.updateCustomerOrderStatus(id, status);

      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Send notification to customer about status change
      try {
        const statusMessages = {
          pending: { ar: "في انتظار التأكيد", en: "Pending Confirmation" },
          confirmed: { ar: "تم التأكيد", en: "Confirmed" },
          on_the_way: { ar: "متوجه إلى العميل", en: "On the Way" },
          in_progress: { ar: "قيد التنفيذ", en: "In Progress" },
          completed: { ar: "مكتمل", en: "Completed" },
          cancelled: { ar: "ملغي", en: "Cancelled" },
        };

        const statusInfo = statusMessages[
          status as keyof typeof statusMessages
        ] || { ar: status, en: status };

        const notificationTitle = "تحديث حالة الطلب";
        const notificationBody = `حالة طلبك الآن: ${statusInfo.ar}`;

        const notificationData = {
          orderId: order.id,
          newStatus: status,
          action: "status_update",
        };

        // Send notification in background (don't wait for result)
        notificationService
          .sendNotificationToCustomer(
            order.customerId,
            notificationTitle,
            notificationBody,
            notificationData,
          )
          .catch((error) => {
            console.error("Failed to send status update notification:", error);
          });

        console.log(
          `📢 تم إرسال إشعار تحديث حالة للعميل - رقم الطلب: ${order.id}, الحالة: ${status}`,
        );
      } catch (notificationError) {
        console.error(
          "Error preparing status update notification:",
          notificationError,
        );
        // Don't fail the status update if notification fails
      }

      // Send WhatsApp message to customer about status change
      try {
        // Get customer information
        const customer = await storage.getCustomer(order.customerId);
        if (!customer) {
          console.error(`Customer not found for order ${order.id}`);
        } else {
          const statusMessages = {
            pending: {
              ar: "في انتظار التأكيد",
              en: "Pending Confirmation",
              message:
                "طلبكم قيد المراجعة وسنتواصل معكم قريباً\n\nYour order is under review and we will contact you soon.",
            },
            confirmed: {
              ar: "تم التأكيد",
              en: "Confirmed",
              message:
                "تم تأكيد طلبكم! سنحدد موعداً للزيارة قريباً\n\nYour order has been confirmed! We will schedule a visit soon.",
            },
            on_the_way: {
              ar: "متوجه إلى العميل",
              en: "On the Way",
              message:
                "الفني في طريقه إليك\n\nThe technician is on the way to you.",
            },
            in_progress: {
              ar: "قيد التنفيذ",
              en: "In Progress",
              message:
                "بدأنا العمل على طلبكم وسنكمل الخدمة في الموعد المحدد\n\nWe have started working on your order and will complete the service as scheduled.",
            },
            completed: {
              ar: "مكتمل",
              en: "Completed",
              message:
                "تم إنجاز طلبكم بنجاح! يرجى تقييم الخدمة\n\nYour order has been completed successfully! Please rate our service.",
            },
            cancelled: {
              ar: "ملغي",
              en: "Cancelled",
              message:
                "تم إلغاء طلبكم. لأي استفسارات يرجى التواصل معنا\n\nYour order has been cancelled. For any inquiries, please contact us.",
            },
          };

          const statusInfo = statusMessages[
            status as keyof typeof statusMessages
          ] || {
            ar: status,
            en: status,
            message: `حالة الطلب: ${status}\nOrder status: ${status}`,
          };

          const smsMessage = `تحديث حالة الطلب

Order Status Update

📋 رقم الطلب: ${order.id}
Order ID: ${order.id}

📊 الحالة الجديدة: ${statusInfo.ar}
New Status: ${statusInfo.en}

${statusInfo.message}

النجاة - Al-Najat`;

          // Send SMS message in background (don't wait for result)
          smsService
            .sendSmsMessage({
              to: customer.phone,
              body: smsMessage,
            })
            .catch((error) => {
              console.error("Failed to send status update SMS message:", error);
            });

          console.log(
            `📱 تم إرسال رسالة نصية تحديث حالة للعميل - رقم الطلب: ${order.id}, الحالة: ${status}`,
          );
        }
      } catch (smsError) {
        console.error("Error preparing status update SMS message:", smsError);
        // Don't fail the status update if SMS message fails
      }

      res.json(order);
    } catch (error) {
      console.error("Update order status error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // List all support tickets (Admin / Manager)
  app.get("/api/admin/support-tickets", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.role !== "admin" && user.role !== "manager") {
        return res
          .status(403)
          .json({ error: "Only admins and managers can access this endpoint" });
      }

      const tickets = await storage.listSupportTickets();

      const ticketsWithDetails = await Promise.all(
        tickets.map(async (ticket) => {
          const technician = await storage.getUser(ticket.technicianId);
          const order = ticket.orderId
            ? await storage.getCustomerOrder(ticket.orderId)
            : null;
          const service = order
            ? await storage.getService(order.serviceId)
            : null;

          return {
            ...ticket,
            technician: technician
              ? {
                  id: technician.id,
                  name: technician.name,
                  phone: technician.phone,
                }
              : null,
            order: order
              ? {
                  id: order.id,
                  status: order.status,
                  city: order.city,
                  service: service
                    ? {
                        nameAr: service.nameAr,
                        nameEn: service.nameEn,
                      }
                    : null,
                }
              : null,
          };
        }),
      );

      res.json(ticketsWithDetails);
    } catch (error) {
      console.error("List admin support tickets error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Reply to / update a support ticket (Admin / Manager)
  app.patch("/api/admin/support-tickets/:id", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.role !== "admin" && user.role !== "manager") {
        return res
          .status(403)
          .json({ error: "Only admins and managers can access this endpoint" });
      }

      const { id } = req.params;
      const { status, adminReply } = req.body;

      const existing = await storage.getSupportTicket(id);
      if (!existing) {
        return res.status(404).json({ error: "Support ticket not found" });
      }

      if (status && !["open", "in_progress", "resolved"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      const nextStatus = status || existing.status;
      const updated = await storage.updateSupportTicket(id, {
        status: nextStatus,
        adminReply:
          adminReply !== undefined ? adminReply : existing.adminReply,
        resolvedAt:
          nextStatus === "resolved"
            ? existing.resolvedAt || new Date()
            : nextStatus === "open" || nextStatus === "in_progress"
              ? null
              : existing.resolvedAt,
      });

      if (!updated) {
        return res.status(404).json({ error: "Support ticket not found" });
      }

      try {
        notificationService
          .sendNotificationToUser(
            updated.technicianId,
            "النجاة",
            "تم الرد على طلب الدعم",
            {
              ticketId: updated.id,
              action: "support_reply",
            },
          )
          .catch((error) => {
            console.error("Failed to send support reply notification:", error);
          });
      } catch (notificationError) {
        console.error(
          "Error preparing support reply notification:",
          notificationError,
        );
      }

      res.json(updated);
    } catch (error) {
      console.error("Update support ticket error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Trigger pending-order reminders (cron secret or admin session)
  app.post("/api/internal/reminders/pending-orders", async (req, res) => {
    try {
      const cronSecret = process.env.CRON_SECRET;
      const headerSecret = req.headers["x-cron-secret"];
      const cronAuthorized =
        !!cronSecret && typeof headerSecret === "string" && headerSecret === cronSecret;

      if (!cronAuthorized) {
        if (!req.session?.userId) {
          return res.status(401).json({ error: "Unauthorized" });
        }
        const user = await storage.getUser(req.session.userId);
        if (!user || user.role !== "admin") {
          return res.status(403).json({ error: "Only admins can trigger reminders" });
        }
      }

      const result = await runPendingOrderReminders();
      res.json(result);
    } catch (error) {
      console.error("Pending reminders trigger error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Dashboard statistics (Admin / Manager)
  app.get("/api/admin/dashboard", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      if (!isAdminOrManager(user)) {
        return res
          .status(403)
          .json({ error: "Only admins and managers can access this endpoint" });
      }

      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Dashboard stats error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get all customer orders (Admin only)
  app.get("/api/admin/orders", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only admins can view all orders
      if (user.role !== "admin") {
        return res
          .status(403)
          .json({ error: "Only admins can access this endpoint" });
      }

      const orders = await storage.listCustomerOrders();

      // Fetch service, customer, and technician details for each order
      const ordersWithDetails = await Promise.all(
        orders.map(async (order) => {
          const service = await storage.getService(order.serviceId);
          const customer = await storage.getCustomer(order.customerId);
          const technician = order.technicianId
            ? await storage.getUser(order.technicianId)
            : null;

          return {
            ...order,
            service,
            customer,
            technician: technician
              ? {
                  id: technician.id,
                  name: technician.name,
                  phone: technician.phone,
                  email: technician.email,
                }
              : null,
          };
        }),
      );

      res.json(ordersWithDetails);
    } catch (error) {
      console.error("Get all orders error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Cancel order (Admin only)
  app.patch("/api/admin/orders/:id/cancel", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only admins can cancel orders
      if (user.role !== "admin") {
        return res.status(403).json({ error: "Only admins can cancel orders" });
      }

      const { id } = req.params;

      // Update order status to cancelled
      const order = await storage.updateCustomerOrderStatus(id, "cancelled");

      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      res.json(order);
    } catch (error) {
      console.error("Cancel order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Assign order to technician (Admin only)
  app.patch("/api/admin/orders/:id/assign", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only admins can assign orders
      if (user.role !== "admin") {
        return res.status(403).json({ error: "Only admins can assign orders" });
      }

      const { id } = req.params;
      const { technicianId, dueAt } = req.body;

      if (!technicianId) {
        return res.status(400).json({ error: "Technician ID is required" });
      }

      // Verify technician exists and has correct role
      const technician = await storage.getUser(technicianId);
      if (!technician) {
        return res.status(404).json({ error: "Technician not found" });
      }

      if (technician.role !== "technician") {
        return res.status(400).json({ error: "User is not a technician" });
      }

      // Verify order exists
      const existingOrder = await storage.getCustomerOrder(id);
      if (!existingOrder) {
        return res.status(404).json({ error: "Order not found" });
      }

      let parsedDueAt: Date | null | undefined = undefined;
      if (dueAt !== undefined) {
        if (dueAt === null || dueAt === "") {
          parsedDueAt = null;
        } else {
          const date = new Date(dueAt);
          if (Number.isNaN(date.getTime())) {
            return res.status(400).json({ error: "Invalid dueAt" });
          }
          parsedDueAt = date;
        }
      }

      const order = await storage.assignOrderToTechnician(
        id,
        technicianId,
        parsedDueAt,
      );

      if (order) {
        try {
          const dueText = order.dueAt
            ? `موعد الإنجاز: ${new Date(order.dueAt).toLocaleString("ar-SA")}`
            : "";
          notificationService
            .sendNotificationToUser(
              technicianId,
              "تم تعيين طلب",
              dueText || "تم تعيين طلب جديد لك",
              {
                orderId: order.id,
                dueAt: order.dueAt ? new Date(order.dueAt).toISOString() : "",
                action: "order_assigned",
              },
            )
            .catch((error) => {
              console.error("Failed to send assign notification:", error);
            });
        } catch (notificationError) {
          console.error("Error preparing assign notification:", notificationError);
        }
      }

      res.json(order);
    } catch (error) {
      console.error("Assign order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Set or clear order deadline (Admin only)
  app.patch("/api/admin/orders/:id/due-at", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.role !== "admin") {
        return res.status(403).json({ error: "Only admins can set a deadline" });
      }

      const { id } = req.params;
      const { dueAt } = req.body;

      const existingOrder = await storage.getCustomerOrder(id);
      if (!existingOrder) {
        return res.status(404).json({ error: "Order not found" });
      }

      let parsedDueAt: Date | null = null;
      if (dueAt !== undefined && dueAt !== null && dueAt !== "") {
        const date = new Date(dueAt);
        if (Number.isNaN(date.getTime())) {
          return res.status(400).json({ error: "Invalid dueAt" });
        }
        parsedDueAt = date;
      }

      const order = await storage.updateCustomerOrderDueAt(id, parsedDueAt);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      if (order.technicianId) {
        try {
          const dueText = order.dueAt
            ? `موعد الإنجاز: ${new Date(order.dueAt).toLocaleString("ar-SA")}`
            : "تم إلغاء موعد الإنجاز";
          notificationService
            .sendNotificationToUser(
              order.technicianId,
              "تحديث موعد الإنجاز",
              dueText,
              {
                orderId: order.id,
                dueAt: order.dueAt ? new Date(order.dueAt).toISOString() : "",
                action: "due_at_updated",
              },
            )
            .catch((error) => {
              console.error("Failed to send due-at notification:", error);
            });
        } catch (notificationError) {
          console.error("Error preparing due-at notification:", notificationError);
        }
      }

      res.json(order);
    } catch (error) {
      console.error("Update dueAt error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // List submitted technician reports (Admin / Manager)
  app.get("/api/admin/reports", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      if (!isAdminOrManager(user)) {
        return res
          .status(403)
          .json({ error: "Only admins and managers can access this endpoint" });
      }

      const rows = await storage.listSubmittedReports();
      res.json(
        rows.map((row) => ({
          orderId: row.orderId,
          orderType: row.orderType,
          status: row.status,
          fullAddress: row.fullAddress,
          city: row.city,
          buildingNumber: row.buildingNumber,
          reportNumber: formatReportNumber(
            row.orderType,
            row.formResponseId,
            row.completedAt,
          ),
          completedAt: row.completedAt,
          customer: row.customerPhone
            ? { name: row.customerName, phone: row.customerPhone }
            : null,
          technician: row.technicianName ? { name: row.technicianName } : null,
          service:
            row.serviceNameAr || row.serviceNameEn
              ? { nameAr: row.serviceNameAr, nameEn: row.serviceNameEn }
              : null,
        })),
      );
    } catch (error) {
      console.error("List admin reports error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Download / view Arabic PDF (Admin / Manager session)
  app.get(
    "/api/admin/orders/:orderId/report.pdf",
    requireAuth,
    async (req, res) => {
      try {
        const user = await storage.getUser(req.session.userId!);
        if (!isAdminOrManager(user)) {
          return res.status(403).json({ error: "Admin access required" });
        }

        const pdfData = await buildOrderPdfData(req.params.orderId);
        if (!pdfData) {
          return res.status(404).json({ error: "Order not found" });
        }

        await generateOrderReportPdf(pdfData, res, {
          download: req.query.download === "1" || req.query.download === "true",
        });
      } catch (error) {
        console.error("Generate admin report PDF error:", error);
        if (!res.headersSent) {
          res.status(500).json({ error: "Server error" });
        }
      }
    },
  );

  // Get order report (Admin only - view technician's report)
  app.get(
    "/api/admin/orders/:orderId/report",
    requireAuth,
    async (req, res) => {
      try {
        const user = await storage.getUser(req.session.userId!);
        if (!user || user.role !== "admin") {
          return res.status(403).json({ error: "Admin access required" });
        }

        const { orderId } = req.params;
        const order = await storage.getCustomerOrder(orderId);
        if (!order) {
          return res.status(404).json({ error: "Order not found" });
        }

        const formResponse = await storage.getFormResponseByOrderId(orderId);
        if (!formResponse) {
          return res
            .status(404)
            .json({ error: "No report found for this order" });
        }

        const service = await storage.getService(order.serviceId);
        const form = service ? await storage.getForm(service.formId) : null;
        const questions = form
          ? await storage.listQuestionsByFormId(service!.formId)
          : [];
        const technician = formResponse.technicianId
          ? await storage.getUser(formResponse.technicianId)
          : null;
        const customer = await storage.getCustomer(order.customerId);
        const answers = JSON.parse(formResponse.answers);

        res.json({
          orderId: order.id,
          orderType: order.orderType,
          status: order.status,
          completedAt: formResponse.completedAt,
          form: form
            ? { id: form.id, nameAr: form.nameAr, nameEn: form.nameEn }
            : null,
          technician: technician
            ? {
                id: technician.id,
                name: technician.name,
                phone: technician.phone,
              }
            : null,
          customer: customer
            ? { name: customer.name, phone: customer.phone }
            : null,
          service: service
            ? { nameAr: service.nameAr, nameEn: service.nameEn }
            : null,
          questions,
          answers,
          notes: parseAnswerNotes(formResponse.notes),
          images: parseAnswerImages(formResponse.images),
        });
      } catch (error) {
        console.error("Get admin order report error:", error);
        res.status(500).json({ error: "Server error" });
      }
    },
  );

  // ===== Public short report links (sent to customers by SMS) =====
  // /r/:orderId/:token        -> mobile-friendly HTML page (works on Android + iOS)
  // /r/:orderId/:token/pdf    -> the PDF itself (?download=1 to force download)
  const sendReportLinkError = (
    res: express.Response,
    status: number,
    kind: "expired" | "invalid" | "notfound",
  ) => {
    res
      .status(status)
      .set("Content-Type", "text/html; charset=utf-8")
      .set("Cache-Control", "no-store")
      .send(renderReportLinkError(kind));
  };

  app.get("/r-assets/logo.png", (_req, res) => {
    const candidates = [
      path.join(process.cwd(), "attached_assets", "sp-logo.png"),
      path.join(process.cwd(), "server", "fonts", "sp-logo.png"),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (!found) return res.status(404).end();
    res.set("Cache-Control", "public, max-age=86400");
    res.sendFile(found);
  });

  app.get("/r/:orderId/:token", async (req, res) => {
    try {
      const { orderId, token } = req.params;
      const check = verifyReportLinkToken(orderId, token);
      if (check !== "ok") return sendReportLinkError(res, 403, check);

      const pdfData = await buildOrderPdfData(orderId);
      if (!pdfData) return sendReportLinkError(res, 404, "notfound");

      res
        .status(200)
        .set("Content-Type", "text/html; charset=utf-8")
        .set("Cache-Control", "no-store")
        .set("X-Robots-Tag", "noindex, nofollow")
        .send(
          renderReportLinkPage(
            pdfData,
            `/r/${encodeURIComponent(orderId)}/${token}/pdf`,
          ),
        );
    } catch (error) {
      console.error("Public report page error:", error);
      if (!res.headersSent) sendReportLinkError(res, 500, "notfound");
    }
  });

  app.get("/r/:orderId/:token/pdf", async (req, res) => {
    try {
      const { orderId, token } = req.params;
      const check = verifyReportLinkToken(orderId, token);
      if (check !== "ok") return sendReportLinkError(res, 403, check);

      const pdfData = await buildOrderPdfData(orderId);
      if (!pdfData) return sendReportLinkError(res, 404, "notfound");

      await generateOrderReportPdf(pdfData, res, {
        download: req.query.download === "1" || req.query.download === "true",
      });
    } catch (error) {
      console.error("Public report PDF error:", error);
      if (!res.headersSent) sendReportLinkError(res, 500, "notfound");
    }
  });

  // Share order report via SMS - sends PDF link (Admin only)
  app.post(
    "/api/admin/orders/:orderId/share-report",
    requireAuth,
    async (req, res) => {
      try {
        const user = await storage.getUser(req.session.userId!);
        if (!isAdminOrManager(user)) {
          return res.status(403).json({ error: "Admin access required" });
        }

        const { orderId } = req.params;
        const { phoneNumbers } = req.body; // string[] - array of phone numbers

        if (
          !phoneNumbers ||
          !Array.isArray(phoneNumbers) ||
          phoneNumbers.length === 0
        ) {
          return res
            .status(400)
            .json({ error: "At least one phone number is required" });
        }

        const order = await storage.getCustomerOrder(orderId);
        if (!order) {
          return res.status(404).json({ error: "Order not found" });
        }

        // Short signed link (valid 7 days) -> mobile HTML page + PDF.
        // The old /api/reports/pdf?token=<JWT> links stay valid for already-sent SMS.
        const pdfUrl = buildReportLink(req, orderId);

        const smsText = `تفاصيل الطلب والتقرير والفاتورة:\n${pdfUrl}`;

        const results: { phone: string; success: boolean; error?: string }[] =
          [];
        for (const phone of phoneNumbers) {
          const trimmed = String(phone).trim();
          if (!trimmed) continue;
          const result = await smsService.sendSmsMessage({
            to: trimmed,
            body: smsText,
          });
          results.push({
            phone: trimmed,
            success: result.success,
            error: result.error,
          });
        }

        const successCount = results.filter((r) => r.success).length;
        res.json({
          success: successCount > 0,
          message: `${successCount}/${results.length} ${successCount === 1 ? "message" : "messages"} sent`,
          pdfUrl,
          results,
        });
      } catch (error) {
        console.error("Share report via SMS error:", error);
        res.status(500).json({ error: "Server error" });
      }
    },
  );

  // List customers for technician report creation (Technician auth required)
  app.get("/api/mobile/customers", async (req, res) => {
    try {
      // const user = await storage.getUser(req.session.userId!);
      // if (!user || user.role !== "technician") {
      //   return res.status(403).json({ error: "Technician access required" });
      // }

      const { search } = req.query;
      let customers = await storage.listCustomers();
      customers = customers.filter((c) => c.status === "active");

      if (search && typeof search === "string") {
        const searchLower = search.toLowerCase();
        customers = customers.filter(
          (c) =>
            c.name?.toLowerCase().includes(searchLower) ||
            c.phone?.toLowerCase().includes(searchLower) ||
            c.email?.toLowerCase().includes(searchLower),
        );
      }

      res.json(
        customers.map((c) => ({
          id: c.id,
          firstName: c.firstName,
          lastName: c.lastName,
          phone: c.phone,
          name: c.name,
          email: c.email,
          address: c.address,
          status: c.status,
          createdAt: c.createdAt,
        })),
      );
    } catch (error) {
      console.error("List mobile customers error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // List services with forms for technician report creation (Technician auth required)
  app.get("/api/mobile/services", async (req, res) => {
    try {
      // const user = await storage.getUser(req.session.userId!);
      // if (!user || user.role !== "technician") {
      //   return res.status(403).json({ error: "Technician access required" });
      // }

      const services = await storage.listActiveServicesWithForm();
      res.json(services);
    } catch (error) {
      console.error("List mobile services error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create technician-initiated order (Mobile - technician provides technicianId)
  app.post("/api/mobile/technician-orders", async (req, res) => {
    try {
      const { customerId, serviceId, technicianId, fullAddress, visitDate } =
        req.body;

      if (!customerId || !serviceId || !technicianId) {
        return res.status(400).json({
          error: "customerId, serviceId, and technicianId are required",
        });
      }

      // Verify technician exists and is a technician
      const technician = await storage.getUser(technicianId);
      if (!technician || technician.role !== "technician") {
        return res.status(404).json({ error: "Technician not found" });
      }

      const customer = await storage.getCustomer(customerId);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      if (customer.status !== "active") {
        return res.status(400).json({ error: "Customer is not active" });
      }

      const service = await storage.getService(serviceId);
      if (!service) {
        return res.status(404).json({ error: "Service not found" });
      }

      if (service.status !== "active") {
        return res.status(400).json({ error: "Service is not active" });
      }

      if (!service.formId) {
        return res
          .status(400)
          .json({ error: "Service has no associated form" });
      }

      const address = fullAddress || customer.address || "N/A";
      const city = address.split(",")[0]?.trim() || "N/A";

      const order = await storage.createTechnicianInitiatedOrder({
        customerId,
        serviceId,
        technicianId,
        fullAddress: address,
        city,
        buildingNumber: "N/A",
      });

      const orderWithDetails = {
        ...order,
        service: {
          id: service.id,
          nameAr: service.nameAr,
          nameEn: service.nameEn,
          formId: service.formId,
          descriptionAr: service.descriptionAr,
          descriptionEn: service.descriptionEn,
          imageUrl: service.imageUrl,
          iconUrl: service.iconUrl,
          sectionId: service.sectionId,
          status: service.status,
        },
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          address: customer.address,
        },
      };

      res.status(201).json(orderWithDetails);
    } catch (error) {
      console.error("Create technician order error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get technician's assigned orders by ID (Mobile-friendly - no auth required)
  app.get("/api/mobile/technician/:technicianId/orders", async (req, res) => {
    try {
      const { technicianId } = req.params;

      // Verify technician exists and has correct role
      const technician = await storage.getUser(technicianId);
      if (!technician) {
        return res.status(404).json({ error: "Technician not found" });
      }

      if (technician.role !== "technician") {
        return res.status(403).json({ error: "User is not a technician" });
      }

      const orders =
        await storage.listCustomerOrdersByTechnicianId(technicianId);

      // Return ALL orders (pending, completed, cancelled, etc.) - technician sees full history
      const ordersWithDetails = await Promise.all(
        orders.map(async (order) => {
          const service = await storage.getService(order.serviceId);
          const customer = await storage.getCustomer(order.customerId);
          return {
            ...order,
            service,
            customer,
          };
        }),
      );

      res.json(ordersWithDetails);
    } catch (error) {
      console.error("Get technician orders error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Create a support ticket (Mobile-friendly - no auth required)
  app.post("/api/mobile/technician/:technicianId/support-tickets", async (req, res) => {
    try {
      const { technicianId } = req.params;
      const { type, message, orderId, imageUrl } = req.body;

      const technician = await storage.getUser(technicianId);
      if (!technician) {
        return res.status(404).json({ error: "Technician not found" });
      }

      if (technician.role !== "technician") {
        return res.status(403).json({ error: "User is not a technician" });
      }

      if (!type || !["help", "complaint"].includes(type)) {
        return res.status(400).json({ error: "Type must be 'help' or 'complaint'" });
      }

      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ error: "Message is required" });
      }

      if (orderId) {
        const order = await storage.getCustomerOrder(orderId);
        if (!order) {
          return res.status(404).json({ error: "Order not found" });
        }
        if (order.technicianId !== technicianId) {
          return res
            .status(403)
            .json({ error: "This order is not assigned to you" });
        }
      }

      const ticket = await storage.createSupportTicket({
        technicianId,
        type,
        message: message.trim(),
        orderId: orderId || null,
        imageUrl: imageUrl || null,
      });

      try {
        const typeLabel = type === "help" ? "مساعدة" : "شكوى";
        notificationService
          .sendNotificationToAdminsAndManagers(
            "طلب دعم جديد",
            `${technician.name} - ${typeLabel}`,
            {
              ticketId: ticket.id,
              technicianId,
              type,
              action: "support_ticket",
            },
          )
          .catch((error) => {
            console.error("Failed to send support ticket notification:", error);
          });
      } catch (notificationError) {
        console.error(
          "Error preparing support ticket notification:",
          notificationError,
        );
      }

      res.status(201).json(ticket);
    } catch (error) {
      console.error("Create support ticket error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // List technician's support tickets (Mobile-friendly - no auth required)
  app.get("/api/mobile/technician/:technicianId/support-tickets", async (req, res) => {
    try {
      const { technicianId } = req.params;

      const technician = await storage.getUser(technicianId);
      if (!technician) {
        return res.status(404).json({ error: "Technician not found" });
      }

      if (technician.role !== "technician") {
        return res.status(403).json({ error: "User is not a technician" });
      }

      const tickets = await storage.listSupportTicketsByTechnicianId(technicianId);
      res.json(tickets);
    } catch (error) {
      console.error("List support tickets error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Technician tells customer they are on the way (Mobile-friendly - no auth required)
  app.post("/api/mobile/customer-orders/:orderId/on-the-way", async (req, res) => {
    try {
      const { orderId } = req.params;
      const { technicianId } = req.body;

      if (!technicianId) {
        return res.status(400).json({ error: "Technician ID is required" });
      }

      const order = await storage.getCustomerOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      if (order.technicianId !== technicianId) {
        return res
          .status(403)
          .json({ error: "This order is not assigned to you" });
      }

      const technician = await storage.getUser(technicianId);
      if (!technician || technician.role !== "technician") {
        return res.status(403).json({ error: "Invalid technician" });
      }

      if (order.status === "completed" || order.status === "cancelled") {
        return res.status(400).json({
          error: "Cannot mark on the way for a completed or cancelled order",
        });
      }

      if (order.status === "on_the_way") {
        return res.json({
          ...order,
          alreadyNotified: true,
        });
      }

      const allowedStatuses = ["pending", "confirmed", "in_progress"];
      if (!allowedStatuses.includes(order.status)) {
        return res.status(400).json({ error: "Invalid order status" });
      }

      const updatedOrder = await storage.updateCustomerOrderStatus(
        orderId,
        "on_the_way",
      );

      if (!updatedOrder) {
        return res.status(404).json({ error: "Order not found" });
      }

      const technicianName = technician.name?.trim() || "";
      const notificationTitle = "النجاة";
      const notificationBody = technicianName
        ? `الفني ${technicianName} في طريقه إليك`
        : "الفني في طريقه إليك";
      const notificationData = {
        orderId: updatedOrder.id,
        technicianId,
        technicianName,
        action: "on_the_way",
      };

      try {
        const customer = await storage.getCustomer(updatedOrder.customerId);

        if (customer?.notificationToken) {
          notificationService
            .sendNotificationToCustomer(
              updatedOrder.customerId,
              notificationTitle,
              notificationBody,
              notificationData,
            )
            .catch((error) => {
              console.error("Failed to send on-the-way notification:", error);
            });
        } else if (customer?.phone) {
          const smsMessage = `${notificationBody}

📋 رقم الطلب: ${updatedOrder.id}
Order ID: ${updatedOrder.id}

النجاة - Al-Najat`;

          smsService
            .sendSmsMessage({
              to: customer.phone,
              body: smsMessage,
            })
            .catch((error) => {
              console.error("Failed to send on-the-way SMS message:", error);
            });
        }

        console.log(
          `📢 تم إشعار العميل أن الفني في الطريق - رقم الطلب: ${updatedOrder.id}`,
        );
      } catch (notificationError) {
        console.error(
          "Error preparing on-the-way notification:",
          notificationError,
        );
      }

      res.json({
        ...updatedOrder,
        alreadyNotified: false,
      });
    } catch (error) {
      console.error("On the way error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Signed upload URL for a form photo (Mobile-friendly - no auth required)
  app.post(
    "/api/mobile/customer-orders/:orderId/images/upload",
    async (req, res) => {
      try {
        const { orderId } = req.params;
        const { technicianId, fileName } = req.body;
        const assigned = await assertAssignedTechnician(orderId, technicianId);
        if (!assigned.ok) {
          return res.status(assigned.status).json({ error: assigned.error });
        }
        if (!fileName || typeof fileName !== "string") {
          return res.status(400).json({ error: "fileName is required" });
        }
        if (!seaweedFilerUrl()) {
          return res.status(503).json({
            error: "SEAWEEDFS_FILER_URL is not set",
          });
        }
        const { token } = createFormImageUpload(fileName);
        const proto = (req.get("x-forwarded-proto") || req.protocol || "http")
          .split(",")[0]
          .trim();
        const host = (req.get("x-forwarded-host") || req.get("host") || "")
          .split(",")[0]
          .trim();
        const uploadURL = `${proto}://${host}/api/mobile/form-images/${token}`;
        res.json({ uploadURL });
      } catch (error) {
        console.error("Get form image upload URL error:", error);
        res.status(500).json({ error: "Server error" });
      }
    },
  );

  app.put(
    "/api/mobile/form-images/:token",
    express.raw({ type: () => true, limit: "8mb" }),
    async (req, res) => {
      try {
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          return res.status(400).json({ error: "Image body is required" });
        }
        const publicPath = await saveFormImage(
          req.params.token,
          req.body,
          req.get("content-type") || undefined,
        );
        if (!publicPath) {
          return res.status(400).json({
            error: "Upload token is invalid or expired",
          });
        }
        res.json({ publicPath });
      } catch (error) {
        console.error("Save form image error:", error);
        if (
          error instanceof Error &&
          error.message.includes("SEAWEEDFS_FILER_URL")
        ) {
          return res.status(503).json({
            error: "SEAWEEDFS_FILER_URL is not set",
          });
        }
        res.status(500).json({ error: "Server error" });
      }
    },
  );

  // Normalize an uploaded form photo to a public path
  app.post(
    "/api/mobile/customer-orders/:orderId/images/normalize",
    async (req, res) => {
      try {
        const { orderId } = req.params;
        const { technicianId, uploadUrl } = req.body;
        const assigned = await assertAssignedTechnician(orderId, technicianId);
        if (!assigned.ok) {
          return res.status(assigned.status).json({ error: assigned.error });
        }
        if (!uploadUrl || typeof uploadUrl !== "string") {
          return res.status(400).json({ error: "uploadUrl is required" });
        }
        const token = tokenFromUploadUrl(uploadUrl.split("?")[0]);
        const publicPath = token ? publicPathForUploadToken(token) : null;
        if (!publicPath || !isFormResponseImagePath(publicPath)) {
          return res.status(400).json({
            error: "Upload the image before normalizing",
          });
        }
        res.json({ publicPath });
      } catch (error) {
        console.error("Normalize form image path error:", error);
        res.status(500).json({ error: "Server error" });
      }
    },
  );

  // Submit form response for a customer order (Mobile-friendly - no auth required)
  app.post("/api/mobile/customer-orders/:orderId/submit", async (req, res) => {
    try {
      const { orderId } = req.params;
      const { technicianId, answers, notes, images } = req.body;

      if (!technicianId) {
        return res.status(400).json({ error: "Technician ID is required" });
      }

      if (!answers || typeof answers !== "object") {
        return res
          .status(400)
          .json({ error: "Answers are required and must be an object" });
      }

      const cleanedNotes = sanitizeSubmitNotes(notes);
      if (cleanedNotes === null) {
        return res.status(400).json({ error: "Notes must be an object" });
      }

      const objectStorageService = new ObjectStorageService();
      const cleanedImages = sanitizeSubmitImages(images, (raw) =>
        objectStorageService.normalizePublicPath(raw),
      );
      if (cleanedImages === null) {
        return res.status(400).json({ error: "Images must be an object" });
      }

      // Verify customer order exists
      const order = await storage.getCustomerOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Verify technician is assigned to this order
      if (order.technicianId !== technicianId) {
        return res
          .status(403)
          .json({ error: "This order is not assigned to you" });
      }

      // Verify technician exists
      const technician = await storage.getUser(technicianId);
      if (!technician || technician.role !== "technician") {
        return res.status(403).json({ error: "Invalid technician" });
      }

      // Get the service to find the form ID
      const service = await storage.getService(order.serviceId);
      if (!service) {
        return res.status(404).json({ error: "Service not found" });
      }

      // Check if response already exists
      const existingResponse = await storage.getFormResponseByOrderId(orderId);
      if (existingResponse) {
        return res
          .status(400)
          .json({ error: "Form response already submitted for this order" });
      }

      // Create the form response
      const formResponse = await storage.createFormResponse({
        customerOrderId: orderId,
        formId: service.formId,
        technicianId: technicianId,
        answers: JSON.stringify(answers),
        notes:
          Object.keys(cleanedNotes).length > 0
            ? JSON.stringify(cleanedNotes)
            : null,
        images:
          Object.keys(cleanedImages).length > 0
            ? JSON.stringify(cleanedImages)
            : null,
      });

      // Update order status to completed
      await storage.updateCustomerOrderStatus(orderId, "completed");

      res.status(201).json({
        message: "Form submitted successfully",
        formResponse: {
          id: formResponse.id,
          completedAt: formResponse.completedAt,
        },
        order: {
          id: orderId,
          status: "completed",
        },
      });
    } catch (error) {
      console.error("Submit form error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get form questions for a customer order (Mobile-friendly - no auth required)
  app.get("/api/mobile/customer-orders/:orderId/form", async (req, res) => {
    try {
      const { orderId } = req.params;

      // Get the customer order
      const order = await storage.getCustomerOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Get the service
      const service = await storage.getService(order.serviceId);
      if (!service) {
        return res.status(404).json({ error: "Service not found" });
      }

      // Get the form
      const form = await storage.getForm(service.formId);
      if (!form) {
        return res
          .status(404)
          .json({ error: "Form not found for this service" });
      }

      // Get all questions for this form
      const questions = await storage.listQuestionsByFormId(service.formId);

      res.json({
        order: {
          id: order.id,
          orderType: order.orderType,
          status: order.status,
          fullAddress: order.fullAddress,
          city: order.city,
          buildingNumber: order.buildingNumber,
        },
        service: {
          id: service.id,
          nameAr: service.nameAr,
          nameEn: service.nameEn,
        },
        form: {
          id: form.id,
          nameAr: form.nameAr,
          nameEn: form.nameEn,
          descriptionAr: form.descriptionAr,
          descriptionEn: form.descriptionEn,
        },
        questions: questions,
      });
    } catch (error) {
      console.error("Get order form error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  // Get technician's assigned orders (Session-based - for admin dashboard)
  app.get("/api/mobile/technician/orders", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only technicians can access this endpoint
      if (user.role !== "technician") {
        return res
          .status(403)
          .json({ error: "Only technicians can access this endpoint" });
      }

      const orders = await storage.listCustomerOrdersByTechnicianId(user.id);

      // Fetch service and customer details for each order
      const ordersWithDetails = await Promise.all(
        orders.map(async (order) => {
          const service = await storage.getService(order.serviceId);
          const customer = await storage.getCustomer(order.customerId);
          return {
            ...order,
            service,
            customer,
          };
        }),
      );

      res.json(ordersWithDetails);
    } catch (error) {
      console.error("Get technician orders error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
