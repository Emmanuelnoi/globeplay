import { expect, test, type Locator, type Page } from "@playwright/test";
import { getCountryById } from "../src/lib/countries/country-catalog";
import { generateDailyChallenge } from "../src/lib/daily/challenge";
import { narrowQuizSetup, quizSetupReady } from "./quiz-setup";

const sizes = [
  { width: 390, height: 664 },
  { width: 1366, height: 768 },
];

/** Fully inside the dock body and the viewport, without scrolling. */
async function expectInView(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  await expect
    .poll(() =>
      target.evaluate((element) => {
        const body = element.closest(".learning-dock-body")!;
        const view = body.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        return (
          body.scrollTop === 0 &&
          box.top >= view.top - 1 &&
          box.bottom <= view.bottom + 1
        );
      }),
    )
    .toBe(true);
}

for (const size of sizes) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test("quiz shows every answer, then the result, without scrolling", async ({
      page,
    }, info) => {
      await page.goto("/?mode=quiz");
      // A format chosen before hydration finishes would be lost.
      await expect(page.locator(".globe-stage")).toHaveAttribute(
        "data-status",
        "ready",
        { timeout: 20_000 },
      );
      const start = page.getByRole("button", {
        name: "Start quiz",
        exact: true,
      });
      await quizSetupReady(page);
      if (narrowQuizSetup(page))
        await page
          .getByLabel("Quiz format", { exact: true })
          .selectOption("flag-id");
      else
        await page
          .getByRole("radio", { name: "Flag identification", exact: true })
          .check();
      await start.click();
      const choices = page.locator(".quiz-choice");
      await expect(choices).toHaveCount(4);
      await expectInView(page, page.locator("#quiz-question-title"));
      for (const choice of await choices.all())
        await expectInView(page, choice);
      await page.screenshot({ path: info.outputPath("quiz-question.png") });

      // Skipping counts as missed, so Auto-next leaves the answer on screen.
      await page.getByText("More actions", { exact: true }).click();
      await page.getByRole("button", { name: "Skip question" }).click();
      await expectInView(
        page,
        page.locator(".quiz-feedback").getByText(/^Correct answer:/),
      );
      await page.waitForTimeout(2_500);
      await expect(page.locator(".quiz-workbench")).toHaveAttribute(
        "data-quiz-status",
        "feedback",
      );
      await page.screenshot({ path: info.outputPath("quiz-feedback.png") });
    });

    test("every Daily stage opens on its question and answers", async ({
      page,
    }, info) => {
      const today = new Date().toISOString().slice(0, 10);
      await page.goto(`/?mode=expeditions&daily=${today}`);
      await page
        .getByRole("button", { name: "Start daily challenge", exact: true })
        .click();
      await expectInView(page, page.locator(".daily-stage h3"));
      await expectInView(
        page,
        page.getByRole("searchbox", { name: "Find a country" }),
      );
      await page.screenshot({ path: info.outputPath("daily-question.png") });

      const locate = generateDailyChallenge(today).stages[0].task;
      if (locate.type !== "locate-country") throw new Error("Unexpected stage");
      await page
        .getByRole("searchbox", { name: "Find a country" })
        .fill(getCountryById(locate.answerCountryId)!.name);
      await page
        .getByRole("list", { name: "Country answer results" })
        .getByRole("button")
        .first()
        .click();
      for (const stage of [2, 3]) {
        await page
          .getByRole("button", { name: "Confirm daily answer" })
          .click();
        await page
          .getByRole("button", { name: "Continue to next stage" })
          .click();
        const options = page.locator(".daily-stage .quiz-choice");
        await expect(options.first()).toBeVisible();
        await expectInView(page, page.locator(".daily-stage h3").first());
        for (const option of await options.all())
          await expectInView(page, option);
        await page.screenshot({
          path: info.outputPath(`daily-stage-${stage}.png`),
        });
        await options.first().click();
      }
    });
  });
}
