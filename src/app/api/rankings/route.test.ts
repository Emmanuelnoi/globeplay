// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  factory: vi.fn(),
  read: vi.fn(),
  auth: vi.fn(),
  user: vi.fn(),
}));
vi.mock("@/lib/rankings/rankings-store.server", () => ({
  createRankingsStore: mocks.factory,
}));
vi.mock("@/lib/auth/request", () => ({ createRequestAuth: mocks.auth }));
import { GET } from "./route";

const owner = "11111111-1111-4111-8111-111111111111";
const query =
  "mode=flag-id&period=weekly&date=2026-10-05&contentVersion=1&generatorVersion=1&scoringVersion=1&limit=10";
function request(suffix = query, cookie = false) {
  return new NextRequest(`https://globeplay.test/api/rankings?${suffix}`, {
    headers: cookie ? { cookie: "sb-test-auth-token=value" } : {},
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.factory.mockReturnValue({ read: mocks.read });
  mocks.read.mockResolvedValue({
    query: {
      mode: "flag-id",
      period: "weekly",
      date: "2026-10-05",
      contentVersion: 1,
      generatorVersion: 1,
      scoringVersion: 1,
      limit: 10,
    },
    rows: [],
    ownRank: null,
    participants: 0,
  });
  mocks.auth.mockReturnValue({ auth: { getUser: mocks.user } });
  mocks.user.mockResolvedValue({ data: { user: { id: owner } }, error: null });
});
it("serves anonymous public aggregates without an auth lookup", async () => {
  const response = await GET(request());
  expect(response.status).toBe(200);
  expect((await response.json()).status).toBe("ready");
  expect(mocks.read).toHaveBeenCalledWith(
    expect.objectContaining({ limit: 10 }),
    null,
  );
  expect(mocks.auth).not.toHaveBeenCalled();
  expect(response.headers.get("cache-control")).toContain("no-store");
});
it("derives optional own rank only from verified cookie identity", async () => {
  await GET(request(query, true));
  expect(mocks.read).toHaveBeenCalledWith(expect.anything(), owner);
});
it("rejects duplicate, extra and unbounded queries before store access", async () => {
  for (const suffix of [
    `${query}&limit=20`,
    `${query}&ownerId=${owner}`,
    query.replace("limit=10", "limit=101"),
    query.replace("scoringVersion=1", "scoringVersion=2"),
  ])
    expect((await GET(request(suffix))).status).toBe(400);
  expect(mocks.read).not.toHaveBeenCalled();
});
it("distinguishes deployment unavailability from a protected read error", async () => {
  mocks.factory.mockReturnValue(null);
  expect(await (await GET(request())).json()).toEqual({
    status: "unavailable",
  });
  mocks.factory.mockReturnValue({ read: mocks.read });
  mocks.read.mockRejectedValue(new Error("private provider detail"));
  expect(await (await GET(request())).json()).toEqual({ status: "error" });
});
