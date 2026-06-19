import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("report details shows AI insight and plagiarism demo block", async ({ page }) => {
  await loginAs(page, "student");
  await page.goto("/reports");
  await page.locator("a:visible", { hasText: "Отчет по практике" }).first().click();

  await expect(page.getByText("AI-анализ и антиплагиат")).toBeVisible();
  await expect(page.getByText("Structure score")).toBeVisible();
  await expect(page.getByText("Similarity risk")).toBeVisible();
});
