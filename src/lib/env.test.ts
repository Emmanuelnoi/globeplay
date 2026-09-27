import { afterEach, describe, expect, it, vi } from "vitest";

import { getPublicEnvironment } from "./env";

describe("public environment", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses a localhost default outside Vercel", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

    expect(getPublicEnvironment().appUrl).toBe("http://localhost:3000");
  });

  it("normalizes a configured Vercel host to HTTPS", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "globeplay-git-preview.vercel.app");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

    expect(getPublicEnvironment().appUrl).toBe(
      "https://globeplay-git-preview.vercel.app",
    );
  });

  it("prefers the platform production host during Vercel builds", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "not a valid host");
    vi.stubEnv(
      "VERCEL_PROJECT_PRODUCTION_URL",
      "globeplay-production.vercel.app",
    );

    expect(getPublicEnvironment().appUrl).toBe(
      "https://globeplay-production.vercel.app",
    );
  });

  it("rejects a malformed public URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "not a valid host");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

    expect(() => getPublicEnvironment()).toThrow();
  });
});
