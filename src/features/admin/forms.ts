import { z } from "zod";
import {
  consentKinds, listingStatuses, propertyTypes,
  type ListingFields, type ListingConsent, type Role, type TestimonialFields,
} from "./store";

/**
 * Reads and checks dashboard forms. Every message names the field and says how to fix it.
 * Dates are entered as calendar days in Toronto time; an end date includes the whole day.
 */

type Parsed<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

const zone = "America/Toronto";

/** The moment a Toronto calendar day starts, as an ISO time. */
export function torontoDayStart(day: string): string {
  const hourThere = (utc: Date) => Number(new Intl.DateTimeFormat("en-CA", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(utc));
  for (const offset of [5, 4]) {
    const guess = new Date(`${day}T0${offset}:00:00Z`);
    if (hourThere(guess) === 0) return guess.toISOString();
  }
  throw new Error(`Not a calendar day: ${day}`);
}

/** The Toronto calendar day of a moment, as YYYY-MM-DD. */
export function torontoDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const previousDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
/** Advertising ends at the end of the chosen day. */
export const untilFromDay = (day: string) => torontoDayStart(nextDay(day));
export const dayFromUntil = (iso: string) => previousDay(torontoDay(iso));

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const ticked = (form: FormData, name: string) => form.get(name) === "on";

const optionalText = (max: number, label: string) =>
  z.string().max(max, `${label} must be ${max} characters or fewer.`).transform((value) => value || null);
const day = (label: string) =>
  z.string().refine((value) => value === "" || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))), `${label} must be a date.`);
const whole = (label: string, min: number, max: number) =>
  z.string().transform((value, context) => {
    if (value === "") return null;
    const number = Number(value);
    if (!Number.isInteger(number) || number < min || number > max) {
      context.addIssue({ code: "custom", message: `${label} must be a whole number from ${min} to ${max}.` });
      return z.NEVER;
    }
    return number;
  });

export const slugFrom = (title: string) =>
  title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");

const listingSchema = z.object({
  title: z.string().min(1, "Enter a title.").max(160, "The title must be 160 characters or fewer."),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "The web address may use only lower-case letters, numbers and single hyphens.").max(80),
  description: z.string().max(8000, "The description must be 8,000 characters or fewer."),
  type: z.enum(Object.keys(propertyTypes) as [keyof typeof propertyTypes], "Choose a property type."),
  listPrice: z.string().transform((value, context) => {
    const number = Number(value.replace(/[$,\s]/g, ""));
    if (value === "" || !Number.isFinite(number) || number <= 0 || number >= 10_000_000_000) {
      context.addIssue({ code: "custom", message: "Enter the list price in dollars, for example 899000." });
      return z.NEVER;
    }
    return Math.round(number * 100) / 100;
  }),
  communityId: z.string().regex(/^\d+$/, "Choose a community.").transform(Number),
  streetAddress: optionalText(200, "The street address"),
  postalCode: z.string().transform((value, context) => {
    if (value === "") return null;
    const compact = value.toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(compact)) {
      context.addIssue({ code: "custom", message: "Enter a Canadian postal code, for example L1H 7K4." });
      return z.NEVER;
    }
    return `${compact.slice(0, 3)} ${compact.slice(3)}`;
  }),
  latitude: z.string().transform((value, context) => {
    if (value === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < 41 || number > 57) {
      context.addIssue({ code: "custom", message: "Latitude must be in Ontario, between 41 and 57, for example 43.8971." });
      return z.NEVER;
    }
    return Math.round(number * 1e6) / 1e6;
  }),
  longitude: z.string().transform((value, context) => {
    if (value === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < -96 || number > -74) {
      context.addIssue({ code: "custom", message: "Longitude must be in Ontario, between -96 and -74, for example -78.8658." });
      return z.NEVER;
    }
    return Math.round(number * 1e6) / 1e6;
  }),
  bedrooms: whole("Bedrooms", 0, 50),
  bedroomsExtra: whole("Extra bedrooms", 0, 20),
  bathrooms: z.string().transform((value, context) => {
    if (value === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 50 || (number * 2) % 1 !== 0) {
      context.addIssue({ code: "custom", message: "Bathrooms must be a number from 0 to 50, in halves, for example 2.5." });
      return z.NEVER;
    }
    return number;
  }),
  squareFeet: whole("Square feet", 1, 1_000_000),
  lotSize: optionalText(120, "The lot size"),
  parkingSpaces: whole("Parking spaces", 0, 100),
  status: z.enum(Object.keys(listingStatuses) as [keyof typeof listingStatuses], "Choose a status."),
  listingReference: optionalText(60, "The listing number"),
  listingBrokerage: optionalText(160, "The listing brokerage"),
  advertiseFrom: day("The advertising start"),
  advertiseUntil: day("The advertising end"),
  features: z.string().transform((value, context) => {
    const lines = value.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length > 30) context.addIssue({ code: "custom", message: "List at most 30 features." });
    if (lines.some((line) => line.length > 120)) context.addIssue({ code: "custom", message: "Each feature must be 120 characters or fewer." });
    return lines;
  }),
});

const first = (issues: z.core.$ZodIssue[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
};

export function parseListing(form: FormData): Parsed<ListingFields> {
  const names = Object.keys(listingSchema.shape) as (keyof typeof listingSchema.shape)[];
  const raw = Object.fromEntries(names.map((name) => [name, name === "features" || name === "description" ? String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim() : text(form, name)]));
  if (!raw.slug) raw.slug = slugFrom(raw.title ?? "");
  const result = listingSchema.safeParse(raw);
  if (!result.success) return { ok: false, errors: first(result.error.issues) };
  const value = result.data;
  const errors: Record<string, string> = {};
  if ((value.advertiseFrom === "") !== (value.advertiseUntil === "")) errors.advertiseUntil = "Enter both advertising dates, or neither.";
  else if (value.advertiseFrom && value.advertiseUntil < value.advertiseFrom) errors.advertiseUntil = "The advertising end must be on or after its start.";
  if ((value.latitude === null) !== (value.longitude === null)) errors.longitude = "Enter both latitude and longitude, or neither.";
  if (ticked(form, "showExactAddress") && (!value.streetAddress || !value.postalCode)) {
    errors.streetAddress = "Showing the exact address needs both the street address and the postal code.";
  }
  if (ticked(form, "isPublished") && !ticked(form, "isVerified")) errors.isVerified = "Confirm the details are checked before publishing.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      ...value,
      advertiseFrom: value.advertiseFrom ? torontoDayStart(value.advertiseFrom) : null,
      advertiseUntil: value.advertiseUntil ? untilFromDay(value.advertiseUntil) : null,
      isLuxury: ticked(form, "isLuxury"), showExactAddress: ticked(form, "showExactAddress"),
      isFeatured: ticked(form, "isFeatured"), isPublished: ticked(form, "isPublished"), isVerified: ticked(form, "isVerified"),
    },
  };
}

export function parseConsent(form: FormData): Parsed<Omit<ListingConsent, "id" | "withdrawnAt">> {
  const result = z.object({
    kind: z.enum(Object.keys(consentKinds) as [keyof typeof consentKinds], "Choose what the consent allows."),
    party: z.enum(["seller", "buyer"], "Choose who gave the consent."),
    effectiveAt: day("The start date").refine(Boolean, "Enter the date the consent starts."),
    expiresAt: day("The end date"),
    documentReference: z.string().min(1, "Enter where the signed consent is kept, for example the listing agreement number.").max(200),
  }).safeParse({ kind: text(form, "kind"), party: text(form, "party"), effectiveAt: text(form, "effectiveAt"),
    expiresAt: text(form, "expiresAt"), documentReference: text(form, "documentReference") });
  if (!result.success) return { ok: false, errors: first(result.error.issues) };
  const value = result.data;
  if (value.expiresAt && value.expiresAt < value.effectiveAt) return { ok: false, errors: { expiresAt: "The end date must be on or after the start date." } };
  return { ok: true, value: { ...value, effectiveAt: torontoDayStart(value.effectiveAt), expiresAt: value.expiresAt ? untilFromDay(value.expiresAt) : null } };
}

export function parseNote(form: FormData): Parsed<{ body: string; followUpAt: string | null }> {
  const result = z.object({
    body: z.string().min(1, "Write the note.").max(4000, "A note must be 4,000 characters or fewer."),
    followUpAt: day("The follow-up date"),
  }).safeParse({ body: text(form, "body"), followUpAt: text(form, "followUpAt") });
  if (!result.success) return { ok: false, errors: first(result.error.issues) };
  return { ok: true, value: { body: result.data.body, followUpAt: result.data.followUpAt ? torontoDayStart(result.data.followUpAt) : null } };
}

export function parseTestimonial(form: FormData): Parsed<TestimonialFields> {
  const result = z.object({
    clientDisplayName: z.string().min(1, "Enter the name the client agreed to show, for example Sarah M., Whitby.").max(80),
    quote: z.string().min(1, "Enter the client's words exactly as approved.").max(1200, "The quote must be 1,200 characters or fewer."),
    consentReference: optionalText(200, "The consent reference"),
    consentExpiresAt: day("The consent end date"),
  }).safeParse({ clientDisplayName: text(form, "clientDisplayName"), quote: text(form, "quote"),
    consentReference: text(form, "consentReference"), consentExpiresAt: text(form, "consentExpiresAt") });
  if (!result.success) return { ok: false, errors: first(result.error.issues) };
  const isPublished = ticked(form, "isPublished");
  if (isPublished && !result.data.consentReference) {
    return { ok: false, errors: { consentReference: "Record where the client's written consent is kept before publishing." } };
  }
  return { ok: true, value: { ...result.data, isPublished,
    consentExpiresAt: result.data.consentExpiresAt ? untilFromDay(result.data.consentExpiresAt) : null } };
}

export function parseInvite(form: FormData): Parsed<{ email: string; displayName: string; role: Role }> {
  const result = z.object({
    email: z.email("Enter a valid email address.").max(254).transform((value) => value.toLowerCase()),
    displayName: z.string().min(1, "Enter the name colleagues will see.").max(120),
    role: z.enum(["owner", "staff"], "Choose a role."),
  }).safeParse({ email: text(form, "email"), displayName: text(form, "displayName"), role: text(form, "role") });
  return result.success ? { ok: true, value: result.data } : { ok: false, errors: first(result.error.issues) };
}

/** Admin passwords: long, not common, and confirmed. A second login factor is also required. */
export function parseNewPassword(form: FormData): Parsed<string> {
  const password = String(form.get("password") ?? ""), confirm = String(form.get("confirm") ?? "");
  if (password.length < 12) return { ok: false, errors: { password: "Use at least 12 characters. A short phrase of unrelated words works well." } };
  if (password.length > 72) return { ok: false, errors: { password: "Use 72 characters or fewer." } };
  if (/^(.)\1+$/.test(password) || /password|ahmadi|123456|qwerty/i.test(password)) {
    return { ok: false, errors: { password: "That password is too easy to guess. Choose something less predictable." } };
  }
  if (password !== confirm) return { ok: false, errors: { confirm: "The two passwords do not match." } };
  return { ok: true, value: password };
}

/** The values a listing form shows, from a saved listing. */
export function listingFormValues(listing: ListingFields): Record<string, string | boolean> {
  return {
    ...Object.fromEntries(Object.entries(listing).map(([key, value]) => [key, typeof value === "boolean" ? value : value === null ? "" : String(value)])),
    features: listing.features.join("\n"),
    advertiseFrom: listing.advertiseFrom ? torontoDay(listing.advertiseFrom) : "",
    advertiseUntil: listing.advertiseUntil ? dayFromUntil(listing.advertiseUntil) : "",
  };
}
