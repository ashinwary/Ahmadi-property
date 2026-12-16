import { defineConfig } from "@playwright/test";

// Read-only checks of a deployed site (DEPLOYMENT.md). Nothing is submitted, saved or sent.
//   SMOKE_URL=https://preview-address SMOKE_EXPECT=preview npm run test:smoke
//   SMOKE_URL=https://the-domain SMOKE_EXPECT=production npm run test:smoke
const url = process.env.SMOKE_URL;
if (!url?.startsWith("https://") && !process.env.SMOKE_ALLOW_HTTP) throw new Error("Set SMOKE_URL to the deployed site's https address.");

export default defineConfig({
  testDir: "./tests/smoke",
  workers: 1,
  retries: 1, // a live site can be briefly slow
  reporter: "list",
  use: { baseURL: url, browserName: "chromium", channel: "chrome" },
});
