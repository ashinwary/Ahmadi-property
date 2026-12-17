import type { PGlite } from "@electric-sql/pglite";
import places from "../../src/data/places.json";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { as, freshDatabase, refused, visitor, visitorRpc, type Who } from "./harness";

const OWNER = "00000000-0000-4000-8000-000000000001";
const STAFF = "00000000-0000-4000-8000-000000000002";
const FORMER = "00000000-0000-4000-8000-000000000003";
const STRANGER = "00000000-0000-4000-8000-000000000004";
const owner: Who = { role: "authenticated", user: OWNER, mfa: true };
const staff: Who = { role: "authenticated", user: STAFF, mfa: true };
const staffNoMfa: Who = { role: "authenticated", user: STAFF, mfa: false };
const former: Who = { role: "authenticated", user: FORMER, mfa: true };
const stranger: Who = { role: "authenticated", user: STRANGER, mfa: true };
const server: Who = { role: "service_role" };

let db: PGlite;
const count = async (who: Who, table: string) => Number((await as<{ n: number }>(db, who, `select count(*)::int as n from ${table}`))[0]!.n);

beforeAll(async () => {
  db = await freshDatabase();
  // As the database owner, the way the dashboard's set-up would: two admins, one former admin, and one lead.
  await db.exec(`
    insert into public.admin_users (user_id, display_name, role, is_active) values
      ('${OWNER}', 'Owner', 'owner', true), ('${STAFF}', 'Staff', 'staff', true), ('${FORMER}', 'Former', 'staff', false);
    insert into public.ai_conversations (visitor_hash, provider, model, prompt_version, expires_at)
      values ('hash', 'test', 'test', 'v1', now() + interval '30 days');
    insert into public.leads (lead_type, full_name, email, source, ai_conversation_id)
      values ('buyer', 'Test Person', 'person@example.test', 'ai_assistant', 1);
    insert into public.lead_notes (lead_id, body) values (1, 'Called back');
    insert into public.site_settings (key, value, is_public) values ('brokerage_name', '[Brokerage]', true), ('internal_note', 'x', false);
  `);
});
afterAll(async () => { await db.close(); });

describe("every table is protected", () => {
  test("row security is on for every table, and server-only tables have no grants for visitors or admins", async () => {
    const open = await db.query<{ name: string }>(`select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(open.rows).toEqual([]);
    for (const table of ["saved_properties", "ai_pending_actions", "notification_outbox", "rate_limits"]) {
      for (const who of [visitor, owner]) expect(await refused(db, who, `select * from public.${table}`), table).toMatch(/permission denied/);
    }
  });
  test("there are 25 tables, as planned (rental_requirements added 2026-12-10)", async () => {
    expect((await db.query(`select 1 from pg_tables where schemaname = 'public'`)).rows).toHaveLength(25);
  });
});

describe("visitors", () => {
  test("see only listings that may be advertised, and never the private columns", async () => {
    expect(await count(visitor, "public.properties")).toBe(20);
    for (const column of ["list_price", "street_address", "postal_code", "latitude", "longitude", "*"]) {
      expect(await refused(db, visitor, `select ${column} from public.properties`), column).toMatch(/permission denied/);
    }
    expect(await as(db, visitor, `select slug from public.properties where slug in ('demo-21','demo-22','demo-23','demo-24')`)).toEqual([]);
  });
  test("cannot change anything", async () => {
    expect(await refused(db, visitor, `update public.properties set title = 'x'`)).toMatch(/permission denied/);
    expect(await refused(db, visitor, `insert into public.leads (lead_type, full_name, email, source) values ('buyer','a','a@b.test','website_form')`)).toMatch(/permission denied/);
    expect(await refused(db, visitor, `delete from public.property_features`)).toMatch(/permission denied/);
    expect(await refused(db, visitor, `insert into storage.objects (bucket_id, name) values ('property-images', 'x.jpg')`)).toMatch(/row-level security/);
  });
  test("cannot read people's information or admin records", async () => {
    for (const table of ["leads", "rental_requirements", "lead_notes", "consent_records", "newsletter_subscribers", "ai_conversations", "ai_messages", "admin_users", "audit_log", "property_consents"]) {
      expect(await refused(db, visitor, `select * from public.${table}`), table).toMatch(/permission denied/);
    }
  });
  test("see public settings only, and published content only", async () => {
    expect(await as(db, visitor, `select key from public.site_settings`)).toEqual([{ key: "brokerage_name" }]);
    await db.exec(`update public.communities set is_published = false where slug = 'brock'`);
    expect(await count(visitor, "public.communities")).toBe(places.places.length - 1);
    await db.exec(`update public.communities set is_published = true where slug = 'brock'`);
  });
  test("cannot reach the private schema's internals", async () => {
    expect(await refused(db, visitor, `select * from private.config`)).toMatch(/permission denied/);
    expect(await refused(db, visitor, `select private.has_role(array['owner'])`)).toMatch(/permission denied/);
  });
});

describe("logged in is not enough", () => {
  test("a login without an admin record sees no listings directly and no personal information", async () => {
    expect(await count(stranger, "public.properties")).toBe(0);
    expect(await count(stranger, "public.leads")).toBe(0);
    expect(await count(stranger, "public.admin_users")).toBe(0);
  });
  test("a former admin is treated like a stranger", async () => {
    expect(await count(former, "public.properties")).toBe(0);
    expect(await count(former, "public.leads")).toBe(0);
  });
  test("the public search ignores an admin's wider access", async () => {
    const asStaff = async (name: string, args: string) => (await as<{ r: { total: number } }>(db, staff, `select public.${name}(${args}) as r`))[0]!.r;
    expect((await asStaff("search_properties", `'{"status":"active"}'`)).total).toBe(17);
    expect(await asStaff("property_details", `'demo-22'`)).toBeNull();
  });
});

describe("staff and owner", () => {
  test("staff see every listing and lead, but nothing at all before the second login factor", async () => {
    expect(await count(staff, "public.properties")).toBe(24);
    // A stolen password alone reads and changes nothing, even without going through the dashboard.
    for (const table of ["public.properties", "public.property_images", "public.property_consents", "public.testimonials", "public.site_settings", "storage.objects"]) expect(await count(staffNoMfa, table), table).toBe(0);
    for (const who of [staffNoMfa, { ...owner, mfa: false } as Who]) {
      await as(db, who, `update public.properties set title = 'Changed' where slug = 'demo-1'`, [], true);
      await as(db, who, `delete from public.properties where slug = 'demo-1'`, [], true);
      expect(await refused(db, who, `insert into public.properties (slug, title, property_type, list_price, community_id) values ('x', 'x', 'detached', 1, 1)`)).toMatch(/row-level security/);
      expect(await refused(db, who, `insert into public.testimonials (client_display_name, quote) values ('A', 'B')`)).toMatch(/row-level security/);
      expect(await refused(db, who, `insert into storage.objects (bucket_id, name) values ('property-images', 'x.webp')`)).toMatch(/row-level security/);
    }
    expect((await as<{ title: string }>(db, server, `select title from public.properties where slug = 'demo-1'`))[0]!.title).not.toBe("Changed");
    expect(await count(staff, "public.leads")).toBe(1);
    expect(await count(staffNoMfa, "public.leads")).toBe(0);
  });
  test("staff can edit leads but not delete them; the owner can, and everything linked goes too", async () => {
    await as(db, staff, `delete from public.leads`, [], true);
    expect(await count(server, "public.leads")).toBe(1);
    await as(db, staff, `update public.leads set status = 'contacted'`, [], true);
    expect((await as<{ status: string }>(db, server, `select status from public.leads`))[0]!.status).toBe("contacted");
    const before = await db.query(`select 1 from public.ai_conversations`);
    expect(before.rows).toHaveLength(1);
    await as(db, owner, `delete from public.leads`, [], true);
    expect(await count(server, "public.leads")).toBe(0);
    expect(await count(server, "public.lead_notes")).toBe(0);
    expect(await count(server, "public.ai_conversations")).toBe(0);
  });
  test("only the owner manages admins and reads the audit log; staff read only their own record", async () => {
    expect(await as(db, staff, `select display_name from public.admin_users`)).toEqual([{ display_name: "Staff" }]);
    expect(await count(owner, "public.admin_users")).toBe(3);
    expect(await count(staff, "public.audit_log")).toBe(0);
    expect(await count(owner, "public.audit_log")).toBeGreaterThan(0);
    expect(await refused(db, staff, `update public.admin_users set role = 'owner' where user_id = '${STAFF}'`)).toBeNull();
    expect((await as<{ role: string }>(db, server, `select role from public.admin_users where user_id = '${STAFF}'`))[0]!.role).toBe("staff");
  });
  test("staff may read settings but only the owner changes them", async () => {
    await as(db, staff, `update public.site_settings set value = 'changed'`, [], true);
    expect(await as(db, server, `select value from public.site_settings where key = 'brokerage_name'`)).toEqual([{ value: "[Brokerage]" }]);
    await as(db, owner, `update public.site_settings set value = 'Changed' where key = 'brokerage_name'`, [], true);
    expect(await as(db, server, `select value from public.site_settings where key = 'brokerage_name'`)).toEqual([{ value: "Changed" }]);
  });
  test("the audit log records which fields changed, never their values", async () => {
    await as(db, staff, `update public.properties set title = 'Secret title text', bedrooms = 9 where slug = 'demo-2'`, [], true);
    const [entry] = await as<{ changed_fields: string[]; admin_user_id: number; record_id: string }>(db, server,
      `select changed_fields, admin_user_id, record_id from public.audit_log where table_name = 'properties' order by id desc limit 1`);
    expect(entry!.changed_fields).toEqual(["bedrooms", "title"]);
    expect(entry!.admin_user_id).toBe(2);
    expect(JSON.stringify(await as(db, server, `select * from public.audit_log`))).not.toContain("Secret title text");
  });
});

describe("safeguards on listings", () => {
  const add = (who: Who, slug: string, extra = "") => refused(db, who, `insert into public.properties
    (slug, title, property_type, list_price, community_id, status, listing_brokerage, is_published, is_verified, advertise_from, advertise_until ${extra ? ", " + extra.split("=")[0] : ""})
    values ('${slug}', 'Test home', 'detached', 500000, 1, 'active', 'Test Brokerage', false, true, now() - interval '1 day', now() + interval '30 days' ${extra ? ", " + extra.split("=")[1] : ""})`);

  test("a sale hides the listing at once, until a new consent gives new dates", async () => {
    await as(db, staff, `update public.properties set status = 'sold' where slug = 'demo-5'`, [], true);
    expect(await as(db, server, `select advertise_from, advertise_until from public.properties where slug = 'demo-5'`)).toEqual([{ advertise_from: null, advertise_until: null }]);
    expect(await visitorRpc(db)("property_details", { listing_slug: "demo-5" })).toBeNull();
  });

  test("a real listing cannot be published without brokerage, advertising dates and a cover photograph", async () => {
    expect(await add(staff, "real-1")).toBeNull();
    await as(db, staff, `insert into public.properties (slug, title, property_type, list_price, community_id, listing_brokerage, advertise_from, advertise_until)
      values ('real-2', 'Test home', 'detached', 500000, 1, 'Test Brokerage', now() - interval '1 day', now() + interval '30 days')`, [], true);
    expect(await refused(db, staff, `update public.properties set is_published = true where slug = 'real-2'`)).toMatch(/cover photograph/);
    expect(await refused(db, staff, `update public.properties set is_published = true, listing_brokerage = ' ' where slug = 'real-2'`)).toMatch(/listing brokerage/);
    expect(await refused(db, staff, `update public.properties set is_published = true, advertise_until = null where slug = 'real-2'`)).toMatch(/advertising dates/);
    await as(db, staff, `insert into public.property_images (property_id, storage_path, alt_text, width, height, is_cover)
      values ((select id from public.properties where slug = 'real-2'), 'real-2/front.jpg', 'Front of the house from the street', 1600, 1200, true)`, [], true);
    const publish = `update public.properties set is_published = true, is_verified = true, status = 'active' where slug = 'real-2'`;
    const consent = (kind: string, party: string, from: string, until: string, withdrawn = "null") => as(db, staff, `insert into public.property_consents
      (property_id, kind, party, effective_at, expires_at, document_reference, withdrawn_at)
      values ((select id from public.properties where slug = 'real-2'), '${kind}', '${party}', now() + interval '${from}', now() + interval '${until}', 'Agreement 1', ${withdrawn})`, [], true);
    expect(await refused(db, staff, publish)).toMatch(/seller's consent to advertise/);
    // None of these is the seller's current permission for the whole period.
    await consent("advertise_property", "buyer", "-9 days", "90 days");
    await consent("advertise_sold", "seller", "-9 days", "90 days");
    await consent("advertise_property", "seller", "-9 days", "5 days");
    await consent("advertise_property", "seller", "1 hour", "90 days");
    await consent("advertise_property", "seller", "-9 days", "90 days", "now()");
    expect(await refused(db, staff, publish)).toMatch(/seller's consent to advertise/);
    await consent("advertise_property", "seller", "-9 days", "90 days");
    await as(db, staff, publish, [], true);
    expect(await visitorRpc(db)("property_details", { listing_slug: "real-2" })).toMatchObject({ title: "Test home", isDemo: false, address: null, price: 500000 });
  });

  test("the address and exact position appear only with the seller's agreement", async () => {
    await db.exec(`update public.properties set street_address = '[Street]', postal_code = '[Postcode]', latitude = 43.897512, longitude = -78.865321 where slug = 'real-2'`);
    expect(await visitorRpc(db)("property_details", { listing_slug: "real-2" })).toMatchObject({ address: null });
    expect(await as(db, visitor, `select public_latitude::text as lat, public_street_address as street from public.properties where slug = 'real-2'`)).toEqual([{ lat: "43.900000", street: null }]);
    await db.exec(`update public.properties set show_exact_address = true where slug = 'real-2'`);
    expect(await visitorRpc(db)("property_details", { listing_slug: "real-2" })).toMatchObject({ address: "[Street], Pickering [Postcode]" });
    expect(await as(db, visitor, `select public_latitude::text as lat from public.properties where slug = 'real-2'`)).toEqual([{ lat: "43.897512" }]);
  });

  test("demonstration listings are refused unless the development seed allowed them", async () => {
    await db.exec(`update private.config set allow_demo = false`);
    expect(await add(staff, "demo-new", "is_demo=true")).toMatch(/Demonstration listings are not allowed/);
    expect(await refused(db, staff, `update public.properties set title = 'x' where slug = 'demo-1'`)).toMatch(/Demonstration listings are not allowed/);
    await db.exec(`update private.config set allow_demo = true`);
  });

  test("staff cannot delete listings; the owner can", async () => {
    await db.exec(`insert into public.properties (slug, title, property_type, list_price, community_id) values ('real-1', 'Test home', 'detached', 500000, 1)`);
    expect(await count(server, `public.properties where slug = 'real-1'`)).toBe(1);
    await as(db, staff, `delete from public.properties where slug = 'real-1'`, [], true);
    expect(await count(server, `public.properties where slug = 'real-1'`)).toBe(1);
    await as(db, owner, `delete from public.properties where slug = 'real-1'`, [], true);
    expect(await count(server, `public.properties where slug = 'real-1'`)).toBe(0);
  });
});

describe("safeguards on people's information", () => {
  test("a new appointment is only ever a request; confirming records who and when", async () => {
    await db.exec(`insert into public.leads (lead_type, full_name, email, source) values ('buyer', 'B', 'b@example.test', 'viewing_request')`);
    const lead = (await db.query<{ id: number }>(`select max(id) as id from public.leads`)).rows[0]!.id;
    await as(db, server, `insert into public.appointment_requests (lead_id, kind, status, confirmed_at) values (${lead}, 'viewing', 'confirmed', now())`, [], true);
    expect(await as(db, server, `select status, confirmed_at from public.appointment_requests`)).toEqual([{ status: "requested", confirmed_at: null }]);
    await as(db, staff, `update public.appointment_requests set status = 'confirmed'`, [], true);
    const [row] = await as<{ status: string; confirmed_by: number; confirmed_at: Date | null }>(db, server, `select status, confirmed_by, confirmed_at from public.appointment_requests`);
    expect([row!.status, row!.confirmed_by, row!.confirmed_at !== null]).toEqual(["confirmed", 2, true]);
  });
  test("proof of consent cannot be edited, only withdrawn once", async () => {
    const lead = (await db.query<{ id: number }>(`select max(id) as id from public.leads`)).rows[0]!.id;
    await db.exec(`insert into public.consent_records (lead_id, purpose, wording_version, wording, method) values (${lead}, 'contact_request', 'v1', 'You may reply to me.', 'website_form')`);
    expect(await refused(db, owner, `update public.consent_records set wording = 'Something else'`)).toMatch(/cannot be changed/);
    expect(await refused(db, owner, `update public.consent_records set withdrawn_at = now()`)).toBeNull();
    await db.exec(`update public.consent_records set withdrawn_at = now()`);
    expect(await refused(db, server, `update public.consent_records set withdrawn_at = now() + interval '1 day'`)).toMatch(/cannot be changed/);
  });
  test("emails are stored in lower case, and testimonials need a consent reference to be published", async () => {
    expect(await refused(db, server, `insert into public.leads (lead_type, full_name, email, source) values ('buyer', 'C', 'Mixed@Example.test', 'website_form')`)).toMatch(/check constraint/);
    expect(await refused(db, owner, `insert into public.testimonials (client_display_name, quote, is_published) values ('A', 'Great', true)`)).toMatch(/published_needs_consent/);
  });
});
