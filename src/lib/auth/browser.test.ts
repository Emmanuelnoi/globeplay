import { afterEach, expect, it, vi } from "vitest";
import { getBrowserAuthClient } from "./browser";

const mocks = vi.hoisted(() => ({ create: vi.fn(() => ({ auth: {} })) }));
vi.mock("@supabase/ssr", () => ({ createBrowserClient: mocks.create }));
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it("does not construct a client without valid public configuration", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  expect(getBrowserAuthClient()).toBeNull();
  expect(mocks.create).not.toHaveBeenCalled();
});

it("uses cookie-based PKCE and does not ingest workspace URL tokens", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  expect(getBrowserAuthClient()).toEqual({ auth: {} });
  expect(mocks.create).toHaveBeenCalledWith(
    "https://test.supabase.co",
    "sb_publishable_test",
    {
      auth: { flowType: "pkce", detectSessionInUrl: false },
      cookieOptions: {
        sameSite: "lax",
        secure: window.location.protocol === "https:",
      },
    },
  );
});
