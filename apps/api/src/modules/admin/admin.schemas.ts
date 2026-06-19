import { Role } from "@prisma/client";
import { z } from "zod";

export const adminUserSchema = z.object({
  fullName: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(8).optional(),
  telegramHandle: z
    .string()
    .trim()
    .regex(/^@?[a-zA-Z0-9_]{5,32}$/)
    .transform((value) => (value.startsWith("@") ? value : `@${value}`))
    .nullable()
    .optional(),
  role: z.nativeEnum(Role),
  groupId: z.string().cuid().nullable().optional()
});

export const adminUserBulkSchema = z
  .object({
    ids: z.array(z.string().cuid()).min(1),
    action: z.enum(["ARCHIVE", "RESTORE", "SET_ROLE", "ASSIGN_GROUP", "CLEAR_GROUP"]),
    role: z.nativeEnum(Role).optional(),
    groupId: z.string().cuid().nullable().optional()
  })
  .superRefine((value, context) => {
    if (value.action === "SET_ROLE" && !value.role) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Для смены роли нужно передать role",
        path: ["role"]
      });
    }

    if (value.action === "ASSIGN_GROUP" && !value.groupId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Для назначения группы нужно передать groupId",
        path: ["groupId"]
      });
    }
  });

export const adminUserImportSchema = z.object({
  csv: z.string().min(3),
  mode: z.enum(["create", "upsert"]).default("upsert")
});
