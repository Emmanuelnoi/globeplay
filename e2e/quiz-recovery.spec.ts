import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { COUNTRY_CATALOG } from "../src/lib/countries/country-catalog";
import type { QuizState } from "../src/lib/quiz/quiz-reducer";
async function saved(page: Page) {
  await expect(page.locator("[data-quiz-save]")).toHaveAttribute(
    "data-quiz-save",
    "saved",
  );
}
async function readState(page: Page): Promise<QuizState> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("globeplay-local-progress");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const rows = await new Promise<
        Array<{ kind?: string; payload?: { state: QuizState } }>
      >((resolve, reject) => {
        const request = db
          .transaction("metadata")
          .objectStore("metadata")
          .getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const states = rows
        .filter((row) => row.kind === "quiz-journal")
        .map((row) => row.payload!.state)
        .sort((a, b) => b.startedAt - a.startedAt);
      if (!states[0]) throw new Error("Missing committed quiz");
      return states[0];
    } finally {
      db.close();
    }
  });
}
// Narrow screens keep recovery, stats and Daily behind an Options toggle.
async function openOptions(page: Page) {
  await expect(page.getByLabel("Quiz format", { exact: true })).toHaveCount(1);
  const options = page.getByRole("button", { name: "Options", exact: true });
  if (await options.isVisible()) await options.click();
}
async function start(page: Page) {
  // Wait for the lazy dock before asking which control this width shows.
  await expect(page.getByLabel("Quiz format", { exact: true })).toHaveCount(1);
  if (await page.getByLabel("Quiz format", { exact: true }).isVisible())
    await page
      .getByLabel("Quiz format", { exact: true })
      .selectOption("flag-id");
  else
    await page
      .getByRole("radio", { name: "Flag identification", exact: true })
      .check();
  await page
    .getByRole("slider", { name: "Question count", exact: true })
    .fill("5");
  await page
    .getByRole("checkbox", { name: "Auto-next", exact: true })
    .uncheck();
  await page.getByRole("button", { name: "Start quiz", exact: true }).click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "question",
  );
  await saved(page);
}
test("selected country answers focus the globe; paused recovery, review, practice and exactly-once statistics survive reload", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.goto("/?mode=quiz");
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 20_000 },
  );
  const canvas = await page.locator("canvas.globe-canvas").elementHandle();
  await start(page);
  const initial = await readState(page);
  const q = initial.questions[0];
  const wrong = q.choices!.find((choice) => choice !== q.correctAnswer)!;
  const country = COUNTRY_CATALOG.find((country) => country.name === wrong)!;
  await page
    .getByRole("radio", {
      name: new RegExp(wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"),
    })
    .check();
  await saved(page);
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-selected-country",
    country.id,
  );
  await expect(page.locator(".stage-readout--left strong").first()).toHaveText(
    `${Math.abs(country.latitude).toFixed(2)}° ${country.latitude >= 0 ? "N" : "S"}`,
  );
  await expect(page.locator(".stage-readout--left strong").nth(1)).toHaveText(
    `${Math.abs(country.longitude).toFixed(2)}° ${country.longitude >= 0 ? "E" : "W"}`,
  );
  expect((await readState(page)).results).toHaveLength(0);
  expect(
    await page
      .locator("canvas.globe-canvas")
      .evaluate((element, initial) => element === initial, canvas),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("quiz-selected-country.png"),
  });
  await page.reload();
  await openOptions(page);
  await page.locator(".quiz-recovery-disclosure > summary").click();
  await page.getByRole("button", { name: "Recover saved quiz" }).click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "paused",
  );
  await saved(page);
  const recovered = await readState(page);
  expect(recovered.sessionId).toBe(initial.sessionId);
  expect(recovered.selected).toBe(wrong);
  await page.getByRole("button", { name: "Resume quiz" }).click();
  for (let index = 0; index < 5; index++) {
    if (index > 0) {
      await saved(page);
      const state = await readState(page);
      await page
        .locator(".quiz-choice")
        .filter({
          has: page.locator(
            `input[value=${JSON.stringify(state.questions[index].correctAnswer)}]`,
          ),
        })
        .click();
    }
    await page.getByRole("button", { name: "Confirm answer" }).click();
    await page
      .getByRole("button", {
        name: index === 4 ? "Finish quiz" : "Next question",
      })
      .click();
  }
  await saved(page);
  await expect(page.locator(".quiz-review-details")).not.toHaveAttribute(
    "open",
    "",
  );
  await page.locator(".quiz-review-details > summary").click();
  await expect(page.locator(".quiz-review-details")).toHaveAttribute(
    "open",
    "",
  );
  await page.getByLabel("Show all questions").uncheck();
  await expect(page.locator(".quiz-review-list li")).toHaveCount(1);
  await expect(page.locator(".quiz-review-correct-answer dd")).toHaveText(
    q.correctAnswer,
  );
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath("quiz-missed-review.png"),
  });
  await page
    .locator(".quiz-review-answers")
    .first()
    .evaluate((element) => element.scrollIntoView({ block: "start" }));
  await expect(page.getByText("Your answer", { exact: true })).toBeVisible();
  await expect(page.getByText("Correct answer", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("quiz-review-answers.png"),
  });
  await page.getByRole("button", { name: "Practice my misses (1)" }).click();
  await saved(page);
  const practice = await readState(page);
  expect(practice.questions).toHaveLength(1);
  expect(practice.configuration.practice).toBe(true);
  expect(practice.questions[0].concept).toBe(q.concept);
  await page
    .locator(".quiz-choice")
    .filter({
      has: page.locator(`input[value=${JSON.stringify(q.correctAnswer)}]`),
    })
    .click();
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await page.getByRole("button", { name: "Finish quiz" }).click();
  await saved(page);
  await page.getByRole("button", { name: "Choose another quiz" }).click();
  await page.getByRole("button", { name: "View stats", exact: true }).click();
  await expect(
    page.locator('.quiz-stat-tiles [data-metric="games"] dd'),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Last game", exact: true }),
  ).toBeVisible();
  await page.reload();
  await openOptions(page);
  await page.getByRole("button", { name: "View stats", exact: true }).click();
  await expect(
    page.locator('.quiz-stat-tiles [data-metric="games"] dd'),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Last game", exact: true }),
  ).toBeVisible();
});
test("denied quiz storage keeps answers usable and never claims they are saved", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: {
        open() {
          throw new DOMException("Denied", "SecurityError");
        },
      },
    });
  });
  await page.goto("/?mode=quiz");
  await expect(
    page.getByRole("heading", { name: "Quiz Arcade", exact: true }),
  ).toBeVisible();
  // Wait for the lazy dock before asking which control this width shows.
  await expect(page.getByLabel("Quiz format", { exact: true })).toHaveCount(1);
  if (await page.getByLabel("Quiz format", { exact: true }).isVisible())
    await page
      .getByLabel("Quiz format", { exact: true })
      .selectOption("flag-id");
  else
    await page
      .getByRole("radio", { name: "Flag identification", exact: true })
      .check();
  await page
    .getByRole("checkbox", { name: "Auto-next", exact: true })
    .uncheck();
  await page.getByRole("button", { name: "Start quiz", exact: true }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "feedback",
  );
  await expect(page.locator("[data-quiz-save]")).toHaveAttribute(
    "data-quiz-save",
    "error",
  );
  await page.getByRole("button", { name: "Retry quiz save" }).click();
  await expect(page.locator("[data-quiz-save]")).toHaveAttribute(
    "data-quiz-save",
    "error",
  );
  await expect(page.locator(".quiz-save-notice")).not.toContainText(
    "Saved on this device",
  );
  await expect(
    page.getByRole("button", { name: "Next question" }),
  ).toBeVisible();
});
