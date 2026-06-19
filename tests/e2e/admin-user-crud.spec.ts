import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("admin can create, edit and delete a user from crm panel", async ({ page }) => {
  const stamp = Date.now();
  const email = `crm-user-${stamp}@example.com`;
  const updatedName = `CRM Пользователь ${stamp} Updated`;

  await loginAs(page, "admin");
  await page.goto("/admin/users");

  await page.getByRole("button", { name: "Добавить пользователя" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("ФИО").fill(`CRM Пользователь ${stamp}`);
  await dialog.getByPlaceholder("Email").fill(email);
  await dialog.getByPlaceholder("Пароль").fill("Password123!");
  await page.getByRole("button", { name: "Создать пользователя" }).click();

  await page.getByTestId("users-search-input").fill(email);
  const createdRow = page.locator("tr:visible", { hasText: email }).first();
  await expect(createdRow).toBeVisible();

  await createdRow.getByRole("button", { name: "Изменить" }).click();
  await page.getByRole("dialog").getByPlaceholder("ФИО").fill(updatedName);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();

  await page.getByTestId("users-search-input").fill(email);
  const updatedRow = page.locator("tr:visible", { hasText: email }).first();
  await expect(updatedRow).toContainText(updatedName);

  page.once("dialog", (dialog) => dialog.accept());
  await updatedRow.getByRole("button", { name: "Удалить" }).click();
  await expect(page.getByText("Пользователь удален")).toBeVisible();
});
