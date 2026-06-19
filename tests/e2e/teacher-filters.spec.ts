import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("teacher can filter queue and open the full report card", async ({ page }) => {
  await loginAs(page, "teacher");
  await page.goto("/teacher");

  await expect(page.getByRole("heading", { name: "Проверка отчетов" })).toBeVisible();
  await page.getByPlaceholder("Поиск по студенту, отчету или заданию...").fill("Проект");
  await expect(page.getByText("Проект по информационным системам").first()).toBeVisible();

  await page.locator("select").first().selectOption("SUBMITTED");
  await expect(page.getByText("Проект по информационным системам").first()).toBeVisible();

  await page.getByText("Проект по информационным системам").first().click();
  await expect(page.getByText("Последние замечания и контекст")).toBeVisible();
  await page.getByRole("link", { name: "Открыть полную карточку" }).click();

  await page.waitForURL("**/reports/*");
  await expect(page.getByText("История проверки")).toBeVisible();
});
