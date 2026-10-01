import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("comparison restores, sorts, highlights, replaces and survives history on one canvas", async ({
  page,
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
  await page.getByRole("button", { name: "Search countries" }).click();
  await page.getByRole("combobox").fill("Australia");
  await page.getByRole("combobox").press("Enter");
  await page.getByRole("button", { name: "Compare countries (5/5)" }).click();
  await page.getByRole("button", { name: "Replace Japan" }).click();
  await expect(
    page.getByRole("rowheader", { name: /Australia/ }),
  ).toBeVisible();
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
    .getByRole("button", { name: "Remove France from comparison" })
    .click();
  await expect(page).not.toHaveURL(/compare=FR/);
  await page.goBack();
  await expect(page.getByRole("rowheader", { name: /France/ })).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(
    page.getByRole("button", { name: "Compare countries (5/5)" }),
  ).toBeFocused();
  await expect(canvas).toHaveAttribute(
    "data-compared-countries",
    "FRA,AUS,USA,DEU,BRA",
  );
  await expect(canvas).toHaveAttribute(
    "data-test-identity",
    "comparison-original",
  );
  await page.reload();
  await page.getByRole("button", { name: "Compare countries (5/5)" }).click();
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
  await page.getByRole("button", { name: "Compare countries (2/5)" }).click();
  await expect(page.getByRole("table")).toContainText("France");
  const box = await page.getByRole("dialog").boundingBox();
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
