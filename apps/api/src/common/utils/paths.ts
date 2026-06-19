import path from "node:path";
import { fileURLToPath } from "node:url";

import { env } from "../../config/env.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
export const apiRootDirectory = path.resolve(currentDirectory, "../../..");

export function resolveApiPath(...segments: string[]) {
  return path.resolve(apiRootDirectory, ...segments);
}

export function resolveUploadPath(...segments: string[]) {
  return path.resolve(apiRootDirectory, env.UPLOAD_DIR, ...segments);
}
