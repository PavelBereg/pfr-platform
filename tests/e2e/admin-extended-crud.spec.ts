import { expect, test, type Page } from "@playwright/test";

import { loginAs } from "./utils/auth";

async function getOptionValueByText(page: Page, selector: string, text: string) {
  return page.locator(selector).evaluate((select, optionText) => {
    const option = Array.from((select as HTMLSelectElement).options).find((item) =>
      item.textContent?.includes(optionText as string)
    );

    return option?.value ?? "";
  }, text);
}

test("admin can complete extended CRUD for groups, subjects and deadlines", async ({ page }) => {
  const stamp = Date.now();
  const groupName = `CRUD-G-${stamp}`;
  const groupNameUpdated = `${groupName}-UPD`;
  const subjectName = `CRUD-S-${stamp}`;
  const subjectNameUpdated = `${subjectName}-UPD`;
  const deadlineTitle = `CRUD-D-${stamp}`;
  const deadlineTitleUpdated = `${deadlineTitle}-UPD`;

  await loginAs(page, "admin");

  await page.goto("/admin/groups");
  await page.getByTestId("create-group-button").click();
  await page.getByTestId("group-name-input").fill(groupName);
  await page.getByRole("button", { name: "Создать группу" }).click();
  await page.getByTestId("groups-search-input").fill(groupName);
  await expect(page.locator('[data-testid^="group-edit-"]:visible').first()).toBeVisible();
  await page.locator('[data-testid^="group-edit-"]:visible').first().click();
  await page.getByTestId("group-name-input").fill(groupNameUpdated);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await page.getByTestId("groups-search-input").fill(groupNameUpdated);
  await expect(page.locator('[data-testid^="group-edit-"]:visible').first()).toBeVisible();

  await page.goto("/admin/subjects");
  await page.getByTestId("create-subject-button").click();
  await page.getByTestId("subject-name-input").fill(subjectName);
  await page
    .getByPlaceholder("Краткое описание программы, формата и ожиданий по отчетности")
    .fill("Предмет для расширенного CRUD-потока администратора.");
  const teacherValue = await getOptionValueByText(
    page,
    "[data-testid='subject-teacher-select']",
    "Петров"
  );
  await page.getByTestId("subject-teacher-select").selectOption(teacherValue);
  await page.getByRole("button", { name: "Создать дисциплину" }).click();
  await page.getByTestId("subjects-search-input").fill(subjectName);
  await expect(page.locator('[data-testid^="subject-edit-"]:visible').first()).toBeVisible();
  await page.locator('[data-testid^="subject-edit-"]:visible').first().click();
  await page.getByTestId("subject-name-input").fill(subjectNameUpdated);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await page.getByTestId("subjects-search-input").fill(subjectNameUpdated);
  await expect(page.locator('[data-testid^="subject-edit-"]:visible').first()).toBeVisible();

  await page.goto("/admin/deadlines");
  await page.getByTestId("create-deadline-button").click();
  await page.getByTestId("deadline-title-input").fill(deadlineTitle);
  await page
    .getByPlaceholder("Описание работы, ожидаемый результат, обязательные разделы")
    .fill("Расширенный дедлайн для полного пользовательского сценария администратора.");
  await page
    .getByPlaceholder("Требования: формат, ГОСТ, структура, критерии оценки")
    .fill("DOCX, ГОСТ, выводы, список литературы.");
  const subjectValue = await getOptionValueByText(
    page,
    "[data-testid='deadline-subject-select']",
    subjectNameUpdated
  );
  await page.getByTestId("deadline-subject-select").selectOption(subjectValue);
  await page.getByTestId("deadline-date-input").fill("2026-08-20T11:30");
  await page.getByPlaceholder("Вложения, по одному в строке или через запятую").fill("memo.pdf");
  await page.getByRole("button", { name: "Создать дедлайн" }).click();

  await page.getByTestId("deadlines-search-input").fill(deadlineTitle);
  const createdDeadlineRow = page.locator("tr", { hasText: deadlineTitle }).first();
  await expect(createdDeadlineRow).toBeVisible();
  await createdDeadlineRow.getByRole("button", { name: "Изменить" }).click();
  await page.getByTestId("deadline-title-input").fill(deadlineTitleUpdated);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await page.getByTestId("deadlines-search-input").fill(deadlineTitleUpdated);
  const updatedDeadlineRow = page.locator("tr", { hasText: deadlineTitleUpdated }).first();
  await expect(updatedDeadlineRow).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await updatedDeadlineRow.getByRole("button", { name: "Удалить" }).click();
  await expect(page.getByText("Дедлайны не найдены")).toBeVisible();

  await page.goto("/admin/subjects");
  await page.getByTestId("subjects-search-input").fill(subjectNameUpdated);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator('[data-testid^="subject-delete-"]:visible').first().click();
  await expect(page.getByText("Дисциплины не найдены")).toBeVisible();

  await page.goto("/admin/groups");
  await page.getByTestId("groups-search-input").fill(groupNameUpdated);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator('[data-testid^="group-delete-"]:visible').first().click();
  await expect(page.getByText("Группы не найдены")).toBeVisible();
});
