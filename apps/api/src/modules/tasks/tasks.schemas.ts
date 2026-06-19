import { z } from "zod";

export const taskSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2500),
  requirements: z.string().trim().max(2500).optional(),
  subjectId: z.string().cuid(),
  deadline: z.string().datetime(),
  attachments: z.array(z.string().trim().min(1).max(255)).max(10).default([])
});

export const taskQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  search: z.string().trim().max(120).optional(),
  subjectId: z.string().cuid().optional(),
  deadlineState: z.enum(["UPCOMING", "DUE_SOON", "OVERDUE"]).optional()
});
