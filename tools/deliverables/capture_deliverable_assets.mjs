import fs from "node:fs/promises";
import path from "node:path";

import { chromium, devices } from "@playwright/test";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const baseUrl = process.env.UI_BASE_URL ?? "http://localhost:3000";
const outputDir = path.join(root, "deliverables", "assets");
const sourceFixture = path.join(root, "tests", "e2e", "fixtures", "gost-source.txt");
const themeStorageValue = JSON.stringify({ state: { theme: "dark" }, version: 0 });

async function ensureDir() {
  await fs.mkdir(outputDir, { recursive: true });
}

async function enableDarkTheme(context) {
  await context.addInitScript((value) => {
    window.localStorage.setItem("dpo-theme", value);
  }, themeStorageValue);
}

async function loginWithCredentials(page, email, password, expectedHeading = "Главная") {
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.getByRole("heading", { name: expectedHeading }).waitFor({ state: "visible" });
}

async function captureDesktop(page, fileName) {
  await page.screenshot({
    path: path.join(outputDir, fileName),
    fullPage: false
  });
}

async function prepareGenerator(page) {
  await page.goto(`${baseUrl}/generator`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Автогенерация отчётов по ГОСТ" }).waitFor({ state: "visible" });
  await page.locator('input[type="file"]').first().setInputFiles(sourceFixture);
  await page.getByRole("button", { name: "Подготовить черновик по ГОСТ" }).click();
  await page.getByText("Метаданные титульного листа").waitFor({ state: "visible" });
}

async function main() {
  await ensureDir();

  const browser = await chromium.launch({ headless: true });

  const studentContext = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark",
    acceptDownloads: true
  });
  await enableDarkTheme(studentContext);
  const studentPage = await studentContext.newPage();

  await studentPage.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await captureDesktop(studentPage, "login.png");

  await loginWithCredentials(studentPage, "student@dpo.local", "Password123!");
  await captureDesktop(studentPage, "dashboard.png");

  await studentPage.goto(`${baseUrl}/reports`, { waitUntil: "networkidle" });
  await studentPage.getByRole("heading", { name: "Мои отчеты" }).waitFor({ state: "visible" });
  await captureDesktop(studentPage, "reports.png");

  await studentPage.locator('main a[href^="/reports/"]:visible').first().click();
  await studentPage.waitForLoadState("networkidle");
  await studentPage.getByRole("heading").first().waitFor({ state: "visible" });
  await captureDesktop(studentPage, "report-detail.png");

  await studentPage.goto(`${baseUrl}/calendar`, { waitUntil: "networkidle" });
  await studentPage.getByRole("heading", { name: "Календарь дедлайнов" }).waitFor({ state: "visible" });
  await captureDesktop(studentPage, "calendar.png");

  await studentPage.goto(`${baseUrl}/notifications`, { waitUntil: "networkidle" });
  await studentPage.getByRole("heading", { name: "Уведомления" }).waitFor({ state: "visible" });
  await captureDesktop(studentPage, "notifications.png");

  await studentPage.goto(`${baseUrl}/analytics`, { waitUntil: "networkidle" });
  await studentPage.getByRole("heading", { name: "Аналитика" }).waitFor({ state: "visible" });
  await captureDesktop(studentPage, "analytics.png");

  await prepareGenerator(studentPage);
  await captureDesktop(studentPage, "generator.png");

  const teacherContext = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark"
  });
  await enableDarkTheme(teacherContext);
  const teacherPage = await teacherContext.newPage();
  await loginWithCredentials(teacherPage, "teacher@dpo.local", "Password123!");
  await teacherPage.goto(`${baseUrl}/teacher`, { waitUntil: "networkidle" });
  await teacherPage.getByRole("heading", { name: "Проверка отчетов" }).waitFor({ state: "visible" });
  await teacherPage.locator("tr", { hasText: "Отчет по практике" }).first().click();
  await teacherPage.waitForTimeout(400);
  await captureDesktop(teacherPage, "teacher.png");

  const adminContext = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    colorScheme: "dark"
  });
  await enableDarkTheme(adminContext);
  const adminPage = await adminContext.newPage();
  await loginWithCredentials(adminPage, "admin@dpo.local", "Password123!");
  await adminPage.goto(`${baseUrl}/admin/users`, { waitUntil: "networkidle" });
  await adminPage.getByRole("heading", { name: "Пользователи" }).waitFor({ state: "visible" });
  await captureDesktop(adminPage, "admin-users.png");

  await adminPage.goto(`${baseUrl}/settings`, { waitUntil: "networkidle" });
  await adminPage.getByRole("heading", { name: "Настройки" }).waitFor({ state: "visible" });
  await captureDesktop(adminPage, "settings.png");

  const mobileContext = await browser.newContext({
    ...devices["iPhone 13"],
    colorScheme: "dark"
  });
  await enableDarkTheme(mobileContext);
  const mobilePage = await mobileContext.newPage();
  await loginWithCredentials(mobilePage, "student@dpo.local", "Password123!");
  await mobilePage.screenshot({
    path: path.join(outputDir, "mobile-dashboard.png"),
    fullPage: false
  });

  await studentContext.close();
  await teacherContext.close();
  await adminContext.close();
  await mobileContext.close();
  await browser.close();

  console.log(`Saved deliverable assets to ${outputDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
