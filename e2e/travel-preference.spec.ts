import { expect, test } from "@playwright/test";

test("visible travel preference persists and controls subsequent Wonders legs", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  const preference = page.getByLabel("Wonders travel", { exact: true });
  await preference.selectOption("instant");
  await expect(
    page.getByText("Saved on this device.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(preference).toHaveValue("instant");
  await page.screenshot({ path: info.outputPath("travel-preference.png") });
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await page.getByLabel("Find a country").fill("Jordan");
  await page.getByRole("button", { name: "Jordan", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await expect(page.locator(".expedition-runner h4")).toContainText(
    "Taj Mahal",
  );
  await expect(page.locator(".expedition-flight")).toHaveCount(0);
  await page.getByRole("button", { name: "Save & exit", exact: true }).click();
  await preference.selectOption("animated");
  await page.reload();
  await expect(preference).toHaveValue("animated");
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  // Travel is animated only once the globe can render it.
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 30_000 },
  );
  await page.getByRole("radio", { name: "Mausoleum", exact: true }).check();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await page.getByRole("button", { name: "Skip travel", exact: true }).click();
  await expect(page.locator(".expedition-feedback")).toContainText("Taj Mahal");
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await expect(page.locator(".expedition-runner h4")).toContainText(
    "Great Wall",
  );
});

test("instant URL override can be replaced with a visible saved choice", async ({
  page,
}) => {
  await page.goto(
    "/?mode=expeditions&expedition=wonders-of-the-world&travel=instant",
  );
  const preference = page.getByLabel("Wonders travel", { exact: true });
  await expect(preference).toHaveValue("instant");
  await preference.selectOption("animated");
  await expect(page).not.toHaveURL(/travel=instant/);
  await page.reload();
  await expect(preference).toHaveValue("animated");
});
