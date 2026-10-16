import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("table remove has a clear destructive hover without changing comparison", async ({
  page,
}) => {
  await page.goto("/?compare=FR");
  const remove = page.getByRole("button", {
    name: "Remove France from comparison",
    exact: true,
  });
  await remove.hover();
  await expect(remove).toHaveCSS("background-color", "rgb(251, 113, 133)");
  await expect(remove).toHaveCSS("color", "rgb(2, 6, 23)");
  await expect(page.locator(".explore-comparison-count")).toHaveText(
    "1/5 in comparison",
  );
  await page.screenshot({ path: test.info().outputPath("remove-hover.png") });
  await remove.click();
  await expect(page.locator(".explore-comparison-count")).toHaveText(
    "0/5 in comparison",
  );
});

test("comparison restores, sorts, highlights, replaces and survives history on one canvas", async ({
  page,
  isMobile,
}) => {
  await page.goto("/?compare=FR,JP,US,DE,BR&country=FR");
  const canvas = page.locator("canvas.globe-canvas");
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  await canvas.evaluate((element) => {
    element.dataset.testIdentity = "comparison-original";
  });
  await expect(canvas).toHaveAttribute(
    "data-compared-countries",
    "FRA,JPN,USA,DEU,BRA",
  );
  await expect(canvas).toHaveAttribute("data-selected-marker-shape", "locator");
  await expect(canvas).toHaveAttribute("data-comparison-marker-shape", "dot");
  const franceRow = page
    .getByRole("rowheader", { name: /France/ })
    .locator("..");
  await expect(franceRow).toHaveAttribute("aria-current", "true");
  await expect(franceRow).toContainText("Exploring");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("Exploring · In comparison");
  await expect(page.getByText("About data", { exact: true })).toHaveCount(0);
  if (!isMobile) {
    // A fresh browser can leave its pointer over navigation. The compact rail
    // must not expand over the left-aligned dock controls.
    const navigation = page.getByRole("navigation", {
      name: "Primary navigation",
    });
    await navigation.hover({ position: { x: 36, y: 120 } });
    await expect(navigation).toHaveCSS("width", "72px");
    await page.locator(".explore-workbench-header").hover();
    await expect(navigation).toHaveCSS("width", "72px");
  }
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("About data", { exact: true }).click();
  await expect(page.getByText(/not personal income/)).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("combobox").fill("Australia");
  await page.getByRole("combobox").press("Enter");
  await expect(
    page
      .getByRole("region", { name: "Selected country" })
      .locator(".country-preview-context"),
  ).toHaveText("Exploring");
  await expect(page.getByRole("button", { name: "Replace Japan" })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Add to comparison", exact: true })
    .click();
  await page.getByRole("button", { name: "Replace Japan" }).click();
  await expect(page.locator(".workspace-shell > p[role='status']")).toHaveText(
    "Japan replaced with Australia. 5 countries in comparison.",
  );
  await expect(
    page.getByRole("rowheader", { name: /Australia/ }),
  ).toBeVisible();
  const australiaRow = page
    .getByRole("rowheader", { name: /Australia/ })
    .locator("..");
  await expect(australiaRow).toHaveAttribute("aria-current", "true");
  await expect(australiaRow).toContainText("Exploring");
  await page.getByRole("button", { name: /Population/ }).click();
  await expect(
    page.getByRole("columnheader", { name: /Population/ }),
  ).toHaveAttribute("aria-sort", "ascending");
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter(
      ({ impact }) => impact === "critical" || impact === "serious",
    ),
  ).toEqual([]);
  await page.screenshot({ path: test.info().outputPath("comparison.png") });
  await page
    .getByRole("button", { name: "Remove France from comparison", exact: true })
    .click();
  await expect(page).not.toHaveURL(/compare=FR/);
  await page.goBack();
  await expect(page.getByRole("rowheader", { name: /France/ })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(canvas).toHaveAttribute(
    "data-compared-countries",
    "FRA,AUS,USA,DEU,BRA",
  );
  await expect(canvas).toHaveAttribute(
    "data-test-identity",
    "comparison-original",
  );
  await page.reload();
  await expect(
    page.getByRole("columnheader", { name: /Population/ }),
  ).toHaveAttribute("aria-sort", "ascending");
});

test("comparison works without WebGL and stays within a 320px viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "webgl" || type === "webgl2") return null;
      return original.call(this, type, ...args);
    } as typeof original;
  });
  await page.goto("/?compare=FR,JP&country=FR");
  await expect(page.getByRole("table")).toContainText("France");
  await expect(page.locator(".explore-comparison-count")).toHaveText(
    "2/5 in comparison",
  );
  const selectedRow = page
    .getByRole("rowheader", { name: /France/ })
    .locator("..");
  await expect(selectedRow).toHaveAttribute("aria-current", "true");
  await expect(selectedRow).toContainText("Exploring");
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("About data", { exact: true }).click();
  await expect(page.getByText(/HDI combines health/)).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  const box = await page.locator(".explore-workbench").boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.screenshot({
    path: test.info().outputPath("comparison-320px.png"),
  });
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter(
      ({ impact }) => impact === "critical" || impact === "serious",
    ),
  ).toEqual([]);
});

test("inline dock preserves the globe in short landscape and keeps collapse reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/?compare=FR,JP&country=FR");
  await expect(
    page.getByRole("button", { name: "Collapse Explore & Compare workbench" }),
  ).toBeVisible();
  const sizes = await page.evaluate(() => ({
    globe: document.querySelector(".globe-viewport")!.getBoundingClientRect()
      .height,
    dock: document.querySelector(".explore-workbench")!.getBoundingClientRect()
      .height,
    width: document.documentElement.scrollWidth,
  }));
  expect(sizes.globe).toBeGreaterThanOrEqual(320 * 0.45 - 1);
  expect(sizes.width).toBeLessThanOrEqual(568);
  await expect(page.locator(".globe-viewport .country-preview")).toHaveCount(1);
  await expect(
    page.getByRole("list", { name: "Globe selection legend" }),
  ).toContainText("Exploring");
  await expect(
    page.getByRole("list", { name: "Globe selection legend" }),
  ).toContainText("In comparison");
  const card = await page.locator(".country-preview").boundingBox();
  expect(card!.width).toBe(176);
  const controls = await page
    .getByRole("group", { name: "Globe controls" })
    .boundingBox();
  const facts = await page.locator(".country-preview-details").boundingBox();
  expect(facts!.height).toBeGreaterThan(40);
  expect(card!.x).toBeGreaterThanOrEqual(controls!.x + controls!.width);
  await expect(
    page.getByRole("button", { name: "More", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "2/5 in comparison. View countries" })
    .click();
  await expect(
    page.getByRole("region", { name: "Country comparison", exact: true }),
  ).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Collapse Explore & Compare workbench" })
    .click();
  await expect(
    page.getByRole("button", { name: "Expand Explore & Compare workbench" }),
  ).toBeVisible();
});
