import type { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import { contactFormConsent, marketingConsent } from "@/features/leads/wording";
import { as, freshDatabase, rpcAs, type Who } from "./harness";

// Phase 14: every rate limit in the migrations, at its exact edge. Each limit's counter is filled to one below
// the limit (the next request must pass) and then to the limit (the next request must be refused), through the
// same function the website calls. A limit added to a migration without a line here fails the first test.

let db: PGlite;
const server: Who = { role: "service_role" };
const rpc = (name: string, args: Record<string, unknown>) => rpcAs(db, server)(name, args);
const sql = (text: string, params: unknown[] = []) => as(db, server, text, params, true);
const result = (promise: Promise<unknown>) =>
  promise.then((value) => (value === false ? "refused" : value === "quiet" ? "quiet" : "allowed"), (error: Error) => /advisor:([a-z_]+)/.exec(error.message)?.[1] ?? `error: ${error.message}`);

const visitor = "a".repeat(64), account = "e".repeat(64), address = "reader@example.test";
const md5 = (text: string) => createHash("md5").update(text).digest("hex");

/** Sets a counter for the current window, the way private.take_allowance stores it. */
const fill = (bucket: string, seconds: number, count: number) =>
  sql(`insert into public.rate_limits (bucket_key, window_start, count) values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), $3)
       on conflict (bucket_key, window_start) do update set count = excluded.count`, [bucket, seconds, count]);

const lead = () => rpc("lead_submit", { visitor_hash: visitor, consent: contactFormConsent,
  lead: { fullName: "Pat Example", email: "pat@example.test", phone: "", topic: "buyer", homeSlug: "", preferredTimes: "", message: "Hello" } });
let code = 0;
const subscribe = () => {
  code++;
  return rpc("newsletter_subscribe", { visitor_hash: visitor, email: address, consent: marketingConsent, method: "website_form",
    confirm_hash: String(code).padStart(64, "1"), unsubscribe_hash: String(code).padStart(64, "2") });
};
const conversation = () => rpc("advisor_start", { visitor_hash: visitor, provider: "anthropic", model: "claude-opus-5-5", prompt_version: "test" });
// A new conversation each time, so the one-reply-at-a-time rule never answers first.
const reply = async () => rpc("advisor_open_turn", { conversation: await conversation(), visitor_hash: visitor, daily_budget: 5 });
const attempt = (action: string) => () => rpc("auth_attempt", { visitor_hash: visitor, account_hash: account, action });

type Limit = { bucket: string; seconds: number; most: number; key: string; call: () => Promise<unknown>; refusal: string };
const limits: Limit[] = [
  { bucket: "lead", seconds: 3600, most: 5, key: `lead:${visitor}`, call: lead, refusal: "too_many_requests" },
  { bucket: "lead-day", seconds: 86400, most: 20, key: `lead-day:${visitor}`, call: lead, refusal: "too_many_requests" },
  { bucket: "newsletter", seconds: 3600, most: 5, key: `newsletter:${visitor}`, call: subscribe, refusal: "too_many_requests" },
  // Too many emails to one address: the visitor sees the usual answer, and no email is sent.
  { bucket: "newsletter-address", seconds: 86400, most: 3, key: `newsletter-address:${md5(address)}`, call: subscribe, refusal: "quiet" },
  { bucket: "conversation", seconds: 3600, most: 5, key: `conversation:${visitor}`, call: conversation, refusal: "too_many_conversations" },
  { bucket: "minute", seconds: 60, most: 10, key: `minute:${visitor}`, call: reply, refusal: "slow_down" },
  { bucket: "day", seconds: 86400, most: 100, key: `day:${visitor}`, call: reply, refusal: "daily_limit" },
  { bucket: "auth-visitor", seconds: 900, most: 10, key: `auth-visitor:${visitor}`, call: attempt("sign_in"), refusal: "refused" },
  { bucket: "auth-account", seconds: 3600, most: 20, key: `auth-account:${account}`, call: attempt("sign_in"), refusal: "refused" },
  { bucket: "code-visitor", seconds: 900, most: 10, key: `code-visitor:${visitor}`, call: attempt("code"), refusal: "refused" },
  { bucket: "code-account", seconds: 3600, most: 20, key: `code-account:${account}`, call: attempt("code"), refusal: "refused" },
  { bucket: "reset-visitor", seconds: 3600, most: 5, key: `reset-visitor:${visitor}`, call: attempt("reset"), refusal: "refused" },
  { bucket: "reset-account", seconds: 3600, most: 3, key: `reset-account:${account}`, call: attempt("reset"), refusal: "refused" },
];

beforeEach(async () => { db = await freshDatabase(); });

test("every limit in the migrations is tested here, with the same window and number", () => {
  const dir = new URL("../../supabase/migrations/", import.meta.url);
  const found = new Set<string>();
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".sql"))) {
    for (const [, bucket, seconds, most] of readFileSync(new URL(file, dir), "utf8").matchAll(/take_allowance\('([a-z-]+):'[^,]*,\s*(\d+),\s*(\d+)\)/g)) {
      found.add(`${bucket} ${seconds} ${most}`);
    }
  }
  expect([...found].sort()).toEqual(limits.map(({ bucket, seconds, most }) => `${bucket} ${seconds} ${most}`).sort());
});

for (const { bucket, seconds, most, key, call, refusal } of limits) {
  test(`${bucket}: ${most} in ${seconds / 60} minutes, and not one more`, async () => {
    await fill(key, seconds, most - 1);
    expect(await result(call())).toBe("allowed");
    await fill(key, seconds, most);
    expect(await result(call())).toBe(refusal);
  });
}

test("counters belong to one visitor: another visitor is unaffected", async () => {
  await fill(`lead:${visitor}`, 3600, 5);
  expect(await result(lead())).toBe("too_many_requests");
  const other = rpc("lead_submit", { visitor_hash: "b".repeat(64), consent: contactFormConsent,
    lead: { fullName: "Sam Example", email: "sam@example.test", phone: "", topic: "buyer", homeSlug: "", preferredTimes: "", message: "Hello" } });
  expect(await result(other)).toBe("allowed");
});
