import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import fs from "node:fs";
import morgan from "morgan";
import { StatusCodes } from "http-status-codes";

import { AppError } from "./common/errors/app-error.js";
import { resolveUploadPath } from "./common/utils/paths.js";
import { env } from "./config/env.js";
import { errorHandler } from "./common/middleware/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { groupsRouter } from "./modules/groups/groups.routes.js";
import { subjectsRouter } from "./modules/subjects/subjects.routes.js";
import { tasksRouter } from "./modules/tasks/tasks.routes.js";
import { reportsRouter } from "./modules/reports/reports.routes.js";
import { commentsRouter } from "./modules/comments/comments.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { analyticsRouter } from "./modules/analytics/analytics.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { gostGeneratorRouter } from "./modules/gost-generator/gost-generator.routes.js";
import { prisma } from "./lib/prisma.js";

const uploadPath = resolveUploadPath();
fs.mkdirSync(uploadPath, { recursive: true });

const allowedOrigins = new Set([
  `http://localhost:${env.WEB_PORT}`,
  `http://127.0.0.1:${env.WEB_PORT}`
]);

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }

        callback(new Error("CORS origin is not allowed"));
      },
      credentials: true
    })
  );
  app.use(cookieParser());
  app.use(express.json());
  app.use(morgan("dev"));
  app.use("/uploads", express.static(uploadPath));

  app.get("/api/health", (_request, response) => {
    response.json({
      status: "ok",
      service: "dpo-report-api"
    });
  });

  app.get("/api/ready", async (_request, response, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      response.json({
        status: "ready",
        database: "ok"
      });
    } catch (error) {
      next(new AppError(StatusCodes.SERVICE_UNAVAILABLE, "Database is not ready"));
    }
  });

  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/groups", groupsRouter);
  app.use("/api/subjects", subjectsRouter);
  app.use("/api/tasks", tasksRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/comments", commentsRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/gost-generator", gostGeneratorRouter);

  app.use("/api", (_request, _response, next) => {
    next(new AppError(StatusCodes.NOT_FOUND, "API route not found"));
  });

  app.use(errorHandler);

  return app;
}
