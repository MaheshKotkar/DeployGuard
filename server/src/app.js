import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import authRouter from "./routes/auth.routes.js";
import apiRouter from "./routes/api.routes.js";

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(","), credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use("/api/v1/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: "draft-7", legacyHeaders: false }));
  app.use("/api/v1/auth", authRouter);
  app.get("/api/v1/health", (req, res) => res.json({ success: true, message: "DeployGuard is healthy", data: { status: "ok" } }));
  app.use("/api/v1", rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: "draft-7", legacyHeaders: false }));
  app.use("/api/v1", apiRouter);
  app.use((req, res) => res.status(404).json({ success: false, message: "Route not found", errors: [] }));
  app.use((err, req, res, next) => {
    if (err?.code === 11000) {
      const keys = Object.keys(err.keyPattern || err.keyValue || {});
      const field = keys[0];
      if (field === "slug") {
        return res.status(409).json({
          success: false,
          message: "An application with this slug already exists",
          errors: [{ field: "slug", message: "This slug is already in use." }]
        });
      }
      if (field === "email") {
        return res.status(409).json({
          success: false,
          message: "An account with this email already exists",
          errors: [{ field: "email", message: "This email is already registered." }]
        });
      }
      return res.status(409).json({
        success: false,
        message: "A duplicate record already exists",
        errors: field ? [{ field, message: `This ${field} is already in use.` }] : []
      });
    }
    if (err?.issues) return res.status(422).json({ success: false, message: "Validation failed", errors: err.issues });
    const status = err.status || 500;
    res.status(status).json({ success: false, message: status === 500 && process.env.NODE_ENV === "production" ? "Internal server error" : err.message, errors: [] });
  });
  return app;
}
