import fs from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const baseUrl = process.env.UI_BASE_URL ?? "http://localhost:3000";
const videoOutputDir = path.join(root, "deliverables");
const scenarioOutput = path.join(videoOutputDir, "PFR_platform_for_student_report_Демо_сценарий.webm");
const uploadFixture = path.join(root, "tests", "e2e", "fixtures", "upload-report.pdf");
const gostFixture = path.join(root, "tests", "e2e", "fixtures", "gost-source.txt");
const themeMode = process.env.DEMO_THEME === "dark" ? "dark" : "light";
const themeStorageValue = JSON.stringify({ state: { theme: themeMode }, version: 0 });
const TIME_SCALE = 0.48;

function scaled(ms) {
  return Math.round(ms * TIME_SCALE);
}

async function nap(page, ms) {
  await page.waitForTimeout(scaled(ms));
}

async function waitAndPause(page, delay = 2400) {
  await page.waitForLoadState("networkidle");
  await nap(page, delay);
}

async function waitForLoginReady(page) {
  await page.locator('input[type="email"]').waitFor({ state: "visible", timeout: 30000 });
  await page.locator('input[type="password"]').waitFor({ state: "visible", timeout: 30000 });
}

async function demoCaption(page, title, body = "", delay = 3600) {
  await page.evaluate(({ title: captionTitle, body: captionBody }) => {
    const oldCaption = document.querySelector("[data-demo-caption]");
    oldCaption?.remove();

    const caption = document.createElement("div");
    caption.setAttribute("data-demo-caption", "true");
    caption.style.position = "fixed";
    caption.style.left = "32px";
    caption.style.bottom = "32px";
    caption.style.zIndex = "99999";
    caption.style.maxWidth = "520px";
    caption.style.padding = "18px 22px";
    caption.style.borderRadius = "24px";
    caption.style.border = "1px solid rgba(20, 64, 122, 0.18)";
    caption.style.background = "rgba(255, 255, 255, 0.88)";
    caption.style.boxShadow = "0 24px 70px rgba(15, 23, 42, 0.18)";
    caption.style.backdropFilter = "blur(18px)";
    caption.style.color = "#143f79";
    caption.style.fontFamily = "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
    caption.style.pointerEvents = "none";
    caption.innerHTML = `
      <div style="font-size: 12px; line-height: 1; letter-spacing: .22em; text-transform: uppercase; color: #b78a16; font-weight: 800; margin-bottom: 9px;">PFR Platform</div>
      <div style="font-size: 24px; line-height: 1.15; font-weight: 900; color: #143f79;">${captionTitle}</div>
      ${captionBody ? `<div style="font-size: 15px; line-height: 1.45; color: #4b5d78; margin-top: 8px;">${captionBody}</div>` : ""}
    `;
    document.body.appendChild(caption);
  }, { title, body });
  await nap(page, delay);
}

async function clearDemoCaption(page) {
  await page.evaluate(() => {
    document.querySelector("[data-demo-caption]")?.remove();
  });
}

async function slowScroll(page, steps = 4, delta = 260, pause = 650) {
  for (let index = 0; index < steps; index += 1) {
    await page.mouse.wheel(0, delta);
    await nap(page, pause);
  }
}

async function returnToTop(page) {
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  await nap(page, 1400);
}

async function showcasePage(page, target, options = {}) {
  const { pause = 9200, scroll = true, viaSidebar = null } = options;

  if (viaSidebar) {
    const link = page.getByRole("link", { name: new RegExp(viaSidebar, "i") }).first();
    if (await link.isVisible().catch(() => false)) {
      await link.click();
      await waitAndPause(page, 2200);
    } else {
      await page.goto(`${baseUrl}${target}`, { waitUntil: "networkidle" });
    }
  } else {
    await page.goto(`${baseUrl}${target}`, { waitUntil: "networkidle" });
  }

  await nap(page, pause + 1800);

  if (scroll) {
    await slowScroll(page, 4, 220, 820);
    await returnToTop(page);
    await nap(page, 1200);
  }
}

async function applyTheme(page) {
  await page.evaluate(({ value, mode }) => {
    window.localStorage.setItem("dpo-theme", value);
    document.documentElement.classList.toggle("dark", mode === "dark");
    document.documentElement.style.colorScheme = mode;
  }, { value: themeStorageValue, mode: themeMode });
}

async function clearSession(page) {
  await page.context().clearCookies();
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await applyTheme(page);
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await waitForLoginReady(page);
}

async function loginAsDemoRole(page, roleName) {
  const credentials = {
    Преподаватель: { email: "teacher@dpo.local", password: "Password123!" },
    Администратор: { email: "admin@dpo.local", password: "Password123!" },
    Студент: { email: "student@dpo.local", password: "Password123!" }
  };
  const current = credentials[roleName];

  if (!current) {
    throw new Error(`Неизвестная демо-роль: ${roleName}`);
  }

  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await waitForLoginReady(page);
  await nap(page, 1500);
  await typeSmooth(page.locator('input[type="email"]'), current.email);
  await typeSmooth(page.locator('input[type="password"]'), current.password);
  await nap(page, 900);
  await page.getByRole("button", { name: "Войти" }).click();
  await waitAndPause(page, 3800);
}

async function typeSmooth(locator, text) {
  await locator.click();
  await locator.clear();
  await locator.pressSequentially(text, { delay: 70 });
}

async function getOptionValueByText(host, selector, text) {
  return host.locator(selector).evaluate((select, optionText) => {
    const option = Array.from(select.options).find((item) => item.textContent?.includes(optionText));
    return option?.value ?? "";
  }, text);
}

async function recordStudentFlow(page, studentName, studentEmail, studentPassword, reportTitle) {
  await page.context().clearCookies();
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await applyTheme(page);
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await waitForLoginReady(page);
  await nap(page, 4500);

  await page.goto(`${baseUrl}/register`, { waitUntil: "networkidle" });
  await page.locator('input[name="fullName"]').waitFor({ state: "visible", timeout: 30000 });
  await nap(page, 3000);
  await typeSmooth(page.locator('input[name="fullName"]'), studentName);
  await typeSmooth(page.locator('input[name="email"]'), studentEmail);
  await typeSmooth(page.locator('input[name="password"]'), studentPassword);
  const groupValue = await getOptionValueByText(page, "select", "ИС-21");
  await page.locator("select").first().selectOption(groupValue);
  await nap(page, 1500);
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await waitAndPause(page, 5000);

  await showcasePage(page, "/dashboard", { pause: 9800, viaSidebar: "Главная" });
  await showcasePage(page, "/tasks", { pause: 8600, viaSidebar: "Задания" });
  await page.locator("button", { hasText: "Лабораторная работа №5" }).first().click();
  await nap(page, 3600);
  await slowScroll(page, 5, 200, 720);
  await page.goto(`${baseUrl}/reports`, { waitUntil: "networkidle" });
  await nap(page, 2200);
  await page.getByRole("button", { name: "Загрузить отчет" }).click();
  await nap(page, 1200);

  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 30000 });
  await dialog.locator('input[type="file"]').setInputFiles(uploadFixture);
  await dialog.locator('input:not([type="file"])').first().click();
  await dialog.locator('input:not([type="file"])').first().pressSequentially(reportTitle, { delay: 55 });
  const taskValue = await getOptionValueByText(dialog, "select", "Лабораторная работа №5");
  await dialog.locator("select").selectOption(taskValue);
  await dialog
    .locator("textarea")
    .pressSequentially("Демо-сценарий для защиты: загружена новая версия отчета с приложением.", { delay: 45 });
  await nap(page, 2200);
  await dialog.getByRole("button", { name: "Отправить на проверку" }).click();
  await page.getByText("Отчет отправлен на проверку").waitFor({ state: "visible" });
  await nap(page, 4200);

  await showcasePage(page, "/reports", { pause: 8800, viaSidebar: "Мои отчеты" });
  await page.locator("a:visible", { hasText: reportTitle }).first().click();
  await waitAndPause(page, 4200);
  await slowScroll(page, 6, 210, 760);
  await returnToTop(page);
  await nap(page, 2800);

  await showcasePage(page, "/calendar", { pause: 8600, viaSidebar: "Календарь" });
  await showcasePage(page, "/notifications", { pause: 7600, viaSidebar: "Уведомления" });
  await showcasePage(page, "/analytics", { pause: 7600, viaSidebar: "Аналитика" });
  await showcasePage(page, "/settings", { pause: 7200, viaSidebar: "Настройки" });

  await showcasePage(page, "/generator", { pause: 6200, viaSidebar: "ГОСТ-генератор" });
  await demoCaption(
    page,
    "ГОСТ-генератор отчётов",
    "Показываем отдельную продуктовую фичу: из исходного текста платформа собирает редактируемый черновик и выпускает DOCX по ГОСТ."
  );
  await page.locator('input[type="file"]').first().setInputFiles(gostFixture);
  await demoCaption(
    page,
    "1. Загружаем исходный документ",
    "В демо используется текстовый источник, но тот же сценарий работает для поддерживаемых файлов и шаблонов."
  );
  await page.getByRole("button", { name: "Подготовить черновик по ГОСТ" }).click();
  await demoCaption(
    page,
    "2. Система разбирает структуру",
    "Извлекаются название, разделы, список источников и рекомендации по оформлению."
  );
  await page.getByText("Метаданные титульного листа").waitFor({ state: "visible" });
  await page.getByPlaceholder("Название отчёта").fill("Демо-отчёт PFR Platform по ГОСТ");
  await nap(page, 2600);
  await slowScroll(page, 9, 220, 900);
  await demoCaption(
    page,
    "3. Проверяем редактируемые секции",
    "Перед выпуском студент может поправить заголовки, текст разделов, руководителя, вуз и список литературы."
  );
  await slowScroll(page, 5, 210, 880);
  await returnToTop(page);
  await demoCaption(
    page,
    "4. Генерируем готовый DOCX",
    "Стили, поля, шрифты, интервалы и базовая структура нормализуются автоматически."
  );
  await page.getByRole("button", { name: "Сгенерировать готовый отчёт" }).click();
  await page.getByText("Отчёт готов").waitFor({ state: "visible" });
  await page.getByRole("link", { name: "Скачать DOCX" }).waitFor({ state: "visible" });
  await demoCaption(
    page,
    "5. Результат готов к сдаче",
    "На экране появляется ссылка на скачивание DOCX и быстрый переход к загрузке отчёта в систему.",
    5200
  );
  await clearDemoCaption(page);
  await nap(page, 3200);
}

async function recordTeacherFlow(page, reportTitle) {
  await clearSession(page);
  await loginAsDemoRole(page, "Преподаватель");

  await showcasePage(page, "/teacher", { pause: 10400, viaSidebar: "Проверка отчетов" });
  await page.locator("tr", { hasText: reportTitle }).first().click();
  await nap(page, 3500);
  await page.getByRole("button", { name: "Требует доработки" }).click();
  await page
    .locator("textarea")
    .first()
    .pressSequentially(
      "Добавьте расширенные выводы, математическую интерпретацию метрик и финальный список источников по ГОСТ.",
      { delay: 40 }
    );
  await nap(page, 1500);
  await page.getByRole("button", { name: "Сохранить решение" }).click();
  await page.getByText("Решение сохранено").waitFor({ state: "visible" });
  await nap(page, 4200);

  await showcasePage(page, "/analytics", { pause: 9200, viaSidebar: "Аналитика" });
}

async function recordStudentRevisionFlow(page, studentEmail, studentPassword, reportTitle) {
  await clearSession(page);
  await waitForLoginReady(page);
  await typeSmooth(page.locator('input[type="email"]'), studentEmail);
  await typeSmooth(page.locator('input[type="password"]'), studentPassword);
  await page.getByRole("button", { name: "Войти" }).click();
  await waitAndPause(page, 3600);

  await showcasePage(page, "/notifications", { pause: 8200, viaSidebar: "Уведомления" });
  await page.getByRole("button", { name: /Отметить все прочитанным/i }).click();
  await nap(page, 2200);
  await showcasePage(page, "/reports", { pause: 7800, viaSidebar: "Мои отчеты" });
  await page.locator("a:visible", { hasText: reportTitle }).first().click();
  await waitAndPause(page, 3400);
  await slowScroll(page, 5, 220, 800);
  await returnToTop(page);
  await nap(page, 2000);
}

async function recordAdminFlow(page) {
  await clearSession(page);
  await loginAsDemoRole(page, "Администратор");

  await showcasePage(page, "/admin/users", { pause: 9800, viaSidebar: "Пользователи" });
  await page.getByRole("button", { name: /Экспорт/i }).click();
  await nap(page, 2600);

  await showcasePage(page, "/admin/groups", { pause: 8600, viaSidebar: "Группы" });
  await page.getByRole("button", { name: /Добавить группу|Создать группу/i }).click();
  await nap(page, 2200);
  await page.keyboard.press("Escape");
  await nap(page, 1600);

  await showcasePage(page, "/admin/subjects", { pause: 8600, viaSidebar: "Дисциплины" });
  await page.getByRole("button", { name: /Добавить дисциплину|Создать дисциплину/i }).click();
  await nap(page, 2200);
  await page.keyboard.press("Escape");
  await nap(page, 1600);

  await showcasePage(page, "/admin/deadlines", { pause: 9200, viaSidebar: "Дедлайны" });
  await page.getByRole("button", { name: /Новый дедлайн|Новое задание|Добавить дедлайн|Создать дедлайн/i }).click();
  await nap(page, 2400);
  await page.keyboard.press("Escape");
  await nap(page, 1600);

  await showcasePage(page, "/analytics", { pause: 9600, viaSidebar: "Аналитика" });
  await showcasePage(page, "/settings", { pause: 7600, viaSidebar: "Настройки" });
}

async function main() {
  await fs.mkdir(videoOutputDir, { recursive: true });

  const browser = await chromium.launch({
    headless: true,
    slowMo: 240
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    colorScheme: themeMode,
    acceptDownloads: true,
    recordVideo: {
      dir: path.join(root, "outputs", "demo-video"),
      size: { width: 1440, height: 960 }
    }
  });
  await context.addInitScript(({ value, mode }) => {
    window.localStorage.setItem("dpo-theme", value);
    document.documentElement.classList.toggle("dark", mode === "dark");
    document.documentElement.style.colorScheme = mode;
  }, { value: themeStorageValue, mode: themeMode });

  const page = await context.newPage();
  const video = page.video();
  const stamp = Date.now();
  const studentName = `Демо Студент ${stamp}`;
  const studentEmail = `pfr-demo-${stamp}@example.com`;
  const studentPassword = "Password123!";
  const reportTitle = `Демо-отчет ${stamp}`;

  await recordStudentFlow(page, studentName, studentEmail, studentPassword, reportTitle);
  await recordTeacherFlow(page, reportTitle);
  await recordStudentRevisionFlow(page, studentEmail, studentPassword, reportTitle);
  await recordAdminFlow(page);

  await context.close();

  if (!video) {
    throw new Error("Не удалось получить ссылку на записанное видео.");
  }

  await video.saveAs(scenarioOutput);
  await browser.close();
  console.log(scenarioOutput);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
