import { describe, expect, test } from "vitest";
import {
  dayFromUntil, listingFormValues, parseConsent, parseInvite, parseListing, parseNewPassword, parseNote,
  parseTestimonial, slugFrom, torontoDay, torontoDayStart, untilFromDay,
} from "@/features/admin/forms";
import { adminMessage } from "@/features/admin/errors";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const listing = (extra: Record<string, string> = {}) => form({
  title: "Café & garden suite", description: "", type: "condo", listPrice: "1,250,000", communityId: "3",
  status: "unavailable", features: "", advertiseFrom: "", advertiseUntil: "", ...extra,
});

describe("Toronto calendar days", () => {
  test("a day starts at Toronto midnight, in winter and in summer", () => {
    expect(torontoDayStart("2026-01-15")).toBe("2026-01-15T05:00:00.000Z");
    expect(torontoDayStart("2026-07-15")).toBe("2026-07-15T04:00:00.000Z");
    expect(torontoDayStart("2026-03-08")).toBe("2026-03-08T05:00:00.000Z"); // the day clocks spring forward
  });
  test("an end date includes the whole day, and reads back as the same day", () => {
    expect(untilFromDay("2026-03-07")).toBe("2026-03-08T05:00:00.000Z");
    expect(dayFromUntil(untilFromDay("2026-11-01"))).toBe("2026-11-01");
    expect(torontoDay("2026-12-09T04:30:00Z")).toBe("2026-12-08");
  });
});

describe("listing form", () => {
  test("accepts typical entries and tidies them", () => {
    const result = parseListing(listing({ postalCode: "l1h 7k4", streetAddress: "[Street]", bathrooms: "2.5", features: "Balcony\r\n\r\n Gym \n" }));
    expect(result).toMatchObject({ ok: true, value: {
      slug: "cafe-and-garden-suite", listPrice: 1250000, communityId: 3, postalCode: "L1H 7K4", bathrooms: 2.5,
      features: ["Balcony", "Gym"], bedrooms: null, advertiseFrom: null, isPublished: false,
    } });
  });
  test("explains each problem against its field", () => {
    const result = parseListing(listing({ title: "", listPrice: "a lot", bathrooms: "2.3", postalCode: "12345", latitude: "10", type: "castle" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toMatchObject({
      title: "Enter a title.", listPrice: expect.stringContaining("list price"), bathrooms: expect.stringContaining("halves"),
      postalCode: expect.stringContaining("Canadian postal code"), latitude: expect.stringContaining("Ontario"), type: "Choose a property type.",
    });
  });
  test("checks combinations: both dates, both coordinates, address agreement, and checking before publishing", () => {
    const errors = (extra: Record<string, string>) => { const r = parseListing(listing(extra)); return r.ok ? {} : r.errors; };
    expect(errors({ advertiseFrom: "2026-01-01" }).advertiseUntil).toBe("Enter both advertising dates, or neither.");
    expect(errors({ advertiseFrom: "2026-02-01", advertiseUntil: "2026-01-01" }).advertiseUntil).toMatch(/on or after/);
    expect(errors({ latitude: "43.9" }).longitude).toMatch(/both latitude and longitude/);
    expect(errors({ showExactAddress: "on" }).streetAddress).toMatch(/street address and the postal code/);
    expect(errors({ isPublished: "on" }).isVerified).toMatch(/checked before publishing/);
  });
  test("a saved listing fills the form back exactly", () => {
    const result = parseListing(listing({ advertiseFrom: "2026-05-01", advertiseUntil: "2026-10-31", features: "A\nB", isLuxury: "on" }));
    if (!result.ok) throw new Error("expected a valid listing");
    const values = listingFormValues(result.value);
    expect(values).toMatchObject({ advertiseFrom: "2026-05-01", advertiseUntil: "2026-10-31", features: "A\nB", isLuxury: true, bedrooms: "", listPrice: "1250000" });
  });
  test("web addresses are made from titles safely", () => {
    expect(slugFrom("  Ränch — 42 Main St.  ")).toBe("ranch-42-main-st");
    expect(slugFrom("x".repeat(100))).toHaveLength(80);
  });
});

describe("other dashboard forms", () => {
  test("notes, consents, testimonials and invitations", () => {
    expect(parseNote(form({ body: "  Called back  ", followUpAt: "2026-12-10" }))).toEqual({ ok: true, value: { body: "Called back", followUpAt: "2026-12-10T05:00:00.000Z" } });
    expect(parseNote(form({ body: "" }))).toMatchObject({ ok: false, errors: { body: "Write the note." } });
    expect(parseConsent(form({ kind: "advertise_property", party: "seller", effectiveAt: "2026-12-01", expiresAt: "2026-11-01", documentReference: "Agreement 1" })))
      .toMatchObject({ ok: false, errors: { expiresAt: expect.stringContaining("on or after") } });
    expect(parseTestimonial(form({ clientDisplayName: "Sarah M.", quote: "Great", isPublished: "on" })))
      .toMatchObject({ ok: false, errors: { consentReference: expect.stringContaining("written consent") } });
    expect(parseInvite(form({ email: "New.Person@Example.TEST", displayName: "New Person", role: "staff" })))
      .toEqual({ ok: true, value: { email: "new.person@example.test", displayName: "New Person", role: "staff" } });
    expect(parseInvite(form({ email: "nope", displayName: "", role: "boss" })).ok).toBe(false);
  });
  test("admin passwords are long, not obvious, and confirmed", () => {
    expect(parseNewPassword(form({ password: "short", confirm: "short" })).ok).toBe(false);
    expect(parseNewPassword(form({ password: "ahmadipassword1", confirm: "ahmadipassword1" })).ok).toBe(false);
    expect(parseNewPassword(form({ password: "copper kettle orchard", confirm: "copper kettle orchid" }))).toMatchObject({ ok: false, errors: { confirm: expect.any(String) } });
    expect(parseNewPassword(form({ password: "copper kettle orchard", confirm: "copper kettle orchard" }))).toEqual({ ok: true, value: "copper kettle orchard" });
  });
});

describe("database problems shown to admins", () => {
  test("rule messages pass through; anything else is replaced with plain words", () => {
    expect(adminMessage({ code: "P0001", message: "A listing needs a cover photograph before it is published" })).toBe("A listing needs a cover photograph before it is published.");
    expect(adminMessage({ code: "42501", message: "new row violates row-level security policy for table \"leads\"" })).toBe("You do not have permission to do that.");
    expect(adminMessage({ code: "23514", message: 'violates check constraint "advertising_dates_in_order"' })).toMatch(/end date must be after/);
    expect(adminMessage({ code: "XX000", message: "internal detail with secrets" })).toBe("The change could not be saved. Please try again.");
  });
});
