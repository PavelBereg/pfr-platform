import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test("student sees report status update without manual refresh", async ({ browser }) => {
  const studentContext = await browser.newContext();
  const teacherContext = await browser.newContext();
  const studentPage = await studentContext.newPage();
  const teacherPage = await teacherContext.newPage();

  await loginAs(studentPage, "student");
  await studentPage.goto("/reports");
  await studentPage.locator("a:visible", { hasText: "Отчет по практике" }).first().click();
  await expect(studentPage.getByTestId("report-status-badge")).toContainText("Требует доработки");

  await loginAs(teacherPage, "teacher");
  await teacherPage.goto("/teacher");
  await teacherPage.locator("tr", { hasText: "Отчет по практике" }).first().click();
  await teacherPage.getByRole("button", { name: "Отклонить отчет" }).click();
  await teacherPage
    .getByPlaceholder("Например: доработайте выводы, добавьте источники и уточните оформление.")
    .fill("Realtime E2E: пока отклоняем работу, чтобы проверить обновление статуса без refresh.");
  await teacherPage.getByRole("button", { name: "Сохранить решение" }).click();
  await expect(teacherPage.getByText("Решение сохранено")).toBeVisible();

  await expect(studentPage.getByTestId("report-status-badge")).toContainText("Отклонен");

  await studentContext.close();
  await teacherContext.close();
});
