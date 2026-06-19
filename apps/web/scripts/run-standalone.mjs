import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const appRoot = process.cwd();
const standaloneRoot = path.join(appRoot, ".next", "standalone", "apps", "web");
const standaloneNextDir = path.join(standaloneRoot, ".next");
const standaloneStaticDir = path.join(standaloneNextDir, "static");
const sourceStaticDir = path.join(appRoot, ".next", "static");
const sourcePublicDir = path.join(appRoot, "public");
const standalonePublicDir = path.join(standaloneRoot, "public");
const serverPath = path.join(standaloneRoot, "server.js");

if (!fs.existsSync(serverPath)) {
  console.error("Standalone server was not found. Run `npm run build --workspace @dpo/web` first.");
  process.exit(1);
}

fs.mkdirSync(standaloneNextDir, { recursive: true });

if (fs.existsSync(sourceStaticDir)) {
  fs.rmSync(standaloneStaticDir, { recursive: true, force: true });
  fs.cpSync(sourceStaticDir, standaloneStaticDir, { recursive: true });
}

if (fs.existsSync(sourcePublicDir)) {
  fs.rmSync(standalonePublicDir, { recursive: true, force: true });
  fs.mkdirSync(standalonePublicDir, { recursive: true });
  fs.cpSync(sourcePublicDir, standalonePublicDir, { recursive: true });
}

const child = spawn(process.execPath, [serverPath], {
  stdio: "inherit",
  env: {
    ...process.env,
    HOSTNAME: process.env.BIND_HOST ?? "0.0.0.0",
    PORT: process.env.PORT ?? "3000"
  }
});

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on("SIGTERM", () => forwardSignal("SIGTERM"));
process.on("SIGINT", () => forwardSignal("SIGINT"));

const signalExitCodes = {
  SIGINT: 130,
  SIGTERM: 143
};

child.on("exit", (code, signal) => {
  process.exit(code ?? (signal ? signalExitCodes[signal] ?? 0 : 0));
});
