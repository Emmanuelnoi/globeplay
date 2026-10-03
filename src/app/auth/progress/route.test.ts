// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  reader: vi.fn(),
  user: vi.fn(),
  quizzes: vi.fn(),
  discoveries: vi.fn(),
  profile: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ createRequestAuth: mocks.auth }));
vi.mock("@/lib/sync/shared-repository", () => ({
  createSharedProgressReader: mocks.reader,
}));
import { GET } from "./route";
const owner = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ data: { user: { id: owner } }, error: null });
  mocks.auth.mockReturnValue({ auth: { getUser: mocks.user } });
  mocks.quizzes.mockResolvedValue({ quizzes: [], next: null });
  mocks.discoveries.mockResolvedValue({ discoveries: [], next: null });
  mocks.profile.mockResolvedValue(null);
  mocks.reader.mockReturnValue({
    quizPage: mocks.quizzes,
    discoveryPage: mocks.discoveries,
    profile: mocks.profile,
  });
});
it("binds reads to the verified account and makes responses private and uncacheable", async () => {
  const response = await GET(
    new NextRequest("https://globeplay.test/auth/progress"),
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    source: "shared-angular-tables",
    readOnly: true,
    quizzes: [],
    next: null,
  });
  expect(mocks.reader).toHaveBeenCalledWith(expect.anything(), owner);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("vary")).toContain("Cookie");
});
it("rejects owner overrides, duplicate parameters and malformed cursors", async () => {
  for (const suffix of [
    "?owner=someone",
    "?entity=quizzes&entity=profile",
    "?after=bad",
    `?entity=profile&after=${owner}`,
    "?entity=other",
  ]) {
    expect(
      (
        await GET(
          new NextRequest(`https://globeplay.test/auth/progress${suffix}`),
        )
      ).status,
    ).toBe(400);
  }
  expect(mocks.reader).not.toHaveBeenCalled();
});
it("does not query progress without a verified session or configured client", async () => {
  mocks.user.mockResolvedValue({ data: { user: null }, error: null });
  expect(
    (await GET(new NextRequest("https://globeplay.test/auth/progress"))).status,
  ).toBe(401);
  mocks.auth.mockReturnValue(null);
  expect(
    (await GET(new NextRequest("https://globeplay.test/auth/progress"))).status,
  ).toBe(503);
  expect(mocks.reader).not.toHaveBeenCalled();
});
it("preserves refreshed cookies and never exposes provider failures", async () => {
  mocks.auth.mockImplementation((_request, response) => {
    response.cookies.set("test-refreshed", "safe-fixture", { httpOnly: true });
    return { auth: { getUser: mocks.user } };
  });
  mocks.quizzes.mockRejectedValue(new Error("private-provider-details"));
  const response = await GET(
    new NextRequest("https://globeplay.test/auth/progress"),
  );
  expect(response.status).toBe(503);
  expect(response.cookies.get("test-refreshed")?.value).toBe("safe-fixture");
  expect(JSON.stringify(await response.json())).not.toContain(
    "private-provider-details",
  );
});
it("dispatches shared discovery/profile pages without any write route", async () => {
  const page = await GET(
    new NextRequest(
      `https://globeplay.test/auth/progress?entity=discoveries&after=${owner}`,
    ),
  );
  expect(page.status).toBe(200);
  expect(mocks.discoveries).toHaveBeenCalledWith(owner);
  const profile = await GET(
    new NextRequest("https://globeplay.test/auth/progress?entity=profile"),
  );
  expect(await profile.json()).toMatchObject({ readOnly: true, profile: null });
});
