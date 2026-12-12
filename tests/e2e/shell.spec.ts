import { expect, test } from "@playwright/test";

test("signed-out visitors are sent to onboarding", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/onboarding\/signin/);
  await expect(page.getByRole("heading", { name: /Plan your days/ })).toBeVisible();
});

test("shell renders with Liva tokens after onboarding", async ({ page }) => {
  await page.goto("/onboarding/signin");
  // CI has no Supabase env, so sign-in shows the local-only "Continue".
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/onboarding\/connect/);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Season goal").fill("Launch Evo v1");
  await page.getByRole("button", { name: "Draft my week" }).click();
  await page.goto("/today");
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
