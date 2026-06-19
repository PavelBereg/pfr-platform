import path from "node:path";
import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("student can resubmit revised report from report details", async ({ page }) => {
  const fixturePath = path.resolve(process.cwd(), "tests/e2e/fixtures/upload-report.pdf");

  await loginAs(page, "student");
  await page.goto("/reports");
  await page.locator("a:visible", { hasText: "Отчет по практике" }).first().click();

  await expect(page.getByRole("heading", { name: "Отчет по практике" })).toBeVisible();
  await page.getByTestId("resubmit-file-input").setInputFiles(fixturePath);
  await page.getByPlaceholder("Что изменено в новой версии?").fill("Исправлены замечания и добавлен список литературы.");
  await page.getByTestId("resubmit-submit-button").click();

  await expect(page.getByText("Новая версия отправлена")).toBeVisible();
});
