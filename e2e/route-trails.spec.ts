import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function saved(page: Page) {
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-save",
    "saved",
  );
}
async function counts(page: Page, stops: number) {
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-route-stop-count", String(stops));
  await expect(canvas).toHaveAttribute(
    "data-route-leg-count",
    String(Math.max(0, stops - 1)),
  );
}
async function answer(page: Page, value: string, locate = false) {
  if (locate) {
    await page.getByLabel("Find a country").fill(value);
    await page.getByRole("button", { name: value, exact: true }).click();
  } else await page.getByRole("radio", { name: value, exact: true }).check();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await saved(page);
}
async function idle(page: Page) {
  const canvas = page.locator("canvas.globe-canvas");
  await expect
    .poll(
      async () => {
        const before = await canvas.getAttribute("data-render-count");
        await page.waitForTimeout(400);
        return before === (await canvas.getAttribute("data-render-count"));
      },
      { timeout: 15000 },
    )
    .toBe(true);
}

test("route prefixes stay secret, restore through context loss, review, complete and clear on replay", async ({
  page,
}, info) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(
    "/?mode=expeditions&expedition=wonders-of-the-world&travel=instant",
  );
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  const itinerary = page.locator(".route-itinerary");
  await itinerary.locator("summary").click();
  await expect(itinerary.getByRole("listitem")).toHaveCount(7);
  await expect(itinerary).not.toContainText(
    /Petra|Taj Mahal|Great Wall|30\.328/,
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  await counts(page, 0);
  const itineraryWidth = await itinerary.evaluate(
    (element) =>
      element.getBoundingClientRect().width /
      element.parentElement!.getBoundingClientRect().width,
  );
  expect(itineraryWidth).toBeGreaterThan(0.95);
  await itinerary.locator("summary").click();
  await expect(itinerary.locator('[aria-current="step"]')).toContainText(
    "Current stop",
  );
  await expect(itinerary).not.toContainText(/Petra|Taj Mahal/);
  // Incorrect answers reveal the same completed place and no future endpoint.
  await answer(page, "Canada", true);
  await counts(page, 1);
  await expect(itinerary).toContainText("Petra");
  await expect(itinerary).not.toContainText("Taj Mahal");
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await saved(page);
  await counts(page, 1);
  await answer(page, "Mausoleum");
  await counts(page, 2);
  await expect(itinerary).toContainText("Taj Mahal");
  await expect(itinerary).not.toContainText("Great Wall");
  await itinerary.locator("summary").click();
  await itinerary
    .getByRole("button", { name: "Review stop 1: Petra, Jordan", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Review: Petra, Jordan", exact: true }),
  ).toBeVisible();
  await itinerary
    .getByRole("button", { name: "Review stop 1: Petra, Jordan", exact: true })
    .click();
  await idle(page);
  await page.screenshot({ path: info.outputPath("two-stops-feedback.png") });
  const a11y = await new AxeBuilder({ page })
    .include(".route-itinerary")
    .analyze();
  expect(a11y.violations).toEqual([]);
  await page.reload();
  await counts(page, 2);
  await idle(page);
  const canvas = page.locator("canvas.globe-canvas");
  // Real browser restoration must replay the latest prefix without a second canvas.
  const canRestore = await canvas.evaluate((element) => {
    const context = (element as HTMLCanvasElement).getContext("webgl2");
    const extension = context?.getExtension("WEBGL_lose_context");
    if (!extension) return false;
    (
      window as Window & { restoreRouteContext?: () => void }
    ).restoreRouteContext = () => extension.restoreContext();
    extension.loseContext();
    return true;
  });
  expect(canRestore).toBe(true);
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "recovering",
  );
  await page.evaluate(() =>
    (
      window as Window & { restoreRouteContext?: () => void }
    ).restoreRouteContext?.(),
  );
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await counts(page, 2);
  await idle(page);
  const remaining = [
    ["China", true],
    ["Australia", false],
    ["Tanzania", true],
    ["Argentina and Brazil", false],
    ["Peru", false],
  ] as const;
  for (const [index, [value, locate]] of remaining.entries()) {
    await page
      .getByRole("button", { name: "Continue to next stop", exact: true })
      .click();
    await saved(page);
    await counts(page, index + 2);
    if (index === 0) {
      await canvas.click();
      await expect(
        page.getByText("Selected: India", { exact: true }),
      ).toBeVisible();
    }
    await answer(page, value, locate);
    await counts(page, index + 3);
  }
  await page.getByRole("button", { name: "See results", exact: true }).click();
  await saved(page);
  await counts(page, 7);
  await itinerary.locator("summary").click();
  await expect(itinerary.locator('[data-route-state="Completed"]')).toHaveCount(
    7,
  );
  await idle(page);
  await page.screenshot({ path: info.outputPath("complete-route.png") });
  await page
    .getByRole("button", { name: "Replay expedition", exact: true })
    .click();
  await saved(page);
  await counts(page, 0);
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  await counts(page, 0);
  await expect(canvas).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("reduced motion in short landscape retains keyboard itinerary and an idle scene", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  await answer(page, "Jordan", true);
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await saved(page);
  await answer(page, "Mausoleum");
  await counts(page, 2);
  const summary = page.locator(".route-itinerary summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".route-itinerary")).toHaveAttribute("open", "");
  await page
    .getByRole("button", { name: "Review stop 1: Petra, Jordan", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Review: Petra, Jordan", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".expedition-flight")).toHaveCount(0);
  await idle(page);
  await page.screenshot({
    path: info.outputPath("landscape-reduced-itinerary.png"),
  });
});

test("WebGL fallback retains revealed-only itinerary and route description", async ({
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
  await page.goto(
    "/?mode=expeditions&expedition=wonders-of-the-world&travel=instant",
  );
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "unavailable",
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  await answer(page, "Jordan", true);
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await saved(page);
  await answer(page, "Mausoleum");
  const itinerary = page.locator(".route-itinerary");
  await itinerary.locator("summary").click();
  await expect(itinerary).toContainText(
    "Revealed route: Petra, Jordan to Taj Mahal, India.",
  );
  await expect(itinerary).not.toContainText(/Great Wall|China|40\.43/);
});
