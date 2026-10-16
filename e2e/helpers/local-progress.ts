import { expect, type Page } from "@playwright/test";

/** Read or retry device saving through its current Data & offline surface. */
export async function withLocalProgress(
  page: Page,
  check: () => Promise<unknown>,
) {
  if (await page.getByRole("status", { name: "Local progress" }).isVisible()) {
    await check();
    return;
  }
  await page.getByRole("button", { name: "About GlobePlay" }).click();
  await page.getByRole("tab", { name: "Data & offline", exact: true }).click();
  try {
    await check();
  } finally {
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close dialog" })
      .click();
    await expect(
      page.getByRole("button", { name: "About GlobePlay" }),
    ).toBeFocused();
  }
}
