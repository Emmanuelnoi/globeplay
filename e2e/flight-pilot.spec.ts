import { writeFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function serengetiQuestion(page: Page, baseline = false) {
  await page.goto(
    `/?mode=expeditions&expedition=wonders-of-the-world${baseline ? "&travel=instant" : ""}`,
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  const answers = ["Jordan", "Mausoleum", "China", "Australia"];
  for (let i = 0; i < answers.length; i++) {
    await expect(page.locator(".expedition-workbench")).toHaveAttribute(
      "data-expedition-save",
      "saved",
    );
    if (i === 0 || i === 2) {
      await page.getByLabel("Find a country").fill(answers[i]);
      await page.getByRole("button", { name: answers[i], exact: true }).click();
    } else
      await page.getByRole("radio", { name: answers[i], exact: true }).check();
    await page
      .getByRole("button", { name: "Confirm answer", exact: true })
      .click();
    await expect(page.locator(".expedition-workbench")).toHaveAttribute(
      "data-expedition-save",
      "saved",
    );
    // Intermediate reveals are setup, not the leg measured by these tests.
    const skip = page.getByRole("button", { name: "Skip travel", exact: true });
    // The flight may land on its own while it is being skipped. The steps below
    // still fail if it never ends.
    if (await skip.isVisible())
      await skip.click({ timeout: 5_000 }).catch(() => undefined);
    if (i <= 3) {
      await page
        .getByRole("button", {
          name: "Continue to next stop",
        })
        .click();
      await expect(page.locator(".expedition-flight")).toHaveCount(0, {
        timeout: 15000,
      });
    }
  }
  await page.getByLabel("Find a country").fill("Tanzania");
  await page.getByRole("button", { name: "Tanzania", exact: true }).click();
}

async function destination(page: Page) {
  await expect(page.locator(".expedition-flight")).toHaveCount(0, {
    timeout: 15000,
  });
  await expect(
    page.getByRole("heading", { name: "Serengeti, Tanzania", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue to next stop", exact: true }),
  ).toBeVisible();
}

test("longest leg flies on the existing canvas, pauses, releases camera and returns resources", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await serengetiQuestion(page);
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  const canvas = await page.locator("canvas.globe-canvas").elementHandle();
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await expect(page.getByRole("button", { name: "Skip travel" })).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Confirm answer" }),
  ).toHaveCount(0);
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-flight-state",
    "flying",
  );
  // Suspend before slower screenshot/axe work so the four-second pilot stays
  // observable on both native and software WebGL.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(100);
  const progress = await page
    .locator(".expedition-flight progress")
    .getAttribute("value");
  await page.screenshot({ path: info.outputPath("flight-midpoint.png") });
  expect(
    (await new AxeBuilder({ page }).include(".expedition-flight").analyze())
      .violations,
  ).toEqual([]);
  await page.waitForTimeout(800);
  expect(
    await page.locator(".expedition-flight progress").getAttribute("value"),
  ).toBe(progress);
  // Drag while suspended, then resume. Hit-test the visible canvas rather than
  // its clipped layout bounds; the desktop host can extend behind the dock.
  const point = await page.evaluate(() => {
    const rect = document
      .querySelector(".globe-viewport")!
      .getBoundingClientRect();
    for (const fraction of [0.3, 0.4, 0.5, 0.2, 0.6]) {
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height * fraction;
      if (document.elementFromPoint(x, y)?.tagName === "CANVAS")
        return { x, y };
    }
    return null;
  });
  expect(point).not.toBeNull();
  await page.mouse.move(point!.x, point!.y);
  await page.mouse.down();
  await page.mouse.move(point!.x + 40, point!.y, { steps: 3 });
  await page.mouse.up();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await destination(page);
  expect(
    await page
      .locator("canvas.globe-canvas")
      .evaluate((element, initial) => element === initial, canvas),
  ).toBe(true);
  const report = JSON.parse(
    (await page
      .locator("canvas.globe-canvas")
      .getAttribute("data-flight-report"))!,
  );
  expect(report.reason).toBe("interrupted");
  expect(report.following).toBe(false);
  expect(report.frameSamples).toBeGreaterThan(0);
  // Geometry uploads happen lazily, so compare settled in-flight and postflight
  // samples. All four uploaded flight geometries must leave.
  expect(report.after.geometries).toBe(report.during.geometries - 4);
  expect(report.after.textures).toBe(report.before.textures);
  const reportPath = info.outputPath("flight-performance.json");
  await writeFile(reportPath, JSON.stringify(report, null, 2));
  await info.attach("flight-performance.json", {
    path: reportPath,
    contentType: "application/json",
  });
  await expect
    .poll(
      async () => {
        const canvas = page.locator("canvas.globe-canvas");
        const count = await canvas.getAttribute("data-render-count");
        await page.waitForTimeout(500);
        return count === (await canvas.getAttribute("data-render-count"));
      },
      { timeout: 15000 },
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("skip and reload resume the saved destination without another flight", async ({
  page,
}) => {
  await serengetiQuestion(page);
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await page.getByRole("button", { name: "Skip travel" }).click();
  await destination(page);
  await page.reload();
  await destination(page);
});

test("reload during flight opens the committed destination", async ({
  page,
}) => {
  await serengetiQuestion(page);
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await expect(page.locator(".expedition-flight")).toBeVisible();
  await page.reload();
  await destination(page);
});

test("reduced motion and instant baseline do not animate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await serengetiQuestion(page);
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await destination(page);
  await page.reload();
  await destination(page);
});

test("instant comparison retains the ordinary route transition", async ({
  page,
}, info) => {
  await serengetiQuestion(page, true);
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await expect
    .poll(async () => {
      const canvas = page.locator("canvas.globe-canvas");
      const count = await canvas.getAttribute("data-render-count");
      await page.waitForTimeout(400);
      return count === (await canvas.getAttribute("data-render-count"));
    })
    .toBe(true);
  const before = await page
    .locator("canvas.globe-canvas")
    .evaluate((canvas) => ({ ...(canvas as HTMLElement).dataset }));
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await destination(page);
  await page.waitForTimeout(1500);
  const after = await page
    .locator("canvas.globe-canvas")
    .evaluate((canvas) => ({ ...(canvas as HTMLElement).dataset }));
  expect(after.flightReport).toBeUndefined();
  // Instant travel reveals the answered fifth place and its completed route leg.
  expect(after.routeStopCount).toBe("5");
  expect(after.routeLegCount).toBe("4");
  expect(Number(after.geometryCount)).toBeGreaterThan(0);
  const reportPath = info.outputPath("instant-baseline.json");
  await writeFile(reportPath, JSON.stringify({ before, after }, null, 2));
  await info.attach("instant-baseline.json", {
    path: reportPath,
    contentType: "application/json",
  });
});

test("WebGL unavailable keeps the learning path usable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return original.apply(this, [type, ...args] as Parameters<
        typeof original
      >);
    } as typeof original;
  });
  await serengetiQuestion(page);
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await destination(page);
});

test("context loss ends presentation without losing the saved destination", async ({
  page,
}) => {
  await serengetiQuestion(page);
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await expect(page.locator(".expedition-flight")).toBeVisible();
  await page.locator("canvas.globe-canvas").evaluate((canvas) => {
    const gl = (canvas as HTMLCanvasElement).getContext("webgl2")!;
    gl.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await destination(page);
  const report = JSON.parse(
    (await page
      .locator("canvas.globe-canvas")
      .getAttribute("data-flight-report"))!,
  );
  expect(report.reason).toBe("context-lost");
  await page.reload();
  await destination(page);
});

test("leaving expeditions clears flight resources and preserves the destination checkpoint", async ({
  page,
}) => {
  await serengetiQuestion(page);
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await page.getByRole("button", { name: "Confirm answer" }).click();
  await expect(page.locator(".expedition-flight")).toBeVisible();
  await page
    .getByRole("button", { name: "Explore & Compare", exact: true })
    .click();
  await expect(page.locator(".expedition-flight")).toHaveCount(0);
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-flight-state",
    "idle",
  );
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  await destination(page);
});
