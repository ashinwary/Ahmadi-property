import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, test } from "vitest";
import { contactFormConsent } from "@/features/leads/wording";
import { as, freshDatabase, refused, rpcAs, visitor, type Who } from "./harness";

// Consultation requests and the daily retention clean-up, run against the real migrations as the website's server.

let db: PGlite;
const server: Who = { role: "service_role" };
const owner: Who = { role: "authenticated", user: "00000000-0000-4000-8000-0000000000b1", mfa: true };
const rpc = (name: string, args: Record<string, unknown> = {}) => rpcAs(db, server)(name, args);
const sql = <T = Record<string, unknown>>(text: string, params: unknown[] = []) => as<T>(db, server, text, params, true);
const outcome = (promise: Promise<unknown>) => promise.then((value) => value, (error: Error) => /advisor:([a-z_]+)/.exec(error.message)?.[1] ?? `error: ${error.message}`);
const consult = (about: string, who = "c".repeat(64)) => rpc("lead_submit", {
  visitor_hash: who, consent: contactFormConsent,
  lead: { fullName: "Casey Example", email: "casey@example.test", phone: "", topic: "consultation", about, homeSlug: "", preferredTimes: "Weekday evenings", message: "" },
});

beforeEach(async () => { db = await freshDatabase(); });

describe("consultation requests", () => {
  test("a selling consultation is a valuation request; the others are consultations; all are only requests", async () => {
    const expected: Record<string, [string, string, string]> = {
      selling: ["seller", "valuation_request", "valuation_consultation"], buying: ["buyer", "consultation", "consultation"],
      renting: ["rental", "consultation", "consultation"], unsure: ["general", "consultation", "consultation"],
    };
    for (const [about, [type, source, kind]] of Object.entries(expected)) {
      const id = await consult(about);
      expect(await sql("select l.lead_type, l.source, a.kind, a.status, a.preferred_times from public.leads l join public.appointment_requests a on a.lead_id = l.id where l.id = $1", [id]))
        .toEqual([{ lead_type: type, source, kind, status: "requested", preferred_times: "Weekday evenings" }]);
    }
    expect(await outcome(consult("anything"))).toBe("bad_request");
  });

  test("the agent's alert names the kind of appointment", async () => {
    await consult("selling");
    const [alert] = await rpc("notifications_claim", { batch: 5 }) as Array<{ lead: { appointment: string; viewing: boolean } }>;
    expect(alert!.lead).toMatchObject({ appointment: "valuation_consultation", viewing: false });
  });
});

describe("the retention clean-up", () => {
  test("only the website's server may run it", async () => {
    for (const who of [visitor, owner]) expect(await refused(db, who, "select public.retention_purge()")).toMatch(/permission denied/);
  });

  test("deletes what has passed its period and keeps everything else", async () => {
    const old = await consult("buying"), recent = await consult("selling");
    await sql("update public.leads set last_activity_at = now() - interval '25 months' where id = $1", [old]);
    await sql("update public.leads set last_activity_at = now() - interval '23 months' where id = $1", [recent]);
    await sql(`insert into public.newsletter_subscribers (email, status, confirm_sent_at) values
      ('stale@example.test', 'pending', now() - interval '31 days'), ('fresh@example.test', 'pending', now() - interval '2 days'),
      ('reader@example.test', 'confirmed', now() - interval '400 days'), ('gone@example.test', 'unsubscribed', now() - interval '400 days')`);
    await sql("update public.notification_outbox set status = 'sent', created_at = now() - interval '31 days' where reference_id = $1", [recent]);
    await sql("insert into public.audit_log (action, table_name, created_at) values ('update', 'leads', now() - interval '25 months'), ('update', 'leads', now() - interval '1 month')");
    await sql("insert into public.rate_limits (bucket_key, window_start, count) values ('old', now() - interval '3 days', 1), ('new', now(), 1)");

    const counts = await rpc("retention_purge");
    expect(counts).toMatchObject({ leads: 1, unconfirmedSubscribers: 1, alerts: 1, auditEntries: 1 });
    expect(await sql("select id::int from public.leads")).toEqual([{ id: Number(recent) }]);
    expect(await sql("select count(*)::int as n from public.consent_records where lead_id = $1", [old])).toEqual([{ n: 0 }]);
    expect(await sql("select count(*)::int as n from public.appointment_requests where lead_id = $1", [old])).toEqual([{ n: 0 }]);
    // Confirmed and unsubscribed addresses stay: the unsubscribed one is the do-not-contact record.
    expect((await sql<{ email: string }>("select email from public.newsletter_subscribers order by email")).map((row) => row.email))
      .toEqual(["fresh@example.test", "gone@example.test", "reader@example.test"]);
    expect(await sql("select count(*)::int as n from public.audit_log where created_at < now() - interval '24 months'")).toEqual([{ n: 0 }]);
    expect(await sql("select count(*)::int as n from public.audit_log where created_at < now() - interval '20 days' and created_at > now() - interval '40 days'")).toEqual([{ n: 1 }]);
    expect(await sql("select bucket_key from public.rate_limits where bucket_key in ('old', 'new')")).toEqual([{ bucket_key: "new" }]);
    // Running it again finds nothing more.
    expect(await rpc("retention_purge")).toMatchObject({ leads: 0, unconfirmedSubscribers: 0, alerts: 0, auditEntries: 0 });
  });
});

describe("dashboard sign-in attempts", () => {
  const attempt = (visitorHash: string, account: string, action: string) => rpc("auth_attempt", { visitor_hash: visitorHash, account_hash: account, action });
  const v = (n: number) => String(n).padStart(64, "0"), owner = "e".repeat(64);

  test("only the website's server may count them", async () => {
    for (const who of [visitor, { role: "authenticated", user: "00000000-0000-4000-8000-0000000000b1", mfa: true } as Who]) expect(await refused(db, who, "select public.auth_attempt($1, $1, 'sign_in')", [v(1)])).toMatch(/permission denied/);
  });

  test("10 sign-in attempts per visitor in 15 minutes, and 20 per login in an hour across visitors", async () => {
    const answers = [];
    for (let i = 0; i < 11; i++) answers.push(await attempt(v(1), owner, "sign_in"));
    expect(answers.filter(Boolean)).toHaveLength(10);
    expect(answers.at(-1)).toBe(false);
    expect(await attempt(v(2), "d".repeat(64), "sign_in")).toBe(true); // another visitor, another login: unaffected
    for (let i = 3; i < 13; i++) await attempt(v(i), owner, "sign_in"); // spread across visitors: 20 in all on this login
    expect(await attempt(v(99), owner, "sign_in")).toBe(false);
  });

  test("codes and reset requests have their own limits; unknown actions are refused", async () => {
    for (let i = 0; i < 3; i++) expect(await attempt(v(i), owner, "reset")).toBe(true);
    expect(await attempt(v(9), owner, "reset")).toBe(false);
    expect(await attempt(v(1), owner, "code")).toBe(true);
    expect(await outcome(attempt(v(1), owner, "other"))).toBe("bad_request");
    expect(await outcome(attempt("not-a-hash", owner, "code"))).toBe("bad_request");
  });
});
