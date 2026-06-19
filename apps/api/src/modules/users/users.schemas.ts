import { Role } from "@prisma/client";
import { z } from "zod";

export const userQuerySchema = z.object({
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
  search: z.string().optional(),
  role: z.nativeEnum(Role).optional(),
  groupId: z.string().optional(),
  archived: z.enum(["active", "archived", "all"]).optional()
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(3).optional(),
  telegramHandle: z
    .string()
    .trim()
    .regex(/^@?[a-zA-Z0-9_]{5,32}$/)
    .transform((value) => (value.startsWith("@") ? value : `@${value}`))
    .nullable()
    .optional()
});
