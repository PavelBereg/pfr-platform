import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.02
    }
  },
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  webServer: [
    {
      command: "npm run dev --workspace @dpo/api",
      url: "http://localhost:4000/api/health",
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      command: "npm run dev --workspace @dpo/web",
      url: "http://localhost:3000/login",
      reuseExistingServer: true,
      timeout: 120_000
    }
  ],
  reporter: [["list"], ["html", { open: "never" }]]
});
