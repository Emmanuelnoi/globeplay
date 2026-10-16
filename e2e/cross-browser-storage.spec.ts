import { withLocalProgress } from "./helpers/local-progress";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { decodeRecoveryValue } from "../src/lib/storage/recovery-import";

async function open(page: Page) {
  await page.goto("/");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
}
async function explore(page: Page, name: string) {
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.fill(name);
  await input.press("Enter");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText(name);
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "ready",
    );
  });
}
async function backup(page: Page) {
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export local progress" }).click();
  const path = await (await download).path();
  if (!path) throw new Error("Missing backup");
  await page.getByRole("button", { name: "Close dialog" }).click();
  return readFile(path);
}
test("device saving and offline-in-tab exploration work across browser engines", async ({
  page,
  context,
}) => {
  await open(page);
  await explore(page, "France");
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).not.toContainText("queued");
  });
  await page.reload();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "1",
    );
  });
  await context.setOffline(true);
  await explore(page, "Japan");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "2",
    );
  });
  await context.setOffline(false);
  await page.reload();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "2",
    );
  });
});
test("restore previews, requires confirmation, preserves existing countries and can be replayed", async ({
  page,
  context,
}) => {
  await open(page);
  await explore(page, "France");
  const file = await backup(page);
  const capture = decodeRecoveryValue(JSON.parse(file.toString()).data) as {
    databases: Array<{ name: string; stores: Record<string, unknown[]> }>;
  };
  const own = capture.databases.find(
    (db) => db.name === "globeplay-local-progress",
  )!;
  const restoredCount = [
    "sessions",
    "stats",
    "discoveries",
    "achievements",
    "outbox",
  ].reduce((total, store) => total + own.stores[store].length, 0);
  const targetContext = await context
    .browser()!
    .newContext({ viewport: page.viewportSize() ?? undefined });
  const target = await targetContext.newPage();
  try {
    await open(target);
    await explore(target, "Japan");
    await target.getByRole("button", { name: "About GlobePlay" }).click();
    await target
      .getByRole("tab", { name: "Data & offline", exact: true })
      .click();
    await target
      .getByText("Local data & offline tools", { exact: true })
      .click();
    const input = target.getByLabel("Choose a GlobePlay backup to preview");
    await input.setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: file,
    });
    await expect(target.getByText(/2 new records/)).toBeVisible();
    await withLocalProgress(target, async (surface) => {
      await expect(surface.locator("[data-save-status]")).toHaveAttribute(
        "data-queued-count",
        "1",
      );
    });
    await target
      .getByRole("button", { name: "Confirm restore of missing progress" })
      .click();
    await expect(
      target.getByText(
        "Progress restored. Existing records were kept unchanged.",
        { exact: true },
      ),
    ).toBeVisible();
    await withLocalProgress(target, async (surface) => {
      await expect(surface.locator("[data-save-status]")).toHaveAttribute(
        "data-queued-count",
        "2",
      );
    });
    await input.setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: file,
    });
    await expect(
      target.getByText(
        new RegExp(`0 new records · ${restoredCount} duplicates skipped`),
      ),
    ).toBeVisible();
    await expect(
      target.getByRole("button", {
        name: "Confirm restore of missing progress",
      }),
    ).toBeDisabled();
    await target.reload();
    await withLocalProgress(target, async (surface) => {
      await expect(surface.locator("[data-save-status]")).toHaveAttribute(
        "data-queued-count",
        "2",
      );
    });
  } finally {
    await targetContext.close();
  }
});
test("invalid backup never silently overwrites existing progress", async ({
  page,
}) => {
  await open(page);
  await explore(page, "France");
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  await page.getByLabel("Choose a GlobePlay backup to preview").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"formatVersion":99}'),
  });
  await expect(
    page.getByText(/This backup is invalid, unsupported/),
  ).toBeVisible();
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-queued-count",
      "1",
    );
  });
});
test("denied IndexedDB keeps search usable without claiming a successful save", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      value: undefined,
      configurable: true,
    });
  });
  await page.goto("/");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "error",
    );
  });
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.fill("France");
  await input.press("Enter");
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-unsaved-count",
      "1",
    );
  });
  await withLocalProgress(page, async (surface) => {
    await expect(
      surface.getByRole("status", { name: "Local progress" }),
    ).not.toContainText("Saved on this device");
  });
});
test("beforeunload protection is conditional and retry removes it after commit", async ({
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
  await open(page);
  const isProtected = () =>
    page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
  expect(await isProtected()).toBe(false);
  const input = page.getByRole("combobox", { name: "Country or capital" });
  await input.fill("France");
  await input.press("Enter");
  await withLocalProgress(page, async (surface) => {
    await expect(surface.locator("[data-save-status]")).toHaveAttribute(
      "data-save-status",
      "error",
    );
  });
  expect(await isProtected()).toBe(true);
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
  expect(await isProtected()).toBe(false);
});
