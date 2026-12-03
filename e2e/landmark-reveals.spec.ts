import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function saved(page: Page) {
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-save",
    "saved",
  );
}
async function confirmCountry(page: Page, name: string) {
  await page.getByLabel("Find a country").fill(name);
  await page.getByRole("button", { name, exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await saved(page);
}

test("Wonders reveal only evaluated miniatures, restore statically, and clear on replay and mode exit", async ({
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
  const canvas = page.locator("canvas.globe-canvas");
  await canvas.evaluate((element) =>
    element.setAttribute("data-test-persistent", "yes"),
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  await expect(canvas).toHaveAttribute("data-landmark-count", "0");
  // A wrong answer teaches and reveals exactly the same miniature.
  await confirmCountry(page, "Canada");
  await expect(
    page.getByText(
      "Petra, Jordan revealed on the globe as an illustrative miniature.",
    ),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-landmark-count", "1");
  await expect(page.locator(".expedition-feedback h3")).toBeFocused();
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
  await page.screenshot({ path: info.outputPath("petra-feedback.png") });
  await page.reload();
  await expect(canvas).toHaveAttribute("data-landmark-count", "1");
  await expect(page.locator(".expedition-feedback h3")).toBeFocused();
  await canvas.evaluate((element) =>
    element.setAttribute("data-test-persistent", "yes"),
  );
  const answers = [
    ["Mausoleum", false, "taj"],
    ["China", true, "wall"],
    ["Australia", false, "reef"],
    ["Tanzania", true, "serengeti"],
    ["Argentina and Brazil", false, "iguazu"],
    ["Peru", false, "machu"],
  ] as const;
  for (let i = 0; i < answers.length; i++) {
    await page
      .getByRole("button", { name: "Continue to next stop", exact: true })
      .click();
    await saved(page);
    await expect(canvas).toHaveAttribute("data-landmark-count", String(i + 1));
    const [answer, locate, id] = answers[i];
    if (i === 1) {
      // The prior miniature sits under the center pointer; picking still hits Earth.
      await canvas.click();
      await expect(
        page.getByText("Selected: India", { exact: true }),
      ).toBeVisible();
    }
    if (locate) await confirmCountry(page, answer);
    else {
      await page.getByRole("radio", { name: answer, exact: true }).check();
      await page
        .getByRole("button", { name: "Confirm answer", exact: true })
        .click();
      await saved(page);
    }
    await expect(canvas).toHaveAttribute("data-landmark-count", String(i + 2));
    // Let the one-shot reveal and existing camera transition settle for inspection.
    await page.waitForTimeout(900);
    await page.screenshot({ path: info.outputPath(`${id}-feedback.png`) });
  }
  await page.getByRole("button", { name: "See results", exact: true }).click();
  await saved(page);
  await expect(canvas).toHaveAttribute("data-landmark-count", "7");
  await expect(canvas).toHaveAttribute("data-test-persistent", "yes");
  await expect(canvas).toHaveCount(1);
  const accessibility = await new AxeBuilder({ page })
    .include(".expedition-workbench")
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page
    .getByRole("button", { name: "Replay expedition", exact: true })
    .click();
  await saved(page);
  await expect(canvas).toHaveAttribute("data-landmark-count", "0");
  await confirmCountry(page, "Jordan");
  await expect(canvas).toHaveAttribute("data-landmark-count", "1");
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  await expect(canvas).toHaveAttribute("data-landmark-count", "0");
  await expect(canvas).toHaveAttribute("data-test-persistent", "yes");
  expect(errors).toEqual([]);
});

test("short landscape and reduced motion retain keyboard feedback without continuous rendering", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  await confirmCountry(page, "Jordan");
  const canvas = page.locator("canvas.globe-canvas");
  await expect(canvas).toHaveAttribute("data-landmark-count", "1");
  await expect(page.locator(".expedition-feedback h3")).toBeFocused();
  await page.screenshot({
    path: info.outputPath("landscape-reduced-feedback.png"),
  });
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .focus();
  await page.screenshot({
    path: info.outputPath("landscape-keyboard-continue.png"),
  });
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("radio", { name: "Mausoleum", exact: true }),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-landmark-count", "1");
  await expect(page.locator(".expedition-flight")).toHaveCount(0);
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
});

test("WebGL fallback still teaches and continues after revealing a landmark", async ({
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
  await confirmCountry(page, "Jordan");
  await expect(
    page.getByText(
      "Petra, Jordan revealed on the globe as an illustrative miniature.",
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await expect(
    page.getByRole("radio", { name: "Mausoleum", exact: true }),
  ).toBeVisible();
});
