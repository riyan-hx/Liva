import { expect, test } from "@playwright/test";

test("empty shell renders with Liva tokens", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  for (const label of ["Today", "Planner", "Goals", "Notes", "Content", "Coach"]) {
    await expect(page.getByRole("navigation").getByText(label, { exact: true })).toBeVisible();
  }
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(245, 245, 247)");
});

test("token preview lists all icons", async ({ page }) => {
  await page.goto("/dev/tokens");
  await expect(page.getByRole("heading", { name: "Icons (33)" })).toBeVisible();
});
