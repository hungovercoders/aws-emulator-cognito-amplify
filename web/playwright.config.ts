import { defineConfig } from "@playwright/test";

// Run by `task test`, which starts the emulator first.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  use: { actionTimeout: 5_000, baseURL: "http://localhost:5173", screenshot: "only-on-failure" },
  webServer: { command: "npm run dev", url: "http://localhost:5173" },
});
