import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";

test("constrained mobile stays usable on a slow connection and renders only when active", async ({
  page,
  context,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "mobile-chromium",
    "Touch-device profile",
  );
  test.setTimeout(90_000);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditionsByRule", {
    matchedNetworkConditions: [
      {
        urlPattern: "",
        latency: 150,
        downloadThroughput: 200_000,
        uploadThroughput: 93_750,
      },
    ],
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "deviceMemory", { get: () => 4 });
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 4 });
  });
  const started = Date.now();
  await page.goto("/", { waitUntil: "domcontentloaded" });
  // The server-rendered field can appear before its event handlers hydrate.
  // This announcement is emitted by the workspace's mount effect.
  await expect(
    page.getByText("Explore & Compare workspace selected.", { exact: true }),
  ).toHaveCount(1, { timeout: 45_000 });
  const workspaceHydratedMs = Date.now() - started;
  const input = page.getByRole("combobox", { name: "Country or capital" });
  const searchStarted = Date.now();
  await input.fill("France");
  await input.press("Enter");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
  const searchWhileLoadingMs = Date.now() - searchStarted;
  const host = page.locator(".globe-canvas-host");
  await expect(host).toHaveAttribute("data-status", "ready", {
    timeout: 60_000,
  });
  const setupMs = Date.now() - started;
  const canvas = host.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-quality-tier", "low");
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
  await page.getByRole("button", { name: "Clear country selection" }).click();
  await input.press("Escape");
  await expect
    .poll(
      async () => {
        const before = await canvas.getAttribute("data-render-count");
        await page.waitForTimeout(400);
        return before === (await canvas.getAttribute("data-render-count"));
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  const tapBox = await canvas.boundingBox();
  if (!tapBox) throw new Error("Missing mobile globe canvas");
  const touchStarted = Date.now();
  await page.touchscreen.tap(
    tapBox.x + tapBox.width / 2,
    tapBox.y + tapBox.height / 2,
  );
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
  const touchSelectionMs = Date.now() - touchStarted;
  await page.getByRole("button", { name: "Clear country selection" }).click();
  const dragBox = await canvas.boundingBox();
  if (!dragBox) throw new Error("Missing globe before mobile drag");
  const x = dragBox.x + dragBox.width / 2,
    y = dragBox.y + dragBox.height / 2;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y, id: 1 }],
  });
  for (let step = 1; step <= 4; step++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + step * 12, y, id: 1 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(canvas).toHaveAttribute("data-selected-country", "");
  const resources = {
    geometries: await canvas.getAttribute("data-geometry-count"),
    textures: await canvas.getAttribute("data-texture-count"),
  };
  await page.getByRole("button", { name: "Start globe rotation" }).click();
  const rotationStart = Date.now();
  const beforeFrames = Number(await canvas.getAttribute("data-render-count"));
  // Deliberate measurement window, not a readiness synchronization delay.
  await page.waitForTimeout(3000);
  const rotationMs = Date.now() - rotationStart;
  const renderedFrames =
    Number(await canvas.getAttribute("data-render-count")) - beforeFrames;
  expect(renderedFrames).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause globe rotation" }).click();
  await expect
    .poll(
      async () => {
        const before = await canvas.getAttribute("data-render-count");
        await page.waitForTimeout(400);
        return before === (await canvas.getAttribute("data-render-count"));
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  await expect(canvas).toHaveAttribute(
    "data-geometry-count",
    resources.geometries!,
  );
  await expect(canvas).toHaveAttribute(
    "data-texture-count",
    resources.textures!,
  );
  await expect(canvas).toHaveCount(1);
  const assets = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((entry) => /textures|world-50m/.test(entry.name))
      .map((entry) => {
        const resource = entry as PerformanceResourceTiming;
        return {
          url: new URL(resource.name).pathname,
          durationMs: resource.duration,
          transferBytes: resource.transferSize,
        };
      }),
  );
  const report = {
    profile:
      "Galaxy S9+ emulation, 4 logical cores / 4GB hint, CPU 4x slowdown, 1.6Mbps download / 150ms latency, cold cache",
    limitation:
      "Host GPU and browser automation, not physical-phone performance. No universal FPS or timing pass threshold.",
    setupMs,
    workspaceHydratedMs,
    searchWhileLoadingMs,
    touchSelectionMs,
    rotationMs,
    renderedFrames,
    activeRenderedFps: (renderedFrames * 1000) / rotationMs,
    resources,
    assets,
  };
  console.log(JSON.stringify(report));
  await writeFile(
    testInfo.outputPath("mobile-performance.json"),
    JSON.stringify(report, null, 2),
  );
  await testInfo.attach("mobile-performance.json", {
    body: JSON.stringify(report, null, 2),
    contentType: "application/json",
  });
  await page.screenshot({
    path: testInfo.outputPath("mobile-performance.png"),
  });
});
