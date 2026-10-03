import { afterEach, expect, it, vi } from "vitest";
import { getAuthConfiguration } from "./config";

afterEach(() => vi.unstubAllEnvs());
it("is optional and does not throw for missing or malformed configuration", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  expect(getAuthConfiguration()).toBeNull();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  for (const url of [
    "oops",
    "http://test.supabase.co",
    "https://test.supabase.co.attacker.test",
    "https://user:pass@test.supabase.co",
    "https://test.supabase.co/?secret=test",
  ]) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
    expect(getAuthConfiguration()).toBeNull();
  }
});
it("accepts a hosted public client but never a privileged key", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", " https://test.supabase.co/ ");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  expect(getAuthConfiguration()).toEqual({
    url: "https://test.supabase.co",
    key: "sb_publishable_test",
  });
  for (const key of ["sb_secret_test", "service_role", "eyJhbGci.fake.jwt"]) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
    expect(getAuthConfiguration()).toBeNull();
  }
});
