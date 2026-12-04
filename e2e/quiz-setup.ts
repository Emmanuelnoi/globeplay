import { expect, type Page } from "@playwright/test";

/**
 * Quiz setup shows selects and an Options toggle up to 639px wide, and radios
 * above that. Decide from the width: asking whether a control is visible right
 * after a load can answer before the page has been laid out.
 */
export function narrowQuizSetup(page: Page) {
  return page.viewportSize()!.width <= 639;
}

/**
 * Streaming briefly leaves a second, hidden copy of the setup form in the page.
 * Wait for one visible copy before choosing anything in it.
 */
export async function quizSetupReady(page: Page) {
  await expect(page.getByLabel("Quiz format", { exact: true })).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Start quiz", exact: true }),
  ).toBeVisible();
}

/** Narrow screens keep recovery, stats and Daily behind an Options toggle. */
export async function openQuizOptions(page: Page) {
  await quizSetupReady(page);
  if (!narrowQuizSetup(page)) return;
  const options = page.getByRole("button", { name: "Options", exact: true });
  // A press before hydration finishes is lost, so repeat it until it registers.
  await expect(async () => {
    if ((await options.getAttribute("aria-expanded")) !== "true")
      await options.click();
    await expect(options).toHaveAttribute("aria-expanded", "true", {
      timeout: 1_000,
    });
  }).toPass({ timeout: 15_000 });
}
