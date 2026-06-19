import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("student can work with notification filters and mark feed as read", async ({ page }) => {
  await loginAs(page, "student");
  await page.goto("/notifications");

  await expect(page.getByRole("heading", { name: "Уведомления" })).toBeVisible();
  await page.getByRole("button", { name: "Комментарии" }).click();
  await expect(page.getByText("Непрочитанных:")).toBeVisible();

  await page.getByRole("button", { name: "Отметить все прочитанным" }).click();
  await expect(page.getByText("Все уведомления прочитаны")).toBeVisible();
  await expect(page.getByText("Непрочитанных: 0")).toBeVisible();
});
