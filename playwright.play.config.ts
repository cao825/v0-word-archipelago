import { defineConfig, devices } from "@playwright/test"
import base from "./playwright.config"

// Plays whole rounds and writes play-report/. Run it with `pnpm play`. Not part of `pnpm test:e2e`:
// a round takes two real minutes.
export default defineConfig({
  ...base,
  testDir: "./e2e/play",
  testMatch: /\.play\.ts$/,
  retries: 0,
  // One player each, side by side, so all three rounds take as long as one
  workers: 3,
  timeout: 240_000,
  globalSetup: "./e2e/play/setup.ts",
  globalTeardown: "./e2e/play/teardown.ts",
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], trace: "off" } }],
})
