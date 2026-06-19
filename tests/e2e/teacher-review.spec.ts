import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("teacher can review report from queue", async ({ page }) => {
  await loginAs(page, "teacher");
  await page.goto("/teacher");

  await expect(page.getByRole("heading", { name: "Проверка отчетов" })).toBeVisible();
  await page.locator("tr", { hasText: "Проект по информационным системам" }).first().click();
  await page.getByRole("button", { name: "Требует доработки" }).click();
  await page
    .getByPlaceholder("Например: доработайте выводы, добавьте источники и уточните оформление.")
    .fill("E2E-проверка: добавьте больше конкретики в выводах и оформите список источников.");
  await page.getByRole("button", { name: "Сохранить решение" }).click();

  await expect(page.getByText("Решение сохранено")).toBeVisible();
});
