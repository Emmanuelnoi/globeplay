import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function openDiscoveries(page: Page) {
  await page.getByRole("button", { name: "Discoveries", exact: true }).click();
  return page.getByRole("region", { name: "Wonders discoveries" });
}
async function saved(page: Page) {
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-save",
    "saved",
  );
}
async function seed(page: Page, corrupt = false) {
  await page.evaluate(
    async ({ corrupt }) => {
      const request = indexedDB.open("globeplay-local-progress", 1);
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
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
      const checkpoint = {
        schemaVersion: 1,
        owner: "device",
        packId: "wonders-of-the-world",
        contentVersion: 2,
        scoringVersion: 1,
        attempts,
      };
      const tx = db.transaction("metadata", "readwrite");
      tx.objectStore("metadata").put({
        id: `expedition-progress:${JSON.stringify(["device", "wonders-of-the-world", 2])}`,
        schemaVersion: 1,
        kind: "expedition-progress",
        payload: {
          schemaVersion: 1,
          owner: "device",
          packId: "wonders-of-the-world",
          contentVersion: 2,
          scoringVersion: 1,
          revision: 14,
          runId,
          checkpoint: corrupt ? { forged: true } : checkpoint,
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
            earnedAt: "2026-10-21T00:00:00Z",
          },
        },
      });
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { corrupt },
  );
}

test("committed places survive refresh, support list/model selection and Passport, and stay out of Quiz", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(
    "/?mode=expeditions&expedition=wonders-of-the-world&travel=instant",
  );
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  await page.getByLabel("Find a country").fill("Canada");
  await page.getByRole("button", { name: "Canada", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await saved(page);
  await page.getByRole("button", { name: "Save & exit", exact: true }).click();
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  const panel = await openDiscoveries(page);
  const place = panel.getByRole("button", {
    name: "Petra, Jordan",
    exact: true,
  });
  await expect(place).toBeVisible();
  await expect(
    panel.getByRole("list", { name: "Discovered Wonders" }).getByRole("button"),
  ).toHaveCount(1);
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-landmark-count", "1");
  await place.focus();
  await page.keyboard.press("Enter");
  await expect(
    panel.getByRole("heading", { name: "Place details" }),
  ).toBeFocused();
  await expect(
    panel.getByText("Complete the expedition to earn its stamp."),
  ).toBeVisible();
  await expect(panel.getByRole("link", { name: /UNESCO/ })).toHaveAttribute(
    "href",
    "https://whc.unesco.org/en/list/326/",
  );
  await panel.getByRole("button", { name: "Back to discoveries" }).click();
  await expect(place).toBeFocused();
  await page.waitForTimeout(900);
  if (info.project.name === "mobile-chromium") await canvas.tap();
  else await canvas.click();
  await expect(
    panel.getByRole("heading", { name: "Place details" }),
  ).toBeFocused();
  await page.screenshot({ path: info.outputPath("discovery-detail.png") });
  const accessibility = await new AxeBuilder({ page })
    .include(".wonders-discoveries")
    .analyze();
  expect(accessibility.violations).toEqual([]);
  const passport = panel.getByRole("button", { name: "View passport" });
  await passport.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Passport", exact: true }),
  ).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(passport).toBeFocused();
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-landmark-count", "0");
  await expect(
    page.getByRole("region", { name: "Wonders discoveries" }),
  ).toHaveCount(0);
  await page.reload();
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  const restored = await openDiscoveries(page);
  await expect(
    restored.getByRole("button", { name: "Petra, Jordan", exact: true }),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-landmark-count", "1");
  await page.getByRole("button", { name: "Discoveries", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-landmark-count", "0");
  await expect(canvas).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("a compatible earned stamp retains seven discoveries through replay without revealing its first question", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await seed(page);
  const panel = await openDiscoveries(page);
  await expect(
    panel.getByRole("list", { name: "Discovered Wonders" }).getByRole("button"),
  ).toHaveCount(7);
  await panel
    .getByRole("button", {
      name: "Iguazú, Argentina–Brazil border",
      exact: true,
    })
    .click();
  await expect(
    panel.getByText("Landmark Pathfinder · Earned on this device"),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("earned-discoveries.png") });
  await page.goto(
    "/?mode=expeditions&expedition=wonders-of-the-world&travel=instant",
  );
  await page
    .getByRole("button", { name: "Replay expedition", exact: true })
    .click();
  await saved(page);
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-landmark-count",
    "0",
  );
  await page.getByRole("button", { name: "Save & exit", exact: true }).click();
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  const replayed = await openDiscoveries(page);
  await expect(
    replayed
      .getByRole("list", { name: "Discovered Wonders" })
      .getByRole("button"),
  ).toHaveCount(7);
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-landmark-count",
    "7",
  );
  await page.setViewportSize({ width: 844, height: 390 });
  await replayed
    .getByRole("button", { name: "Petra, Jordan", exact: true })
    .click();
  await expect(
    replayed.getByRole("heading", { name: "Place details" }),
  ).toBeFocused();
  await page.screenshot({
    path: info.outputPath("short-landscape-discovery.png"),
  });
});

test("empty, corrupt progress and WebGL fallback stay usable without fabricating discoveries", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type === "webgl" || type === "webgl2") return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "unavailable",
  );
  let panel = await openDiscoveries(page);
  await expect(
    panel.getByText("Complete a Wonders stop to reveal a place here."),
  ).toBeVisible();
  await seed(page, true);
  await page.reload();
  panel = await openDiscoveries(page);
  await expect(
    panel.getByRole("button", { name: "Retry discoveries" }),
  ).toBeVisible();
  await expect(
    panel.getByRole("list", { name: "Discovered Wonders" }).getByRole("button"),
  ).toHaveCount(0);
  await seed(page);
  await panel.getByRole("button", { name: "Retry discoveries" }).click();
  await panel
    .getByRole("button", { name: "Petra, Jordan", exact: true })
    .click();
  await expect(
    panel.getByText(
      "Petra is in Jordan. Its rock-cut structures show how people adapted building to their setting.",
    ),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "View passport" }),
  ).toBeVisible();
});
