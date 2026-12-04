import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test("desktop navigation releases empty rail space so quiz controls remain clickable", async ({
  page,
  isMobile,
}) => {
  test.skip(
    isMobile,
    "Mobile uses a fixed bottom navigation, not an expanding rail.",
  );
  await page.goto("/?mode=quiz");
  const start = page.getByRole("button", { name: "Start quiz", exact: true });
  await expect(start).toBeVisible();
  const rail = page.getByRole("navigation", { name: "Primary navigation" });
  await page.getByRole("link", { name: "GlobePlay home" }).hover();
  await expect.poll(async () => (await rail.boundingBox())?.width).toBe(72);
  const bounds = await start.boundingBox();
  if (!bounds) throw new Error("Missing quiz start button");
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );
  await expect.poll(async () => (await rail.boundingBox())?.width).toBe(72);
  await start.click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "question",
  );
});

async function setup(page: Page, mode: string, difficulty = "easy") {
  const formatLabels: Record<string, string> = {
    "find-country": "Find country",
    "capital-match": "Capital match",
    "flag-id": "Flag identification",
    "facts-guess": "Country facts",
  };
  // The lazy dock and streamed markup must settle before choosing a control.
  await expect(
    page.getByRole("button", { name: "Start quiz", exact: true }),
  ).toHaveCount(1);
  await expect(page.getByLabel("Quiz format", { exact: true })).toHaveCount(1);
  if (await page.getByLabel("Quiz format", { exact: true }).isVisible()) {
    await page.getByLabel("Quiz format", { exact: true }).selectOption(mode);
    await page
      .getByLabel("Quiz difficulty", { exact: true })
      .selectOption(difficulty);
  } else {
    await page
      .getByRole("radio", { name: formatLabels[mode], exact: true })
      .check();
    await page
      .getByRole("radio", {
        name: difficulty[0].toUpperCase() + difficulty.slice(1),
        exact: true,
      })
      .check();
  }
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
}
async function choose(page: Page, mode: string) {
  if (mode === "find-country") {
    const input = page.getByRole("searchbox", {
      name: "Choose a country by name",
    });
    await input.fill("France");
    await input.press("Enter");
    await expect(
      page.getByText("Selected: France", { exact: true }),
    ).toBeVisible();
  } else {
    const radio = page.getByRole("radio").first();
    await radio.focus();
    await radio.press("Space");
    await expect(radio).toBeChecked();
  }
}
async function noBlockingAxe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
}

test("all four quiz formats complete with explicit answers and review on one persistent globe", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.goto("/?mode=quiz");
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 20_000 },
  );
  const original = await page.locator("canvas.globe-canvas").elementHandle();
  if (!original) throw new Error("Missing globe canvas");
  await noBlockingAxe(page);
  for (const mode of [
    "find-country",
    "capital-match",
    "flag-id",
    "facts-guess",
  ]) {
    await setup(page, mode);
    if (mode === "flag-id") {
      await expect(
        page.getByRole("img", { name: "Flag to identify" }),
      ).toBeVisible();
      await expect
        .poll(() =>
          page
            .locator(".quiz-flag")
            .evaluate(
              (image: HTMLImageElement) =>
                image.complete && image.naturalWidth > 0,
            ),
        )
        .toBe(true);
    }
    for (let index = 0; index < 5; index++) {
      await expect(
        page.getByRole("button", { name: "Confirm answer" }),
      ).toBeDisabled();
      await choose(page, mode);
      if (index === 0 && mode === "capital-match") {
        await noBlockingAxe(page);
        await page.screenshot({
          path: testInfo.outputPath("quiz-capital-answer.png"),
        });
      }
      await page.getByRole("button", { name: "Confirm answer" }).click();
      await expect(page.locator(".quiz-workbench")).toHaveAttribute(
        "data-quiz-status",
        "feedback",
      );
      await expect(page.locator(".quiz-feedback")).toBeFocused();
      if (index === 0 && mode === "flag-id") await noBlockingAxe(page);
      await page
        .getByRole("button", {
          name: index === 4 ? "Finish quiz" : "Next question",
        })
        .click();
    }
    await expect(
      page.getByRole("heading", { name: "Quiz complete" }),
    ).toBeVisible();
    await expect(page.locator(".quiz-save-notice")).toContainText(
      "Saved on this device",
    );
    await expect(page.locator("canvas.globe-canvas")).toHaveCount(1);
    expect(
      await page
        .locator("canvas.globe-canvas")
        .evaluate((element, initial) => element === initial, original),
    ).toBe(true);
    await page.getByRole("button", { name: "Choose another quiz" }).click();
  }
});

test("switching modes and collapsing the dock pause time until explicit resume", async ({
  page,
}) => {
  await page.goto("/?mode=quiz");
  await page.clock.install();
  await setup(page, "capital-match");
  await choose(page, "capital-match");
  await page
    .getByRole("button", { name: "Collapse Quiz Arcade workbench" })
    .click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "paused",
  );
  await page.clock.fastForward(65_000);
  await page
    .getByRole("button", { name: "Expand Quiz Arcade workbench" })
    .click();
  await expect(page.getByRole("button", { name: "Resume quiz" })).toBeVisible();
  await page.getByRole("button", { name: "Resume quiz" }).click();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await page.getByRole("button", { name: "World Expeditions" }).click();
  await page.clock.fastForward(65_000);
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resume quiz" })).toBeVisible();
  await page.getByRole("button", { name: "Resume quiz" }).click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "question",
  );
  await expect(page.getByRole("radio").first()).toBeChecked();
});

test("no-WebGL fallback, deadline feedback and stop confirmation work at 320px", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return original.call(this, type as "2d", ...args);
    } as typeof original;
  });
  await page.goto("/?mode=quiz");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await setup(page, "find-country", "medium");
  await choose(page, "find-country");
  await expect(
    page.getByRole("heading", { name: "3D globe unavailable" }),
  ).toBeVisible();
  await page.clock.fastForward(45_000);
  await expect(page.getByText("Time’s up", { exact: true })).toBeVisible();
  await page.clock.fastForward(5_000);
  await expect(
    page.locator(".quiz-workbench .workbench-header-status"),
  ).toHaveText("1/5");
  await noBlockingAxe(page);
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "question",
  );
  await page.getByText("More actions", { exact: true }).click();
  await page.getByRole("button", { name: "Stop quiz", exact: true }).click();
  await expect(
    page.getByRole("group", { name: "Confirm stopping quiz" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Yes, stop quiz" }).click();
  await expect(
    page.getByRole("heading", { name: "Quiz stopped" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("quiz-no-webgl-320.png") });
});

test("packaged flag quizzes start offline after the anonymous shell is prepared", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await expect(
    page.getByText("Explore & Compare workspace selected.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  await page.getByText("Local data & offline tools", { exact: true }).click();
  await expect(
    page.getByText("Offline globe ready on this device.", { exact: true }),
  ).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Close dialog" }).click();
  const webkit = testInfo.project.name.includes("webkit");
  if (webkit) {
    // Let service-worker cache hits run while blocking uncached network fetches.
    await context.route("**/*", (route) => route.abort("internetdisconnected"));
  } else await context.setOffline(true);
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await setup(page, "flag-id");
  await expect(
    page.getByRole("img", { name: "Flag to identify" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator(".quiz-flag")
        .evaluate(
          (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await choose(page, "flag-id");
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "feedback",
  );
  await expect(page.locator("[data-quiz-save]")).toHaveAttribute(
    "data-quiz-save",
    "saved",
  );
  if (webkit) {
    // Verify the committed answer survives mode remount; a true Safari offline
    // hard reload remains a manual release gate.
    await page.getByRole("button", { name: "Explore & Compare" }).click();
    await page.getByRole("button", { name: "Quiz Arcade" }).click();
  } else {
    await page.reload();
    // Wait for the lazy dock before asking whether this width uses Options.
    await expect(page.getByLabel("Quiz format", { exact: true })).toHaveCount(
      1,
    );
    if (
      await page
        .getByRole("button", { name: "Options", exact: true })
        .isVisible()
    )
      await page.getByRole("button", { name: "Options", exact: true }).click();
    await page.locator(".quiz-recovery-disclosure > summary").click();
    await page.getByRole("button", { name: "Recover saved quiz" }).click();
  }
  await expect(page.locator(".quiz-workbench")).toHaveAttribute(
    "data-quiz-status",
    "feedback",
  );
  await expect(page.locator("[data-quiz-save]")).toHaveAttribute(
    "data-quiz-save",
    "saved",
  );
});

test("quiz globe picking selects a candidate without replacing Explore selection", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".globe-canvas-host")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 20_000 },
  );
  await page
    .getByRole("combobox", { name: "Country or capital" })
    .fill("France");
  await page
    .getByRole("combobox", { name: "Country or capital" })
    .press("Enter");
  const canvas = page.locator("canvas.globe-canvas");
  // On touch layouts the Explore facts card can cover the center; use the
  // camera readout, not a hover-only tooltip, to await completed focus.
  await expect(page.locator(".stage-readout--left strong").first()).toHaveText(
    "46.00° N",
  );
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await setup(page, "find-country");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Missing canvas");
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(
    page.getByText("Selected: France", { exact: true }),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
  await page
    .getByRole("searchbox", { name: "Choose a country by name" })
    .fill("Japan");
  await page
    .getByRole("searchbox", { name: "Choose a country by name" })
    .press("Enter");
  await expect(
    page.getByText("Selected: Japan", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Selected country" }),
  ).toContainText("France");
  await expect(canvas).toHaveAttribute("data-selected-country", "FRA");
  await expect(page.locator("canvas.globe-canvas")).toHaveCount(1);
});
