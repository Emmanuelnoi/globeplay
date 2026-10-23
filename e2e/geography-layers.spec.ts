import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const names = ["Equator", "Climate zones", "Time zones", "Mountain ranges"];
const key = "globeplay-geography-layers-v1";
async function open(page: Page) {
  const toggle = page.getByRole("button", { name: /^Geography layers/ });
  if ((await toggle.getAttribute("aria-expanded")) === "false")
    await toggle.click();
  return page.getByRole("region", { name: "Geography layers", exact: true });
}
async function ready(page: Page) {
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 30_000 },
  );
}
async function idle(page: Page) {
  const canvas = page.locator("canvas.globe-canvas");
  await expect
    .poll(
      async () => {
        const count = await canvas.getAttribute("data-render-count");
        await page.waitForTimeout(450);
        return count === (await canvas.getAttribute("data-render-count"));
      },
      { timeout: 15000 },
    )
    .toBe(true);
}
async function enabled(page: Page, ids: string[]) {
  await expect
    .poll(async () =>
      (
        await page
          .locator("canvas.globe-canvas")
          .getAttribute("data-geography-layers")
      )
        ?.split(",")
        .filter(Boolean)
        .sort(),
    )
    .toEqual([...ids].sort());
}

test("four layers support keyboard/touch, idle rendering, selection, context recovery and bounded resources", async ({
  page,
}, info) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?country=IN");
  await ready(page);
  const panel = await open(page);
  const canvas = page.locator("canvas.globe-canvas");
  await idle(page);
  const base = Number(await canvas.getAttribute("data-geometry-count"));
  for (const name of names) {
    const checkbox = panel.getByRole("checkbox", { name, exact: true });
    await checkbox.focus();
    await page.keyboard.press("Space");
    await expect(checkbox).toBeChecked();
    await expect(checkbox).toBeFocused();
  }
  await expect(panel.getByRole("table")).toHaveCount(4);
  await enabled(page, ["equator", "climate", "time", "mountains"]);
  await idle(page);
  await expect(
    page.locator(".geography-scene-label:visible").first(),
  ).toBeVisible();
  const labels = await page.locator(".geography-scene-label").count();
  expect(labels).toBeLessThanOrEqual(28);
  expect(labels).toBeGreaterThan(8);
  const a11y = await new AxeBuilder({ page })
    .include(".geography-layers")
    .analyze();
  expect(a11y.violations).toEqual([]);
  // Clear the selected-country preview without moving the focused India view.
  await page.getByRole("button", { name: "Clear country selection" }).click();
  await expect(
    page
      .locator(".geography-scene-label:visible")
      .filter({ hasText: "Equator · 0°" })
      .first(),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("geography-all-layers.png") });
  await canvas.click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("India");
  await canvas.evaluate((element) => {
    const extension = (element as HTMLCanvasElement)
      .getContext("webgl2")!
      .getExtension("WEBGL_lose_context")!;
    (
      window as Window & { restoreTeachingContext?: () => void }
    ).restoreTeachingContext = () => extension.restoreContext();
    extension.loseContext();
  });
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "recovering",
  );
  // Clear during loss, so restoration cannot replay stale overlays.
  await panel.getByRole("button", { name: "Clear layers" }).click();
  await page.evaluate(() =>
    (
      window as Window & { restoreTeachingContext?: () => void }
    ).restoreTeachingContext?.(),
  );
  await ready(page);
  await expect(canvas).toHaveAttribute("data-geography-layers", "");
  for (let cycle = 0; cycle < 3; cycle++) {
    for (const name of names)
      await panel.getByRole("checkbox", { name, exact: true }).check();
    await enabled(page, ["equator", "climate", "time", "mountains"]);
    await panel.getByRole("button", { name: "Clear layers" }).click();
  }
  await idle(page);
  // Selection after the baseline may allocate one cached outline, never overlay buffers.
  expect(
    Number(await canvas.getAttribute("data-geometry-count")),
  ).toBeLessThanOrEqual(base + 1);
  await expect(page.locator(".geography-scene-label")).toHaveCount(0);
  await expect(canvas).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("assessment modes suppress saved preferences; feedback opens relevant layers without changing progress", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.addInitScript(
    ({ key }) =>
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          selected: ["mountains", "bad", "equator"],
        }),
      ),
    { key },
  );
  await page.goto("/?mode=expeditions&expedition=climate-lines&travel=instant");
  await ready(page);
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-geography-layers", "");
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await expect(
    page.getByText(/Geography layers are hidden during challenges/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Explore layers", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".geography-scene-label")).toHaveCount(0);
  await page
    .getByRole("radio", { name: "On the equator", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-save",
    "saved",
  );
  const checkpoint = await progressRecords(page);
  await page
    .getByRole("button", { name: "Explore layers", exact: true })
    .click();
  const panel = await open(page);
  await expect(
    panel.getByRole("checkbox", { name: "Climate zones" }),
  ).toBeChecked();
  await expect(panel.getByRole("checkbox", { name: "Equator" })).toBeChecked();
  await expect(
    panel.getByRole("checkbox", { name: "Mountain ranges" }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: /^Geography layers/ }),
  ).toBeFocused();
  await enabled(page, ["equator", "climate", "mountains"]);
  expect(await progressRecords(page)).toEqual(checkpoint);
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-geography-layers", "");
  await page.getByRole("button", { name: "Start quiz", exact: true }).click();
  await expect(
    page.getByText(/Geography layers are hidden during quizzes/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  await enabled(page, ["equator", "climate", "mountains"]);
  expect(await progressRecords(page)).toEqual(checkpoint);
  await page.screenshot({
    path: info.outputPath("geography-restored-preferences.png"),
  });
});

async function progressRecords(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open("globeplay-local-progress", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction("metadata", "readonly");
    const read = tx.objectStore("metadata").getAll();
    const records = await new Promise<unknown[]>((resolve) => {
      read.onsuccess = () =>
        resolve(
          read.result.filter((record: { id: string }) =>
            record.id.startsWith("expedition-progress:"),
          ),
        );
    });
    db.close();
    return records;
  });
}

test("time feedback opens illustrative bands and reduced-motion short landscape keeps all tables reachable", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 740, height: 420 });
  await page.goto(
    "/?mode=expeditions&expedition=time-zone-chase&travel=instant",
  );
  await ready(page);
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await page
    .getByRole("radio", { name: "14:00, same day", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-save",
    "saved",
  );
  await page
    .getByRole("button", { name: "Explore layers", exact: true })
    .click();
  const panel = await open(page);
  await expect(
    panel.getByRole("table", { name: "Illustrative solar-time bands" }),
  ).toBeVisible();
  await panel
    .getByRole("cell", { name: "172.5° E–180° E (eastern half)", exact: true })
    .scrollIntoViewIfNeeded();
  await expect(
    panel.getByRole("rowheader", { name: "UTC+12", exact: true }),
  ).toBeVisible();
  await idle(page);
  const dock = page.locator(".learning-dock");
  const box = await dock.boundingBox();
  expect(box!.height).toBeLessThanOrEqual(420 * 0.42 + 2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("geography-landscape-table.png"),
  });
});

test("WebGL fallback retains every description, table, source and clear control", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" || type === "webgl"
        ? null
        : original.call(this, type, ...args);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "unavailable",
  );
  const panel = await open(page);
  for (const name of names)
    await panel.getByRole("checkbox", { name, exact: true }).check();
  await expect(panel.getByRole("table")).toHaveCount(4);
  await expect(panel.getByText(/Globe rendering unavailable/)).toBeVisible();
  await panel
    .getByRole("heading", { name: "Approximate range locations" })
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: info.outputPath("geography-webgl-fallback.png"),
  });
  await panel.getByRole("button", { name: "Clear layers" }).click();
  await expect(panel.getByRole("table")).toHaveCount(0);
});

test.describe("independent asset failure", () => {
  test.use({ serviceWorkers: "block" });
  test("one failed bundled layer retries while other layers stay usable", async ({
    page,
  }) => {
    let blockMountains = true;
    let failedRequests = 0;
    await page.route("**/_next/static/chunks/*.js", async (route) => {
      const response = await route.fetch();
      if (
        blockMountains &&
        (await response.text()).includes("Short schematic polylines")
      ) {
        // Keep the outage active through automatic chunk-loader retries.
        // Restore the asset only when exercising the visible Retry action.
        failedRequests++;
        await route.abort();
      } else await route.fulfill({ response });
    });
    await page.goto("/");
    await ready(page);
    const panel = await open(page);
    await panel.getByRole("checkbox", { name: "Mountain ranges" }).check();
    await expect(
      panel.getByRole("button", { name: "Retry mountain ranges" }),
    ).toBeVisible();
    await panel.getByRole("checkbox", { name: "Equator" }).check();
    await expect(
      panel.getByRole("table", { name: "Equator · 0° latitude" }),
    ).toBeVisible();
    blockMountains = false;
    await panel.getByRole("button", { name: "Retry mountain ranges" }).click();
    await expect(
      panel.getByRole("table", { name: "Approximate range locations" }),
    ).toBeVisible();
    expect(failedRequests).toBeGreaterThan(0);
  });
});

test("saved visual flags restore and all four bundled layer tables work offline", async ({
  page,
  context,
  browserName,
}, info) => {
  test.setTimeout(120000);
  await page.goto("/");
  await ready(page);
  let panel = await open(page);
  await panel.getByRole("checkbox", { name: "Equator", exact: true }).check();
  await enabled(page, ["equator"]);
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  await expect(
    page.getByText("Offline globe ready on this device.", { exact: true }),
  ).toBeVisible({ timeout: 45000 });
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
    // Playwright WebKit blocks offline main-document navigation before the
    // worker can handle it. Check persistence online, then offline mode changes
    // and previously unused layer chunks with the network blocked.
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
    panel.getByRole("checkbox", { name: "Equator", exact: true }),
  ).toBeChecked();
  for (const name of names)
    await panel.getByRole("checkbox", { name, exact: true }).check();
  await expect(panel.getByRole("table")).toHaveCount(4);
  await enabled(page, ["equator", "climate", "time", "mountains"]);
  await idle(page);
  await page.screenshot({ path: info.outputPath("geography-offline.png") });
  await context.setOffline(false);
});

test("enlarged reflow keeps the layer controls and final table inside the dock", async ({
  page,
}, info) => {
  // 195 CSS pixels models the reflow width of a 390px phone at 200% zoom.
  await page.setViewportSize({ width: 195, height: 422 });
  await page.goto("/");
  await ready(page);
  const panel = await open(page);
  for (const name of names)
    await panel.getByRole("checkbox", { name, exact: true }).check();
  await expect(panel.getByRole("table")).toHaveCount(4);
  const finalCell = panel.getByRole("cell", {
    name: "Central Europe",
    exact: true,
  });
  await finalCell.scrollIntoViewIfNeeded();
  await expect(finalCell).toBeVisible();
  expect(
    await panel.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  const bounds = await finalCell.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(196);
  await page.screenshot({
    path: info.outputPath("geography-enlarged-reflow.png"),
  });
});
