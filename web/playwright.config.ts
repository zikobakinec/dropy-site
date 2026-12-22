import { defineConfig, devices } from "@playwright/test";

// Main paths of dropy.az/app against a production build with test data
// (VITE_DATA=fixtures): no network, same cards every run.
// Browsers: `npx playwright install chromium`, or point PW_CHROMIUM at a local Chromium.
const executablePath = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  reporter: [["list"]],
  outputDir: "e2e/.results",
  use: {
    baseURL: "http://localhost:4174/app/",
    launchOptions: executablePath ? { executablePath, args: ["--no-sandbox"] } : undefined,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } },
  ],
  webServer: {
    command: "vite build --config vite.app.config.ts --outDir ../e2e/.build && vite preview --config vite.app.config.ts --outDir ../e2e/.build --port 4174 --strictPort",
    env: { VITE_DATA: "fixtures" },
    url: "http://localhost:4174/app/",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
