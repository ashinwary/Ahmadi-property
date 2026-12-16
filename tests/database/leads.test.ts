import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, test } from "vitest";
import { contactFormConsent, marketingConsent } from "@/features/leads/wording";
import { as, freshDatabase, refused, rpcAs, visitor, type Who } from "./harness";

// Lead capture, the newsletter's double opt-in and the alert queue, run against the real migrations as the website's
// server (the secret key).

let db: PGlite;
const server: Who = { role: "service_role" };
const owner: Who = { role: "authenticated", user: "00000000-0000-4000-8000-0000000000b1", mfa: true };
const rpc = (name: string, args: Record<string, unknown>) => rpcAs(db, server)(name, args);
const outcome = (promise: Promise<unknown>) => promise.then((value) => value, (error: Error) => /advisor:([a-z_]+)/.exec(error.message)?.[1] ?? `error: ${error.message}`);
const sql = <T = Record<string, unknown>>(text: string, params: unknown[] = []) => as<T>(db, server, text, params, true);

const visitorA = "a".repeat(64), visitorB = "b".repeat(64);
const lead = (more: Record<string, string> = {}) => ({ fullName: "Pat Example", email: "pat@example.test", phone: "", topic: "buyer", homeSlug: "", preferredTimes: "", message: "Looking in Whitby", ...more });
const submit = (more: Record<string, string> = {}, who = visitorA) => rpc("lead_submit", { visitor_hash: who, lead: lead(more), consent: contactFormConsent });
const hash = (letter: string) => letter.repeat(64);
const subscribe = (email = "reader@example.test", codes = ["c", "d"], who = visitorA) =>
  rpc("newsletter_subscribe", { visitor_hash: who, email, consent: marketingConsent, method: "website_form", confirm_hash: hash(codes[0]!), unsubscribe_hash: hash(codes[1]!) });

beforeEach(async () => { db = await freshDatabase(); });

describe("who may call these functions", () => {
  test("only the website's server: never visitors, and not even the owner", async () => {
    for (const who of [visitor, owner]) {
      expect(await refused(db, who, "select public.lead_submit($1, '{}', '{}')", [visitorA])).toMatch(/permission denied/);
      expect(await refused(db, who, "select public.newsletter_confirm($1)", [hash("c")])).toMatch(/permission denied/);
      expect(await refused(db, who, "select public.newsletter_unsubscribe($1)", [hash("d")])).toMatch(/permission denied/);
      expect(await refused(db, who, "select public.notifications_claim(5)")).toMatch(/permission denied/);
    }
  });
});

describe("the contact form", () => {
  test("saves the lead, its consent wording and the agent's alert together", async () => {
    const id = await submit();
    const [saved] = await sql("select lead_type, full_name, email, phone, source, property_id from public.leads where id = $1", [id]);
    expect(saved).toEqual({ lead_type: "buyer", full_name: "Pat Example", email: "pat@example.test", phone: null, source: "website_form", property_id: null });
    expect(await sql("select purpose, wording, wording_version, method from public.consent_records where lead_id = $1", [id]))
      .toEqual([{ purpose: "contact_request", wording: contactFormConsent.wording, wording_version: contactFormConsent.version, method: "website_form" }]);
    expect(await sql("select kind, reference_id::int as reference, status from public.notification_outbox")).toEqual([{ kind: "new_lead", reference: Number(id), status: "pending" }]);
    // A lead is never added to the newsletter.
    expect(await sql("select count(*)::int as n from public.newsletter_subscribers")).toEqual([{ n: 0 }]);
  });

  test("a viewing request needs a home that is on the market, and records the preferred times", async () => {
    const id = await submit({ topic: "viewing", homeSlug: "demo-2", preferredTimes: "Saturday morning", message: "" });
    expect(await sql("select l.source, l.lead_type, a.kind, a.preferred_times, p.slug from public.leads l join public.appointment_requests a on a.lead_id = l.id join public.properties p on p.id = a.property_id where l.id = $1", [id]))
      .toEqual([{ source: "viewing_request", lead_type: "buyer", kind: "viewing", preferred_times: "Saturday morning", slug: "demo-2" }]);
    for (const slug of ["demo-22", "demo-19", "no-such-home"]) expect(await outcome(submit({ topic: "viewing", homeSlug: slug }, visitorB))).toBe("listing_unavailable");
    expect(await outcome(submit({ topic: "viewing", homeSlug: "" }, visitorB))).toBe("bad_request");
  });

  test("a failed check saves nothing at all", async () => {
    expect(await outcome(submit({ fullName: "" }))).toMatch(/error: .*check/);
    expect(await sql("select (select count(*) from public.leads)::int as leads, (select count(*) from public.consent_records)::int as consents, (select count(*) from public.notification_outbox)::int as alerts"))
      .toEqual([{ leads: 0, consents: 0, alerts: 0 }]);
  });

  test("five messages an hour from one connection; others are unaffected", async () => {
    for (let i = 0; i < 5; i++) await submit();
    expect(await outcome(submit())).toBe("too_many_requests");
    expect(typeof (await submit({}, visitorB))).not.toBe("string");
  });
});

describe("the newsletter", () => {
  test("sign-up is pending until confirmed, and records the consent wording", async () => {
    expect(await subscribe()).toBe("confirm");
    expect(await sql("select status, confirmed_at from public.newsletter_subscribers")).toEqual([{ status: "pending", confirmed_at: null }]);
    expect(await sql("select purpose, wording, method from public.consent_records")).toEqual([{ purpose: "marketing_email", wording: marketingConsent.wording, method: "website_form" }]);
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("x") })).toBe(false);
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("c") })).toBe(true);
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("c") })).toBe(true); // opening it twice is fine
    expect((await sql("select status from public.newsletter_subscribers"))[0]).toEqual({ status: "confirmed" });
  });

  test("a confirmed address gets no further email, and the answer reveals nothing", async () => {
    await subscribe();
    await rpc("newsletter_confirm", { confirm_hash: hash("c") });
    expect(await subscribe("reader@example.test", ["e", "f"], visitorB)).toBe("quiet");
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("e") })).toBe(false);
  });

  test("a confirmation link stops working after 7 days, and a new sign-up replaces it", async () => {
    await subscribe();
    await sql("update public.newsletter_subscribers set confirm_sent_at = now() - interval '8 days'");
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("c") })).toBe(false);
    expect(await subscribe("reader@example.test", ["e", "f"])).toBe("confirm");
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("c") })).toBe(false);
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("e") })).toBe(true);
  });

  test("unsubscribing is immediate, withdraws the consent and cannot be undone by the old link", async () => {
    await subscribe();
    await rpc("newsletter_confirm", { confirm_hash: hash("c") });
    expect(await rpc("newsletter_unsubscribe", { unsubscribe_hash: hash("d") })).toBe(true);
    expect(await sql("select status, (unsubscribed_at is not null) as dated from public.newsletter_subscribers")).toEqual([{ status: "unsubscribed", dated: true }]);
    expect(await sql("select (withdrawn_at is not null) as withdrawn from public.consent_records")).toEqual([{ withdrawn: true }]);
    expect(await rpc("newsletter_confirm", { confirm_hash: hash("c") })).toBe(false);
    expect(await rpc("newsletter_unsubscribe", { unsubscribe_hash: hash("d") })).toBe(true); // again: still fine
    expect(await rpc("newsletter_unsubscribe", { unsubscribe_hash: hash("z") })).toBe(false);
    // Signing up again later starts a fresh double opt-in.
    expect(await subscribe("reader@example.test", ["e", "f"])).toBe("confirm");
    expect((await sql("select status from public.newsletter_subscribers"))[0]).toEqual({ status: "pending" });
  });

  test("at most 3 confirmation emails a day to one address, and 5 sign-ups an hour from one connection", async () => {
    const answers = [];
    for (const [i, who] of ["1", "2", "3", "4"].entries()) answers.push(await subscribe("same@example.test", [`${i}`, `${i + 5}`], who.repeat(64)));
    expect(answers).toEqual(["confirm", "confirm", "confirm", "quiet"]);
    for (let i = 0; i < 5; i++) await subscribe(`p${i}@example.test`, ["a", "b"], visitorB);
    expect(await outcome(subscribe("p9@example.test", ["a", "b"], visitorB))).toBe("too_many_requests");
  });

  test("refuses link codes that are not hashes", async () => {
    expect(await outcome(rpc("newsletter_subscribe", { visitor_hash: visitorA, email: "r@example.test", consent: marketingConsent, method: "website_form", confirm_hash: "short", unsubscribe_hash: hash("d") }))).toBe("bad_request");
  });
});

describe("the alert queue", () => {
  test("hands each alert to one sender, retries with longer waits, then gives up", async () => {
    const id = await submit({ topic: "viewing", homeSlug: "demo-2", message: "" });
    const [alert] = await rpc("notifications_claim", { batch: 5 }) as Array<Record<string, unknown>>;
    expect(alert).toMatchObject({ kind: "new_lead", attempts: 1, lead: { id: Number(id), fullName: "Pat Example", leadType: "buyer", source: "viewing_request", viewing: true } });
    expect(alert!.lead).not.toHaveProperty("email"); // contact details stay in the dashboard
    expect(await rpc("notifications_claim", { batch: 5 })).toEqual([]); // held for the first sender

    await rpc("notification_result", { notification: alert!.id, sent: false, failure: "status 503" });
    const [waiting] = await sql<{ status: string; minutes: number; last_error: string }>("select status, round(extract(epoch from next_attempt_at - now()) / 60)::int as minutes, last_error from public.notification_outbox");
    expect(waiting).toEqual({ status: "pending", minutes: 1, last_error: "status 503" });

    for (let attempt = 2; attempt <= 5; attempt++) {
      await sql("update public.notification_outbox set next_attempt_at = now()");
      const [again] = await rpc("notifications_claim", { batch: 5 }) as Array<{ id: number; attempts: number }>;
      expect(again!.attempts).toBe(attempt);
      await rpc("notification_result", { notification: again!.id, sent: false, failure: "no answer" });
    }
    expect(await sql("select status from public.notification_outbox")).toEqual([{ status: "failed" }]);
  });

  test("a sent alert is not sent again", async () => {
    await submit();
    const [alert] = await rpc("notifications_claim", { batch: 5 }) as Array<{ id: number }>;
    await rpc("notification_result", { notification: alert!.id, sent: true, failure: null });
    await sql("update public.notification_outbox set next_attempt_at = now() - interval '1 hour'");
    expect(await rpc("notifications_claim", { batch: 5 })).toEqual([]);
    expect(await sql("select status, last_error from public.notification_outbox")).toEqual([{ status: "sent", last_error: null }]);
  });
});
