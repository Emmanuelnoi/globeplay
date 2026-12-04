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
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await page.getByRole("button", { name: "Zoom in" }).click();
  }
  const closestAltitude = await altitude.textContent();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(altitude).toHaveText(closestAltitude ?? "");
  const hostBox = await page.locator(".globe-canvas-host").boundingBox();
  const closestDistance = Number(closestAltitude?.replace(/\D/g, ""));
  expect(hostBox).not.toBeNull();
  if ((hostBox?.width ?? 0) / (hostBox?.height ?? 1) > 1.05) {
    expect(closestDistance).toBeLessThan(13_600);
  } else {
    expect(closestDistance).toBeGreaterThanOrEqual(13_600);
  }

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

test("survives repeated WebGL recovery without leaking render resources", async ({
  page,
}) => {
  // Twenty software-renderer recovery cycles can exceed the default minute
  // under local/CI contention; keep every lifecycle/resource assertion.
  test.setTimeout(120_000);
  await page.goto("/");

  const host = page.locator(".globe-canvas-host");
  await expect(host).toHaveAttribute("data-status", "ready", {
    timeout: 15_000,
  });
  const canvas = host.locator("canvas.globe-canvas");
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveAttribute("data-geometry-count", /[1-9]\d*/);
  const initialGeometryCount = await canvas.getAttribute("data-geometry-count");
  const initialTextureCount = await canvas.getAttribute("data-texture-count");

  for (let cycle = 0; cycle < 20; cycle += 1) {
    await canvas.evaluate((element) => {
      element.dispatchEvent(
        new Event("webglcontextlost", { bubbles: false, cancelable: true }),
      );
    });
    await expect(host).toHaveAttribute("data-status", "recovering");
    await expect(page.locator(".stage-status")).toContainText(
      "Restoring globe",
    );
    await expect(
      page.getByRole("progressbar", { name: "Globe setup progress" }),
    ).toBeVisible();
    await expect(page.getByRole("progressbar")).not.toHaveAttribute(
      "aria-valuenow",
    );

    await canvas.evaluate((element) => {
      element.dispatchEvent(new Event("webglcontextrestored"));
    });
    await expect(host).toHaveAttribute("data-status", "ready", {
      timeout: 15_000,
    });
  }

  await expect(host.locator("canvas.globe-canvas")).toHaveCount(1);
  await expect(canvas).toHaveAttribute(
    "data-geometry-count",
    initialGeometryCount ?? "",
  );
  await expect(canvas).toHaveAttribute(
    "data-texture-count",
    initialTextureCount ?? "",
  );
});

test("keeps the globe usable and retries unavailable boundaries", async ({
  page,
}) => {
  let allowBoundaryRequest = false;
  await page.route("**/data/world-50m.topo.json", async (route) => {
    if (allowBoundaryRequest) {
      await route.continue();
      return;
    }
    await route.abort("failed");
  });
  await page.goto("/");

  const host = page.locator(".globe-canvas-host");
  await expect(host).toHaveAttribute("data-status", "degraded", {
    timeout: 15_000,
  });
  await expect(host.locator("canvas.globe-canvas")).toHaveCount(1);
  await expect(page.getByText("Country boundaries unavailable.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeEnabled();

  allowBoundaryRequest = true;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(host).toHaveAttribute("data-status", "ready", {
    timeout: 15_000,
  });
  await expect(host.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-boundary-source",
    "topojson",
  );
  await expect(
    page.getByRole("button", { name: "Retry", exact: true }),
  ).toHaveCount(0);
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
  // The learning dock can occupy up to 44% of the viewport (capped at 400px).
  expect(theme.workbenchHeight).toBeLessThanOrEqual(900 * 0.44);
  expect(theme.globeWidth).toBeGreaterThanOrEqual(570);
  await expect(
    page.getByRole("combobox", { name: "Country or capital" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start globe rotation" }),
  ).toBeEnabled();

  await page.setViewportSize({ width: 1280, height: 720 });
  const viewportHeight = await page.evaluate(() => ({
    inner: window.innerHeight,
    scroll: document.documentElement.scrollHeight,
  }));
  expect(viewportHeight.scroll).toBeLessThanOrEqual(viewportHeight.inner);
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
  await expect(page.locator(".stage-status__label")).toBeAttached();
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible();
  const geometry = await page.evaluate(() => {
    const host = document
      .querySelector<HTMLElement>(".globe-canvas-host")!
      .getBoundingClientRect();
    const viewport = document
      .querySelector<HTMLElement>(".globe-viewport")!
      .getBoundingClientRect();
    return {
      width: host.width,
      height: host.height,
      leftInset: host.left - viewport.left,
      rightInset: viewport.right - host.right,
      topInset: host.top - viewport.top,
      bottomInset: viewport.bottom - host.bottom,
    };
  });
  // The mobile square fits the available observation field, rather than an
  // obsolete fixed width tied to the previous workbench height.
  expect(geometry.width).toBeGreaterThan(0);
  expect(Math.abs(geometry.width - geometry.height)).toBeLessThanOrEqual(1);
  expect(geometry.leftInset).toBeGreaterThanOrEqual(11);
  expect(geometry.rightInset).toBeGreaterThanOrEqual(11);
  expect(geometry.topInset).toBeGreaterThanOrEqual(0);
  expect(geometry.bottomInset).toBeGreaterThanOrEqual(0);
});

test("keeps local learning and Account reachable at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");

  for (const label of [
    "Explore & Compare",
    "Quiz Arcade",
    "World Expeditions",
    "Your learning",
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

  const action = page.getByRole("combobox", { name: "Country or capital" });
  const navigation = page.locator(".primary-navigation");
  await expect(action).toBeVisible();
  const [actionBox, navigationBox] = await Promise.all([
    action.boundingBox(),
    navigation.boundingBox(),
  ]);
  expect(actionBox).not.toBeNull();
  expect(navigationBox).not.toBeNull();
  expect((actionBox?.y ?? 0) + (actionBox?.height ?? 0)).toBeLessThanOrEqual(
    navigationBox?.y ?? 0,
  );
  await action.click();
  await expect(page.getByRole("grid", { name: "Country results" })).toHaveCount(
    0,
  );
  await action.fill("France");
  await expect(
    page.getByRole("grid", { name: "Country results" }),
  ).toBeVisible();
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(action).toBeFocused();

  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Account", exact: true }),
  ).toBeVisible();
});

test("suspends active rendering while the document is hidden", async ({
  page,
}) => {
  await page.goto("/");
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Start globe rotation" }).click();

  const beforeRotation = Number(await canvas.getAttribute("data-render-count"));
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-render-count")))
    .toBeGreaterThan(beforeRotation);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(100);
  const suspendedCount = await canvas.getAttribute("data-render-count");
  await page.waitForTimeout(300);
  await expect(canvas).toHaveAttribute(
    "data-render-count",
    suspendedCount ?? "",
  );

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-render-count")))
    .toBeGreaterThan(Number(suspendedCount));
  await page.getByRole("button", { name: "Pause globe rotation" }).click();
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
  await expect(page.locator(".mode-workbench")).toHaveAttribute(
    "data-collapsed",
    "false",
  );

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
