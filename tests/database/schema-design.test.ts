import type { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { adminMessage } from "@/features/admin/errors";
import { as, freshDatabase, refused, visitor, type Who } from "./harness";

// The owner's database design (2026-12-12): every requested table can be read under its requested name, by the right people.
const OWNER = "00000000-0000-4000-8000-0000000000b1";
const STAFF = "00000000-0000-4000-8000-0000000000b2";
const STRANGER = "00000000-0000-4000-8000-0000000000b3";
const owner: Who = { role: "authenticated", user: OWNER, mfa: true };
const staff: Who = { role: "authenticated", user: STAFF, mfa: true };
const staffPasswordOnly: Who = { role: "authenticated", user: STAFF, mfa: false };
const stranger: Who = { role: "authenticated", user: STRANGER, mfa: true };

const design: Record<string, string[]> = {
  profiles: ["user_id", "full_name", "email", "role", "created_at", "updated_at"],
  properties: ["id", "title", "description", "property_type", "listing_type", "list_price", "street_address", "community_id", "postal_code", "bedrooms",
    "bathrooms", "parking_spaces", "square_feet", "lot_size", "status", "is_featured", "listing_reference", "created_at", "updated_at"],
  communities: ["name", "province"],
  property_features: ["property_id", "label"],
  property_images: ["id", "property_id", "storage_path", "position", "is_cover", "created_at", "updated_at"],
  leads: ["id", "full_name", "email", "phone", "lead_type", "preferred_location", "budget_min", "budget_max", "timeline", "source", "status", "created_at", "updated_at"],
  viewing_requests: ["id", "property_id", "lead_id", "preferred_date", "preferred_time", "additional_message", "status", "created_at", "updated_at"],
  contact_messages: ["id", "name", "email", "phone", "message", "consent", "submitted_at"],
  chatbot_conversations: ["id", "session_identifier", "lead_id", "summary", "created_at"],
  chatbot_messages: ["id", "conversation_id", "sender", "content", "created_at"],
  activity_logs: ["user_id", "action", "record_type", "record_id", "created_at"],
};
const names = ["profiles", "viewing_requests", "contact_messages", "chatbot_conversations", "chatbot_messages", "activity_logs"];

let db: PGlite;
const add = (fields: Record<string, string>) => db.exec(`insert into public.properties (slug, title, property_type, list_price, community_id, ${Object.keys(fields).join(", ")})
  values ('test-' || gen_random_uuid(), 'Test', 'condo', 2500, 1, ${Object.values(fields).join(", ")})`);

beforeAll(async () => {
  db = await freshDatabase();
  await db.exec(`
    insert into auth.users values ('${OWNER}', 'owner@example.test'), ('${STAFF}', 'staff@example.test'), ('${STRANGER}', 'stranger@example.test');
    insert into public.admin_users (user_id, display_name, role) values ('${OWNER}', 'Owner', 'owner'), ('${STAFF}', 'Staff', 'staff');
    insert into public.ai_conversations (visitor_hash, provider, model, prompt_version, expires_at) values
      ('linked', 'test', 'test', 'v1', now() + interval '30 days'), ('unlinked', 'test', 'test', 'v1', now() + interval '30 days');
    insert into public.ai_messages (conversation_id, sequence, role, display_text, provider_payload) values
      (1, 1, 'user', 'Hello', '{}'), (2, 1, 'user', 'Private', '{}');
    insert into public.leads (lead_type, full_name, email, message, source, ai_conversation_id, ai_summary) values
      ('general', 'Form Person', 'form@example.test', 'A question', 'website_form', null, null),
      ('buyer', 'Viewing Person', 'viewing@example.test', 'Is there parking?', 'viewing_request', 1, 'Wants a condo');
    insert into public.consent_records (lead_id, purpose, wording_version, wording, method) values (1, 'contact_request', 'v1', 'You may reply', 'website_form');
    insert into public.appointment_requests (lead_id, property_id, kind, preferred_date, preferred_time) values (2, 1, 'viewing', '2027-01-15', '14:30'), (2, null, 'consultation', null, null);
  `);
});
afterAll(async () => { await db.close(); });

describe("the requested design", () => {
  test("every requested table and column exists", async () => {
    const { rows } = await db.query<{ t: string; c: string }>("select table_name as t, column_name as c from information_schema.columns where table_schema = 'public'");
    const missing = Object.entries(design).flatMap(([table, columns]) => columns.filter((column) => !rows.some((row) => row.t === table && row.c === column)).map((column) => `${table}.${column}`));
    expect(missing).toEqual([]);
  });

  test("every foreign key is indexed", async () => {
    const { rows } = await db.query(`select k.conrelid::regclass::text as name, k.conkey from pg_constraint k
      where k.contype = 'f' and k.connamespace = 'public'::regnamespace
        and not exists (select 1 from pg_index i where i.indrelid = k.conrelid and i.indkey[0] = k.conkey[1])`);
    expect(rows).toEqual([]);
  });

  test("no migration removes a table or column, or empties a table", () => {
    const folder = new URL("../../supabase/migrations/", import.meta.url);
    for (const file of readdirSync(folder)) expect(readFileSync(new URL(file, folder), "utf8"), file).not.toMatch(/\b(drop\s+(table|column|schema)|truncate)\b/i);
  });
});

describe("who can read the requested tables", () => {
  test("visitors and the public key are refused every one; nobody can write through them", async () => {
    for (const name of names) {
      expect(await refused(db, visitor, `select * from public.${name}`), name).toMatch(/permission denied/);
      for (const change of [`delete from public.${name}`, `insert into public.${name} default values`]) expect(await refused(db, owner, change), change).toMatch(/permission denied|cannot/);
    }
  });

  test("a login that is not an admin, and an admin with only a password, see no records", async () => {
    for (const name of names) expect(await as(db, stranger, `select * from public.${name}`), name).toEqual([]);
    for (const name of names.filter((name) => name !== "profiles")) expect(await as(db, staffPasswordOnly, `select * from public.${name}`), name).toEqual([]);
    expect(await as(db, staffPasswordOnly, "select full_name, email from public.profiles")).toEqual([{ full_name: "Staff", email: null }]);
  });

  test("profiles: the owner sees every admin; staff see only themselves", async () => {
    expect(await as(db, owner, "select email, role from public.profiles order by email")).toEqual([{ email: "owner@example.test", role: "owner" }, { email: "staff@example.test", role: "staff" }]);
    expect(await as(db, staff, "select email from public.profiles")).toEqual([{ email: "staff@example.test" }]);
    expect(await as(db, staff, "select private.login_email($1) as email", [STRANGER])).toEqual([{ email: null }]);
  });

  test("leads, viewings and messages: each shows only its own kind", async () => {
    expect(await as(db, staff, "select name, message, consent from public.contact_messages")).toEqual([{ name: "Form Person", message: "A question", consent: true }]);
    expect(await as(db, staff, "select lead_id::int, preferred_date::text, preferred_time::text, additional_message, status from public.viewing_requests"))
      .toEqual([{ lead_id: 2, preferred_date: "2027-01-15", preferred_time: "14:30:00", additional_message: "Is there parking?", status: "requested" }]);
  });

  test("conversations: staff see only those linked to a lead; only the owner sees the activity log", async () => {
    expect(await as(db, staff, "select lead_id::int, summary from public.chatbot_conversations")).toEqual([{ lead_id: 2, summary: "Wants a condo" }]);
    expect(await as(db, staff, "select sender, content from public.chatbot_messages")).toEqual([{ sender: "user", content: "Hello" }]);
    expect(await as(db, staff, "select * from public.activity_logs")).toEqual([]);
    expect((await as(db, owner, "select * from public.activity_logs")).length).toBeGreaterThan(0);
  });
});

describe("new rules", () => {
  test("a rental can be prepared, but not published or sold, until the website can show rentals", async () => {
    await add({ listing_type: "'rent'" });
    await expect(add({ listing_type: "'rent'", is_published: "true", is_demo: "true" })).rejects.toThrow(/rentals_not_shown_yet/);
    await expect(add({ listing_type: "'rent'", status: "'sold'" })).rejects.toThrow(/rentals_are_not_sold/);
    await expect(add({ listing_type: "'swap'" })).rejects.toThrow(/listing_type/);
    expect((await db.query("select distinct listing_type from public.properties where is_published")).rows).toEqual([{ listing_type: "sale" }]);
  });

  test("the same MLS number cannot be entered twice, whatever the capitals or spaces; listings without one are unaffected", async () => {
    await add({ listing_reference: "'E1234567'" });
    const error = await add({ listing_reference: "' e1234567 '" }).then(() => null, (reason) => reason as { code: string; message: string });
    expect(error?.message).toContain("listing_reference_once");
    expect(adminMessage(error!)).toContain("already has that listing number");
    await add({ listing_reference: "null" });
    await add({ listing_reference: "null" });
  });

  test("a viewing time needs a date", async () => {
    await expect(db.exec("insert into public.appointment_requests (lead_id, kind, preferred_time) values (2, 'viewing', '10:00')")).rejects.toThrow(/preferred_time_needs_a_date/);
  });

  test("updated_at moves when a lead changes, and the activity log does not list it as a change", async () => {
    await db.exec(`alter table public.leads disable trigger set_updated_at; update public.leads set updated_at = '2020-01-01' where id = 1;
      alter table public.leads enable trigger set_updated_at`);
    const [row] = (await db.query<{ recent: boolean }>("update public.leads set status = 'contacted' where id = 1 returning updated_at > now() - interval '1 minute' as recent")).rows;
    expect(row?.recent).toBe(true);
    expect((await db.query("select changed_fields from public.audit_log where table_name = 'leads' and action = 'update' order by id desc limit 1")).rows).toEqual([{ changed_fields: ["status"] }]);
  });
});
