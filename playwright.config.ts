import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5199", viewport: { width: 390, height: 844 }, serviceWorkers: "block", trace: "retain-on-failure", launchOptions: { executablePath: process.env.CHROME || undefined } },
  webServer: { command: "npx vite --host 127.0.0.1 --port 5199", url: "http://127.0.0.1:5199", reuseExistingServer: false },
});
