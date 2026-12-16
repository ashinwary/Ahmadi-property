import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { AdminError, adminMessage } from "@/features/admin/errors";
import { parseListing } from "@/features/admin/forms";
import { adminStore } from "@/features/admin/store";
import { databaseRepository } from "@/features/properties/database-repository";
import { as, freshDatabase, rpcAs, visitor, visitorRpc, type Who } from "./harness";

// The dashboard's own code, run against the real database rules as each kind of person.
const OWNER = "00000000-0000-4000-8000-0000000000a1";
const STAFF = "00000000-0000-4000-8000-0000000000a2";
const STRANGER = "00000000-0000-4000-8000-0000000000a3";
const owner: Who = { role: "authenticated", user: OWNER, mfa: true };
const staff: Who = { role: "authenticated", user: STAFF, mfa: true };
const staffNoMfa: Who = { role: "authenticated", user: STAFF, mfa: false };

let db: PGlite;
const storeAs = (who: Who) => adminStore(async (name, args) => {
  try { return await rpcAs(db, who)(name, args); } catch (error) { throw new AdminError(adminMessage(error as { code?: string; message?: string })); }
});
const count = async (where: string) => (await db.query<{ n: number }>(`select count(*)::int as n from public.properties where ${where}`)).rows[0]!.n;
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const listingForm = (extra: Record<string, string> = {}) => form({
  title: "Bright bungalow near the lake", slug: "", description: "Three bedrooms on one floor.", type: "detached",
  listPrice: "$749,900", communityId: "1", streetAddress: "[Street]", postalCode: "l1h7k4", latitude: "43.897123",
  longitude: "-78.865432", bedrooms: "3", bedroomsExtra: "", bathrooms: "2", squareFeet: "1450", lotSize: "50 × 110 ft",
  parkingSpaces: "2", status: "active", listingReference: "", listingBrokerage: "Test Brokerage Inc.",
  advertiseFrom: "2026-01-01", advertiseUntil: "2099-12-31", features: "Finished basement\n\nGas fireplace\n", ...extra,
});
const parsed = (values: FormData) => {
  const result = parseListing(values);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.value;
};

beforeAll(async () => {
  db = await freshDatabase();
  await db.exec(`insert into public.admin_users (user_id, display_name, role) values ('${OWNER}', 'Owner Person', 'owner'), ('${STAFF}', 'Staff Person', 'staff')`);
});
afterAll(async () => { await db.close(); });

describe("who is signed in", () => {
  test("an active admin is recognised; anyone else is not", async () => {
    expect(await storeAs(owner).me()).toEqual({ id: 1, displayName: "Owner Person", role: "owner" });
    expect(await storeAs(staffNoMfa).me()).toEqual({ id: 2, displayName: "Staff Person", role: "staff" });
    expect(await storeAs({ role: "authenticated", user: STRANGER, mfa: true }).me()).toBeNull();
  });
  test("visitors cannot call any dashboard function", async () => {
    await expect(rpcAs(db, visitor)("admin_overview", {})).rejects.toThrow(/permission denied/);
    await expect(rpcAs(db, visitor)("admin_leads", { criteria: {} })).rejects.toThrow(/permission denied/);
  });
  test("the overview counts the demonstration listings", async () => {
    expect(await storeAs(staff).overview()).toMatchObject({ newLeads: 0, publicListings: 20, requestedAppointments: 0 });
  });
});

describe("listings", () => {
  let id: number;

  test("a new listing is saved exactly as entered, with its features in order", async () => {
    id = await storeAs(staff).saveListing(null, parsed(listingForm()));
    const listing = await storeAs(staff).listing(id);
    expect(listing).toMatchObject({
      slug: "bright-bungalow-near-the-lake", listPrice: 749900, postalCode: "L1H 7K4", latitude: 43.897123,
      bathrooms: 2, features: ["Finished basement", "Gas fireplace"], isPublished: false, isPublic: false, images: [], consents: [],
      advertiseFrom: "2026-01-01T05:00:00+00:00", advertiseUntil: "2100-01-01T05:00:00+00:00",
    });
    await storeAs(staff).saveListing(id, parsed(listingForm({ features: "Gas fireplace\nNew roof (2025)" })));
    expect((await storeAs(staff).listing(id))?.features).toEqual(["Gas fireplace", "New roof (2025)"]);
  });

  test("problems come back as plain instructions", async () => {
    await expect(storeAs(staff).saveListing(null, parsed(listingForm()))).rejects.toThrow("Another listing already uses that web address. Choose a different one.");
    await expect(storeAs(staff).saveListing(id, parsed(listingForm({ isPublished: "on", isVerified: "on" }))))
      .rejects.toThrow("A listing needs a cover photograph before it is published.");
    await expect(storeAs(staff).saveListing(9999, parsed(listingForm({ slug: "x" })))).rejects.toThrow("This listing was not found.");
    expect(await storeAs({ role: "authenticated", user: STRANGER, mfa: true }).listing(id)).toBeNull();
  });

  test("photographs: the first is the cover, order can change, and a published listing always keeps a cover", async () => {
    const s = storeAs(staff);
    const path = (n: number) => `${id}/0000000${n}-0000-4000-8000-000000000000.webp`;
    const first = await s.addImage(id, { path: path(1), alt: "Front of the house", width: 2400, height: 1600 });
    const second = await s.addImage(id, { path: path(2), alt: "Kitchen with an island", width: 2400, height: 1600 });
    const third = await s.addImage(id, { path: path(3), alt: "Back garden in summer", width: 2400, height: 1600 });
    const order = async () => (await s.listing(id))!.images.map((i) => [i.id, i.isCover]);
    expect(await order()).toEqual([[first, true], [second, false], [third, false]]);
    await s.moveImage(third, -1);
    await s.setCover(second);
    expect(await order()).toEqual([[first, false], [third, false], [second, true]]);
    await s.moveImage(first, -1); // already first: nothing moves
    expect(await order()).toEqual([[first, false], [third, false], [second, true]]);

    await expect(s.saveListing(id, parsed(listingForm({ isPublished: "on", isVerified: "on" }))))
      .rejects.toThrow("Record the seller's consent to advertise, covering all the advertising dates, before this listing is published.");
    await s.addConsent(id, { kind: "advertise_property", party: "seller", effectiveAt: "2026-01-01T05:00:00Z", expiresAt: null, documentReference: "Listing agreement 1" });
    await s.saveListing(id, parsed(listingForm({ isPublished: "on", isVerified: "on" })));
    expect((await s.listing(id))?.isPublic).toBe(true);
    expect(await s.deleteImage(second)).toBe(path(2));
    expect(await order()).toEqual([[first, true], [third, false]]);
    await s.deleteImage(third);
    await expect(s.deleteImage(first)).rejects.toThrow(/A published listing needs a cover photograph/);
    await s.addImage(id, { path: path(2), alt: "Kitchen with an island", width: 2400, height: 1600 });
  });

  test("the public site shows the cover on cards and every photograph on the listing page", async () => {
    const site = databaseRepository(visitorRpc(db));
    const { homes } = await site.search({ status: "active", sort: "newest", q: "bungalow" }, 0, 10);
    expect(homes).toHaveLength(1);
    expect(homes[0]?.photo).toMatchObject({ alt: "Front of the house", width: 2400 });
    expect((await site.details("bright-bungalow-near-the-lake"))?.photos?.map((p) => p.alt)).toEqual(["Front of the house", "Kitchen with an island"]);
    expect((await site.details("demo-1"))?.photos).toBeUndefined();
  });

  test("visitors may read a photograph file only while its listing is public", async () => {
    const [{ path } = { path: "" }] = (await storeAs(staff).listing(id))!.images;
    await db.exec(`insert into storage.objects (bucket_id, name) values ('property-images', '${path}'), ('property-images', '${path.replace(".webp", "-card.webp")}'), ('property-images', '${id}/not-listed.webp')`);
    const files = async () => (await as<{ name: string }>(db, visitor, `select name from storage.objects order by name`)).map((r) => r.name);
    expect((await files()).sort()).toEqual([path, path.replace(".webp", "-card.webp")].sort());
    await storeAs(staff).saveListing(id, parsed(listingForm({ status: "sold", isPublished: "on", isVerified: "on" })));
    expect(await files()).toEqual([]);
    const sold = await storeAs(staff).listing(id);
    expect([sold?.status, sold?.isPublished, sold?.advertiseFrom, sold?.isPublic]).toEqual(["sold", true, null, false]);
    // A later save with a new consent's dates shows it again, now as sold.
    // The seller's consent to advertise the home for sale is not enough to show it as sold.
    await expect(storeAs(staff).saveListing(id, parsed(listingForm({ status: "sold", isPublished: "on", isVerified: "on" }))))
      .rejects.toThrow("Record a consent to advertise as sold, covering all the advertising dates, before this listing is published.");
    await storeAs(staff).addConsent(id, { kind: "advertise_sold", party: "buyer", effectiveAt: "2026-01-01T05:00:00Z", expiresAt: null, documentReference: "Buyer's letter" });
    await storeAs(staff).saveListing(id, parsed(listingForm({ status: "sold", isPublished: "on", isVerified: "on" })));
    expect((await storeAs(staff).listing(id))?.isPublic).toBe(true);
    // Changing the status and entering new dates in the same save keeps the new dates.
    await storeAs(staff).saveListing(id, parsed(listingForm({ status: "pending", isPublished: "on", isVerified: "on", advertiseUntil: "2099-06-30" })));
    expect((await storeAs(staff).listing(id))?.isPublic).toBe(true);
  });

  test("withdrawing a consent takes the listing down only when nothing else covers it", async () => {
    const s = storeAs(staff);
    await s.saveListing(id, parsed(listingForm({ isPublished: "on", isVerified: "on" })));
    const consents = async () => (await s.listing(id))!.consents;
    const sold = (await consents()).find((c) => c.kind === "advertise_sold")!, first = (await consents()).find((c) => c.kind === "advertise_property")!;
    const second = await s.addConsent(id, { kind: "advertise_property", party: "seller", effectiveAt: "2026-01-01T05:00:00Z", expiresAt: null, documentReference: "Listing agreement 2" });

    await expect(storeAs(staffNoMfa).withdrawConsent(first.id)).rejects.toThrow("Only a signed-in admin can withdraw a consent.");
    await expect(storeAs({ role: "authenticated", user: STRANGER, mfa: true }).withdrawConsent(first.id)).rejects.toThrow("Only a signed-in admin");
    await expect(rpcAs(db, visitor)("admin_withdraw_consent", { consent_id: first.id })).rejects.toThrow(/permission denied/);

    expect(await s.withdrawConsent(sold.id)).toBe(false);
    expect(await s.withdrawConsent(first.id)).toBe(false);
    expect((await s.listing(id))?.isPublic).toBe(true);
    expect(await s.withdrawConsent(second)).toBe(true);
    expect(await s.listing(id)).toMatchObject({ isPublic: false, isPublished: false, advertiseFrom: null });
    expect(await databaseRepository(visitorRpc(db)).details("bright-bungalow-near-the-lake")).toBeNull();
    expect((await consents()).every((c) => c.withdrawnAt !== null)).toBe(true);
    await expect(s.withdrawConsent(second)).rejects.toThrow("This consent was not found, or is already withdrawn.");
    await expect(s.saveListing(id, parsed(listingForm({ isPublished: "on", isVerified: "on" })))).rejects.toThrow(/Record the seller's consent/);
    // Demonstration homes have no consents and are never affected.
    expect(await count("is_demo and is_published")).toBeGreaterThan(0);
  });

  test("removing a consent record also takes the listing down", async () => {
    const s = storeAs(staff);
    const again = await s.addConsent(id, { kind: "advertise_property", party: "seller", effectiveAt: "2026-01-01T05:00:00Z", expiresAt: null, documentReference: "Listing agreement 3" });
    await s.saveListing(id, parsed(listingForm({ isPublished: "on", isVerified: "on" })));
    expect((await s.listing(id))?.isPublic).toBe(true);
    await as(db, owner, `delete from public.property_consents where id = ${again}`, [], true);
    expect((await s.listing(id))?.isPublic).toBe(false);
  });

  test("only the owner deletes a listing, and gets its photograph paths back", async () => {
    await expect(storeAs(staff).deleteListing(id)).rejects.toThrow("Only the owner can delete a listing.");
    expect(await storeAs(owner).deleteListing(id)).toHaveLength(2);
    expect(await storeAs(owner).listing(id)).toBeNull();
  });

  test("search finds listings by title, community or number, ignoring accents and case", async () => {
    expect((await storeAs(staff).listings({ q: "OSHAWA" })).length).toBeGreaterThan(0);
    expect(await storeAs(staff).listings({ q: "%" })).toEqual([]);
    expect((await storeAs(staff).listings({ status: "sold" })).every((l) => l.status === "sold")).toBe(true);
  });
});

describe("leads, notes and appointments", () => {
  beforeAll(async () => {
    await db.exec(`
      insert into public.leads (lead_type, full_name, email, phone, source, message) values
        ('buyer', 'Amélie Tremblay', 'amelie@example.test', '905-555-0101', 'website_form', 'Looking in Whitby'),
        ('seller', 'Bruno Costa', 'bruno@example.test', null, 'valuation_request', null);
      insert into public.buyer_requirements (lead_id, property_types, bedrooms_min) values (1, '{detached}', 3);
      insert into public.appointment_requests (lead_id, kind, preferred_times) values (1, 'viewing', 'Weekday evenings');
      insert into public.consent_records (lead_id, purpose, wording_version, wording, method) values (1, 'contact_request', 'v1', 'You may reply to me.', 'website_form');`);
  });

  test("leads need the second login factor", async () => {
    expect(await storeAs(staffNoMfa).leads()).toEqual([]);
    expect(await storeAs(staffNoMfa).lead(1)).toBeNull();
    expect((await storeAs(staff).leads()).map((l) => l.fullName)).toEqual(["Bruno Costa", "Amélie Tremblay"]);
  });

  test("filters by status, type and name, ignoring accents", async () => {
    expect((await storeAs(staff).leads({ type: "seller" })).map((l) => l.id)).toEqual([2]);
    expect((await storeAs(staff).leads({ q: "amelie" })).map((l) => l.id)).toEqual([1]);
    expect(await storeAs(staff).leads({ status: "closed" })).toEqual([]);
  });

  test("a note records its author and follow-up date; due follow-ups are found", async () => {
    await storeAs(staff).addNote(1, "Called. Wants viewings in January.", "2020-01-01T05:00:00Z");
    const lead = await storeAs(owner).lead(1);
    expect(lead?.notes).toMatchObject([{ body: "Called. Wants viewings in January.", author: "Staff Person" }]);
    expect(lead?.buyer).toMatchObject({ propertyTypes: ["detached"], bedroomsMin: 3 });
    expect(lead?.consents).toMatchObject([{ purpose: "contact_request", wording: "You may reply to me." }]);
    expect((await storeAs(staff).leads({ due: "1" })).map((l) => [l.id, l.isDue])).toEqual([[1, true]]);
    expect((await storeAs(staff).overview()).followUpsDue).toBe(1);
  });

  test("confirming a viewing moves an early lead to Appointment scheduled", async () => {
    const [appointment] = await storeAs(staff).appointments({ status: "requested" });
    await storeAs(staff).setAppointmentStatus(appointment!.id, "confirmed");
    expect((await storeAs(staff).lead(1))?.status).toBe("appointment_scheduled");
    expect(await storeAs(staff).appointments({ status: "requested" })).toEqual([]);
    expect(await as(db, { role: "service_role" }, `select confirmed_by from public.appointment_requests`)).toEqual([{ confirmed_by: 2 }]);
  });

  test("only the owner deletes a lead, and its notes and requests go with it", async () => {
    await storeAs(staff).setLeadStatus(1, "closed");
    await expect(storeAs(staff).deleteLead(1)).rejects.toThrow("Only the owner can delete a lead.");
    await storeAs(owner).deleteLead(1);
    expect(await storeAs(owner).lead(1)).toBeNull();
    expect(await as(db, { role: "service_role" }, `select count(*)::int as n from public.lead_notes`)).toEqual([{ n: 0 }]);
  });
});

describe("testimonials, admins and the activity log", () => {
  test("a testimonial is published only with a consent reference, and leaves the site when consent ends", async () => {
    const s = storeAs(staff);
    await expect(s.saveTestimonial(null, { clientDisplayName: "Sarah M., Whitby", quote: "Clear advice.", consentReference: null, consentExpiresAt: null, isPublished: true }))
      .rejects.toThrow("A testimonial needs its consent reference before it is published.");
    const id = await s.saveTestimonial(null, { clientDisplayName: "Sarah M., Whitby", quote: "Clear advice.", consentReference: "Email of Dec 1", consentExpiresAt: null, isPublished: true });
    const shown = async () => (await as<{ r: unknown }>(db, visitor, `select public.published_testimonials() as r`))[0]?.r;
    expect(await shown()).toEqual([{ name: "Sarah M., Whitby", quote: "Clear advice." }]);
    await s.saveTestimonial(id, { clientDisplayName: "Sarah M., Whitby", quote: "Clear advice.", consentReference: "Email of Dec 1", consentExpiresAt: "2020-01-01T05:00:00Z", isPublished: true });
    expect(await shown()).toEqual([]);
    await expect(s.deleteTestimonial(id)).rejects.toThrow("Only the owner can delete a testimonial.");
  });

  test("only the owner manages admins, and there is always an active owner", async () => {
    expect((await storeAs(staff).admins()).map((a) => a.displayName)).toEqual(["Staff Person"]);
    await expect(storeAs(staff).updateAdmin(2, { role: "owner", isActive: true })).rejects.toThrow("Only the owner can change admins.");
    await expect(storeAs(owner).updateAdmin(1, { role: "staff", isActive: true })).rejects.toThrow("There must always be one active owner.");
    const added = await storeAs(owner).addAdmin("00000000-0000-4000-8000-0000000000a9", "New Colleague", "staff");
    expect(await storeAs(owner).updateAdmin(added, { role: "staff", isActive: false })).toBe("00000000-0000-4000-8000-0000000000a9");
    expect(await storeAs({ role: "authenticated", user: "00000000-0000-4000-8000-0000000000a9", mfa: true }).me()).toBeNull();
  });

  test("the activity log names who changed what, for the owner only", async () => {
    const activity = await storeAs(owner).activity();
    expect(activity.length).toBeGreaterThan(5);
    expect(activity.some((row) => row.admin === "Staff Person" && row.table === "properties" && row.action === "update")).toBe(true);
    expect(await storeAs(staff).activity()).toEqual([]);
  });
});

test("something already gone is reported as not found, not as a permission problem", async () => {
  await expect(storeAs(owner).deleteLead(424242)).rejects.toThrow("This lead was not found.");
  await expect(storeAs(owner).deleteListing(424242)).rejects.toThrow("This listing was not found.");
  await expect(storeAs(owner).deleteTestimonial(424242)).rejects.toThrow("This testimonial was not found.");
});
