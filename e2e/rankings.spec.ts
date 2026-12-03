import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// API fixtures must intercept requests directly; service-worker lifecycle and
// upgrade behavior are exercised in the dedicated offline/recovery suites.
test.use({ serviceWorkers: "block" });

async function publicRankings(
  page: Page,
  failing: () => boolean = () => false,
) {
  await page.route("**/api/competitive-status", (route) =>
    route.fulfill({
      json: { daily: false, quiz: false, rankings: true, signedIn: false },
    }),
  );
  await page.route("**/api/rankings?*", async (route) => {
    if (failing()) {
      await route.fulfill({ status: 500, json: { status: "error" } });
      return;
    }
    const params = new URL(route.request().url()).searchParams;
    const query = {
      mode: params.get("mode"),
      period: params.get("period"),
      date: params.get("date"),
      contentVersion: 1,
      generatorVersion: 1,
      scoringVersion: 1,
      limit: Number(params.get("limit")),
    };
    const empty = query.period === "monthly";
    const row = {
      rank: 1,
      displayName: "Explorer ABCD1234",
      score: 300,
      correctAnswers: 3,
      totalQuestions: 3,
      durationMilliseconds: 12000,
      isOwn: false,
    };
    await route.fulfill({
      status: 200,
      json: {
        status: "ready",
        snapshot: {
          query,
          rows: empty
            ? []
            : [row, { ...row, displayName: "Explorer EFGH5678" }],
          ownRank: null,
          participants: empty ? 0 : 2,
        },
        fetchedAt: new Date().toISOString(),
      },
    });
  });
}
test("rankings expose real aggregate units, UTC filters and a public-only offline snapshot", async ({
  page,
  context,
}, info) => {
  await publicRankings(page);
  await page.goto("/?mode=rankings");
  await expect(page.getByRole("table")).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Server time (seconds)" }),
  ).toBeVisible();
  await expect(page.getByText("Explorer ABCD1234")).toBeVisible();
  expect(await page.getByRole("combobox").count()).toBe(1);
  const canvas = await page.locator("canvas.globe-canvas").elementHandle();
  for (const name of [
    "Explore & Compare",
    "Quiz Arcade",
    "World Expeditions",
    "Rankings",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    expect(
      await canvas!.evaluate(
        (element) => element === document.querySelector("canvas.globe-canvas"),
      ),
    ).toBe(true);
  }
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByText("Monthly", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Monthly" })).toBeChecked();
  await expect(
    page.getByText("No accepted results in this period yet."),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.getByText("Daily", { exact: true }).click();
  await expect(
    page.getByRole("radio", { name: "Daily", exact: true }),
  ).toBeChecked();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Rankings", exact: true }).click();
  await expect(page.getByText(/Identical values share a rank/)).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.screenshot({ path: info.outputPath("rankings-ready.png") });
  const cache = await page.evaluate(() =>
    Object.entries(localStorage).filter(([key]) =>
      key.startsWith("globeplay-public-rankings-v1:"),
    ),
  );
  expect(cache.length).toBeGreaterThan(0);
  const saved = JSON.parse(cache[0][1]);
  expect(saved.snapshot.ownRank).toBeNull();
  expect(
    saved.snapshot.rows.every((row: { isOwn: boolean }) => !row.isOwn),
  ).toBe(true);
  expect(cache[0][1]).not.toMatch(/ownerId|email|correctAnswer"/);
  await context.setOffline(true);
  await expect(page.getByText(/Offline.*saved public snapshot/)).toBeVisible();
  await expect(page.getByText("Explorer ABCD1234")).toBeVisible();
  await page.screenshot({ path: info.outputPath("rankings-offline.png") });
  await context.setOffline(false);
});
test("rankings retain prior public rows on failure, expose Retry and remain keyboard accessible", async ({
  page,
}, info) => {
  let failing = false;
  await publicRankings(page, () => failing);
  await page.goto("/?mode=rankings");
  await expect(page.getByRole("table")).toBeVisible();
  failing = true;
  await page.getByRole("button", { name: "Refresh rankings" }).click();
  await expect(
    page.getByText(/could not refresh.*snapshot is retained/),
  ).toBeVisible();
  await expect(page.getByText("Explorer ABCD1234")).toBeVisible();
  const retry = page.getByRole("button", { name: "Retry rankings" });
  await retry.focus();
  await expect(retry).toBeFocused();
  failing = false;
  await retry.press("Enter");
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByText("Rankings loaded.")).toHaveCount(1);
  const results = await new AxeBuilder({ page })
    .include(".rankings-workbench")
    .analyze();
  expect(results.violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("rankings-retry.png") });
});
test("disabled rankings report deployment unavailable rather than fabricated scores", async ({
  page,
}, info) => {
  const response = await page.request.get(
    "/api/rankings?mode=daily-world&period=daily&date=2026-10-05&contentVersion=1&generatorVersion=1&scoringVersion=1&limit=50",
  );
  expect(response.status()).toBe(503);
  expect(await response.json()).toEqual({ status: "unavailable" });
  await page.goto("/?mode=rankings");
  await expect(page.getByText("Rankings unavailable")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("rankings-unavailable.png") });
});
test("all four modes remain usable without WebGL in short landscape and 200 percent layout", async ({
  page,
}, info) => {
  await publicRankings(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type === "webgl" || type === "webgl2") return null;
      return original.call(this, type, ...(args as []));
    } as typeof original;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "3D globe unavailable", exact: true }),
  ).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("globeplay-local-progress");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction("metadata", "readwrite");
    tx.objectStore("metadata").put({
      id: "achievement-unlock:gp6:first-country",
      schemaVersion: 1,
      kind: "achievement-unlock",
      payload: { achievementId: "gp6:first-country", acknowledged: false },
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    window.dispatchEvent(new Event("globeplay:achievements-changed"));
  });
  await expect(
    page.getByText("First discovery", { exact: true }),
  ).toBeVisible();
  for (const [mode, name] of [
    ["explore", "Explore & Compare"],
    ["quiz", "Quiz Arcade"],
    ["expeditions", "World Expeditions"],
    ["rankings", "Rankings"],
  ]) {
    const button = page.getByRole("button", { name, exact: true });
    await button.focus();
    await button.press("Enter");
    await expect(
      page.locator(`.mode-workbench[data-mode="${mode}"]`),
    ).toBeVisible();
    const audit = await new AxeBuilder({ page })
      .include(".mode-workbench")
      .analyze();
    expect(audit.violations).toEqual([]);
    const globe = await page.locator(".globe-viewport").boundingBox();
    expect(globe!.height).toBeGreaterThanOrEqual(390 * 0.45 - 2);
    const notice = await page.locator(".workspace-notifications").boundingBox();
    const header = await page.locator(".stage-heading").boundingBox();
    expect(notice!.y).toBeGreaterThanOrEqual(header!.y);
    expect(notice!.y + notice!.height).toBeLessThanOrEqual(
      header!.y + header!.height,
    );
    await expect(
      page.locator(
        ".stage-heading__actions > .workspace-notifications + .stage-status",
      ),
    ).toHaveCount(1);
    await page.screenshot({
      path: info.outputPath(`${mode}-short-landscape.png`),
    });
  }
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  await expect(page.locator(".workspace-notifications")).toHaveCount(0);
  const acknowledged = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("globeplay-local-progress");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const value = await new Promise<{ payload: { acknowledged: boolean } }>(
      (resolve, reject) => {
        const request = db
          .transaction("metadata")
          .objectStore("metadata")
          .get("achievement-unlock:gp6:first-country");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      },
    );
    db.close();
    return value.payload.acknowledged;
  });
  expect(acknowledged).toBe(true);
  // A 195×422 CSS viewport models the reflow available at 200% browser zoom
  // on a 390×844 device. Verify users can scroll the dock controls into view.
  await page.setViewportSize({ width: 195, height: 422 });
  const rankingsExpand = page.getByRole("button", {
    name: "Expand Rankings workbench",
  });
  if (await rankingsExpand.isVisible()) await rankingsExpand.click();
  await page.locator(".rankings-workbench").scrollIntoViewIfNeeded();
  await expect(page.getByRole("combobox").nth(0)).toBeVisible();
  await page.getByText("Weekly", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Weekly" })).toBeChecked();
  expect(
    await page
      .locator(".rankings-periods")
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
  const dockBox = await page.locator(".rankings-workbench").boundingBox();
  expect(dockBox!.width).toBeLessThanOrEqual(195);
  await page.screenshot({ path: info.outputPath("rankings-200percent.png") });
});
