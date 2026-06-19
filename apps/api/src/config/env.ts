import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://postgres:postgres@localhost:5432/dpo_reports"),
  JWT_ACCESS_SECRET: z.string().min(1).default("super-secret-access-key"),
  JWT_REFRESH_SECRET: z.string().min(1).default("super-secret-refresh-key"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  API_PORT: z.coerce.number().default(4000),
  WEB_PORT: z.coerce.number().default(3000),
  NEXT_PUBLIC_API_URL: z.string().default("http://localhost:4000/api"),
  NEXT_PUBLIC_WS_URL: z.string().optional(),
  UPLOAD_DIR: z.string().default("./uploads")
});

const parsedEnv = envSchema.parse(process.env);

for (const [key, value] of Object.entries(parsedEnv)) {
  if (typeof process.env[key] === "undefined") {
    process.env[key] = String(value);
  }
}

export const env = parsedEnv;
