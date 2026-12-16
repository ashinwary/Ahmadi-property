import { defineConfig } from "@playwright/test";
import { standIn } from "./tests/stand-in/accounts";

const engines = [
  { name: "chrome", use: { browserName: "chromium" as const, channel: "chrome" } },
  { name: "firefox", use: { browserName: "firefox" as const } },
  { name: "webkit", use: { browserName: "webkit" as const } }, // Safari's engine, not Safari itself
];

export default defineConfig({
  testDir: "./tests/browser",
  workers: 1, // this Mac has 8 GB of memory
  reporter: "list",
  projects: [
    // The public site with no database: demonstration homes, as before launch.
    ...engines.map((engine) => ({ ...engine, testIgnore: ["admin/**", "connected/**"], use: { ...engine.use, baseURL: "http://localhost:3101" } })),
    // The dashboard and the public site connected to the Supabase, Anthropic and email stand-ins (tests/stand-in).
    ...engines.map((engine) => ({ ...engine, name: `${engine.name} admin`, testMatch: ["admin/**/*.spec.ts", "connected/**/*.spec.ts"], use: { ...engine.use, baseURL: "http://127.0.0.1:3102" } })),
  ],
  // Started in this order; each waits for the one before.
  webServer: [
    { command: "node tests/stand-in/supabase-server.mjs", url: `${standIn.url}/auth/v1/.well-known/jwks.json`, timeout: 60_000, reuseExistingServer: false },
    { command: "node tests/stand-in/email-server.mjs", url: "http://127.0.0.1:54397/__emails", timeout: 30_000, reuseExistingServer: false },
    { command: "node tests/stand-in/anthropic-server.mjs", url: "http://127.0.0.1:54398/__requests", timeout: 30_000, reuseExistingServer: false },
    { command: "npm run build && npm run start -- --port 3101", url: "http://localhost:3101/design-system", timeout: 180_000, reuseExistingServer: false, env: { SITE_URL: "http://localhost:3101" } },
    {
      command: "npm run start -- --port 3102 --hostname 127.0.0.1",
      url: "http://127.0.0.1:3102/admin/sign-in",
      timeout: 60_000,
      reuseExistingServer: false,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: standIn.url,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: standIn.publishableKey,
        SUPABASE_SECRET_KEY: standIn.secretKey,
        SITE_URL: "http://127.0.0.1:3102",
        // Test values for the stand-ins only. Never real keys.
        ANTHROPIC_API_KEY: "stand-in-only-key",
        ANTHROPIC_BASE_URL: "http://127.0.0.1:54398",
        AI_DAILY_BUDGET_USD: "5",
        HASH_SECRET: "stand-in only: a test value of 32+ characters",
        RESEND_API_KEY: "stand-in-only-email-key",
        RESEND_BASE_URL: "http://127.0.0.1:54397",
        EMAIL_FROM: "Ahmadi Property <website@example.test>",
        LEAD_NOTIFICATION_EMAIL: "agent@example.test",
        CRON_SECRET: "stand-in only: another test value of 32+ characters",
      },
    },
  ],
});
