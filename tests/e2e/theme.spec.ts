import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("user can switch between light and dark themes", async ({ page }) => {
  await loginAs(page, "student");
  await page.goto("/settings");

  await page.getByTestId("theme-dark-button").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page).toHaveScreenshot("settings-dark.png", {
    fullPage: true
  });

  await page.getByTestId("theme-light-button").click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});
