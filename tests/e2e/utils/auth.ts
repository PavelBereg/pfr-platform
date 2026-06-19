import type { Page } from "@playwright/test";

const credentials = {
  student: {
    email: "student@dpo.local",
    password: "Password123!"
  },
  teacher: {
    email: "teacher@dpo.local",
    password: "Password123!"
  },
  admin: {
    email: "admin@dpo.local",
    password: "Password123!"
  }
} as const;

export async function loginAs(page: Page, role: keyof typeof credentials) {
  await page.goto("/login");
  await page.getByTestId("login-email-input").fill(credentials[role].email);
  await page.getByTestId("login-password-input").fill(credentials[role].password);
  await page.getByTestId("login-submit-button").click();
  await page.waitForURL("**/dashboard");
}
