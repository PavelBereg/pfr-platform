import path from "node:path";

import { expect, test, type Locator, type Page } from "@playwright/test";

async function getOptionValueByText(host: Page | Locator, selector: string, text: string) {
  return host.locator(selector).evaluate((select, optionText) => {
    const option = Array.from((select as HTMLSelectElement).options).find((item) =>
      item.textContent?.includes(optionText as string)
    );

    return option?.value ?? "";
  }, text);
}

test("new student can register and complete the main learning journey", async ({ page }) => {
  const stamp = Date.now();
  const email = `student-journey-${stamp}@example.com`;
  const fixturePath = path.resolve(process.cwd(), "tests/e2e/fixtures/upload-report.pdf");
  const reportTitle = `Лабораторная работа №5 — автотест ${stamp}`;

  await page.goto("/register");
  await page.getByPlaceholder("ФИО").fill(`Автотест Студент ${stamp}`);
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Пароль").fill("Password123!");

  const groupValue = await getOptionValueByText(page, "select", "ИС-21");
  await page.locator("select").first().selectOption(groupValue);
  await page.getByRole("button", { name: "Создать аккаунт" }).click();

  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { name: "Главная" })).toBeVisible();

  await page.goto("/tasks");
  await page.getByPlaceholder("Поиск по названию, описанию или дисциплине...").fill("Лабораторная");
  await page.locator("button", { hasText: "Лабораторная работа №5" }).first().click();
  await expect(page.getByRole("button", { name: "Сдать отчет по заданию" })).toBeVisible();
  await page.getByRole("button", { name: "Сдать отчет по заданию" }).click();

  await page.waitForURL("**/reports**");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid="upload-report-file-input"]').setInputFiles(fixturePath);
  await dialog.getByPlaceholder("Отчет по практике").fill(reportTitle);

  const taskValue = await getOptionValueByText(
    dialog,
    "select",
    "Лабораторная работа №5"
  );
  await dialog.locator("select").selectOption(taskValue);
  await dialog
    .getByPlaceholder("Кратко опишите, что обновили или на что обратить внимание.")
    .fill("Автоматический сценарий: первая отправка отчета новым студентом.");
  await dialog.getByRole("button", { name: "Отправить на проверку" }).click();

  await expect(page.getByText("Отчет отправлен на проверку")).toBeVisible();
  await expect(page.locator("a:visible", { hasText: reportTitle }).first()).toBeVisible();
  await page.locator("a:visible", { hasText: reportTitle }).first().click();
  await expect(page.getByRole("heading", { name: reportTitle })).toBeVisible();

  await page.goto("/settings");
  await page.getByPlaceholder("@telegram_handle").fill(`@journey_${stamp}`);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByText("Профиль обновлен")).toBeVisible();

  await page.goto("/calendar");
  await expect(page.getByRole("heading", { name: "Календарь дедлайнов" })).toBeVisible();
  await expect(page.getByText("Месячный обзор")).toBeVisible();
});
