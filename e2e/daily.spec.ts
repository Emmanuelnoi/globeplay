import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { formatDate } from "../src/lib/format-date-time";
import { generateDailyChallenge } from "../src/lib/daily/challenge";
import { getCountryById } from "../src/lib/countries/country-catalog";

const day = "2026-10-04";
const challenge = generateDailyChallenge(day);
const link = `/?mode=expeditions&daily=${day}`;
async function saved(page: Page) {
  await expect(page.locator(".daily-workbench")).toHaveAttribute(
    "data-daily-save",
    "saved",
    { timeout: 30_000 },
  );
}
async function answer(page: Page, index: number, activeChallenge = challenge) {
  const task = activeChallenge.stages[index].task;
  if (task.type === "locate-country") {
    const name = getCountryById(task.answerCountryId)!.name;
    await page.getByLabel("Find a country").fill(name);
    await page.getByRole("button", { name, exact: true }).click();
  } else if ("answerId" in task) {
    await expect(page.locator(".daily-stage .quiz-choice span")).toHaveText(
      task.options.map((item) => item.label),
    );
    await page
      .getByRole("radio", {
        name: task.options.find((item) => item.id === task.answerId)!.label,
        exact: true,
      })
      .check();
  }
  await page
    .getByRole("button", { name: "Confirm daily answer", exact: true })
    .click();
  await saved(page);
}
test("daily runs retain hints and feedback, preserve seeded options and export aggregate-only results", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      message.text().includes("Missing worker bootstrap config")
    )
      errors.push(message.text());
  });
  await page.goto(link);
  await page
    .getByRole("button", { name: "Start daily challenge", exact: true })
    .click();
  await saved(page);
  await page.getByRole("button", { name: /Show hint/ }).click();
  await saved(page);
  await page.reload();
  await saved(page);
  await expect(
    page.getByText(challenge.stages[0].task.hints[0].text, { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("daily-locate.png") });
  await answer(page, 0);
  await expect(
    page.getByRole("heading", { name: "Correct · 80 points", exact: true }),
  ).toBeFocused();
  await page.reload();
  await saved(page);
  await expect(page.locator(".daily-workbench")).toHaveAttribute(
    "data-daily-phase",
    "feedback",
  );
  await page
    .getByRole("button", { name: "Continue to next stage", exact: true })
    .click();
  await saved(page);
  const canvas = await page.locator("canvas.globe-canvas").elementHandle();
  for (let index = 1; index < 3; index++) {
    await answer(page, index);
    await expect(
      page.getByRole("heading", { name: "Correct · 100 points", exact: true }),
    ).toBeFocused();
    await page
      .getByRole("button", {
        name: index === 2 ? "See daily results" : "Continue to next stage",
        exact: true,
      })
      .click();
    await saved(page);
  }
  await expect(
    page.getByRole("heading", {
      name: "Daily challenge complete",
      exact: true,
    }),
  ).toBeFocused();
  await expect(
    page.getByText("Personal best for this date and version: 280 points."),
  ).toBeVisible();
  await page.locator(".expedition-workbench-body").evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.screenshot({ path: testInfo.outputPath("daily-results.png") });
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download result", exact: true })
    .click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`globeplay-daily-${day}.txt`);
  const payload = await readFile((await file.path())!, "utf8");
  expect(payload).toContain("Score 280/300");
  expect(payload).toContain("Local result. Not a ranked score.");
  expect(payload).not.toMatch(/account:|answerId|https:/);
  for (const stage of challenge.stages) {
    const task = stage.task;
    if (task.type === "locate-country")
      expect(payload).not.toContain(task.answerCountryId);
    else if ("answerId" in task) expect(payload).not.toContain(task.answerId);
  }
  const cardDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download result card", exact: true })
    .click();
  const card = await cardDownload;
  expect(card.suggestedFilename()).toBe(`globeplay-daily-${day}.svg`);
  const image = await readFile((await card.path())!, "utf8");
  expect(image).toContain("Score 280 out of 300");
  expect(image).not.toMatch(/account:|answerId|https:|<script|href=/);
  await card.saveAs(testInfo.outputPath("daily-result.svg"));
  const preview = await page.context().newPage();
  await preview.setViewportSize({ width: 800, height: 480 });
  await preview.goto(
    `data:image/svg+xml;base64,${Buffer.from(image).toString("base64")}`,
  );
  await preview.screenshot({
    path: testInfo.outputPath("daily-result-card.png"),
  });
  await preview.close();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  await page
    .getByRole("button", { name: "Replay daily challenge", exact: true })
    .click();
  await saved(page);
  await expect(page.locator(".daily-workbench")).toHaveAttribute(
    "data-daily-phase",
    "answering",
  );
  await page.getByText("Daily learning history", { exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: `${formatDate(day)} · best 280/300`,
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  if (canvas)
    expect(
      await page
        .locator("canvas.globe-canvas")
        .evaluate((element, initial) => element === initial, canvas),
    ).toBe(true);
  expect(await page.locator("canvas.globe-canvas").count()).toBeLessThanOrEqual(
    1,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("daily save failure and stale-tab conflicts retain pending progress and require deliberate recovery", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (
        value?.kind === "daily-progress" &&
        (window as Window & { failDaily?: boolean }).failDaily
      )
        throw new DOMException("Synthetic storage full", "QuotaExceededError");
      return Reflect.apply(put, this, [value, ...args]);
    };
  });
  await page.goto(link);
  await page
    .getByRole("button", { name: "Start daily challenge", exact: true })
    .click();
  await saved(page);
  const other = await context.newPage();
  await other.goto(link);
  await saved(other);
  await page.evaluate(() => {
    (window as Window & { failDaily?: boolean }).failDaily = true;
  });
  await page.getByRole("button", { name: /Show hint/ }).click();
  await expect(
    page.getByRole("button", { name: "Retry daily save", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await expect(page.locator(".daily-workbench")).toBeVisible();
  await page.evaluate(() => {
    (window as Window & { failDaily?: boolean }).failDaily = false;
  });
  await page
    .getByRole("button", { name: "Retry daily save", exact: true })
    .click();
  await saved(page);
  await other.getByRole("button", { name: /Show hint/ }).click();
  await expect(
    other.getByText(/Another tab saved this daily challenge/),
  ).toBeVisible();
  other.once("dialog", (dialog) => void dialog.accept());
  await other
    .getByRole("button", {
      name: "Discard unsaved answer and reload daily progress",
      exact: true,
    })
    .click();
  await saved(other);
  await expect(
    other.getByText(challenge.stages[0].task.hints[0].text, { exact: true }),
  ).toBeVisible();
  await other.close();
});

test("daily country tasks remain usable without WebGL, with reduced motion and short viewports", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return Reflect.apply(get, this, [type, ...args]);
    } as typeof get;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(link);
  await page
    .getByRole("button", { name: "Start daily challenge", exact: true })
    .click();
  await saved(page);
  const task = challenge.stages[0].task;
  if (task.type !== "locate-country") throw new Error("Wrong fixture");
  const name = getCountryById(task.answerCountryId)!.name;
  await page.getByLabel("Find a country").fill(name);
  await page.getByRole("button", { name, exact: true }).focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("button", { name: "Confirm daily answer", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await saved(page);
  await expect(
    page.getByRole("heading", { name: "Correct · 100 points", exact: true }),
  ).toBeFocused();
  const stage = await page.locator(".globe-stage").boundingBox();
  expect(stage!.height).toBeGreaterThanOrEqual(390 * 0.45);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("daily-short-height.png"),
  });
});

test("first use of the lazy Daily runner works offline after the workspace download", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(120_000);
  const todayChallenge = generateDailyChallenge(
    new Date().toISOString().slice(0, 10),
  );
  await page.goto("/");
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
  const webkit = testInfo.project.name.includes("webkit");
  if (webkit) {
    // WebKit's offline device emulation returns an internal error for cached
    // dynamic imports. Block network requests while allowing service-worker
    // cache hits to resolve normally.
    await context.route("**/*", (route) => route.abort("internetdisconnected"));
  } else {
    await context.setOffline(true);
  }
  await page
    .getByRole("button", { name: "World Expeditions", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Try Daily World Challenge", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start daily challenge", exact: true })
    .click();
  await saved(page);
  await answer(page, 0, todayChallenge);
  if (webkit) {
    // Verify persisted state after remount. A true Safari offline hard reload
    // remains a manual release gate. The URL keeps the Daily date, so returning
    // to World Expeditions reopens the run without visiting the library.
    await page.getByRole("button", { name: "Explore & Compare" }).click();
    await expect(page.locator(".daily-workbench")).toHaveCount(0);
    await page
      .getByRole("button", { name: "World Expeditions", exact: true })
      .click();
  } else {
    await page.reload();
  }
  await saved(page);
  await expect(page.locator(".daily-workbench")).toHaveAttribute(
    "data-daily-phase",
    "feedback",
  );
  await page
    .getByRole("button", { name: "Continue to next stage", exact: true })
    .click();
  await saved(page);
  await expect(
    page.getByRole("heading", {
      name: todayChallenge.stages[1].task.prompt,
      exact: true,
    }),
  ).toBeFocused();
  await context.setOffline(false);
});
