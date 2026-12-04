import { expect, test, type Page } from "@playwright/test";

// Must match the flag the app was built with; CI sets it for both steps.
test.skip(
  process.env.NEXT_PUBLIC_GLOBEPLAY_PROTOTYPES !== "1",
  "Prototype games are hidden in this build.",
);

async function selectCountry(page: Page, name: string) {
  await page.getByLabel("Find a country", { exact: true }).fill(name);
  await page.getByRole("button", { name, exact: true }).click();
}

test("the persistent globe reveals only the locked mystery location", async ({
  page,
}, info) => {
  await page.goto("/?mode=expeditions&game=mystery");
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  const canvas = page.locator("canvas.globe-canvas");
  await canvas.evaluate((element) =>
    element.setAttribute("data-earth-game-canvas", "original"),
  );
  await page
    .getByRole("button", { name: "Start mysteries", exact: true })
    .click();
  await expect(canvas).toHaveAttribute("data-route-stop-count", "0");
  await page.screenshot({ path: info.outputPath("mystery-globe-clue.png") });
  await selectCountry(page, "France");
  await expect(canvas).toHaveAttribute("data-route-stop-count", "0");
  await page.getByRole("button", { name: "Lock guess", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-route-stop-count", "2");
  await expect(
    page.getByRole("heading", {
      name: "Location revealed: Kenya",
      exact: true,
    }),
  ).toBeFocused();
  await page.screenshot({ path: info.outputPath("mystery-globe-reveal.png") });
  await page.getByRole("button", { name: "Next mystery", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-route-stop-count", "0");
  await expect(canvas).toHaveAttribute("data-earth-game-canvas", "original");
  await page
    .getByRole("button", { name: "Back to expeditions", exact: true })
    .click();
  await page.getByRole("button", { name: "Border Dash", exact: true }).click();
  await page
    .getByRole("button", { name: "Easy: Portugal to France", exact: true })
    .click();
  await expect(canvas).toHaveAttribute("data-route-stop-count", "1");
  for (const country of ["Spain", "France"]) {
    await selectCountry(page, country);
    await page
      .getByRole("button", { name: "Add country", exact: true })
      .click();
  }
  await expect(canvas).toHaveAttribute("data-route-stop-count", "3");
  await expect(canvas).toHaveAttribute("data-earth-game-canvas", "original");
  await page.screenshot({ path: info.outputPath("border-route-complete.png") });
});

test("five mysteries reveal after lock, resume and offer a fresh-clue revisit", async ({
  page,
}, info) => {
  await page.goto("/?mode=expeditions&game=mystery");
  await page
    .getByRole("button", { name: "Start mysteries", exact: true })
    .click();
  await page.screenshot({ path: info.outputPath("mystery-clue.png") });
  const answers = ["France", "Japan", "Brazil", "Egypt", "Australia"];
  for (let index = 0; index < answers.length; index++) {
    await expect(
      page.getByRole("heading", {
        name: `Mystery ${index + 1} of 5`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator(".expedition-flight")).toHaveCount(0);
    await selectCountry(page, answers[index]);
    await page.getByRole("button", { name: "Lock guess", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name:
          index === 0
            ? "Location revealed: Kenya"
            : `Found it: ${answers[index]}`,
        exact: true,
      }),
    ).toBeFocused();
    if (index === 0) {
      await page.reload();
      await expect(
        page.getByRole("heading", {
          name: "Location revealed: Kenya",
          exact: true,
        }),
      ).toBeVisible();
    }
    await page
      .getByRole("button", {
        name: index === 4 ? "See discoveries" : "Next mystery",
        exact: true,
      })
      .click();
  }
  await expect(
    page.getByText("400 / 500 points", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Try a fresh clue for mystery 1",
      exact: true,
    })
    .click();
  await selectCountry(page, "Kenya");
  await page
    .getByRole("button", { name: "Check revisit", exact: true })
    .click();
  await expect(page.getByText("You found it!", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Back to discoveries", exact: true })
    .click();
  await expect(
    page.getByText("400 / 500 points", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back to expeditions", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Try the new games", exact: true }),
  ).toBeVisible();
});

test("Border Dash supports alternate shortest routes, undo and all three puzzles", async ({
  page,
}) => {
  await page.goto("/?mode=expeditions&game=borders");
  const puzzles = [
    { title: "Easy: Portugal to France", route: ["Spain", "France"] },
    { title: "Medium: Germany to Italy", route: ["Austria", "Italy"] },
    {
      title: "Harder: Portugal to Austria",
      route: ["Spain", "France", "Switzerland", "Austria"],
    },
  ];
  for (let index = 0; index < puzzles.length; index++) {
    if (
      index > 0 &&
      !(await page
        .getByRole("button", { name: puzzles[index].title, exact: true })
        .isVisible())
    )
      await page
        .getByText("Choose a different puzzle", { exact: true })
        .click();
    await page
      .getByRole("button", { name: puzzles[index].title, exact: true })
      .click();
    if (index === 0) {
      await selectCountry(page, "Japan");
      await page
        .getByRole("button", { name: "Add country", exact: true })
        .click();
      await expect(
        page.getByText(/outside this puzzle's seven-country board/),
      ).toBeVisible();
      await selectCountry(page, "Spain");
      await page
        .getByRole("button", { name: "Add country", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Undo move", exact: true })
        .click();
    }
    for (const country of puzzles[index].route) {
      await selectCountry(page, country);
      await page
        .getByRole("button", { name: "Add country", exact: true })
        .click();
    }
    await expect(
      page.getByRole("heading", { name: "Route connected!", exact: true }),
    ).toBeFocused();
    await expect(
      page.getByText(
        `Your route used ${puzzles[index].route.length} moves. The shortest uses ${puzzles[index].route.length}.`,
        { exact: true },
      ),
    ).toBeVisible();
  }
});

test("mystery search remains playable without WebGL and progress survives refresh", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      ...args: Parameters<typeof original>
    ) {
      if (String(args[0]).includes("webgl")) return null;
      return original.apply(this, args);
    } as typeof original;
  });
  await page.goto("/?mode=expeditions&game=mystery");
  await page
    .getByRole("button", { name: "Start mysteries", exact: true })
    .click();
  await page.getByRole("button", { name: "Another clue", exact: true }).click();
  await page.reload();
  await expect(
    page.getByText("2 of 3 clues revealed · 70 points available", {
      exact: true,
    }),
  ).toBeVisible();
  await selectCountry(page, "Kenya");
  await page.getByRole("button", { name: "Lock guess", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Found it: Kenya", exact: true }),
  ).toBeVisible();
});
