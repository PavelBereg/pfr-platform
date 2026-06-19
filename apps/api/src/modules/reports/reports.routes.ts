import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { Router } from "express";
import multer from "multer";
import { Role } from "@prisma/client";

import { AppError } from "../../common/errors/app-error.js";
import { requireAuth, requireRoles } from "../../common/middleware/auth.js";
import { resolveUploadPath } from "../../common/utils/paths.js";
import { validate } from "../../common/middleware/validate.js";
import {
  getReportById,
  listReports,
  recalculateReportInsight,
  resubmitReport,
  reviewReport,
  submitReport
} from "./reports.service.js";
import { reportQuerySchema, reviewReportSchema, submitReportSchema } from "./reports.schemas.js";
import { REPORT_UPLOAD_MAX_SIZE, validateReportUpload } from "./reports.utils.js";

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => {
    const destination = resolveUploadPath();
    fs.mkdirSync(destination, { recursive: true });
    callback(null, destination);
  },
  filename: (request, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const base =
      path
      .basename(file.originalname, extension)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 80)
      .replace(/^-|-$/g, "") || "report";
    callback(null, `${request.user?.id ?? "guest"}-${Date.now()}-${base}${extension}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (_request, file, callback) => {
    const validationMessage = validateReportUpload(file);

    if (validationMessage) {
      callback(new AppError(422, validationMessage));
      return;
    }

    callback(null, true);
  },
  limits: {
    fileSize: REPORT_UPLOAD_MAX_SIZE
  }
});

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

function safeRemoveFile(filePath?: string) {
  if (!filePath) {
    return;
  }

  fs.rm(filePath, { force: true }, () => undefined);
}

function runReportUpload(request: Request, response: Response) {
  return new Promise<void>((resolve, reject) => {
    upload.single("file")(request, response, (error) => {
      if (!error) {
        resolve();
        return;
      }

      if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
        reject(new AppError(422, "Файл слишком большой. Максимальный размер — 20 МБ"));
        return;
      }

      reject(error);
    });
  });
}

reportsRouter.get("/", validate(reportQuerySchema, "query"), async (request, response, next) => {
  try {
    response.json(await listReports(request.query, request.user!));
  } catch (error) {
    next(error);
  }
});

reportsRouter.get("/:id", async (request, response, next) => {
  try {
    response.json(await getReportById(request.params.id, request.user!));
  } catch (error) {
    next(error);
  }
});

reportsRouter.post("/:id/insight/recalculate", async (request, response, next) => {
  try {
    response.json(await recalculateReportInsight(request.params.id, request.user!));
  } catch (error) {
    next(error);
  }
});

reportsRouter.post("/", async (request, response, next) => {
  try {
    await runReportUpload(request, response);
    const parsed = submitReportSchema.safeParse(request.body);

    if (!parsed.success) {
      throw new AppError(422, "Ошибка валидации", parsed.error.flatten().fieldErrors);
    }

    if (!request.file) {
      throw new AppError(422, "Нужно приложить файл отчета");
    }

    const fileUrl = `/uploads/${request.file.filename}`;
    response.status(201).json(await submitReport(request.user!, parsed.data, fileUrl));
  } catch (error) {
    safeRemoveFile(request.file?.path);
    next(error);
  }
});

reportsRouter.post("/:id/resubmit", async (request, response, next) => {
  try {
    await runReportUpload(request, response);
    if (!request.file) {
      throw new AppError(422, "Нужно приложить файл отчета");
    }

    const comment = typeof request.body.comment === "string" ? request.body.comment : undefined;
    const fileUrl = `/uploads/${request.file.filename}`;

    response.json(await resubmitReport(String(request.params.id), request.user!, comment, fileUrl));
  } catch (error) {
    safeRemoveFile(request.file?.path);
    next(error);
  }
});

reportsRouter.patch(
  "/:id/review",
  requireRoles(Role.ADMIN, Role.TEACHER),
  validate(reviewReportSchema),
  async (request, response, next) => {
    try {
      response.json(await reviewReport(String(request.params.id), request.user!, request.body));
    } catch (error) {
      next(error);
    }
  }
);
