import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("admin can import a user and archive it from CRM panel", async ({ page }) => {
  const stamp = Date.now();
  const email = `imported-${stamp}@example.com`;

  await loginAs(page, "admin");
  await page.goto("/admin/users");

  await page.getByRole("button", { name: "Импорт CSV" }).click();
  await page
    .getByTestId("users-import-textarea")
    .fill(`fullName;email;role;group\nИмпорт Тест;${email};student;ИС-21`);
  await page.getByRole("button", { name: "Запустить импорт" }).click();
  await expect(page.getByText("Импорт завершен")).toBeVisible();

  await page.getByTestId("users-search-input").fill(email);
  const activeRow = page.locator("tr:visible", { hasText: email }).first();
  await expect(activeRow).toBeVisible();

  await activeRow.locator("input[type='checkbox']").check();
  await page.getByRole("button", { name: "В архив" }).first().click();
  await expect(page.getByText("Массовое действие выполнено")).toBeVisible();

  await page.getByTestId("users-archived-filter").selectOption("archived");
  await page.getByTestId("users-search-input").fill(email);
  const archivedRow = page.locator("tr:visible", { hasText: email }).first();
  await expect(archivedRow).toBeVisible();
  await expect(page.getByText("Архив").first()).toBeVisible();
});
