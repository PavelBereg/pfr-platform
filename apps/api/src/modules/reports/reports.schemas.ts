import { ReportStatus } from "@prisma/client";
import { z } from "zod";

import { reportSortFields, reportSortOrders } from "./reports.utils.js";

export const reportQuerySchema = z.object({
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
  search: z.string().optional(),
  status: z.nativeEnum(ReportStatus).optional(),
  subjectId: z.string().optional(),
  groupId: z.string().optional(),
  studentId: z.string().optional(),
  taskId: z.string().optional(),
  sortBy: z.enum(reportSortFields).optional(),
  sortOrder: z.enum(reportSortOrders).optional()
});

export const submitReportSchema = z.object({
  title: z.string().min(3),
  taskId: z.string().cuid(),
  comment: z.string().optional()
});

export const reviewReportSchema = z.object({
  status: z.enum(["IN_REVIEW", "NEEDS_REVISION", "ACCEPTED", "REJECTED"]),
  comment: z.string().min(3).optional()
});
