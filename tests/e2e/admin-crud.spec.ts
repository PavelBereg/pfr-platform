import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

async function getOptionValueByText(
  page: Parameters<typeof loginAs>[0],
  selector: string,
  text: string
) {
  return page.locator(selector).evaluate((select, optionText) => {
    const option = Array.from((select as HTMLSelectElement).options).find((item) =>
      item.textContent?.includes(optionText as string)
    );

    return option?.value ?? "";
  }, text);
}

test("admin can create group, subject and deadline", async ({ page }) => {
  const stamp = Date.now();
  const groupName = `E2E-${stamp}`;
  const subjectName = `Тестовая дисциплина ${stamp}`;
  const deadlineTitle = `Дедлайн ${stamp}`;

  await loginAs(page, "admin");

  await page.goto("/admin/groups");
  await page.getByTestId("create-group-button").click();
  await page.getByTestId("group-name-input").fill(groupName);
  await page.getByRole("button", { name: "Создать группу" }).click();
  await expect(page.getByRole("cell", { name: groupName }).first()).toBeVisible();

  await page.goto("/admin/subjects");
  await page.getByTestId("create-subject-button").click();
  await page.getByTestId("subject-name-input").fill(subjectName);
  await page.getByPlaceholder("Краткое описание программы, формата и ожиданий по отчетности").fill(
    "Дисциплина для проверки полного CRUD-сценария в E2E."
  );
  const teacherValue = await page
    .locator("[data-testid='subject-teacher-select']")
    .evaluate((select) => (select as HTMLSelectElement).options[1]?.value ?? "");
  await page.getByTestId("subject-teacher-select").selectOption(teacherValue);
  await page.getByRole("button", { name: "Создать дисциплину" }).click();
  await expect(page.getByRole("cell", { name: subjectName }).first()).toBeVisible();

  await page.goto("/admin/deadlines");
  await page.getByTestId("create-deadline-button").click();
  await page.getByTestId("deadline-title-input").fill(deadlineTitle);
  await page
    .getByPlaceholder("Описание работы, ожидаемый результат, обязательные разделы")
    .fill("Проверяем, что администратор может выпустить новый дедлайн через UI.");
  await page
    .getByPlaceholder("Требования: формат, ГОСТ, структура, критерии оценки")
    .fill("PDF или DOCX, титульный лист, выводы.");
  const subjectValue = await getOptionValueByText(
    page,
    "[data-testid='deadline-subject-select']",
    subjectName
  );
  await page.getByTestId("deadline-subject-select").selectOption(subjectValue);
  await page.getByTestId("deadline-date-input").fill("2026-07-15T10:30");
  await page
    .getByPlaceholder("Вложения, по одному в строке или через запятую")
    .fill("brief.pdf\ntemplate.docx");
  await page.getByRole("button", { name: "Создать дедлайн" }).click();

  await expect(page.getByRole("cell", { name: deadlineTitle }).first()).toBeVisible();
});
