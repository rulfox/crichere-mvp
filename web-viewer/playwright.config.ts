import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end suite for the whole app -- runs against a real `next dev` server and a small mock
 * backend (`e2e/mock-server.mjs`, fixtures in `e2e/fixtures.mjs`), never the real Spring Boot
 * backend. That keeps the suite fast and deterministic instead of depending on live auction
 * state, and means it never needs Postgres/Docker running to pass.
 */
export default defineConfig({
  testDir: "./e2e",
  // Compile every route first so a mid-run compile can't fully reload a page under test (e2e/warmup.ts).
  globalSetup: "./e2e/warmup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node e2e/mock-server.mjs",
      port: 4310,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx next dev",
      port: 3000,
      reuseExistingServer: !process.env.CI,
      env: {
        NEXT_PUBLIC_API_BASE_URL: "http://localhost:4310",
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        // The mock server hosts the fixture logos; production fetches only from the media bucket.
        SHARE_CARD_LOGO_ORIGINS: "http://localhost:4310",
        // The signed-in web app (docs/WEB-W1.md). No Turnstile keys: the bot check is off outside production.
        WEB_APP_ENABLED: "true",
        // Profile photos go to the mock's fake S3 (docs/WEB-W2.md D17); CSP connect-src must allow it.
        MEDIA_UPLOAD_ORIGIN: "http://localhost:4310",
      },
    },
  ],
});
