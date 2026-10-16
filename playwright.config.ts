import { defineConfig, devices } from "@playwright/test";

// Keep pull-request runs focused. Release and scheduled runs opt into the
// complete cross-browser suite with GLOBEPLAY_RELEASE_MATRIX=1.
const releaseMatrix = process.env.GLOBEPLAY_RELEASE_MATRIX === "1";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  // WebGL contexts share a GPU process; serial projects avoid false failures
  // from software-renderer contention in CI and local headless runs.
  workers: 1,
  reporter: process.env.CI
    ? [["line"], ["html", { outputFolder: "playwright-report", open: "never" }]]
    : "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    actionTimeout: 15_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile-chromium",
      use: { ...devices["Galaxy S9+"] },
    },
    {
      name: "webkit-storage",
      testMatch: "**/cross-browser-storage.spec.ts",
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "iphone-webkit-storage",
      testMatch: "**/cross-browser-storage.spec.ts",
      use: { ...devices["iPhone 13"] },
    },
    {
      name: "firefox-storage",
      testMatch: "**/cross-browser-storage.spec.ts",
      use: { ...devices["Desktop Firefox"] },
    },
    ...(releaseMatrix
      ? [
          { name: "firefox", use: { ...devices["Desktop Firefox"] } },
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
          { name: "iphone-webkit", use: { ...devices["iPhone 13"] } },
        ]
      : []),
  ],
  webServer: {
    command: "pnpm start --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
