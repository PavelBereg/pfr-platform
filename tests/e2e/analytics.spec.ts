import { expect, test } from "@playwright/test";

import { loginAs } from "./utils/auth";

test.describe("role-based analytics", () => {
  test("student sees personal analytics", async ({ page }) => {
    await loginAs(page, "student");
    await page.goto("/analytics");

    await expect(page.getByText("Личный трек успеваемости")).toBeVisible();
    await expect(page.getByText("Сильные и активные дисциплины")).toBeVisible();
  });

  test("teacher sees workload analytics", async ({ page }) => {
    await loginAs(page, "teacher");
    await page.goto("/analytics");

    await expect(page.getByText("Нагрузка преподавателя")).toBeVisible();
    await expect(page.getByText("Самые активные студенты")).toBeVisible();
  });

  test("admin sees system analytics", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/analytics");

    await expect(page.getByText("Системный срез платформы")).toBeVisible();
    await expect(page.getByText("Ключевые драйверы платформы")).toBeVisible();
  });
});
