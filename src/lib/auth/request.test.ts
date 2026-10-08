// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { CookieMethodsServer } from "@supabase/ssr";
import { refreshAuthSession } from "./request";
import { GET } from "@/app/auth/callback/route";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  claims: vi.fn(),
  exchange: vi.fn(),
}));
vi.mock("@supabase/ssr", () => ({ createServerClient: mocks.create }));
let cookieAdapter: CookieMethodsServer;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  mocks.claims.mockResolvedValue({
    data: { claims: { sub: "test-user" } },
    error: null,
  });
  mocks.exchange.mockResolvedValue({ error: null });
  mocks.create.mockImplementation((_url, _key, options) => {
    cookieAdapter = options.cookies;
    return {
      auth: { getClaims: mocks.claims, exchangeCodeForSession: mocks.exchange },
    };
  });
});
afterEach(() => vi.unstubAllEnvs());

it("does not contact auth for anonymous requests, disabled configuration, or callbacks", async () => {
  await refreshAuthSession(new NextRequest("https://globe.test/"));
  await refreshAuthSession(
    new NextRequest("https://globe.test/auth/callback?code=test"),
  );
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  await refreshAuthSession(
    new NextRequest("https://globe.test/", {
      headers: { cookie: "sb-test-auth-token=old" },
    }),
  );
  expect(mocks.create).not.toHaveBeenCalled();
});
it("forwards refreshed cookies to both browser and server and preserves cache headers", async () => {
  mocks.claims.mockImplementation(async () => {
    expect(cookieAdapter.getAll!()).toEqual([
      { name: "sb-test-auth-token.0", value: "old" },
    ]);
    await cookieAdapter.setAll!(
      [
        {
          name: "sb-test-auth-token.0",
          value: "new",
          options: { path: "/", secure: true, sameSite: "lax" },
        },
      ],
      { Expires: "0", Pragma: "no-cache" },
    );
    return { error: null };
  });
  const response = await refreshAuthSession(
    new NextRequest("https://globe.test/", {
      headers: { cookie: "sb-test-auth-token.0=old", "x-test": "retained" },
    }),
  );
  expect(response.cookies.get("sb-test-auth-token.0")?.value).toBe("new");
  expect(response.headers.get("x-middleware-request-cookie")).toContain("=new");
  expect(response.headers.get("x-middleware-request-x-test")).toBe("retained");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("pragma")).toBe("no-cache");
  expect(response.headers.get("expires")).toBe("0");
});
it("keeps local gameplay available if auth network fails", async () => {
  mocks.claims.mockRejectedValue(new Error("offline"));
  const response = await refreshAuthSession(
    new NextRequest("https://globe.test/", {
      headers: { cookie: "sb-test-auth-token=old" },
    }),
  );
  expect(response.status).toBe(200);
  expect(response.cookies.getAll()).toHaveLength(0);
});
it("rejects absent, duplicate, implicit-token and provider-error callbacks without reflecting sensitive input", async () => {
  for (const query of [
    "",
    "?code=one&code=two",
    "?code=",
    "?access_token=secret",
    "?code=test&refresh_token=secret",
    "?code=test&error=secret",
  ]) {
    const response = await GET(
      new NextRequest(`https://globe.test/auth/callback${query}`),
    );
    expect(response.headers.get("location")).toBe(
      "https://globe.test/auth/error",
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  }
  expect(mocks.exchange).not.toHaveBeenCalled();
});
it("exchanges PKCE once, preserves session cookies, and ignores open-redirect input", async () => {
  mocks.exchange.mockImplementation(async () => {
    await cookieAdapter.setAll!(
      [
        {
          name: "sb-test-auth-token",
          value: "session",
          options: { path: "/" },
        },
      ],
      { Pragma: "no-cache" },
    );
    return { error: null };
  });
  const response = await GET(
    new NextRequest(
      "https://globe.test/auth/callback?code=test&next=https://attacker.test",
    ),
  );
  expect(mocks.exchange).toHaveBeenCalledExactlyOnceWith("test");
  expect(response.headers.get("location")).toBe("https://globe.test/");
  expect(response.cookies.get("sb-test-auth-token")?.value).toBe("session");
  expect(response.headers.get("pragma")).toBe("no-cache");
});
it("handles unavailable configuration and expired/failed exchanges safely", async () => {
  mocks.exchange.mockResolvedValueOnce({
    error: { message: "private provider error" },
  });
  expect(
    (
      await GET(new NextRequest("https://globe.test/auth/callback?code=test"))
    ).headers.get("location"),
  ).toBe("https://globe.test/auth/error");
  mocks.exchange.mockRejectedValueOnce(new Error("offline"));
  expect(
    (
      await GET(new NextRequest("https://globe.test/auth/callback?code=test"))
    ).headers.get("location"),
  ).toBe("https://globe.test/auth/error");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  expect(
    (
      await GET(new NextRequest("https://globe.test/auth/callback?code=test"))
    ).headers.get("location"),
  ).toBe("https://globe.test/auth/error");
});

it("only routes recovery intent to the fixed password page after successful PKCE exchange", async () => {
  const response = await GET(
    new NextRequest(
      "https://globe.test/auth/callback?code=test&intent=recovery&next=https://attacker.test",
    ),
  );
  expect(response.headers.get("location")).toBe(
    "https://globe.test/auth/password",
  );
  expect(mocks.exchange).toHaveBeenCalledExactlyOnceWith("test");
});
