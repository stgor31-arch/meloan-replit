import { expect, test } from "@playwright/test";

test("public home loads on a mobile viewport", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Meloan/);
  await expect(page.getByRole("button", { name: /я даю деньги/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /я беру деньги/i })).toBeVisible();
});
