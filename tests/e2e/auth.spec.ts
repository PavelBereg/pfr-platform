import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("student can sign in and reach dashboard", async ({ page }) => {
  await loginAs(page, "student");

  await expect(page.getByRole("heading", { name: "Главная" })).toBeVisible();
  await expect(page.getByText("Последние отчеты")).toBeVisible();
});
