import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("keyboard search focuses the globe and exposes country facts without replacing the canvas", async ({
  page,
}) => {
  await page.goto("/");
  const canvas = page.locator("canvas.globe-canvas");
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  await canvas.evaluate((element) => {
    element.dataset.testIdentity = "original";
  });
  const search = page.getByRole("button", { name: "Search countries" });
  await search.click();
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await expect(input).toBeFocused();
  await input.fill("Paris");
  await input.press("ArrowDown");
  await expect(input).toHaveAttribute("aria-activedescendant", /FRA/);
  await input.press("Enter");
  await expect(search).toBeFocused();
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
  await expect(canvas).toHaveAttribute("data-test-identity", "original");
  await page.screenshot({
    path: test.info().outputPath("country-preview.png"),
  });
  await page.getByRole("button", { name: "View country facts" }).click();
  const facts = page.getByRole("dialog", { name: "France" });
  await expect(facts).toContainText("Paris");
  await expect(facts).toContainText("not live data");
  await page.screenshot({ path: test.info().outputPath("country-facts.png") });
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "View country facts" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Quiz Arcade" }).click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Explore & Compare" }).click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
  await expect(canvas).toHaveAttribute("data-test-identity", "original");
  await expect(canvas).toHaveCount(1);
});

test("country picking selects the focused land but not a drag", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  await page.getByRole("button", { name: "Search countries" }).click();
  await page.getByRole("combobox").fill("France");
  await page.getByRole("combobox").press("Enter");
  await page.getByRole("button", { name: "Clear country selection" }).click();
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-selected-country", "");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Globe canvas is missing");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2, {
    steps: 4,
  });
  await page.mouse.up();
  await expect(canvas).toHaveAttribute("data-selected-country", "");
  // Refocus through search, then tap the centered country.
  await page.getByRole("button", { name: "Search countries" }).click();
  await page.getByRole("combobox").fill("France");
  await page.getByRole("combobox").press("Enter");
  await page.getByRole("button", { name: "Clear country selection" }).click();
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
});

test("search remains useful without WebGL and has accessible empty and Escape states", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "webgl" || type === "webgl2") return null;
      return original.call(this, type, ...args);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "unavailable",
    { timeout: 15000 },
  );
  const search = page.getByRole("button", { name: "Search countries" });
  await search.click();
  const input = page.getByRole("combobox");
  await input.fill("Atlantis");
  await expect(page.getByRole("listbox")).toHaveText("");
  await expect(
    page.getByText("No countries found.", { exact: false }),
  ).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
  await input.press("Escape");
  await expect(search).toBeFocused();
  await search.click();
  await page.getByRole("combobox").fill("Tokyo");
  await page.getByRole("combobox").press("Enter");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("Japan");
  await page.getByRole("button", { name: "View country facts" }).click();
  await expect(page.getByRole("dialog", { name: "Japan" })).toContainText(
    "Tokyo",
  );
});

test("country search and facts fit a 320px touch viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.getByRole("button", { name: "Search countries" }).click();
  const input = page.getByRole("combobox");
  await input.fill("Cote d'Ivoire");
  await page.getByRole("option").first().click();
  const previewBox = await page
    .getByRole("region", { name: "Selected country" })
    .boundingBox();
  expect(previewBox?.height).toBeLessThanOrEqual(110);
  await page.getByRole("button", { name: "View country facts" }).click();
  await expect(page.getByRole("dialog", { name: "Ivory Coast" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const box = await page
    .getByRole("dialog", { name: "Ivory Coast" })
    .boundingBox();
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Clear country selection" }).click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toHaveCount(0);
});
