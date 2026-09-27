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

test("uses the locked blue theme and compact stage heading", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const theme = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const heading = document.querySelector<HTMLElement>(".stage-heading");
    return {
      accent: root.getPropertyValue("--gp-accent").trim(),
      headingHeight: heading?.getBoundingClientRect().height,
    };
  });

  expect(theme).toEqual({ accent: "#4b8dff", headingHeight: 56 });
});

test("keeps the compact stage heading on a narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page.locator(".stage-heading")).toHaveCSS("height", "52px");
  await expect(
    page.getByRole("heading", { name: "World workspace", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Shell online")).toBeAttached();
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
