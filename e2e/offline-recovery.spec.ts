import { withLocalProgress } from "./helpers/local-progress";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

async function ready(page: Page, url = "/") {
  await page.goto(url);
  await expect(
    page.getByText("Explore & Compare workspace selected.", { exact: true }),
  ).toBeVisible();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  await expect(
    page.getByText("Offline globe ready on this device.", { exact: true }),
  ).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(
    page.getByRole("button", { name: "About GlobePlay" }),
  ).toBeFocused();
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
}
async function discover(page: Page, name: string) {
  await expect(
    page.getByText("Explore & Compare workspace selected.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("combobox", { name: "Country or capital" }).fill(name);
  await page
    .getByRole("button", { name: `Explore ${name}`, exact: true })
    .click();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
}

async function simulateOffline(
  context: import("@playwright/test").BrowserContext,
  testInfo: TestInfo,
) {
  if (testInfo.project.name.includes("webkit")) {
    // Playwright WebKit can error on device-level offline navigation. Abort
    // network requests and let the real service worker serve cached responses.
    await context.route("**/*", (route) => route.abort("internetdisconnected"));
  } else {
    await context.setOffline(true);
  }
}
test("warm offline reload restores the real globe, search and durable progress", async ({
  page,
  context,
}, testInfo) => {
  await ready(page);
  await discover(page, "France");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "1",
    );
  });
  const webkit = testInfo.project.name.includes("webkit");
  await simulateOffline(context, testInfo);
  if (webkit) {
    await page.getByRole("button", { name: "Quiz Arcade" }).click();
    await page.getByRole("button", { name: "Explore & Compare" }).click();
  } else await page.reload();
  await expect(
    page.getByRole("heading", { name: "World workspace" }),
  ).toBeVisible();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "1",
    );
  });
  await discover(page, "Japan");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "2",
    );
  });
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 20_000 },
  );
  if (webkit) await page.getByRole("button", { name: "Quiz Arcade" }).click();
  else await page.goto("/?mode=quiz");
  await expect(
    page.getByRole("heading", { name: "Quiz Arcade" }),
  ).toBeVisible();
  if (webkit) await context.unroute("**/*");
  else await context.setOffline(false);
  await page.reload();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "2",
    );
  });
});
test("map cleanup keeps all progress and unrelated caches; export captures a private recovery file", async ({
  page,
}) => {
  await ready(page);
  await discover(page, "France");
  await page.evaluate(async () => {
    const cache = await caches.open("unrelated-cache");
    await cache.put("/unrelated", new Response("keep"));
  });
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export local progress" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^globeplay-progress-.*\.json$/);
  const stream = await file.createReadStream();
  if (!stream) throw new Error("Missing backup file");
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const backup = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(backup.format).toBe("globeplay-local-recovery");
  expect(
    backup.diagnostics.find(
      (item: { name: string }) => item.name === "globeplay-local-progress",
    ).counts,
  ).toMatchObject({ discoveries: 1, outbox: 1 });
  await page
    .getByRole("button", { name: "Clear downloaded map files" })
    .click();
  await expect(
    page.getByText("Map files cleared. Your progress was kept.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(async () =>
      Boolean(await (await caches.open("unrelated-cache")).match("/unrelated")),
    ),
  ).toBe(true);
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "1",
    );
  });
  await page.getByRole("button", { name: "Download offline map" }).click();
  await expect(
    page.getByText("Offline globe ready on this device.", { exact: true }),
  ).toBeVisible();
});

test("real worker updates wait for approval and other tabs, then reload without losing progress", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const original = await readFile("public/sw.js", "utf8");
  let script = original;
  // Test-only proxy serves two worker releases against the same real build.
  // No production test routes or mutations of generated application files.
  const server = createServer(async (request, response) => {
    try {
      if (request.url === "/sw.js") {
        response.writeHead(200, {
          "Content-Type": "application/javascript",
          "Cache-Control": "no-store",
        });
        response.end(script);
        return;
      }
      const upstream = await fetch(`http://127.0.0.1:3100${request.url}`, {
        headers: { Accept: request.headers.accept ?? "*/*" },
      });
      response.statusCode = upstream.status;
      upstream.headers.forEach((value, key) => {
        if (
          !["content-encoding", "content-length", "transfer-encoding"].includes(
            key,
          )
        )
          response.setHeader(key, value);
      });
      response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      response.writeHead(502);
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing test address");
  const url = `http://127.0.0.1:${address.port}/`;
  const other = await context.newPage();
  try {
    await ready(page, url);
    await discover(page, "France");
    await ready(other, url);
    script = original.replace(
      /"release":"[^"]+"/,
      '"release":"update-browser-test"',
    );
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())!.update();
    });
    await page.getByRole("button", { name: "About GlobePlay" }).click();
    await page
      .getByRole("tab", { name: "Data & offline", exact: true })
      .click();
    const update = page.getByRole("button", { name: "Update and reload" });
    await expect(update).toBeVisible({ timeout: 30_000 });
    await update.click();
    await expect(
      page.getByText("Close other GlobePlay tabs, then update.", {
        exact: true,
      }),
    ).toBeVisible();
    await other.close();
    const reload = page.waitForEvent("load");
    await update.click();
    await reload;
    await withLocalProgress(page, async (surface) => {
      await expect(surface.locator("[data-save-status]")).toHaveAttribute(
        "data-queued-count",
        "1",
      );
    });
    await expect(update).toHaveCount(0);
    const cacheNames = await page.evaluate(() => caches.keys());
    expect(
      cacheNames.filter((name) => name.startsWith("globeplay-offline-")),
    ).toEqual(
      expect.arrayContaining([
        "globeplay-offline-core-update-browser-test",
        "globeplay-offline-maps-update-browser-test",
      ]),
    );
    expect(
      cacheNames.filter((name) => name.startsWith("globeplay-offline-")).length,
    ).toBe(2);
  } finally {
    if (!other.isClosed()) await other.close();
    await page.goto("about:blank");
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
test("pressure and missing-progress hints appear in Data & offline without claiming definite eviction", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "storage", {
      configurable: true,
      value: {
        estimate: async () => ({ usage: 90, quota: 100 }),
        persisted: async () => false,
        persist: async () => false,
      },
    });
    localStorage.setItem(
      "globeplay-progress-checkpoint-v1",
      JSON.stringify({ schemaVersion: 1, discoveries: 2 }),
    );
  });
  await ready(page);
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByText(/Device storage is nearly full/),
    ).toBeVisible();
    await expect(
      surface.getByText(/Previously saved progress is missing/),
    ).toBeVisible();
  });
  await discover(page, "France");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "1",
    );
  });
});

test("offline download reports completed files, failure, and a successful retry", async ({
  page,
  context,
}) => {
  const original = await readFile("public/sw.js", "utf8");
  const script = original
    .replace(
      'const PREFIX = "globeplay-offline-";',
      'const PREFIX = "globeplay-offline-";\nlet failNextMapsDownload = false;',
    )
    .replace(
      'case "DOWNLOAD_MAPS":\n            await prepare(false);',
      'case "DOWNLOAD_MAPS":\n            failNextMapsDownload = true;\n            await prepare(false);',
    )
    .replace(
      "  for (const url of urls) {\n    const response = await fetch(",
      '  for (const url of urls) {\n    if (name === MAPS && failNextMapsDownload) {\n      failNextMapsDownload = false;\n      throw new Error("Synthetic unavailable download");\n    }\n    const response = await fetch(',
    );
  if (
    script === original ||
    !script.includes(
      'case "DOWNLOAD_MAPS":\n            failNextMapsDownload = true;',
    ) ||
    !script.includes("if (name === MAPS && failNextMapsDownload)")
  )
    throw new Error("Could not prepare the one-shot worker failure");

  const server = createServer(async (request, response) => {
    try {
      if (request.url === "/sw.js") {
        response.writeHead(200, {
          "Content-Type": "application/javascript",
          "Cache-Control": "no-store",
        });
        response.end(script);
        return;
      }
      const upstream = await fetch(`http://127.0.0.1:3100${request.url}`, {
        headers: { Accept: request.headers.accept ?? "*/*" },
      });
      response.statusCode = upstream.status;
      upstream.headers.forEach((value, key) => {
        if (
          !["content-encoding", "content-length", "transfer-encoding"].includes(
            key,
          )
        )
          response.setHeader(key, value);
      });
      response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      response.writeHead(502);
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing test address");
  context.on("close", () => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://127.0.0.1:${address.port}/`;
  await ready(page, url);
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  await page
    .getByRole("button", { name: "Clear downloaded map files" })
    .click();
  await expect(
    page.getByRole("button", { name: "Download offline map" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download offline map" }).click();
  const retry = page.getByRole("button", { name: "Retry offline download" });
  await expect(retry).toBeVisible({ timeout: 30_000 });
  await retry.click();
  await expect(
    page.getByText("Offline globe ready on this device.", { exact: true }),
  ).toBeVisible({ timeout: 45_000 });
  await expect(retry).toHaveCount(0);
});

test("native reload warning protects a failed save and disappears after retry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      if (
        this.name === "outbox" &&
        document.documentElement.dataset.allowQueue !== "true"
      )
        throw new DOMException("Test quota", "QuotaExceededError");
      return original.apply(this, args);
    };
  });
  await page.goto("/");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.fill("France");
  await input.press("Enter");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "error",
    );
  });
  const dialog = page.waitForEvent("dialog");
  // A canceled reload has no new load event; bound Playwright's navigation wait.
  const reload = page.reload({ timeout: 5_000 }).catch(() => null);
  const warning = await dialog;
  expect(warning.type()).toBe("beforeunload");
  await warning.dismiss();
  await reload;
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
  await page.evaluate(() => {
    document.documentElement.dataset.allowQueue = "true";
  });
  await withLocalProgress(page, async (surface) => {
    await surface.getByRole("button", { name: "Retry local save" }).click();
  });
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
  await page.reload();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "1",
    );
  });
});
