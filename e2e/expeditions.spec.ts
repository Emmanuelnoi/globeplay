import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  expeditionSchema,
  type Expedition,
  type ExpeditionTask,
} from "../src/lib/expeditions/contracts";
import { getCountryById } from "../src/lib/countries/country-catalog";

const nodeModule = process.getBuiltinModule(
  "module",
) as typeof import("node:module");
const { resolve } = process.getBuiltinModule(
  "path",
) as typeof import("node:path");
const { build } = nodeModule.createRequire(
  resolve(process.cwd(), "e2e/expeditions.spec.ts"),
)("esbuild") as typeof import("esbuild");

let expeditionCatalogPromise:
  ReturnType<typeof loadExpeditionCatalog> | undefined;

function loadExpeditionCatalog() {
  return (expeditionCatalogPromise ??= (async () => {
    const { outputFiles } = await build({
      entryPoints: [resolve(process.cwd(), "src/lib/expeditions/catalog.ts")],
      bundle: true,
      format: "esm",
      platform: "node",
      write: false,
      logLevel: "silent",
    });
    const source = outputFiles[0].text;
    return import(
      `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
    ) as Promise<typeof import("../src/lib/expeditions/catalog")>;
  })());
}

async function saved(page: Page) {
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-save",
    "saved",
  );
}
async function answer(page: Page, task: ExpeditionTask) {
  if (task.type === "locate-country") {
    const name = getCountryById(task.answerCountryId)!.name;
    await page.getByLabel("Find a country").fill(name);
    await page.getByRole("button", { name, exact: true }).click();
  } else if (task.type === "order-places") {
    const order = task.places.map((place) => place.id);
    for (let index = 0; index < task.answerOrder.length; index++) {
      const id = task.answerOrder[index];
      let current = order.indexOf(id);
      while (current > index) {
        const label = task.places.find((place) => place.id === id)!.label;
        await page
          .getByRole("button", { name: `Move ${label} up`, exact: true })
          .click();
        [order[current], order[current - 1]] = [
          order[current - 1],
          order[current],
        ];
        current--;
      }
    }
  } else
    await page
      .getByRole("radio", {
        name: task.options.find((option) => option.id === task.answerId)!.label,
        exact: true,
      })
      .check();
}
async function pack(id: string): Promise<Expedition> {
  const { EXPEDITION_CATALOG } = await loadExpeditionCatalog();
  let raw = await EXPEDITION_CATALOG.find((entry) => entry.id === id)!.load();
  // Node's Playwright loader can wrap a TS default export in a CJS namespace.
  for (let depth = 0; depth < 3; depth++) {
    if (raw && typeof raw === "object" && "default" in raw && !("stops" in raw))
      raw = (raw as { default: unknown }).default;
  }
  return expeditionSchema.parse(raw);
}

test("expeditions support all five tasks, feedback refresh, stamps and a stable globe", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const visited = new Set<string>();
  for (const id of [
    "capital-relay",
    "climate-lines",
    "wonders-of-the-world",
    "border-quest",
    "time-zone-chase",
  ]) {
    const content = await pack(id);
    await page.goto(`/?mode=expeditions&expedition=${id}`);
    // This regression measures a live canvas across journey interactions.
    // Finish its geometry setup before timing an unrelated IDB save: geometry
    // initialization can briefly monopolize the browser's main thread.
    await expect(page.locator(".globe-stage")).toHaveAttribute(
      "data-status",
      "ready",
    );
    await page
      .getByRole("button", { name: "Start expedition", exact: true })
      .click();
    await saved(page);
    await page.screenshot({ path: testInfo.outputPath(`${id}-runner.png`) });
    const canvas = await page.locator("canvas.globe-canvas").elementHandle();
    for (let index = 0; index < content.stops.length; index++) {
      const task = content.stops[index].task;
      visited.add(task.type);
      if (index === 0 && id === "capital-relay") {
        await page.getByRole("button", { name: /Hint 1/ }).click();
        await saved(page);
        await page.reload();
        await expect(
          page.getByText(task.hints[0].text, { exact: true }),
        ).toBeVisible();
      }
      await answer(page, task);
      await page
        .getByRole("button", { name: "Confirm answer", exact: true })
        .click();
      await saved(page);
      await expect(page.locator(".expedition-workbench")).toHaveAttribute(
        "data-expedition-phase",
        "feedback",
      );
      await expect(
        page.getByRole("heading", { name: /^Correct ·/ }),
      ).toBeFocused();
      if (index === 0 && id === "capital-relay") {
        await page.reload();
        await saved(page);
        await expect(page.locator(".expedition-workbench")).toHaveAttribute(
          "data-expedition-phase",
          "feedback",
        );
      }
      await page
        .getByRole("button", {
          name:
            index === content.stops.length - 1
              ? "See results"
              : id === "wonders-of-the-world"
                ? `Fly to ${content.stops[index + 1].title.split(",")[0]}`
                : "Continue to next stop",
          exact: true,
        })
        .click();
      await saved(page);
      if (id === "wonders-of-the-world" && index < content.stops.length - 1)
        await expect(page.locator(".expedition-flight")).toHaveCount(0, {
          timeout: 15000,
        });
    }
    await expect(
      page.getByRole("heading", { name: "Expedition complete", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Passport stamp earned and saved on this device."),
    ).toBeVisible();
    await page.locator(".expedition-workbench-body").evaluate((element) => {
      element.scrollTop = 0;
    });
    await page.screenshot({ path: testInfo.outputPath(`${id}-results.png`) });
    if (id !== "capital-relay")
      expect(
        await page
          .locator("canvas.globe-canvas")
          .evaluate((element, initial) => element === initial, canvas),
      ).toBe(true);
    expect(
      await page.locator("canvas.globe-canvas").count(),
    ).toBeLessThanOrEqual(1);
    const axe = await new AxeBuilder({ page }).analyze();
    expect(
      axe.violations.filter(
        ({ impact }) => impact === "serious" || impact === "critical",
      ),
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect([...visited].sort()).toEqual([
    "compare-insight",
    "locate-country",
    "multiple-choice",
    "order-places",
    "route-clue",
  ]);
  expect(errors).toEqual([]);
  const finalCanvas = await page.locator("canvas.globe-canvas").elementHandle();
  await page
    .getByRole("button", { name: "Choose next expedition", exact: true })
    .click();
  await page.screenshot({
    path: testInfo.outputPath("expedition-library.png"),
  });
  await page.getByRole("button", { name: "Quiz Arcade", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Quiz Arcade", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "World Expeditions", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "World Expeditions", exact: true }),
  ).toBeVisible();
  expect(
    await page
      .locator("canvas.globe-canvas")
      .evaluate((element, initial) => element === initial, finalCanvas),
  ).toBe(true);
});

test("non-WebGL expedition task path remains usable with keyboard and reduced motion", async ({
  page,
}) => {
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
  await page.goto("/?mode=expeditions&expedition=capital-relay");
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  const content = await pack("capital-relay");
  await answer(page, content.stops[0].task);
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await saved(page);
  await expect(page.getByRole("heading", { name: /^Correct ·/ })).toBeFocused();
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await saved(page);
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-phase",
    "answering",
  );
  await page
    .getByRole("button", { name: "Collapse World Expeditions workbench" })
    .click();
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-collapsed",
    "true",
  );
  await page
    .getByRole("button", { name: "Expand World Expeditions workbench" })
    .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("bundled expeditions resume a committed hint and feedback after warm offline reload", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(120_000);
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
  // Download completes before visiting the lazy expedition feature at all.
  const webkit = testInfo.project.name.includes("webkit");
  if (webkit) {
    // WebKit device-level offline mode errors on cached lazy navigation.
    await context.route("**/*", (route) => route.abort("internetdisconnected"));
    // Set the same deep link before activating the lazy mode: WebKit blocks a
    // cross-document navigation after the route has gone offline.
    await page.evaluate(() => {
      const url = new URL(window.location.href);
      url.searchParams.set("mode", "expeditions");
      url.searchParams.set("expedition", "capital-relay");
      window.history.replaceState(null, "", url);
    });
    await page.getByRole("button", { name: "World Expeditions" }).click();
  } else await context.setOffline(true);
  if (!webkit) await page.goto("/?mode=expeditions&expedition=capital-relay");
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  const content = await pack("capital-relay");
  await page.getByRole("button", { name: /Hint 1/ }).click();
  await saved(page);
  if (webkit) {
    await page.getByRole("button", { name: "Explore & Compare" }).click();
    await page.getByRole("button", { name: "World Expeditions" }).click();
  } else await page.reload();
  await expect(
    page.getByText(content.stops[0].task.hints[0].text, { exact: true }),
  ).toBeVisible();
  await answer(page, content.stops[0].task);
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await saved(page);
  if (webkit) {
    await page.getByRole("button", { name: "Explore & Compare" }).click();
    await page.getByRole("button", { name: "World Expeditions" }).click();
  } else await page.reload();
  await saved(page);
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-phase",
    "feedback",
  );
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await saved(page);
  await expect(
    page.getByRole("heading", { name: "Challenge 2", exact: true }),
  ).toBeVisible();
  if (!webkit) await context.setOffline(false);
});

test("challenge facts follow the answer and sources live in About without covering the dock", async ({
  page,
}, info) => {
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  const dock = page.locator(".expedition-workbench");
  // Geometry initialization can resize the dock beneath a hovering pointer.
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
  );
  await expect(dock.getByText("View sources")).toHaveCount(0);
  const back = page.getByRole("button", {
    name: "Back to library",
    exact: true,
  });
  const before = await back.evaluate(
    (element) => getComputedStyle(element).color,
  );
  await back.hover();
  await expect
    .poll(() => back.evaluate((element) => getComputedStyle(element).color))
    .not.toBe(before);
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Select the country containing Petra.",
      exact: true,
    }),
  ).toBeFocused();
  await expect(dock.getByText("Petra, Jordan", { exact: true })).toHaveCount(0);
  await expect(dock.getByText(/buildings were carved into rock/)).toHaveCount(
    0,
  );
  await expect(
    dock.getByText("Select the country containing Petra.", { exact: true }),
  ).toHaveCount(1);
  await expect(page.getByLabel("Find a country")).toBeInViewport();
  await page.screenshot({ path: info.outputPath("expedition-challenge.png") });
  await page.getByLabel("Find a country").fill("Jordan");
  await page.getByRole("button", { name: "Jordan", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await expect(dock.getByText(/buildings were carved into rock/)).toBeVisible();
  await expect(dock.locator(".expedition-feedback h3")).toBeFocused();
  await expect(dock.locator(".expedition-feedback h3")).toBeInViewport();
  await expect(dock.locator('a[target="_blank"]')).toHaveCount(0);
  const about = page.getByRole("button", { name: "About GlobePlay" });
  const triggerBox = await about.boundingBox();
  const dockBox = await dock.boundingBox();
  expect(
    triggerBox &&
      dockBox &&
      (triggerBox.x + triggerBox.width <= dockBox.x ||
        triggerBox.y >= dockBox.y + dockBox.height),
  ).toBeTruthy();
  await page.screenshot({ path: info.outputPath("expedition-feedback.png") });
  await about.click();
  await page.getByRole("tab", { name: "Sources", exact: true }).click();
  await page
    .getByRole("dialog")
    .locator("summary")
    .filter({ hasText: "Wonders of the World" })
    .click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: /Petra/ }),
  ).toHaveAttribute("href", /https:\/\//);
  expect(
    (await new AxeBuilder({ page }).include('[role="dialog"]').analyze())
      .violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("expedition-sources.png") });
});
