import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("switches modes in place and restores browser history", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator('.globe-canvas-host[data-status="ready"]'),
  ).toBeVisible({ timeout: 15_000 });
  const globe = page.getByRole("img", { name: /interactive 3d globe/i });
  await expect(globe).toBeVisible();
  await expect(page.locator("canvas.globe-canvas")).toHaveCount(1);

  await page.getByRole("button", { name: "Quiz Arcade" }).click();
  await expect(
    page.getByRole("heading", { name: "Quiz Arcade" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/mode=quiz/);
  await expect(globe).toBeVisible();
  await expect(page.locator("canvas.globe-canvas")).toHaveCount(1);

  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Explore & Compare" }),
  ).toBeVisible();
});

test("has no serious or critical automated accessibility violations", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator('.globe-canvas-host[data-status="ready"]'),
  ).toBeVisible({ timeout: 15_000 });
  const results = await new AxeBuilder({ page }).analyze();
  const blockingViolations = results.violations.filter(
    ({ impact }) => impact === "serious" || impact === "critical",
  );
  expect(blockingViolations).toEqual([]);
});

test("exposes keyboard-operable globe camera controls", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.locator('.globe-canvas-host[data-status="ready"]'),
  ).toBeVisible({ timeout: 15_000 });

  const altitude = page.locator(".stage-readout--right strong").first();
  const initialAltitude = await altitude.textContent();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(altitude).not.toHaveText(initialAltitude ?? "");

  await page.getByRole("button", { name: "Start globe rotation" }).click();
  await expect(
    page.getByRole("button", { name: "Pause globe rotation" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Pause globe rotation" }).click();
  await expect(
    page.getByRole("button", { name: "Start globe rotation" }),
  ).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("button", { name: "Reset globe view" }).click();
  await expect(altitude).toHaveText(initialAltitude ?? "");
});

test("recovers a lost WebGL context without creating another canvas", async ({
  page,
}) => {
  await page.goto("/");

  const host = page.locator(".globe-canvas-host");
  await expect(host).toHaveAttribute("data-status", "ready", {
    timeout: 15_000,
  });
  const canvas = host.locator("canvas.globe-canvas");
  await expect(canvas).toHaveCount(1);

  await canvas.evaluate((element) => {
    element.dispatchEvent(
      new Event("webglcontextlost", { bubbles: false, cancelable: true }),
    );
  });
  await expect(host).toHaveAttribute("data-status", "recovering");
  await expect(page.locator(".stage-status")).toContainText("Restoring globe");
  await expect(host.locator(".globe-fallback")).toBeVisible();

  await canvas.evaluate((element) => {
    element.dispatchEvent(new Event("webglcontextrestored"));
  });
  await expect(host).toHaveAttribute("data-status", "ready", {
    timeout: 15_000,
  });
  await expect(host.locator("canvas.globe-canvas")).toHaveCount(1);
});

test("renders country boundaries and becomes idle between interactions", async ({
  page,
}) => {
  await page.goto("/");

  const host = page.locator(".globe-canvas-host");
  await expect(host).toHaveAttribute("data-status", "ready", {
    timeout: 15_000,
  });
  const canvas = host.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-boundary-source", "topojson");
  await expect(canvas).toHaveAttribute("data-country-count", "241");
  await expect(canvas).toHaveAttribute("data-boundary-segments", /[1-9]\d{3,}/);
  await expect(page.locator(".globe-performance")).toHaveCount(0);

  await page.waitForTimeout(300);
  const idleRenderCount = Number(
    await canvas.getAttribute("data-render-count"),
  );
  await page.waitForTimeout(400);
  await expect(canvas).toHaveAttribute(
    "data-render-count",
    String(idleRenderCount),
  );

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-render-count")))
    .toBeGreaterThan(idleRenderCount);
});

test("uses the locked blue theme and compact desktop geometry", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const theme = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const heading = document.querySelector<HTMLElement>(".stage-heading");
    const workbench = document.querySelector<HTMLElement>(".mode-workbench");
    return {
      accent: root.getPropertyValue("--gp-accent").trim(),
      headingHeight: heading?.getBoundingClientRect().height,
      workbenchHeight: workbench?.getBoundingClientRect().height,
      globeWidth: document
        .querySelector<HTMLElement>(".globe-canvas-host")
        ?.getBoundingClientRect().width,
    };
  });

  expect(theme.accent).toBe("#4b8dff");
  expect(theme.headingHeight).toBe(56);
  expect(theme.workbenchHeight).toBe(148);
  expect(theme.globeWidth).toBeGreaterThanOrEqual(570);
  await expect(
    page.getByRole("button", { name: "Search countries" }),
  ).toHaveCSS("background-color", "rgb(75, 141, 255)");
  await expect(
    page.getByRole("button", { name: "Start globe rotation" }),
  ).toBeEnabled();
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
  await expect(
    page.getByText(/Loading globe|Globe ready|Static view/),
  ).toBeAttached();
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible();
});

test("keeps four primary modes and Account reachable at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");

  for (const label of [
    "Explore & Compare",
    "Quiz Arcade",
    "World Expeditions",
    "Rankings",
  ]) {
    await expect(
      page.getByRole("button", { name: label, exact: true }),
    ).toBeVisible();
  }
  await expect(page.locator(".primary-navigation__modes button")).toHaveCount(
    4,
  );
  await expect(
    page.getByText("World workspace", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your progress stays yours." }),
  ).toBeVisible();
});

test("collapses the workbench per mode and persists the preference", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  await page
    .getByRole("button", { name: "Collapse Explore & Compare workbench" })
    .click();
  await expect(page.locator(".mode-workbench")).toHaveCSS("height", "56px");

  await page.getByRole("button", { name: "Quiz Arcade" }).click();
  await expect(page.locator(".mode-workbench")).toHaveCSS("height", "148px");

  await page.getByRole("button", { name: "Explore & Compare" }).click();
  await expect(page.locator(".mode-workbench")).toHaveCSS("height", "56px");

  await page.reload();
  await expect(page.locator(".mode-workbench")).toHaveCSS("height", "56px");
  await expect(
    page.getByRole("button", { name: "Expand Explore & Compare workbench" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("does not expose roadmap language in the workspace", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).not.toContainText(
    /sprint|planned|staged|engine connects/i,
  );
});
