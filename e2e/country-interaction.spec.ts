import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function waitForWorkspace(page: Page) {
  await expect(
    page.getByText("Explore & Compare workspace selected.", { exact: true }),
  ).toBeVisible();
}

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
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("grid")).toHaveCount(0);
  await input.fill("   ");
  await expect(page.getByRole("grid")).toHaveCount(0);
  await input.fill("Paris");
  await input.press("ArrowDown");
  await expect(input).toHaveAttribute("aria-activedescendant", /FRA/);
  await input.press("Enter");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
  await expect(canvas).toHaveAttribute("data-test-identity", "original");
  await page.screenshot({
    path: test.info().outputPath("country-preview.png"),
  });
  const facts = page.getByRole("region", { name: "Selected country" });
  await expect(facts.locator(".country-facts-grid > div > dt")).toHaveCount(4);
  await expect(facts).toHaveCSS(
    "width",
    page.viewportSize()!.width <= 720 ? "208px" : "220px",
  );
  await expect(
    page.getByRole("button", { name: "More", exact: true }),
  ).toHaveCSS("border-top-color", "rgb(75, 141, 255)");
  await expect(
    page.getByRole("button", { name: "Add to comparison", exact: true }),
  ).toHaveCSS("background-color", "rgb(75, 141, 255)");
  await expect(page.locator(".globe-viewport .country-preview")).toHaveCount(1);
  await expect(page.locator(".explore-workbench .country-preview")).toHaveCount(
    0,
  );
  await expect(canvas).toHaveAttribute("data-compared-countries", "");
  await page
    .getByRole("button", { name: "Add to comparison", exact: true })
    .click();
  await expect(canvas).toHaveAttribute("data-compared-countries", "FRA");
  await expect(page.getByRole("table")).toContainText("France");
  await expect(
    page.getByRole("button", { name: "Remove from comparison", exact: true }),
  ).toHaveCSS("color", "rgb(251, 113, 133)");
  await expect(
    page.getByRole("button", {
      name: "Remove France from comparison",
      exact: true,
    }),
  ).toHaveCSS("color", "rgb(251, 113, 133)");
  await expect(
    page.getByRole("button", { name: "Clear all", exact: true }),
  ).toHaveCSS("color", "rgb(251, 113, 133)");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(facts).toContainText("Paris");
  await expect(facts).toContainText("not live data");
  await page.screenshot({ path: test.info().outputPath("country-facts.png") });
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Less", exact: true }).click();
  await expect(facts.locator(".country-facts-grid > div > dt")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Collapse Explore & Compare workbench" })
    .click();
  await expect(facts).toBeVisible();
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
  await page.getByRole("button", { name: "More", exact: true }).focus();
  await page.keyboard.press("Escape");
  await expect(facts).toHaveCount(0);
  await expect(page.getByRole("combobox")).toBeFocused();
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
  await page.getByRole("combobox").fill("France");
  await page.getByRole("combobox").press("Enter");
  await page.getByRole("button", { name: "Clear country selection" }).click();
  const input = page.getByRole("combobox");
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(input).toHaveAttribute("aria-expanded", "false");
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
  await page.getByRole("combobox").fill("France");
  await page.getByRole("combobox").press("Enter");
  await page.getByRole("button", { name: "Clear country selection" }).click();
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  // Focus restoration can open suggestions and resize the dock/canvas.
  // Wait for the actual centered hit target, rather than reusing the drag box.
  await expect
    .poll(async () => {
      const current = await canvas.boundingBox();
      if (!current) return null;
      await page.mouse.move(
        current.x + current.width / 2,
        current.y + current.height / 2,
      );
      return page
        .locator(".globe-country-tooltip")
        .textContent({ timeout: 500 })
        .catch(() => null);
    })
    .toBe("France");
  const tapBox = await canvas.boundingBox();
  if (!tapBox) throw new Error("Globe canvas is missing after refocus");
  await canvas.click({
    position: { x: tapBox.width / 2, y: tapBox.height / 2 },
  });
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
  await page
    .getByRole("button", { name: "Collapse Explore & Compare workbench" })
    .click();
  await page.getByRole("button", { name: "Clear country selection" }).click();
  await expect(
    page.getByRole("group", { name: "Globe exploration" }),
  ).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Expand Explore & Compare workbench" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toHaveCount(0);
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
  const input = page.getByRole("combobox");
  await input.fill("Atlantis");
  await expect(page.getByRole("grid")).toHaveText("");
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
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("combobox").fill("Tokyo");
  await page.getByRole("combobox").press("Enter");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("Japan");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("Tokyo");
});

test("search clear and button-only hover keep result actions obvious", async ({
  page,
}) => {
  await page.goto("/?compare=FR&country=FR");
  await waitForWorkspace(page);
  const input = page.getByRole("combobox");
  await input.fill("Korea");
  const grid = page.getByRole("grid", { name: "Country results" });
  const row = grid.getByRole("row").first();
  const add = page.getByRole("button", {
    name: "Add North Korea to comparison",
  });
  const before = await add.evaluate(
    (button) => getComputedStyle(button).backgroundColor,
  );
  await add.hover();
  await expect(row).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(row).toHaveAttribute("data-active", "false");
  const after = await add.evaluate(
    (button) => getComputedStyle(button).backgroundColor,
  );
  expect(after).not.toBe(before);
  await expect(add.locator("svg")).toHaveCount(1);
  await page.screenshot({
    path: test.info().outputPath("search-clear-add.png"),
  });
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(grid).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Clear search" })).toHaveCount(
    0,
  );
  await expect(page.locator(".country-preview")).toContainText("France");
  await expect(page.locator(".explore-comparison-count")).toHaveText(
    "1/5 in comparison",
  );
});

test("search quick-add preserves exploration and supports keyboard actions at 320px", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await waitForWorkspace(page);
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.fill("Canada");
  await expect(
    page.getByRole("grid", { name: "Country results" }),
  ).toBeVisible();
  const explore = page.getByRole("button", { name: "Explore Canada" });
  const add = page.getByRole("button", {
    name: "Add Canada to comparison",
  });
  const clear = page.getByRole("button", { name: "Clear search" });
  const webkit = testInfo.project.name.includes("webkit");
  if (webkit) {
    // macOS WebKit follows the system Full Keyboard Access preference and
    // skips buttons during Tab navigation by default.
    await clear.focus();
  } else {
    await input.press("Tab");
    await expect(clear).toBeFocused();
  }
  if (webkit) await explore.focus();
  else await page.keyboard.press("Tab");
  await expect(explore).toBeFocused();
  if (webkit) await add.focus();
  else await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("Canada");
  await expect(
    page.getByRole("grid", { name: "Country results" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toHaveCount(0);
  const added = page.getByRole("button", {
    name: "Canada is in comparison",
  });
  await expect(added).toHaveText("Added");
  await expect(added).toHaveAttribute("aria-disabled", "true");
  await expect(added).toBeFocused();
  await added.press("Enter");
  await expect(page.locator(".explore-comparison-count")).toHaveText(
    "1/5 in comparison",
  );
  const dock = await page.locator(".explore-workbench").boundingBox();
  const row = await page
    .getByRole("grid", { name: "Country results" })
    .getByRole("row", { name: /Canada/ })
    .boundingBox();
  expect(row!.x).toBeGreaterThanOrEqual(dock!.x);
  expect(row!.x + row!.width).toBeLessThanOrEqual(dock!.x + dock!.width);
  await page.screenshot({
    path: test.info().outputPath("search-quick-add.png"),
  });
  await added.press("Escape");
  await expect(input).toBeFocused();
  await expect(page.getByRole("grid", { name: "Country results" })).toHaveCount(
    0,
  );
});

test("search quick-add hands a full comparison to replacement choices", async ({
  page,
}) => {
  await page.goto("/?compare=FR,JP,US,DE,BR");
  await waitForWorkspace(page);
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.fill("Australia");
  await page
    .getByRole("button", { name: "Add Australia to comparison" })
    .click();
  const replacement = page.getByRole("region", {
    name: "Replace a comparison country",
  });
  await expect(replacement).toBeFocused();
  await expect(page.getByRole("grid", { name: "Country results" })).toHaveCount(
    0,
  );
  await expect(page.locator(".explore-comparison-count")).toHaveText(
    "5/5 in comparison",
  );
  await expect(page).toHaveURL(
    /compare=FR%2CJP%2CUS%2CDE%2CBR|compare=FR,JP,US,DE,BR/,
  );
});

test("country search and facts fit a 320px touch viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await waitForWorkspace(page);
  const input = page.getByRole("combobox");
  await input.fill("Cote d'Ivoire");
  await page.getByRole("button", { name: "Explore Ivory Coast" }).click();
  const initialFacts = page.locator(".country-preview-details");
  await expect(page.locator(".country-preview")).toHaveCSS("width", "208px");
  await expect(
    initialFacts.locator(".country-facts-grid > div > dt"),
  ).toHaveCount(4);
  const factsReachable = await initialFacts.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return [
      ...element.querySelectorAll(".country-facts-grid > div > dd"),
    ].every((fact) => {
      // The compact pane scrolls when the comparison dock reduces globe height.
      fact.scrollIntoView({ block: "nearest" });
      const box = fact.getBoundingClientRect();
      return box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1;
    });
  });
  expect(factsReachable).toBe(true);
  await page
    .getByRole("button", { name: "Add to comparison", exact: true })
    .click();
  const context = page.locator(".country-preview-context");
  await expect(context).toHaveText("Exploring · In comparison");
  const contextBox = await context.boundingBox();
  expect(contextBox!.height).toBeLessThanOrEqual(32);
  await expect(
    initialFacts.locator(".country-facts-grid > div > dd"),
  ).toHaveCount(4);
  const compactContentFits = await page
    .locator(".country-preview")
    .evaluate((card) => {
      const bounds = card.getBoundingClientRect();
      return [
        ...card.querySelectorAll(
          ".country-facts-grid > div > dd, .country-preview-actions button",
        ),
      ].every((element) => {
        element.scrollIntoView({ block: "nearest" });
        const box = element.getBoundingClientRect();
        return (
          box.left >= bounds.left &&
          box.right <= bounds.right &&
          box.top >= bounds.top &&
          box.bottom <= bounds.bottom
        );
      });
    });
  expect(compactContentFits).toBe(true);
  await expect(
    page.getByRole("button", { name: "Remove from comparison", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("compact-mobile-facts.png"),
  });
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("Ivory Coast");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const box = await page.locator(".explore-workbench").boundingBox();
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
  const card = await page
    .getByRole("region", { name: "Selected country" })
    .boundingBox();
  const field = await page.locator(".globe-viewport").boundingBox();
  const controls = await page
    .getByRole("group", { name: "Globe controls" })
    .boundingBox();
  expect(card!.x).toBeGreaterThanOrEqual(0);
  expect(card!.x + card!.width).toBeLessThanOrEqual(320);
  expect(card!.y).toBeGreaterThanOrEqual(field!.y);
  const horizontallySeparated =
    card!.x + card!.width <= controls!.x ||
    controls!.x + controls!.width <= card!.x;
  const verticallySeparated =
    card!.y + card!.height <= controls!.y ||
    controls!.y + controls!.height <= card!.y;
  expect(horizontallySeparated || verticallySeparated).toBe(true);
  await page.getByRole("button", { name: "Clear country selection" }).click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toHaveCount(0);
});
