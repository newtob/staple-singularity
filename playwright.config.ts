import { defineConfig, devices } from "@playwright/test";

// E2E_PORT lets several checkouts run the suite side by side. The default matches `pnpm preview`.
const LOCAL_PORT = process.env["E2E_PORT"] ?? "4173";
const LOCAL_URL = `http://localhost:${LOCAL_PORT}`;
const baseURL = process.env["E2E_BASE_URL"] ?? LOCAL_URL;
const isDeployed = baseURL.startsWith("https://");
// WebKit is half of the suite's run time and needs a large apt install, so it is opt-in: `E2E_WEBKIT=1 just e2e`.
const withWebkit = process.env["E2E_WEBKIT"] === "1";
const bypassSecret = process.env["VERCEL_AUTOMATION_BYPASS_SECRET"];

// The secret is only ever placed in request headers. It is never logged or written to a report.
const extraHTTPHeaders: Record<string, string> =
  bypassSecret === undefined || bypassSecret === ""
    ? {}
    : { "x-vercel-protection-bypass": bypassSecret, "x-vercel-set-bypass-cookie": "true" };

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: process.env["CI"] !== undefined,
  retries: isDeployed ? 2 : 0,
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL,
    extraHTTPHeaders,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
    ...(withWebkit
      ? [{ name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } } }]
      : []),
  ],
  ...(isDeployed
    ? {}
    : {
        webServer: {
          command:
            LOCAL_PORT === "4173"
              ? "pnpm build && pnpm preview"
              : `pnpm build && pnpm exec vite preview --port ${LOCAL_PORT} --strictPort`,
          url: LOCAL_URL,
          // A leftover server may serve an old build, so a free port is always required.
          reuseExistingServer: false,
          timeout: 180_000,
        },
      }),
});
