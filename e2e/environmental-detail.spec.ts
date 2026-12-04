import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile } from "node:fs/promises";
const key = "globeplay-scenery-v1";
async function ready(page: Page) {
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 30_000 },
  );
}
async function settings(page: Page) {
  const panel = page.locator("details.scenery-settings");
  if (
    !(await panel.evaluate((element) => (element as HTMLDetailsElement).open))
  )
    await panel.locator("summary").click();
  return page.locator(".scenery-settings-panel");
}
async function closeSettings(page: Page) {
  const panel = page.locator(".scenery-settings-panel");
  if (await panel.count())
    await panel.getByRole("button", { name: "Close scenery settings" }).click();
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
      { timeout: 15_000 },
    )
    .toBe(true);
}
async function counts(
  page: Page,
  atmosphere: number,
  clouds: number,
  terrain: number,
) {
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute(
    "data-scenery-atmosphere",
    String(atmosphere),
  );
  await expect(canvas).toHaveAttribute("data-scenery-clouds", String(clouds));
  await expect(canvas).toHaveAttribute("data-scenery-terrain", String(terrain));
}
async function hardware(page: Page, memory: number, concurrency: number) {
  await page.addInitScript(
    ({ memory, concurrency }) => {
      Object.defineProperty(navigator, "deviceMemory", {
        configurable: true,
        get: () => memory,
      });
      Object.defineProperty(navigator, "hardwareConcurrency", {
        configurable: true,
        get: () => concurrency,
      });
    },
    { memory, concurrency },
  );
}
async function sample(page: Page) {
  await closeSettings(page);
  const canvas = page.locator("canvas.globe-canvas");
  const frames: number[] = [];
  for (let i = 0; i < 8; i++) {
    const count = await canvas.getAttribute("data-render-count");
    await page
      .getByRole("button", {
        name: i % 2 ? "Zoom in" : "Zoom out",
        exact: true,
      })
      .click();
    await expect
      .poll(() => canvas.getAttribute("data-render-count"))
      .not.toBe(count);
    if (i > 1)
      frames.push(Number(await canvas.getAttribute("data-frame-time-ms")));
  }
  await idle(page);
  return {
    medianFrameMs: frames.sort((a, b) => a - b)[Math.floor(frames.length / 2)],
    geometry: Number(await canvas.getAttribute("data-geometry-count")),
    textures: Number(await canvas.getAttribute("data-texture-count")),
    drawCalls: Number(await canvas.getAttribute("data-draw-calls")),
    triangles: Number(await canvas.getAttribute("data-render-triangles")),
  };
}
for (const [tier, memory, concurrency, cloudCap, terrainCap] of [
  ["high", 8, 8, 12, 24],
  ["balanced", 4, 4, 8, 12],
  ["low", 1, 2, 0, 0],
] as const) {
  test(`mocked ${tier} capability obeys caps, zoom, picking, idle and bounded renderer resources`, async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== "chromium",
      "Explicit tier mocks use desktop Chromium; other projects exercise their real emulated tier.",
    );
    test.setTimeout(150_000);
    await hardware(page, memory, concurrency);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/?country=IN");
    await ready(page);
    const canvas = page.locator("canvas.globe-canvas");
    await expect(canvas).toHaveAttribute("data-quality-tier", tier);
    await counts(page, tier === "low" ? 0 : 1, cloudCap, 0);
    for (let i = 0; i < 3; i++)
      await page.getByRole("button", { name: "Zoom in", exact: true }).click();
    await counts(page, tier === "low" ? 0 : 1, cloudCap, terrainCap);
    await page
      .getByRole("button", { name: "Clear country selection", exact: true })
      .click();
    await canvas.click();
    await expect(
      page.getByRole("region", { name: "Selected country" }),
    ).toContainText("India");
    const panel = await settings(page);
    await panel.getByRole("radio", { name: "Off", exact: true }).focus();
    await page.keyboard.press("Space");
    await counts(page, 0, 0, 0);
    await idle(page);
    const baseline = await sample(page);
    await settings(page);
    await panel.getByRole("radio", { name: "Auto", exact: true }).check();
    await counts(page, tier === "low" ? 0 : 1, cloudCap, terrainCap);
    const scenery = await sample(page);
    expect(scenery.geometry - baseline.geometry).toBeLessThanOrEqual(
      tier === "low" ? 0 : 4,
    );
    expect(scenery.drawCalls - baseline.drawCalls).toBeLessThanOrEqual(
      tier === "low" ? 0 : 4,
    );
    expect(scenery.textures).toBe(baseline.textures);
    await writeFile(
      info.outputPath("scenery-budget.json"),
      JSON.stringify({ tier, baseline, scenery }, null, 2),
    );
    await closeSettings(page);
    await page.screenshot({
      path: info.outputPath(`scenery-${tier}-close.png`),
    });
    for (let i = 0; i < 3; i++) {
      await settings(page);
      await panel.getByRole("radio", { name: "Off", exact: true }).check();
      await counts(page, 0, 0, 0);
      await idle(page);
      expect(
        Number(await canvas.getAttribute("data-geometry-count")),
      ).toBeLessThanOrEqual(baseline.geometry);
      await panel.getByRole("radio", { name: "Auto", exact: true }).check();
    }
    await idle(page);
    expect(errors).toEqual([]);
    await expect(canvas).toHaveCount(1);
  });
}
test("Off persists, remains current during context recovery and restores without duplicate resources", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await hardware(page, 8, 8);
  await page.goto("/");
  await ready(page);
  const panel = await settings(page);
  await expect(
    panel.getByRole("radio", { name: "Auto", exact: true }),
  ).toBeChecked();
  expect(
    (
      await new AxeBuilder({ page })
        .include(".scenery-settings")
        .include(".scenery-settings-panel")
        .analyze()
    ).violations,
  ).toEqual([]);
  const canvas = page.locator("canvas.globe-canvas");
  await canvas.evaluate((element) => {
    const extension = (element as HTMLCanvasElement)
      .getContext("webgl2")!
      .getExtension("WEBGL_lose_context")!;
    (window as Window & { restoreScenery?: () => void }).restoreScenery = () =>
      extension.restoreContext();
    extension.loseContext();
  });
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "recovering",
  );
  await panel.getByRole("radio", { name: "Off", exact: true }).check();
  await page.evaluate(() =>
    (window as Window & { restoreScenery?: () => void }).restoreScenery?.(),
  );
  await ready(page);
  await counts(page, 0, 0, 0);
  await expect(canvas).toHaveAttribute("data-scenery-layers", "0");
  await page.reload();
  await ready(page);
  await settings(page);
  await expect(
    panel.getByRole("radio", { name: "Off", exact: true }),
  ).toBeChecked();
  await counts(page, 0, 0, 0);
  await idle(page);
  await page.screenshot({ path: info.outputPath("scenery-off-settings.png") });
  expect(
    await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key),
  ).toEqual({ version: 1, scenery: "off" });
  const baseline = await sample(page);
  await settings(page);
  await panel.getByRole("radio", { name: "Auto", exact: true }).check();
  await expect(canvas).toHaveAttribute("data-scenery-layers", "1");
  const scenery = await sample(page);
  expect(scenery.geometry - baseline.geometry).toBeLessThanOrEqual(4);
  expect(scenery.textures).toBe(baseline.textures);
  await writeFile(
    info.outputPath("scenery-recovery-budget.json"),
    JSON.stringify(
      {
        project: info.project.name,
        tier: await canvas.getAttribute("data-quality-tier"),
        baseline,
        scenery,
      },
      null,
      2,
    ),
  );
  await idle(page);
});
test("assessment modes hide all scenery and restore Auto in Explore", async ({
  page,
}) => {
  await hardware(page, 8, 8);
  // Rankings is offered only when the server reports the capability.
  await page.route("**/api/competitive-status", (route) =>
    route.fulfill({
      json: { daily: false, quiz: false, rankings: true, signedIn: false },
    }),
  );
  await page.goto("/");
  await ready(page);
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-scenery-layers",
    "1",
  );
  for (const name of ["Quiz Arcade", "World Expeditions", "Rankings"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await counts(page, 0, 0, 0);
    const panel = await settings(page);
    await expect(
      panel.getByText("Scenery is hidden outside Explore."),
    ).toBeVisible();
    await panel.getByRole("button", { name: "Close scenery settings" }).click();
    await page
      .getByRole("button", { name: "Explore & Compare", exact: true })
      .click();
    await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
      "data-scenery-layers",
      "1",
    );
  }
});
test("no-WebGL and denied preference storage retain ordinary keyboard settings", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    });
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
  const panel = await settings(page);
  await expect(panel.getByText("Scenery unavailable.")).toBeVisible();
  await expect(
    panel.getByText(/preference applies for this visit/),
  ).toBeVisible();
  await panel.getByRole("radio", { name: "Off", exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(
    panel.getByRole("radio", { name: "Off", exact: true }),
  ).toBeChecked();
});
test("reduced-motion short landscape and enlarged reflow keep settings inside the viewport", async ({
  page,
}, info) => {
  await hardware(page, 8, 8);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of [
    { width: 740, height: 420 },
    { width: 195, height: 422 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await ready(page);
    const panel = await settings(page);
    const body = panel;
    const box = await body.boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await panel.getByRole("radio", { name: "Auto", exact: true }).check();
    await panel.getByRole("radio", { name: "Off", exact: true }).check();
    await counts(page, 0, 0, 0);
    await idle(page);
    await page.screenshot({
      path: info.outputPath(`scenery-settings-${viewport.width}.png`),
    });
  }
});
test("earned landmarks keep clear space while a chosen route and scenery coexist", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await hardware(page, 8, 8);
  await page.goto("/");
  await ready(page);
  await page.evaluate(async () => {
    const request = indexedDB.open("globeplay-local-progress", 1);
    const db = await new Promise<IDBDatabase>((resolve) => {
      request.onsuccess = () => resolve(request.result);
    });
    const runId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const attempts = [
      ["petra", "JOR"],
      ["taj", "tomb"],
      ["wall", "CHN"],
      ["reef", "australia"],
      ["serengeti", "TZA"],
      ["iguazu", "pair"],
      ["machu", "peru"],
    ].map(([stopId, answer]) => ({ stopId, answer, hintIndices: [] }));
    const tx = db.transaction("metadata", "readwrite");
    tx.objectStore("metadata").put({
      id: `expedition-progress:${JSON.stringify(["device", "wonders-of-the-world", 2])}`,
      kind: "expedition-progress",
      schemaVersion: 1,
      payload: {
        schemaVersion: 1,
        owner: "device",
        packId: "wonders-of-the-world",
        contentVersion: 2,
        scoringVersion: 1,
        revision: 14,
        runId,
        checkpoint: {
          schemaVersion: 1,
          owner: "device",
          packId: "wonders-of-the-world",
          contentVersion: 2,
          scoringVersion: 1,
          attempts,
        },
        phase: "complete",
        currentHints: [],
        activeMilliseconds: 0,
        completedRunId: runId,
        completedStops: 7,
        totalStops: 7,
        best: { score: 700, accuracy: 100, activeMilliseconds: 0 },
        stamp: {
          id: "wonders-route",
          title: "Landmark Pathfinder",
          mark: "landmark",
          earnedAt: "2026-10-23T00:00:00Z",
        },
      },
    });
    tx.objectStore("metadata").put({
      id: "custom-journey:device",
      kind: "custom-journey",
      schemaVersion: 1,
      payload: {
        schemaVersion: 1,
        owner: "device",
        countries: ["FRA", "JPN", "BRA"],
        phase: "active",
        index: 0,
        revision: 1,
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
  await page.getByRole("button", { name: "Discoveries", exact: true }).click();
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-landmark-count", "7");
  await expect(canvas).toHaveAttribute("data-route-stop-count", "3");
  for (let i = 0; i < 3; i++)
    await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  const cap =
    (await canvas.getAttribute("data-quality-tier")) === "high" ? 24 : 12;
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-scenery-terrain")))
    .toBeGreaterThan(0);
  expect(
    Number(await canvas.getAttribute("data-scenery-terrain")),
  ).toBeLessThanOrEqual(cap - 3);
  await idle(page);
  await page.screenshot({
    path: info.outputPath("scenery-landmarks-trail.png"),
  });
  const snapshot = () =>
    page.evaluate(async () => {
      const request = indexedDB.open("globeplay-local-progress", 1);
      const db = await new Promise<IDBDatabase>((resolve) => {
        request.onsuccess = () => resolve(request.result);
      });
      const values = await new Promise<unknown[]>((resolve) => {
        const read = db
          .transaction("metadata")
          .objectStore("metadata")
          .getAll();
        read.onsuccess = () => resolve(read.result);
      });
      db.close();
      return values;
    });
  const before = await snapshot();
  const panel = await settings(page);
  await panel.getByRole("radio", { name: "Off", exact: true }).check();
  await counts(page, 0, 0, 0);
  await expect(canvas).toHaveAttribute("data-landmark-count", "7");
  await expect(canvas).toHaveAttribute("data-route-stop-count", "3");
  await panel.getByRole("radio", { name: "Auto", exact: true }).check();
  expect(await snapshot()).toEqual(before);
});
test("offline reload keeps Off and can enable bundled Auto without a new service", async ({
  page,
  context,
  browserName,
}) => {
  test.setTimeout(120_000);
  await hardware(page, 8, 8);
  await page.goto("/");
  await ready(page);
  let panel = await settings(page);
  await panel.getByRole("radio", { name: "Off", exact: true }).check();
  await panel.getByRole("button", { name: "Close scenery settings" }).click();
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
    await page.reload();
    await ready(page);
    await context.route("**/*", (route) => route.abort("internetdisconnected"));
  } else {
    await context.setOffline(true);
    await page.reload();
    await ready(page);
  }
  panel = await settings(page);
  await expect(
    panel.getByRole("radio", { name: "Off", exact: true }),
  ).toBeChecked();
  await counts(page, 0, 0, 0);
  await panel.getByRole("radio", { name: "Auto", exact: true }).check();
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-scenery-layers",
    "1",
  );
  await idle(page);
});
