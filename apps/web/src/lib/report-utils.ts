import { getDeadlineMeta } from "@/lib/deadline-utils";

import type { ReportStatus } from "@/types";

export const REPORT_MAX_FILE_SIZE = 20 * 1024 * 1024;

export type ReportSortField = "updatedAt" | "submittedAt" | "title" | "status";
export type ReportSortOrder = "asc" | "desc";

export type ReportListFilters = {
  page: number;
  limit: number;
  search?: string;
  status?: "ALL" | ReportStatus;
  subjectId?: string;
  groupId?: string;
  studentId?: string;
  taskId?: string;
  sortBy?: ReportSortField;
  sortOrder?: ReportSortOrder;
};

export function buildReportListQuery(filters: ReportListFilters) {
  const params = new URLSearchParams();

  params.set("page", String(filters.page));
  params.set("limit", String(filters.limit));

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  if (filters.status && filters.status !== "ALL") {
    params.set("status", filters.status);
  }

  if (filters.subjectId) {
    params.set("subjectId", filters.subjectId);
  }

  if (filters.groupId) {
    params.set("groupId", filters.groupId);
  }

  if (filters.studentId) {
    params.set("studentId", filters.studentId);
  }

  if (filters.taskId) {
    params.set("taskId", filters.taskId);
  }

  if (filters.sortBy) {
    params.set("sortBy", filters.sortBy);
  }

  if (filters.sortOrder) {
    params.set("sortOrder", filters.sortOrder);
  }

  return params.toString();
}

export { getDeadlineMeta };

export function canPreviewReport(fileUrl: string) {
  const normalizedPath = fileUrl.toLowerCase().split("?")[0] ?? "";
  return normalizedPath.endsWith(".pdf");
}

export function validateReportFile(file: File) {
  const extension = file.name.toLowerCase().split(".").pop();
  const allowedExtensions = new Set(["pdf", "docx", "zip"]);

  if (!extension || !allowedExtensions.has(extension)) {
    return "Допустимы только PDF, DOCX или ZIP";
  }

  if (file.size > REPORT_MAX_FILE_SIZE) {
    return "Файл слишком большой. Максимальный размер — 20 МБ";
  }

  return null;
}

export function formatFileSize(size: number) {
  if (size < 1024 * 1024) {
    return `${Math.round(size / 1024)} КБ`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
}
