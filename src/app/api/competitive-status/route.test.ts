// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  flags: vi.fn(),
  probe: vi.fn(),
  auth: vi.fn(),
  user: vi.fn(),
}));
vi.mock("@/lib/rankings/rankings-store.server", () => ({
  configuredCompetitiveFlags: mocks.flags,
  probeCompetitiveCapabilities: mocks.probe,
}));
vi.mock("@/lib/auth/request", () => ({ createRequestAuth: mocks.auth }));
import { GET } from "./route";

function request(cookie = false) {
  return new NextRequest("https://globeplay.test/api/competitive-status", {
    headers: cookie ? { cookie: "sb-test-auth-token=value" } : {},
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.flags.mockReturnValue({ daily: false, quiz: false, rankings: false });
  mocks.probe.mockResolvedValue({ daily: true, quiz: true, rankings: true });
  mocks.auth.mockReturnValue({ auth: { getUser: mocks.user } });
  mocks.user.mockResolvedValue({
    data: { user: { id: crypto.randomUUID() } },
    error: null,
  });
});
it("returns exact false status without contacting providers when disabled", async () => {
  const response = await GET(request(true));
  expect(await response.json()).toEqual({
    daily: false,
    quiz: false,
    rankings: false,
    signedIn: false,
  });
  expect(mocks.probe).not.toHaveBeenCalled();
  expect(mocks.auth).not.toHaveBeenCalled();
  expect(response.headers.get("cache-control")).toContain("no-store");
});
it("intersects configured/deployed capabilities and verifies cookie identity", async () => {
  mocks.flags.mockReturnValue({ daily: true, quiz: true, rankings: false });
  mocks.probe.mockResolvedValue({ daily: true, quiz: false, rankings: false });
  const response = await GET(request(true));
  expect(await response.json()).toEqual({
    daily: true,
    quiz: false,
    rankings: false,
    signedIn: true,
  });
});
it("fails closed when deployment probing throws", async () => {
  mocks.flags.mockReturnValue({ daily: true, quiz: true, rankings: true });
  mocks.probe.mockRejectedValue(new Error("provider detail"));
  expect(await (await GET(request())).json()).toEqual({
    daily: false,
    quiz: false,
    rankings: false,
    signedIn: false,
  });
});
