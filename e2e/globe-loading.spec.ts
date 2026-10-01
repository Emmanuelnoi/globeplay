import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("boundary completion cannot finish setup while real map textures remain pending", async ({
  page,
}) => {
  const originalViewport = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.setViewportSize({ width: 568, height: 320 });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/textures\/.*\.(?:jpg|webp)$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const progress = page.getByRole("progressbar", {
    name: "Globe setup progress",
  });
  try {
    await expect(
      page.getByRole("heading", { name: "Loading map textures" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(progress).toHaveAttribute("aria-valuenow", "25");
    await expect(page.locator(".globe-fallback")).toHaveCount(0);
    await expect(page.getByRole("combobox")).toBeEnabled();
    const loadingLayout = await page.evaluate(() => {
      const panelBox = document
        .querySelector<HTMLElement>(".globe-status-panel")!
        .getBoundingClientRect();
      const headingBox = document
        .querySelector<HTMLElement>(".globe-status-panel h2")!
        .getBoundingClientRect();
      const progressBox = document
        .querySelector<HTMLElement>(".globe-progress")!
        .getBoundingClientRect();
      return {
        headingInside:
          headingBox.top >= panelBox.top &&
          headingBox.bottom <= panelBox.bottom,
        progressInside:
          progressBox.top >= panelBox.top &&
          progressBox.bottom <= panelBox.bottom,
      };
    });
    expect(loadingLayout.headingInside).toBe(true);
    expect(loadingLayout.progressInside).toBe(true);
    await page.screenshot({
      path: test.info().outputPath("globe-loading-568.png"),
    });
    const axe = await new AxeBuilder({ page }).analyze();
    expect(
      axe.violations.filter(
        ({ impact }) => impact === "serious" || impact === "critical",
      ),
    ).toEqual([]);
  } finally {
    release();
    await page.setViewportSize(originalViewport);
  }
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  await expect(progress).toHaveCount(0);
});

test("WebGL failure offers in-place retry and preserves searched and compared countries", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (
        (type === "webgl" || type === "webgl2") &&
        window.sessionStorage.getItem("allow-test-webgl") !== "yes"
      )
        return null;
      return original.call(this, type, ...args);
    } as typeof original;
  });
  await page.goto("/?compare=FR,JP");
  await expect(
    page.getByRole("heading", { name: "3D globe unavailable" }),
  ).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await page.getByRole("combobox").fill("Canada");
  await page.getByRole("combobox").press("Enter");
  const failure = page.getByRole("region", { name: "Globe initialization" });
  const country = page.getByRole("region", { name: "Selected country" });
  await expect(country).toContainText("Canada");
  const portraitLayout = await page.evaluate(() => {
    const failureBox = document
      .querySelector<HTMLElement>(".globe-status-panel")!
      .getBoundingClientRect();
    const countryBox = document
      .querySelector<HTMLElement>(".country-preview")!
      .getBoundingClientRect();
    return {
      failureWidth: failureBox.width,
      failureRight: failureBox.right,
      countryLeft: countryBox.left,
      countryRight: countryBox.right,
      separated: failureBox.bottom <= countryBox.top,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(portraitLayout.failureWidth).toBeGreaterThanOrEqual(296);
  expect(portraitLayout.failureRight).toBeLessThanOrEqual(320);
  expect(portraitLayout.countryLeft).toBeGreaterThanOrEqual(0);
  expect(portraitLayout.countryRight).toBeLessThanOrEqual(320);
  expect(portraitLayout.separated).toBe(true);
  expect(portraitLayout.scrollWidth).toBeLessThanOrEqual(320);
  await expect(page.getByRole("button", { name: "Retry globe" })).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("globe-unavailable-country-320.png"),
  });
  const portraitScroll = await page
    .locator(".globe-viewport")
    .evaluate((viewport) => ({
      clientHeight: viewport.clientHeight,
      scrollHeight: viewport.scrollHeight,
    }));
  expect(portraitScroll.scrollHeight).toBeGreaterThan(
    portraitScroll.clientHeight,
  );
  const firstFact = country.locator("dt").first();
  await firstFact.scrollIntoViewIfNeeded();
  const factIsReachable = await firstFact.evaluate((fact) => {
    const factBox = fact.getBoundingClientRect();
    const viewportBox = document
      .querySelector<HTMLElement>(".globe-viewport")!
      .getBoundingClientRect();
    return (
      factBox.top >= viewportBox.top && factBox.bottom <= viewportBox.bottom
    );
  });
  expect(factIsReachable).toBe(true);

  await page.setViewportSize({ width: 568, height: 320 });
  const landscapeLayout = await page.evaluate(() => {
    const failureBox = document
      .querySelector<HTMLElement>(".globe-status-panel")!
      .getBoundingClientRect();
    const countryBox = document
      .querySelector<HTMLElement>(".country-preview")!
      .getBoundingClientRect();
    const headingBox = document
      .querySelector<HTMLElement>(".globe-status-panel h2")!
      .getBoundingClientRect();
    const retryBox = document
      .querySelector<HTMLElement>(".globe-status-panel > button")!
      .getBoundingClientRect();
    const controls = document.querySelector<HTMLElement>(".globe-controls")!;
    return {
      separated: failureBox.right <= countryBox.left,
      headingInside:
        headingBox.top >= failureBox.top &&
        headingBox.bottom <= failureBox.bottom,
      retryInside:
        retryBox.top >= failureBox.top && retryBox.bottom <= failureBox.bottom,
      controlsDisplay: getComputedStyle(controls).display,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(landscapeLayout.separated).toBe(true);
  expect(landscapeLayout.headingInside).toBe(true);
  expect(landscapeLayout.retryInside).toBe(true);
  expect(landscapeLayout.controlsDisplay).toBe("none");
  expect(landscapeLayout.scrollWidth).toBeLessThanOrEqual(568);
  await expect(failure).toContainText("3D globe unavailable");
  await expect(country).toContainText("Canada");
  await page.screenshot({
    path: test.info().outputPath("globe-unavailable-country-568.png"),
  });
  const url = page.url();
  await page.evaluate(() => sessionStorage.setItem("allow-test-webgl", "yes"));
  await page.getByRole("button", { name: "Retry globe" }).click();
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  await expect(page).toHaveURL(url);
  await expect(page.locator("canvas.globe-canvas")).toHaveCount(1);
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-compared-countries",
    "FRA,JPN",
  );
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-selected-country",
    "CAN",
  );
});
