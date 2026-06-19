import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test.describe("responsive checkpoints", () => {
  test("login page matches mobile snapshot", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");

    await expect(page).toHaveScreenshot("login-mobile.png", {
      fullPage: true
    });
  });

  test("admin deadlines page matches tablet snapshot", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await loginAs(page, "admin");
    await page.goto("/admin/deadlines");
    await page
      .getByPlaceholder("Поиск по названию, описанию или требованиям...")
      .fill("Курсовая работа");
    await page.waitForTimeout(400);

    await expect(page).toHaveScreenshot("admin-deadlines-tablet.png", {
      fullPage: true
    });
  });
});
