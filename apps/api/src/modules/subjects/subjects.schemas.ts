import { z } from "zod";

export const subjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  teacherId: z.string().cuid()
});
