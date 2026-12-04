import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/competitive-status", (route) =>
    route.fulfill({
      json: { daily: false, quiz: false, rankings: false, signedIn: false },
    }),
  );
});

test("guest learning is reachable without sign-in and restores navigation focus", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const entry = page.getByRole("button", {
    name: "Your learning",
    exact: true,
  });
  await expect(entry).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Rankings", exact: true }),
  ).toHaveCount(0);
  await entry.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Your learning", exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Explore a country" }),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: /sign in/i })).toHaveCount(0);
  const audit = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(
    audit.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("learning-mobile.png") });
  await page.keyboard.press("Escape");
  await expect(entry).toBeFocused();
});

test("suggested journey and quiz share the same globe and expose usable mobile actions", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveCount(1);
  await canvas.evaluate((element) => {
    element.setAttribute("data-learning-probe", "original");
  });
  await expect(
    page.getByRole("combobox", { name: "Country or capital" }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("learning-start-mobile.png") });
  await page
    .getByRole("button", { name: "Preview journey", exact: true })
    .click();
  await expect(page).toHaveURL(/expedition=capital-relay/);
  await expect(
    page.getByRole("heading", { name: "Capital Relay", exact: true }),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-learning-probe", "original");
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  await page.getByRole("button", { name: "Quick quiz", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Quiz Arcade", exact: true }),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-learning-probe", "original");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("review deep links open existing quiz history and unavailable rankings retain a practice action", async ({
  page,
}) => {
  await page.goto("/?mode=quiz&quizView=review");
  await expect(
    page.getByRole("heading", { name: "View stats", exact: true }),
  ).toBeVisible();
  await page.goto("/?mode=rankings");
  await expect(
    page.getByText("Rankings unavailable", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Mode", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Refresh rankings" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Practice Daily World Challenge" }),
  ).toBeVisible();
});

test("deep links server-render the requested mode before JavaScript runs", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  try {
    const page = await context.newPage();
    await page.goto("/?mode=quiz");
    await expect(
      page.getByRole("heading", { name: "Quiz Arcade", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Explore & Compare", exact: true }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("opening learning pauses the quiz behind the dialog without completing it", async ({
  page,
}) => {
  await page.goto("/?mode=quiz");
  await page.getByRole("button", { name: "Start quiz", exact: true }).click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "question",
  );
  await page
    .getByRole("button", { name: "Your learning", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "paused",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "paused",
  );
});
