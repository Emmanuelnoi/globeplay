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

test("account controls preserve the globe and restore focus when closed", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page
    .getByRole("combobox", { name: "Country or capital" })
    .fill("France");
  await page
    .getByRole("combobox", { name: "Country or capital" })
    .press("Enter");
  await expect(
    page.getByRole("status", { name: "Local progress" }),
  ).toContainText("1 explored");
  const globe = page.getByRole("group", { name: "Globe exploration" });
  const account = page
    .getByRole("button", { name: "Account", exact: true })
    .filter({ visible: true })
    .first();
  await account.click();
  const dialog = page.getByRole("dialog");
  // Account controls are a cold, on-demand chunk alongside WebGL startup.
  // Works with anonymous CI and with a developer's configured Supabase project.
  await expect(
    dialog
      .getByText(/Accounts aren’t configured/)
      .or(dialog.getByLabel("Email", { exact: true })),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    dialog.getByText(/Signing in does not upload or merge/),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Passport", exact: true }).click();
  await expect(
    dialog.getByRole("heading", { name: "Device Passport" }),
  ).toBeVisible();
  await expect(
    dialog.getByText("Countries explored").locator(".."),
  ).toContainText("1/239");
  await page.screenshot({ path: testInfo.outputPath("device-passport.png") });
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await expect(account).toBeFocused();
  await expect(globe).toBeVisible();
});

test("protected account updates reject cross-origin and unauthenticated requests", async ({
  request,
}) => {
  const body = { expectedUserId: "user-a", value: "Valid name" };
  const denied = await request.post("/auth/profile", {
    headers: { origin: "https://attacker.test" },
    data: body,
  });
  expect(denied.status()).toBe(403);
  const disabled = await request.post("/auth/profile", {
    headers: { origin: "http://127.0.0.1:3100" },
    data: body,
  });
  // Configured projects require a verified user; optional CI auth is disabled.
  expect([401, 503]).toContain(disabled.status());
  expect(disabled.headers()["cache-control"]).toContain("no-store");
});
test("shared progress cannot be read anonymously or assigned a caller-selected owner", async ({
  request,
}) => {
  const response = await request.get("/auth/progress");
  expect([401, 503]).toContain(response.status());
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["referrer-policy"]).toBe("no-referrer");
  const overridden = await request.get("/auth/progress?owner=someone-else");
  expect(overridden.status()).toBe(400);
});
test("account deletion is unavailable anonymously and rejects cross-origin requests", async ({
  request,
}) => {
  const policy = await request.get("/auth/data");
  expect([401, 503]).toContain(policy.status());
  expect(policy.headers()["cache-control"]).toContain("no-store");
  expect(await policy.json()).toEqual({ available: false });
  const denied = await request.post("/auth/data", {
    headers: { origin: "https://attacker.test" },
    data: { confirmation: "DELETE SHARED ACCOUNT" },
  });
  expect(denied.status()).toBe(403);
});
