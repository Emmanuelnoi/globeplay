import { expect, test } from "@playwright/test";

test("all six Wonders flights lead to the next question and the last stop opens results", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  const stops = [
    ["Petra", "Jordan", true],
    ["Taj Mahal", "Mausoleum", false],
    ["Great Wall", "China", true],
    ["Great Barrier Reef", "Australia", false],
    ["Serengeti", "Tanzania", true],
    ["Iguazú", "Argentina and Brazil", false],
    ["Machu Picchu", "Peru", false],
  ] as const;
  const flightIds = new Set<string>();
  for (let index = 0; index < stops.length; index++) {
    const [, answer, locate] = stops[index];
    await expect(page.locator(".expedition-workbench")).toHaveAttribute(
      "data-expedition-save",
      "saved",
    );
    if (locate) {
      await page.getByLabel("Find a country").fill(answer);
      await page.getByRole("button", { name: answer, exact: true }).click();
    } else await page.getByRole("radio", { name: answer, exact: true }).check();
    await page
      .getByRole("button", { name: "Confirm answer", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Correct · 100 points", exact: true }),
    ).toBeVisible();
    await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
      "data-landmark-count",
      String(index + 1),
    );
    await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
      "data-route-stop-count",
      String(index + 1),
    );
    await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
      "data-route-leg-count",
      String(index),
    );
    if (index === stops.length - 1) {
      await expect(page.getByRole("button", { name: /^Fly to / })).toHaveCount(
        0,
      );
      await page
        .getByRole("button", { name: "See results", exact: true })
        .click();
    } else {
      const destination = stops[index + 1][0];
      await page
        .getByRole("button", { name: `Fly to ${destination}`, exact: true })
        .click();
      const flight = page.locator(".expedition-flight");
      await expect(flight).toBeVisible();
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      // Authorized aircraft travel never adds an unanswered route endpoint/leg.
      await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
        "data-route-stop-count",
        String(index + 1),
      );
      await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
        "data-route-leg-count",
        String(index),
      );
      await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
        "data-landmark-count",
        String(index + 1),
      );
      await expect(flight.getByRole("status")).toContainText(
        `Travelling to stop ${index + 2} of 7.`,
      );
      flightIds.add((await flight.getAttribute("data-flight-id"))!);
      await expect(
        page.getByRole("button", { name: "Confirm answer", exact: true }),
      ).toHaveCount(0);
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: false,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await expect(flight).toHaveCount(0, { timeout: 15000 });
      await expect(page.locator(".expedition-runner h4")).toBeFocused();
    }
  }
  expect(flightIds.size).toBe(6);
  await expect(
    page.getByRole("heading", { name: "Expedition complete", exact: true }),
  ).toBeVisible();
});
