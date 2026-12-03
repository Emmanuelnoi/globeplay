import { expect, test } from "@playwright/test";

test("all six Wonders flights reveal answered locations without previewing the next question", async ({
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
  const canvas = page.locator("canvas.globe-canvas");
  await canvas.evaluate((node) =>
    node.setAttribute("data-identity", "original"),
  );
  for (let index = 0; index < stops.length; index++) {
    const [destination, answer, locate] = stops[index];
    await expect(page.locator(".expedition-workbench")).toHaveAttribute(
      "data-expedition-save",
      "saved",
    );
    await expect(page.locator(".expedition-flight")).toHaveCount(0);
    await expect(canvas).toHaveAttribute(
      "data-route-stop-count",
      String(index),
    );
    await expect(canvas).toHaveAttribute("data-landmark-count", String(index));
    await expect(page.getByRole("button", { name: /^Fly to / })).toHaveCount(0);
    if (locate) {
      await page.getByLabel("Find a country").fill(answer);
      await page.getByRole("button", { name: answer, exact: true }).click();
    } else await page.getByRole("radio", { name: answer, exact: true }).check();
    await page
      .getByRole("button", { name: "Confirm answer", exact: true })
      .click();
    if (index > 0) {
      const flight = page.locator(".expedition-flight");
      await expect(flight).toBeVisible();
      await expect(flight).toContainText(destination);
      flightIds.add((await flight.getAttribute("data-flight-id"))!);
      await expect(page.locator(".expedition-workbench")).toHaveAttribute(
        "data-expedition-save",
        "saved",
      );
      await expect(flight.getByRole("status")).toContainText(
        `Travelling to stop ${index + 1} of 7.`,
      );
      await expect(
        page.getByRole("button", { name: "Confirm answer", exact: true }),
      ).toHaveCount(0);
      await expect(canvas).toHaveAttribute(
        "data-route-stop-count",
        String(index + 1),
      );
      await expect(canvas).toHaveAttribute(
        "data-route-leg-count",
        String(index),
      );
      await expect(flight).toHaveCount(0, { timeout: 15000 });
    }
    await expect(
      page.getByRole("heading", { name: "Correct · 100 points", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".expedition-feedback h3")).toBeFocused();
    await expect(canvas).toHaveAttribute(
      "data-landmark-count",
      String(index + 1),
    );
    if (index === stops.length - 1)
      await page
        .getByRole("button", { name: "See results", exact: true })
        .click();
    else {
      await page
        .getByRole("button", { name: "Continue to next stop", exact: true })
        .click();
      await expect(page.locator(".expedition-runner h4")).toBeVisible();
      await expect(page.locator(".expedition-flight")).toHaveCount(0);
    }
    await expect(canvas).toHaveAttribute("data-identity", "original");
  }
  expect(flightIds.size).toBe(6);
  await expect(
    page.getByRole("heading", { name: "Expedition complete", exact: true }),
  ).toBeVisible();
});
