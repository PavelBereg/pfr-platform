import path from "node:path";

import type { Prisma } from "@prisma/client";

export const REPORT_UPLOAD_MAX_SIZE = 20 * 1024 * 1024;

export const reportSortFields = ["updatedAt", "submittedAt", "title", "status"] as const;
export const reportSortOrders = ["asc", "desc"] as const;

export type ReportSortField = (typeof reportSortFields)[number];
export type ReportSortOrder = (typeof reportSortOrders)[number];

const allowedExtensions = new Set([".pdf", ".docx", ".zip"]);
const allowedMimeTypes = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
  "application/x-zip-compressed",
  "multipart/x-zip",
  "application/octet-stream"
]);

export function buildReportOrderBy(
  sortBy: ReportSortField = "updatedAt",
  sortOrder: ReportSortOrder = "desc"
): Prisma.ReportOrderByWithRelationInput {
  switch (sortBy) {
    case "submittedAt":
      return { submittedAt: sortOrder };
    case "title":
      return { title: sortOrder };
    case "status":
      return { status: sortOrder };
    case "updatedAt":
    default:
      return { updatedAt: sortOrder };
  }
}

export function isDeadlineExceeded(deadline: Date, now = new Date()) {
  return deadline.getTime() < now.getTime();
}

export function validateReportUpload(file: { mimetype: string; originalname: string }) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (!allowedExtensions.has(extension)) {
    return "Допустимы только файлы PDF, DOCX или ZIP";
  }

  if (!allowedMimeTypes.has(file.mimetype)) {
    return "Файл имеет неподдерживаемый формат";
  }

  return null;
}
