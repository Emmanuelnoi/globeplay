import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { generateQuiz } from "../src/lib/quiz/question-generator";
import {
  createQuizState,
  quizReducer,
  completedSession,
} from "../src/lib/quiz/quiz-reducer";
import { reviewSeeds } from "../src/lib/learning/review";

test.use({ serviceWorkers: "block" });
function fixture() {
  const configuration = {
    mode: "capital-match",
    difficulty: "easy",
    questionCount: 5,
    seed: "review-browser",
  } as const;
  const generated = generateQuiz(configuration);
  let state = createQuizState(
    crypto.randomUUID(),
    configuration,
    generated.questions,
    Date.now() - 2 * 86400000,
  );
  for (const [index, question] of state.questions.entries()) {
    const answer =
      index === 0
        ? question.choices!.find((value) => value !== question.correctAnswer)!
        : question.correctAnswer;
    state = quizReducer(state, {
      type: "select",
      questionId: question.id,
      answer,
      now: state.lastEventAt + 1000,
    });
    state = quizReducer(state, {
      type: "confirm",
      questionId: question.id,
      now: state.lastEventAt,
    });
    state = quizReducer(state, {
      type: "next",
      questionId: question.id,
      now: state.lastEventAt,
    });
  }
  const data = completedSession(state)!;
  return {
    session: { schemaVersion: 1, id: data.id, data },
    seeds: reviewSeeds(state),
  };
}

test("missed device concepts survive reload, save delayed recall and remain available offline", async ({
  page,
  context,
}, info) => {
  await page.goto("/");
  await expect(page.locator(".discovery-orbit-copy strong")).toHaveText(
    /\d+ \/ \d+ explored/,
  );
  const source = fixture();
  await page.evaluate(async (data) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("globeplay-local-progress");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["sessions", "metadata"], "readwrite");
    tx.objectStore("sessions").add(data.session);
    for (const seed of data.seeds) tx.objectStore("metadata").add(seed);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, source);
  await page.reload();
  await page
    .getByRole("button", { name: "Your learning", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Review 1 due concept", exact: true })
    .click();
  await expect(page).toHaveURL(/quizView=due/);
  await expect(
    page.getByRole("heading", { name: "Review later", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Explore account options", exact: true }),
  ).toHaveCount(0);
  const question = source.seeds[0].payload.question;
  await expect(
    page.getByText(question.explanation, { exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("radio", { name: question.correctAnswer, exact: true })
    .check();
  await page
    .getByRole("button", { name: "Confirm review answer", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Correct recall" }),
  ).toBeVisible();
  await expect(
    page.getByText(question.explanation, { exact: true }),
  ).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .include(".mode-workbench")
    .analyze();
  expect(
    audit.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("review-feedback.png") });
  await page.reload();
  await expect(page.getByText(/Nothing is due now/)).toBeVisible();
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Your learning", exact: true })
    .click();
  await expect(page.getByText(/1 concepts recalled later/)).toBeVisible();
  await expect(
    page
      .locator(".passport-metrics > div")
      .filter({ hasText: "Completed quizzes" })
      .locator("dd"),
  ).toHaveText("1");
  await expect(
    page.getByRole("button", { name: "Review 1 due concept", exact: true }),
  ).toHaveCount(0);
  await context.setOffline(false);
});

test("country indicators disclose unknown original sources and reference years", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Country or capital" });
  await expect(page.locator(".discovery-orbit-copy strong")).toHaveText(
    /\d+ \/ \d+ explored/,
  );
  await search.click();
  await search.fill("France");
  await expect(
    page.getByRole("grid", { name: "Country results" }),
  ).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");
  const evidence = page.locator(".country-preview .indicator-evidence").filter({
    has: page.locator('summary[aria-label="GDP per capita source and year"]'),
  });
  await evidence.locator("summary").click();
  await expect(evidence).toContainText("Original source not recorded");
  await expect(evidence).toContainText("Unknown");
  await expect(evidence.getByText("Unknown", { exact: true })).toBeInViewport();
  await expect(evidence).toContainText("this is not the observation year");
  await page.screenshot({
    path: info.outputPath("indicator-evidence-mobile.png"),
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
