import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("switches modes in place and restores browser history", async ({
  page,
}) => {
  await page.goto("/");
  const globe = page.getByRole("img", { name: /globe engine placeholder/i });
  await expect(globe).toBeVisible();

  await page.getByRole("button", { name: "Quiz Arcade" }).click();
  await expect(
    page.getByRole("heading", { name: "Quiz Arcade" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/mode=quiz/);
  await expect(globe).toBeVisible();

  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Explore & Compare" }),
  ).toBeVisible();
});

test("has no serious or critical automated accessibility violations", async ({
  page,
}) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  const blockingViolations = results.violations.filter(
    ({ impact }) => impact === "serious" || impact === "critical",
  );
  expect(blockingViolations).toEqual([]);
});

test("keeps every mode reachable at a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");

  for (const label of [
    "Explore & Compare",
    "Quiz Arcade",
    "World Expeditions",
    "Rankings",
    "Account",
  ]) {
    await expect(page.getByRole("button", { name: label })).toBeVisible();
  }

  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your progress stays yours." }),
  ).toBeVisible();
});
