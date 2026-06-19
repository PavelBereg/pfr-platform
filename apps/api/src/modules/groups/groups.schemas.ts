import { z } from "zod";

export const groupSchema = z.object({
  name: z.string().trim().min(2).max(40)
});
