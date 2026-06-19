import fs from "node:fs/promises";
import path from "node:path";

import { chromium, devices } from "@playwright/test";

const baseUrl = process.env.UI_BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = path.resolve(process.cwd(), "outputs/browser-qa");

async function ensureDir() {
  await fs.mkdir(outputDir, { recursive: true });
}

async function loginWithDemoRole(page, roleName) {
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: new RegExp(roleName, "i") }).click();
  await page.getByRole("button", { name: "Войти" }).click();
  await page.getByRole("heading", { name: "Главная" }).waitFor({ state: "visible" });
}

async function main() {
  await ensureDir();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    colorScheme: "light"
  });
  const page = await context.newPage();

  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(outputDir, "pfr-login-final.png"), fullPage: false });

  await loginWithDemoRole(page, "Студент");
  await page.screenshot({ path: path.join(outputDir, "pfr-dashboard-final.png"), fullPage: false });

  await page.goto(`${baseUrl}/reports`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Мои отчеты" }).waitFor({ state: "visible" });
  await page.screenshot({ path: path.join(outputDir, "pfr-reports-final.png"), fullPage: false });

  await page.locator('main a[href^="/reports/"]:visible').first().click();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outputDir, "pfr-report-detail-final.png"), fullPage: false });

  await page.goto(`${baseUrl}/generator`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Автогенерация отчётов по ГОСТ" }).waitFor({ state: "visible" });
  await page.screenshot({ path: path.join(outputDir, "pfr-generator-final.png"), fullPage: false });

  const adminContext = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    colorScheme: "light"
  });
  const adminPage = await adminContext.newPage();
  await loginWithDemoRole(adminPage, "Администратор");
  await adminPage.goto(`${baseUrl}/admin/users`, { waitUntil: "networkidle" });
  await adminPage.getByRole("heading", { name: "Пользователи" }).waitFor({ state: "visible" });
  await adminPage.screenshot({ path: path.join(outputDir, "pfr-admin-users-final.png"), fullPage: false });
  await adminContext.close();

  const mobileContext = await browser.newContext({
    ...devices["iPhone 13"],
    colorScheme: "light"
  });
  const mobilePage = await mobileContext.newPage();
  await loginWithDemoRole(mobilePage, "Студент");
  await mobilePage.goto(`${baseUrl}/reports`, { waitUntil: "networkidle" });
  await mobilePage.getByRole("heading", { name: "Мои отчеты" }).waitFor({ state: "visible" });
  await mobilePage.screenshot({ path: path.join(outputDir, "pfr-reports-mobile-final.png"), fullPage: false });
  await mobileContext.close();

  await context.close();
  await browser.close();

  console.log(`Saved screenshots to ${outputDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
