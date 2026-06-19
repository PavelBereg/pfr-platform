import path from "node:path";

import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("student can analyze source text and generate gost docx", async ({ page }) => {
  await loginAs(page, "student");
  await page.goto("/generator");

  await expect(page.getByRole("heading", { name: "Автогенерация отчётов по ГОСТ" })).toBeVisible();

  const sourcePath = path.resolve(process.cwd(), "tests/e2e/fixtures/gost-source.txt");
  await page.locator('input[type="file"]').first().setInputFiles(sourcePath);
  await page.getByRole("button", { name: "Подготовить черновик по ГОСТ" }).click();

  await expect(page.getByText("Метаданные титульного листа")).toBeVisible();
  await expect(page.getByPlaceholder("Название отчёта")).toHaveValue("Отчет по учебной практике");

  await page.getByPlaceholder("Название отчёта").fill("Отчет для автоматической генерации");
  const [generateResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/gost-generator/generate") &&
        response.request().method() === "POST"
    ),
    page.getByRole("button", { name: "Сгенерировать готовый отчёт" }).click()
  ]);

  const responseBody = await generateResponse.text();
  expect(
    generateResponse.ok(),
    `Unexpected status ${generateResponse.status()}: ${responseBody}`
  ).toBeTruthy();

  await expect(page.getByText("Отчёт готов")).toBeVisible();
  await expect(page.getByRole("link", { name: "Скачать DOCX" })).toBeVisible();
});
