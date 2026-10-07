import { expect, test } from "@playwright/test";

test("invalid auth callback drops sensitive query data and offers local play", async ({
  page,
}) => {
  const response = await page.goto(
    "/auth/callback?access_token=private-test&error_description=private-error&next=https://attacker.test",
  );
  await expect(page).toHaveURL(/\/auth\/error$/);
  await expect(
    page.getByRole("heading", { name: "We couldn’t complete sign-in." }),
  ).toBeVisible();
  await expect(
    page.getByText(/Your local progress has not been changed/),
  ).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain("private-test");
  expect(response?.status()).toBe(200);
  await page.getByRole("link", { name: "Return to GlobePlay" }).click();
  await expect(
    page.getByRole("group", { name: "Globe exploration" }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Country or capital" }),
  ).toBeVisible();
});

test("callback failure redirect is private and never forwards the code", async ({
  request,
}) => {
  const response = await request.get("/auth/callback?code=one&code=two", {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(307);
  expect(response.headers()["location"]).toMatch(/\/auth\/error$/);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["referrer-policy"]).toBe("no-referrer");
});
