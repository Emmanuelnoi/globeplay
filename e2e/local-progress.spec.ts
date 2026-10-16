import { withLocalProgress } from "./helpers/local-progress";
import { expect, test } from "@playwright/test";

async function progress(page: import("@playwright/test").Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("globeplay-local-progress", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const tx = db.transaction(["discoveries", "outbox"], "readonly");
      const read = (store: string) =>
        new Promise<unknown[]>((resolve, reject) => {
          const request = tx.objectStore(store).getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const [discoveries, queued] = await Promise.all([
        read("discoveries"),
        read("outbox"),
      ]);
      return { discoveries, queued };
    } finally {
      db.close();
    }
  });
}
async function explore(page: import("@playwright/test").Page, name: string) {
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.fill(name);
  await input.press("Enter");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText(name);
}

test("discoveries and queued writes survive reload, offline exploration, and reconnect", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator(".local-progress-status")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
  await explore(page, "France");
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Saved on this device · 1 explored");
  });
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 20_000 },
  );
  await context.setOffline(true);
  await explore(page, "Japan");
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Offline · Saved on this device · 2 explored");
  });
  const before = await progress(page);
  expect(before.discoveries).toHaveLength(2);
  expect(before.queued).toHaveLength(2);
  await context.setOffline(false);
  await page.reload();
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Saved on this device · 2 explored");
  });
  await explore(page, "France");
  expect(await progress(page)).toEqual(before);
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  await expect(
    page.getByText(/2 device recovery changes queued locally/),
  ).toBeVisible();
});

test("recognizes legacy discoveries and migrates dock preferences without deleting their source", async ({
  page,
}) => {
  await page.goto("/offline");
  await page.evaluate(async () => {
    localStorage.setItem("globeplay-workbench-collapse-v1", '{"quiz":true}');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("country-discoveries-db", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("discoveries", {
          keyPath: "countryCode",
        });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction("discoveries", "readwrite");
    tx.objectStore("discoveries").put({
      countryCode: "FR",
      countryName: "France",
      discoveryMethod: "click",
      firstDiscoveredAt: new Date("2025-10-01T00:00:00Z"),
      lastInteractedAt: new Date("2025-10-02T00:00:00Z"),
      interactionCount: 20,
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.goto("/");
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("1 explored");
  });
  await explore(page, "France");
  const saved = await progress(page);
  expect(saved.discoveries).toEqual([
    expect.objectContaining({
      id: "FRA",
      data: expect.objectContaining({
        interactionCount: 20,
        firstDiscoveredAt: "2025-10-01T00:00:00.000Z",
      }),
    }),
  ]);
  expect(saved.queued).toHaveLength(0);
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Expand Quiz Arcade workbench" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Expand Quiz Arcade workbench" })
    .click();
  const keys = await page.evaluate(() => ({
    legacy: localStorage.getItem("globeplay-workbench-collapse-v1"),
    current: JSON.parse(localStorage.getItem("globeplay-settings-v1")!),
  }));
  expect(keys.legacy).toBe('{"quiz":true}');
  expect(keys.current).toMatchObject({
    schemaVersion: 1,
    workbenchCollapsed: { quiz: false },
  });
});

test("exploration remains usable without IndexedDB and never claims unsaved progress is saved", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      value: undefined,
      configurable: true,
    }),
  );
  await page.goto("/");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator(".local-progress-status")).toHaveAttribute(
      "data-save-status",
      "error",
    );
  });
  await explore(page, "France");
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Progress not fully saved");
  });
  await withLocalProgress(page, async (surface) => {
    await surface.getByRole("button", { name: "Retry local save" }).click();
  });
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator(".local-progress-status")).toHaveAttribute(
      "data-unsaved-count",
      "1",
    );
  });
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
});

test("quota failure rolls back both stores and manual retry saves the buffered discovery", async ({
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
    await expect(surface.locator(".local-progress-status")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
  await explore(page, "France");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator(".local-progress-status")).toHaveAttribute(
      "data-save-status",
      "error",
    );
  });
  expect(await progress(page)).toEqual({ discoveries: [], queued: [] });
  await page.evaluate(() => {
    document.documentElement.dataset.allowQueue = "true";
  });
  await withLocalProgress(page, async (surface) => {
    await surface.getByRole("button", { name: "Retry local save" }).click();
  });
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Saved on this device · 1 explored");
  });
  expect((await progress(page)).discoveries).toHaveLength(1);
});

test("tabs reconcile committed discoveries without duplicate queue entries", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator(".local-progress-status")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
  await withLocalProgress(other, async (surface) => {
    await expect(surface.locator(".local-progress-status")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
  await Promise.all([explore(page, "France"), explore(other, "France")]);
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Saved on this device · 1 explored");
  });
  await withLocalProgress(other, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Saved on this device · 1 explored");
  });
  expect((await progress(page)).queued).toHaveLength(1);
  await explore(other, "Japan");
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).toContainText("Saved on this device · 2 explored");
  });
  await other.close();
});
