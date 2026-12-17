import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { standIn } from "../stand-in/accounts";

// Phase 14: the files every visitor's browser downloads, from the production build these tests run against.
// Until now this was checked by hand at the end of each phase. Runs once, in the Chrome project.

const staticDir = join(__dirname, "../../.next/static");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : [join(dir, name)]));

// Names of server-only settings, the test values the stand-ins use, and the names of functions only the server may call.
const forbidden = [
  "SUPABASE_SECRET_KEY", "ANTHROPIC_API_KEY", "RESEND_API_KEY", "CRON_SECRET", "HASH_SECRET", "LEAD_NOTIFICATION_EMAIL",
  "sb_secret_", standIn.secretKey, "stand-in-only-key", "stand-in-only-email-key",
  "lead_submit", "newsletter_subscribe", "notifications_claim", "advisor_open_turn", "retention_purge", "auth_attempt",
  "api.anthropic.com", "api.resend.com", "system prompt",
];

test("no secret, server-only setting or server-only function name reaches the browser", async ({ browserName }) => {
  test.skip(browserName !== "chromium", "Reads files, not pages: once is enough");
  const scripts = files(staticDir).filter((file) => /\.(js|css|json|txt|map)$/.test(file));
  expect(scripts.length).toBeGreaterThan(10);
  const found: string[] = [];
  for (const file of scripts) {
    const text = readFileSync(file, "utf8");
    for (const word of forbidden) if (text.includes(word)) found.push(`${word} in ${file.slice(staticDir.length)}`);
  }
  expect(found).toEqual([]);
  // Source maps would publish the source code itself.
  expect(scripts.filter((file) => file.endsWith(".map"))).toEqual([]);
});
