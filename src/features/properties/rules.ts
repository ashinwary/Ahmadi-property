import { findPlace } from "@/data/places";
import type { Criteria } from "./criteria";
import type { PropertyDetails, PropertyRecord, PublicProperty } from "./types";

/** May visitors see this listing at all? Phase 9 enforces the same rule inside the database. */
export const isVisible = (home: PropertyRecord, now: Date) =>
  home.isPublished && home.isVerified && home.status !== "unavailable" &&
  new Date(home.advertiseFrom) <= now && now < new Date(home.advertiseUntil);

/** A price is public only while the home is for sale or pending. */
const publicPrice = (home: PropertyRecord) => (home.status === "active" || home.status === "pending" ? home.listPrice : null);

export function toPublic(home: PropertyRecord): PublicProperty {
  const { slug, title, type, community, bedrooms, bathrooms, squareFeet, status, listingBrokerage, drawing, isDemo } = home;
  const place = findPlace(community), parent = place?.parent ? findPlace(place.parent) : undefined;
  return {
    slug, title, type, community, bedrooms, bathrooms, squareFeet, status, listingBrokerage, drawing, isDemo,
    price: publicPrice(home), place: [place?.name, parent?.name].filter(Boolean).join(", "),
  };
}

/** The address appears only when the seller has agreed, and never without its full parts. */
export function toDetails(home: PropertyRecord): PropertyDetails {
  const { description, features, lotSize, parkingSpaces, listingReference, listedAt, streetAddress, postalCode, showExactAddress } = home;
  const address = showExactAddress && streetAddress && postalCode ? `${streetAddress}, ${toPublic(home).place} ${postalCode}` : null;
  return { ...toPublic(home), description, features, lotSize, parkingSpaces, listingReference, listedAt, address };
}

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function matches(home: PropertyRecord, criteria: Criteria) {
  const { q, location, minPrice, maxPrice, type, beds, baths, status } = criteria;
  const price = publicPrice(home), place = findPlace(home.community);
  if (home.status !== status) return false;
  // Clarington includes Bowmanville; Durham Region includes both.
  if (location && home.community !== location && place?.parent !== location && place?.region !== location) return false;
  if (minPrice && (price === null || price < minPrice)) return false;
  if (maxPrice && (price === null || price > maxPrice)) return false;
  if (type === "luxury" ? !home.isLuxury : type && home.type !== type) return false;
  if (beds && (home.bedrooms ?? 0) < beds) return false;
  if (baths && (home.bathrooms ?? 0) < baths) return false;
  if (q) {
    const text = plain([home.title, home.description, ...home.features, toPublic(home).place].join(" "));
    if (!plain(q).split(/\s+/).every((word) => text.includes(word))) return false;
  }
  return true;
}

export function inOrder(homes: PropertyRecord[], sort: Criteria["sort"]) {
  const newest = (a: PropertyRecord, b: PropertyRecord) => b.listedAt.localeCompare(a.listedAt) || a.slug.localeCompare(b.slug);
  // Homes without the value being sorted go last, whichever direction is chosen.
  const by = (value: (home: PropertyRecord) => number | null, direction: 1 | -1) => (a: PropertyRecord, b: PropertyRecord) => {
    const x = value(a), y = value(b);
    if (x === null || y === null) return x === y ? newest(a, b) : x === null ? 1 : -1;
    return (x - y) * direction || newest(a, b);
  };
  const order = { newest, price_low: by(publicPrice, 1), price_high: by(publicPrice, -1), largest: by((home) => home.squareFeet, -1) }[sort];
  return [...homes].sort(order);
}
