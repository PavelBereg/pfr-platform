import { z } from "zod";

export const commentSchema = z.object({
  reportId: z.string().cuid(),
  text: z.string().min(3)
});
