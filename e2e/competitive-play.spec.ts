import { test, expect } from "@playwright/test";
import {
  advanceRankedDailyRun,
  initialRankedDailyCheckpoint,
  rankedDailyRunView,
} from "../src/lib/rankings/daily-acceptance";

test("ranked Daily stays optional and deployment-disabled leaves local practice usable", async ({
  page,
}) => {
  await page.route("**/api/competitive-status", (route) =>
    route.fulfill({
      json: { daily: false, quiz: false, rankings: false, signedIn: false },
    }),
  );
  await page.goto(
    "/?mode=expeditions&daily=" + new Date().toISOString().slice(0, 10),
  );
  const statusResponse = page.waitForResponse((response) =>
    response.url().includes("/api/competitive-status"),
  );
  await page.getByText("Rules & ranked play", { exact: true }).click();
  await page
    .getByRole("button", { name: "Explore optional ranked Daily" })
    .click();
  await statusResponse;
  await expect(page.getByText(/Ranked play is unavailable or/)).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Back to local practice" }).click();
  await expect(
    page.getByRole("button", { name: "Start daily challenge", exact: true }),
  ).toBeVisible();
});

test("mocked signed-in ranked issue requires consent and preserves exact failed request", async ({
  page,
}) => {
  const actor = "00000000-0000-4000-8000-000000000001";
  const date = new Date().toISOString().slice(0, 10);
  const user = {
    id: actor,
    aud: "authenticated",
    role: "authenticated",
    email: "synthetic@example.com",
    email_confirmed_at: "2026-01-01T00:00:00Z",
    user_metadata: { display_name: "Synthetic Explorer" },
    app_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
  const token = [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ),
    Buffer.from(
      JSON.stringify({
        sub: actor,
        aud: "authenticated",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64url"),
    "synthetic-signature",
  ].join(".");
  await page.route("**/auth/v1/**", (route) => {
    const url = route.request().url();
    return route.fulfill({
      json: url.includes("/token")
        ? {
            access_token: token,
            refresh_token: "synthetic-refresh",
            token_type: "bearer",
            expires_in: 3600,
            user,
          }
        : url.includes("/user")
          ? user
          : {},
    });
  });
  await page.route("**/rest/v1/**", (route) =>
    route.fulfill({
      status: 503,
      json: { message: "Synthetic browser test: account history unavailable" },
    }),
  );
  await page.route("**/auth/data", (route) =>
    route.fulfill({ json: { enabled: false } }),
  );
  await page.route("**/api/competitive-status", (route) =>
    route.fulfill({
      json: { daily: true, quiz: true, rankings: false, signedIn: true },
    }),
  );
  const bodies: string[] = [];
  let stored = {
    id: "00000000-0000-4000-8000-000000000002",
    ownerId: actor,
    date,
    revision: 1,
    checkpoint: initialRankedDailyCheckpoint(actor, date),
  };
  let actionAttempts = 0;
  await page.route("**/api/daily", (route) => {
    bodies.push(route.request().postData()!);
    const input = JSON.parse(route.request().postData()!);
    if (
      bodies.length === 1 ||
      (input.operation === "action" && ++actionAttempts === 1)
    )
      return route.fulfill({
        status: 503,
        json: { message: "Synthetic retry" },
      });
    if (input.operation === "action") {
      const next = advanceRankedDailyRun(stored, actor, input.action);
      if (!next)
        return route.fulfill({
          status: 422,
          json: { message: "Invalid synthetic action" },
        });
      stored = {
        ...stored,
        checkpoint: next.checkpoint,
        revision: stored.revision + 1,
      };
    }
    return route.fulfill({
      json: { source: "server-daily-v1", run: rankedDailyRunView(stored) },
    });
  });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return getContext.apply(this, [type, ...args] as Parameters<
        typeof getContext
      >);
    } as typeof getContext;
  });
  await page.goto("/?mode=expeditions&daily=" + date);
  await page
    .getByRole("button", { name: "Account", exact: true })
    .filter({ visible: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog
      .getByText(/Accounts aren’t configured/)
      .or(dialog.getByLabel("Email", { exact: true })),
  ).toBeVisible();
  test.skip(
    await dialog.getByText(/Accounts aren’t configured/).isVisible(),
    "Anonymous CI intentionally has no browser account provider; signed-in flow is covered by component contract tests.",
  );
  await dialog
    .getByLabel("Email", { exact: true })
    .fill("synthetic@example.com");
  await dialog
    .getByLabel("Password", { exact: true })
    .fill("Synthetic-only-Password-123");
  await dialog
    .locator("form")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", {
      name: "Sign out",
      exact: true,
    }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await page.getByText("Rules & ranked play", { exact: true }).click();
  await page
    .getByRole("button", { name: "Explore optional ranked Daily" })
    .click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Start ranked Daily" }),
  ).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Start ranked Daily" }).click();
  await page
    .getByRole("button", { name: "Retry exact ranked request" })
    .click();
  await expect(
    page.getByRole("button", { name: "Confirm ranked answer" }),
  ).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toEqual(bodies[1]);
  expect(JSON.parse(bodies[0])).toEqual({
    operation: "issue",
    consent: true,
    expectedUserId: actor,
  });
  const country = page.getByRole("searchbox", {
    name: "Choose a country by name",
  });
  await country.fill("United States");
  await country.press("Enter");
  await expect(page.getByText("Selected: United States")).toBeVisible();
  await page.getByRole("button", { name: "Confirm ranked answer" }).click();
  await page
    .getByRole("button", { name: "Retry exact ranked request" })
    .click();
  await expect(
    page.getByRole("button", { name: "Continue ranked run" }),
  ).toBeVisible();
  expect(bodies[2]).toEqual(bodies[3]);
  expect(JSON.parse(bodies[2])).toMatchObject({
    operation: "action",
    expectedRevision: 1,
    action: { type: "answer", stageId: "locate", answer: "USA" },
  });
  await expect(
    page.getByRole("heading", { name: /Correct|Not quite/, exact: true }),
  ).toBeFocused();
});
