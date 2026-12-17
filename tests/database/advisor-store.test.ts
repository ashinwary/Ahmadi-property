import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, test } from "vitest";
import { AdvisorRefusal, advisorStore, type SavedMessage } from "@/features/ai/store";
import type { ActionDraft } from "@/features/ai/tools";
import { contactConsent } from "@/features/ai/wording";
import { as, freshDatabase, refused, rpcAs, visitor, type Who } from "./harness";

// Ahmadi AI's own database calls, run against the real migrations as the website's server (the secret key).

let db: PGlite;
const server: Who = { role: "service_role" };
const owner: Who = { role: "authenticated", user: "00000000-0000-4000-8000-0000000000b1", mfa: true };
const store = () => advisorStore(async (name, args) => {
  try { return await rpcAs(db, server)(name, args); } catch (error) {
    const reason = /advisor:([a-z_]+)/.exec((error as Error).message)?.[1];
    throw reason ? new AdvisorRefusal(reason) : error;
  }
});
const reason = (promise: Promise<unknown>) => promise.then(() => "allowed", (error) => (error instanceof AdvisorRefusal ? error.reason : `error: ${(error as Error).message}`));
const sql = <T = Record<string, unknown>>(text: string, params: unknown[] = []) => as<T>(db, server, text, params, true);

const visitorA = "a".repeat(64), visitorB = "b".repeat(64);
const start = (who = visitorA) => store().start(who, "anthropic", "claude-opus-5-5", "test");
const said = (text: string): SavedMessage[] => [
  { role: "user", text, payload: { role: "user", content: [{ type: "text", text }] }, tools: [], slugs: [] },
  { role: "assistant", text: "Answer", payload: { role: "assistant", content: [{ type: "text", text: "Answer" }] }, tools: [], slugs: ["demo-1"] },
];
const contact = { fullName: "Pat Example", email: "pat@example.test", phone: "", preferredContact: "email" as const, message: "Please call", preferredTimes: "Saturday" };
const leadDraft: ActionDraft = { kind: "save_lead", leadType: "buyer", summary: "Wants 3 bedrooms in Whitby", contact: {}, location: "Whitby", budgetMax: 900000,
  buyer: { propertyTypes: ["detached"], bedroomsMin: 3, preapproval: "in_progress" } };
const viewingDraft = (slug: string): ActionDraft => ({ kind: "request_viewing", listingSlug: slug, listingTitle: "Home", place: "Oshawa", contact: {} });

beforeEach(async () => { db = await freshDatabase(); });

describe("who may call the advisor's functions", () => {
  test("only the website's server: never visitors, and not even the owner", async () => {
    const id = await start();
    for (const who of [visitor, owner]) {
      expect(await refused(db, who, "select public.advisor_view($1)", [id])).toMatch(/permission denied/);
      expect(await refused(db, who, "select public.advisor_start($1, 'a', 'b', 'c')", [visitorA])).toMatch(/permission denied/);
      expect(await refused(db, who, "select public.advisor_confirm($1, $1, '{}', '{}')", [id])).toMatch(/permission denied/);
    }
    expect(await refused(db, visitor, "select * from public.ai_pending_actions")).toMatch(/permission denied/);
  });
});

describe("limits", () => {
  test("five new conversations an hour for each visitor", async () => {
    for (let n = 0; n < 5; n++) await start();
    expect(await reason(start())).toBe("too_many_conversations");
    expect(await reason(start(visitorB))).toBe("allowed");
  });

  test("one reply at a time, and the conversation is freed when it finishes", async () => {
    const id = await start();
    await store().openTurn(id, visitorA, 5);
    expect(await reason(store().openTurn(id, visitorA, 5))).toBe("busy");
    await store().finishTurn(id, said("Hi"), 10, 5, 0.01);
    expect(await reason(store().openTurn(id, visitorA, 5))).toBe("allowed");
  });

  test("40 messages per conversation, 10 a minute per visitor, and the daily budget", async () => {
    const id = await start();
    await sql("update public.ai_conversations set message_count = 40 where public_id = $1", [id]);
    expect(await reason(store().openTurn(id, visitorA, 5))).toBe("conversation_full");

    const other = await start(visitorB);
    for (let n = 0; n < 10; n++) { await store().openTurn(other, visitorB, 5); await store().finishTurn(other, [], 0, 0, 0); }
    expect(await reason(store().openTurn(other, visitorB, 5))).toBe("slow_down");

    const third = await start();
    await store().openTurn(third, visitorA, 5);
    await store().finishTurn(third, [], 100000, 1000, 4.99);
    expect(await reason(store().openTurn(third, visitorA, 5))).toBe("allowed");
    await store().finishTurn(third, [], 0, 0, 0.02);
    expect(await reason(store().openTurn(third, visitorA, 5))).toBe("budget_reached");
  });

  test("bad input is refused", async () => {
    expect(await reason(store().start("not-a-hash", "a", "b", "c"))).toBe("bad_request");
    expect(await reason(store().openTurn("00000000-0000-4000-8000-000000000000", visitorA, 5))).toBe("not_found");
  });
});

describe("saving and reading a conversation", () => {
  test("messages are kept in order exactly as given, and the visitor's view hides the provider's data", async () => {
    const id = await start();
    await store().openTurn(id, visitorA, 5);
    expect(await store().finishTurn(id, said("First"), 10, 5, 0.01)).toBe(1);
    const opened = await store().openTurn(id, visitorA, 5);
    expect(opened.history).toEqual(said("First").map(({ payload }) => payload));
    expect(opened.messageCount).toBe(1);
    await store().finishTurn(id, [], 10, 5, 0.01); // interrupted: nothing saved, nothing counted
    const view = await store().view(id);
    expect(view).toEqual({ messageCount: 1, actions: [], messages: [{ role: "user", text: "First", slugs: [] }, { role: "assistant", text: "Answer", slugs: ["demo-1"] }] });
    const [costs] = await sql<{ estimated_cost: string; input_tokens: number }>("select estimated_cost, input_tokens from public.ai_conversations where public_id = $1", [id]);
    expect(costs).toEqual({ estimated_cost: "0.0200", input_tokens: 20 });
  });

  test("deleting removes the conversation; an expired one can no longer be read", async () => {
    const id = await start();
    expect(await store().remove(id)).toBe(true);
    expect(await store().view(id)).toBeNull();
    const old = await start();
    await sql("update public.ai_conversations set expires_at = now() - interval '1 second' where public_id = $1", [old]);
    expect(await store().view(old)).toBeNull();
    expect(await rpcAs(db, server)("advisor_purge", {})).toMatchObject({ conversations: 1 });
  });
});

describe("the confirmation step", () => {
  test("a renter's callback request: rental needs, contact preference, callback flag and the AI's summary are saved", async () => {
    const id = await start();
    const draft: ActionDraft = { kind: "save_lead", leadType: "rental", summary: "Wants a 2-bedroom rental in Oshawa from March; asked for a call", contact: {},
      callback: true, location: "Oshawa", timeline: "March", rental: { propertyTypes: ["condo"], bedroomsMin: 2, monthlyBudgetMax: 2400, moveIn: "March", otherPreferences: "Parking" } };
    const action = await store().propose(id, draft);
    await store().confirm(id, action, { ...contact, phone: "905-555-0100", preferredContact: "whatsapp", message: "" }, contactConsent);
    expect(await sql("select lead_type, preferred_contact, callback_requested, ai_summary, timeline, message from public.leads")).toEqual([{
      lead_type: "rental", preferred_contact: "whatsapp", callback_requested: true, ai_summary: draft.summary, timeline: "March", message: null }]);
    expect(await sql("select property_types, bedrooms_min, monthly_budget_max, move_in, other_preferences from public.rental_requirements")).toEqual([{
      property_types: ["condo"], bedrooms_min: 2, monthly_budget_max: "2400.00", move_in: "March", other_preferences: "Parking" }]);
    const [claimed] = await rpcAs(db, server)("notifications_claim", { batch: 5 }) as { lead: { callback: boolean; leadType: string } }[];
    expect(claimed?.lead).toMatchObject({ callback: true, leadType: "rental" });
  });

  test("renters' needs are personal information: visitors and staff without a second factor cannot read them", async () => {
    expect(await refused(db, visitor, "select * from public.rental_requirements")).toMatch(/permission denied/);
    const noMfa: Who = { role: "authenticated", user: "00000000-0000-4000-8000-0000000000b1" };
    expect(await as(db, noMfa, "select * from public.rental_requirements")).toEqual([]);
    expect(await refused(db, owner, "select * from public.rental_requirements")).toBeNull();
  });

  test("a draft is not a lead; only the visitor's confirmation saves one, with consent and a notification", async () => {
    const id = await start();
    const action = await store().propose(id, leadDraft);
    expect(await sql("select * from public.leads")).toEqual([]);
    expect((await store().view(id))?.actions).toEqual([{ id: action, kind: "save_lead", draft: leadDraft }]);

    expect(await store().confirm(id, action, contact, contactConsent)).toMatch(/^[0-9a-f-]{36}$/);
    const [lead] = await sql<Record<string, unknown>>("select lead_type, full_name, email, source, preferred_location, budget_max, message, ai_conversation_id is not null as linked from public.leads");
    expect(lead).toEqual({ lead_type: "buyer", full_name: "Pat Example", email: "pat@example.test", source: "ai_assistant", preferred_location: "Whitby", budget_max: "900000.00", message: "Please call", linked: true });
    expect(await sql("select property_types, bedrooms_min, preapproval_status from public.buyer_requirements")).toEqual([{ property_types: ["detached"], bedrooms_min: 3, preapproval_status: "in_progress" }]);
    expect(await sql("select purpose, wording_version, wording, method from public.consent_records")).toEqual([{ purpose: "contact_request", wording_version: contactConsent.version, wording: contactConsent.wording, method: "ai_chat_confirmation" }]);
    expect(await sql("select kind, status from public.notification_outbox")).toEqual([{ kind: "new_lead", status: "pending" }]);
    const [kept] = await sql<{ months: boolean }>("select expires_at > now() + interval '11 months' as months from public.ai_conversations where public_id = $1", [id]);
    expect(kept?.months).toBe(true);

    expect(await reason(store().confirm(id, action, contact, contactConsent))).toBe("action_unavailable"); // once only
  });

  test("a draft belongs to one conversation, expires after 30 minutes and is replaced by a newer one", async () => {
    const mine = await start(), theirs = await start(visitorB);
    const action = await store().propose(mine, leadDraft);
    expect(await reason(store().confirm(theirs, action, contact, contactConsent))).toBe("action_unavailable");

    const newer = await store().propose(mine, { ...leadDraft, summary: "Changed" });
    expect(await reason(store().confirm(mine, action, contact, contactConsent))).toBe("action_unavailable");
    await sql("update public.ai_pending_actions set expires_at = now() - interval '1 second' where public_id = $1", [newer]);
    expect(await store().confirm(mine, newer, contact, contactConsent)).toBeNull();
    expect(await sql("select status from public.ai_pending_actions where public_id = $1", [newer])).toEqual([{ status: "expired" }]);
    expect(await sql("select * from public.leads")).toEqual([]);
  });

  test("a viewing request becomes a request, never a confirmed appointment, and only for a home for sale", async () => {
    const id = await start();
    const sold = await store().propose(id, viewingDraft("demo-19"));
    expect(await reason(store().confirm(id, sold, contact, contactConsent))).toBe("listing_unavailable");
    const forSale = await store().propose(id, viewingDraft("demo-1"));
    await store().confirm(id, forSale, contact, contactConsent);
    expect(await sql("select l.source, l.lead_type, a.kind, a.status, a.preferred_times, p.slug from public.appointment_requests a join public.leads l on l.id = a.lead_id join public.properties p on p.id = a.property_id"))
      .toEqual([{ source: "viewing_request", lead_type: "buyer", kind: "viewing", status: "requested", preferred_times: "Saturday", slug: "demo-1" }]);
  });

  test("table rules check the visitor's details again, and a refused save leaves nothing behind", async () => {
    const id = await start();
    const action = await store().propose(id, leadDraft);
    expect(await reason(store().confirm(id, action, { ...contact, email: "Not-Lower@Example.test" }, contactConsent))).toMatch(/^error:/);
    expect(await sql("select * from public.leads")).toEqual([]);
    expect(await sql("select status from public.ai_pending_actions")).toEqual([{ status: "awaiting_visitor" }]);
  });

  test("deleting the conversation keeps the lead the visitor already sent", async () => {
    const id = await start();
    await store().confirm(id, await store().propose(id, leadDraft), contact, contactConsent);
    await store().remove(id);
    expect(await sql("select full_name, ai_conversation_id from public.leads")).toEqual([{ full_name: "Pat Example", ai_conversation_id: null }]);
  });
});
