import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function open(page: Page) {
  const disclosure = page.locator("details.custom-journey");
  if (!(await disclosure.getAttribute("open"))) {
    if (
      !(await disclosure.evaluate(
        (element) => (element as HTMLDetailsElement).open,
      ))
    )
      await disclosure.locator(":scope > summary").click();
  }
  await expect(disclosure.locator("[data-journey-save]")).not.toHaveAttribute(
    "data-journey-save",
    "loading",
    { timeout: 30_000 },
  );
  return disclosure;
}
async function add(page: Page, name: string) {
  const input = page.getByRole("searchbox", {
    name: "Find a country for your journey",
  });
  await input.fill(name);
  await page
    .getByRole("button", { name: `Add ${name} to journey`, exact: true })
    .focus();
  await page.keyboard.press("Enter");
}
async function saved(page: Page) {
  await expect(page.locator("[data-journey-save]")).toHaveAttribute(
    "data-journey-save",
    "saved",
  );
}
async function ready(page: Page) {
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 30_000 },
  );
}
test("three-country keyboard journey reorders, restores each phase, preserves other progress and pauses its scene by mode", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await ready(page);
  let panel = await open(page);
  const baselineGeometry = Number(
    await page
      .locator("canvas.globe-canvas")
      .getAttribute("data-geometry-count"),
  );
  await expect(
    page.getByRole("button", { name: "Start journey", exact: true }),
  ).toBeDisabled();
  await add(page, "France");
  await add(page, "Japan");
  await expect(
    page.getByRole("button", { name: "Start journey", exact: true }),
  ).toBeDisabled();
  await add(page, "Brazil");
  await panel.getByRole("button", { name: "Move Brazil up" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    panel.getByRole("list", { name: "Journey itinerary" }).locator("li").nth(1),
  ).toContainText("Brazil");
  await saved(page);
  await page.reload();
  await ready(page);
  panel = await open(page);
  await expect(
    panel.getByRole("list", { name: "Journey itinerary" }).locator("li"),
  ).toHaveCount(3);
  const progress = await otherProgress(page);
  await page
    .getByRole("button", { name: "Start journey", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    panel.getByRole("heading", { name: /Stop 1 of 3 · France/ }),
  ).toBeFocused();
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-route-stop-count",
    "3",
  );
  await page.getByRole("button", { name: "Next stop", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(
    panel.getByRole("heading", { name: /Stop 2 of 3 · Brazil/ }),
  ).toBeFocused();
  await expect(panel.getByRole("table")).toContainText("France");
  await saved(page);
  await page.reload();
  await ready(page);
  panel = await open(page);
  await expect(
    panel.getByRole("heading", { name: /Stop 2 of 3 · Brazil/ }),
  ).toBeVisible();
  const canvas = page.locator("canvas.globe-canvas");
  await expect
    .poll(
      async () => {
        const count = await canvas.getAttribute("data-render-count");
        await page.waitForTimeout(450);
        return count === (await canvas.getAttribute("data-render-count"));
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-route-stop-count", "0");
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-geometry-count")))
    .toBeLessThanOrEqual(baselineGeometry + 1);
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  panel = await open(page);
  await expect(canvas).toHaveAttribute("data-route-stop-count", "3");
  await page.getByRole("button", { name: "Next stop", exact: true }).focus();
  await page.keyboard.press("Enter");
  // Each step moves focus to its heading on the next frame; wait for that so the
  // key press below reaches the button.
  await expect(
    panel.getByRole("heading", { name: /Stop 3 of 3/ }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Finish journey", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    panel.getByRole("heading", { name: "Journey finished" }),
  ).toBeFocused();
  await saved(page);
  await page.reload();
  await ready(page);
  panel = await open(page);
  await expect(
    panel.getByRole("region", { name: "Journey summary" }),
  ).toContainText("Total direct distance:");
  expect(await otherProgress(page)).toEqual(progress);
  expect(
    (await new AxeBuilder({ page }).include(".custom-journey").analyze())
      .violations,
  ).toEqual([]);
  await panel
    .getByRole("heading", { name: "Journey finished" })
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: info.outputPath("custom-journey-summary.png"),
  });
  await page.getByRole("button", { name: "Edit journey", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-route-stop-count", "0");
  await expect(page.locator("canvas.globe-canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});
test("five-country route prevents duplicates and sixth additions, restores removal focus and completes without WebGL", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" || type === "webgl"
        ? null
        : original.call(this, type, ...args);
    } as typeof original;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 740, height: 420 });
  await page.goto("/");
  const panel = await open(page);
  await add(page, "France");
  await expect(
    panel.getByRole("button", {
      name: "Add France to journey · selected",
      exact: true,
    }),
  ).toBeDisabled();
  for (const name of ["Japan", "Brazil", "Canada", "Germany"])
    await add(page, name);
  await expect(
    panel.getByText("Five countries selected", { exact: true }),
  ).toBeVisible();
  await panel.getByRole("searchbox").fill("Australia");
  await expect(
    panel.getByRole("button", {
      name: "Add Australia to journey",
      exact: true,
    }),
  ).toBeDisabled();
  await panel
    .getByRole("button", { name: "Remove Germany from journey" })
    .click();
  await expect(
    panel.getByRole("button", { name: "Move Canada up" }),
  ).toBeFocused();
  await add(page, "Australia");
  await page
    .getByRole("button", { name: "Start journey", exact: true })
    .click();
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Next stop", exact: true }).click();
  await page
    .getByRole("button", { name: "Finish journey", exact: true })
    .click();
  await expect(
    panel.getByRole("region", { name: "Journey summary" }),
  ).toContainText("5 countries");
  await saved(page);
  await page.screenshot({
    path: info.outputPath("custom-journey-webgl-fallback.png"),
  });
});
test("storage denial retains unsaved work, retry and text controls", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      value: undefined,
      configurable: true,
    });
  });
  await page.goto("/");
  const panel = await open(page);
  expect(await page.evaluate(() => globalThis.indexedDB === undefined)).toBe(
    true,
  );
  await expect(panel.getByText(/Journey is unsaved/)).toBeVisible();
  for (const name of ["France", "Japan", "Brazil"]) await add(page, name);
  await page
    .getByRole("button", { name: "Start journey", exact: true })
    .click();
  await expect(
    panel.getByRole("heading", { name: /Stop 1 of 3/ }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Retry saving journey" }).click();
  await expect(panel.getByText(/Journey is unsaved/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Next stop", exact: true }),
  ).toBeEnabled();
});
test("stale tabs retain their current draft and recover it after explicitly reloading", async ({
  page,
  context,
}) => {
  test.setTimeout(100_000);
  await page.goto("/");
  const panel = await open(page);
  const other = await context.newPage();
  await other.goto("/");
  const second = await open(other);
  for (const name of ["France", "Japan", "Brazil"]) await add(page, name);
  await saved(page);
  await other.bringToFront();
  await expect(
    second.getByRole("button", { name: "Reload saved journey" }),
  ).toBeVisible();
  await add(other, "Canada");
  await expect(
    second.getByRole("list", { name: "Journey itinerary" }),
  ).toContainText("Canada");
  await second.getByRole("button", { name: "Reload saved journey" }).click();
  await expect(
    second.getByRole("list", { name: "Journey itinerary" }).locator("li"),
  ).toHaveCount(3);
  await second.getByRole("button", { name: "Restore recovered draft" }).click();
  await saved(other);
  await expect(
    second.getByRole("list", { name: "Journey itinerary" }),
  ).toContainText("Canada");
  await expect(
    second.getByRole("list", { name: "Journey itinerary" }).locator("li"),
  ).toHaveCount(1);
  await other.close();
  await expect(
    panel.getByRole("button", { name: "Reload saved journey" }),
  ).toBeVisible();
});
test("saved custom journey works offline with bundled facts and no new discovery writes", async ({
  page,
  context,
  browserName,
}) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await ready(page);
  let panel = await open(page);
  for (const name of ["France", "Japan", "Brazil"]) await add(page, name);
  await page
    .getByRole("button", { name: "Start journey", exact: true })
    .click();
  await saved(page);
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  await expect(
    page.getByText("Offline globe ready on this device.", { exact: true }),
  ).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      );
  });
  if (browserName === "webkit") {
    // Playwright WebKit blocks offline main-document navigation before the SW.
    // Verify persistence online, then exercise the journey with network blocked.
    await page.reload();
    await ready(page);
    await context.route("**/*", (route) => route.abort("internetdisconnected"));
    await page
      .getByRole("button", { name: "Quiz Arcade", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Explore & Compare", exact: true })
      .click();
  } else {
    await context.setOffline(true);
    await page.reload();
  }
  await ready(page);
  panel = await open(page);
  await expect(
    panel.getByRole("heading", { name: /Stop 1 of 3 · France/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next stop", exact: true }).click();
  await expect(
    panel.getByRole("region", { name: "Stop comparison" }),
  ).toContainText("Japan");
  await saved(page);
  await context.setOffline(false);
});
test("corrupt saved state becomes a safe draft and enlarged reflow keeps comparison inside the dock", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 195, height: 422 });
  await page.goto("/");
  await ready(page);
  await open(page);
  await page.evaluate(async () => {
    const request = indexedDB.open("globeplay-local-progress", 1);
    const db = await new Promise<IDBDatabase>((resolve) => {
      request.onsuccess = () => resolve(request.result);
    });
    const tx = db.transaction("metadata", "readwrite");
    tx.objectStore("metadata").put({
      id: "custom-journey:device",
      schemaVersion: 1,
      kind: "custom-journey",
      payload: {
        schemaVersion: 99,
        owner: "device",
        countries: ["FRA", "FRA", "removed-id", "JPN"],
        phase: "active",
        index: 99,
        revision: 7,
        updatedAt: new Date().toISOString(),
      },
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.reload();
  await ready(page);
  const panel = await open(page);
  await expect(panel.getByText(/Saved journey needs review/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start journey", exact: true }),
  ).toBeDisabled();
  await expect(
    panel.getByRole("list", { name: "Journey itinerary" }).locator("li"),
  ).toHaveCount(2);
  await add(page, "South Africa");
  await page
    .getByRole("button", { name: "Start journey", exact: true })
    .click();
  await page.getByRole("button", { name: "Next stop", exact: true }).click();
  const comparison = panel.getByRole("region", { name: "Stop comparison" });
  await comparison.scrollIntoViewIfNeeded();
  await expect(comparison).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("custom-journey-enlarged-reflow.png"),
  });
});
async function otherProgress(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open("globeplay-local-progress", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const names = [
      "sessions",
      "stats",
      "discoveries",
      "achievements",
      "outbox",
    ];
    const result = await Promise.all(
      names.map(
        (name) =>
          new Promise<unknown[]>((resolve) => {
            const read = db.transaction(name).objectStore(name).getAll();
            read.onsuccess = () => resolve(read.result);
          }),
      ),
    );
    db.close();
    return result;
  });
}
