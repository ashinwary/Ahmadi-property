import { findLocation, isLocation } from "@/data/places";
import { formatPrice } from "@/lib/format";
import { propertyTypes, type PropertyType } from "./types";

export const statusChoices = { active: "For sale", pending: "Sale pending", sold: "Sold", leased: "Leased" } as const;
export const sortChoices = { newest: "Newest first", price_low: "Lowest price", price_high: "Highest price", largest: "Largest" } as const;
export const viewChoices = { grid: "Grid", list: "List", map: "Map" } as const;
/** "Luxury" is a flag on a listing, because a detached home can also be a luxury home. */
export const typeChoices: Record<string, string> = { ...propertyTypes, luxury: "Luxury homes" };
export const priceSteps = [300000, 400000, 500000, 600000, 700000, 800000, 900000, 1000000, 1250000, 1500000, 2000000, 3000000];

export type Criteria = {
  q?: string; location?: string; minPrice?: number; maxPrice?: number; type?: PropertyType | "luxury";
  beds?: number; baths?: number; status: keyof typeof statusChoices; sort: keyof typeof sortChoices;
};
export type View = keyof typeof viewChoices;
export type Params = Record<string, string | string[] | undefined>;

const has = <T extends object>(choices: T, value: string | undefined): value is Extract<keyof T, string> =>
  value !== undefined && Object.hasOwn(choices, value);
const whole = (value: string | undefined, most: number) => {
  const number = value && /^\d{1,9}$/.test(value) ? Number(value) : 0;
  return number >= 1 && number <= most ? number : undefined;
};

/** Reads a web address. Anything unknown is ignored, never passed on. */
export function readParams(params: Params): { criteria: Criteria; view: View; page: number } {
  const one = (name: string) => { const value = params[name]; return (Array.isArray(value) ? value[0] : value)?.trim() || undefined; };
  let minPrice = whole(one("min_price"), 100_000_000), maxPrice = whole(one("max_price"), 100_000_000);
  if (minPrice && maxPrice && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  const location = one("location"), type = one("type"), status = one("status"), sort = one("sort"), view = one("view");
  return {
    criteria: {
      q: one("q")?.slice(0, 80),
      location: location && isLocation(location) ? location : undefined,
      minPrice, maxPrice,
      type: has(typeChoices, type) ? (type as Criteria["type"]) : undefined,
      beds: whole(one("beds"), 10), baths: whole(one("baths"), 10),
      status: has(statusChoices, status) ? status : "active",
      sort: has(sortChoices, sort) ? sort : "newest",
    },
    view: has(viewChoices, view) ? view : "grid",
    page: whole(one("page"), 1000) ?? 1,
  };
}

/** Writes the shortest web address that gives the same search. */
export function searchHref(criteria: Criteria, view: View = "grid", page = 1) {
  const { q, location, minPrice, maxPrice, type, beds, baths, status, sort } = criteria;
  const query = new URLSearchParams();
  const add = (name: string, value: string | number | undefined, usual?: string | number) => {
    if (value !== undefined && value !== "" && value !== usual) query.set(name, String(value));
  };
  add("q", q); add("location", location); add("min_price", minPrice); add("max_price", maxPrice); add("type", type);
  add("beds", beds); add("baths", baths); add("status", status, "active"); add("sort", sort, "newest");
  add("view", view, "grid"); add("page", page, 1);
  const text = query.toString();
  return text ? `/properties?${text}` : "/properties";
}

export type Filter = { name: string; label: string; without: Criteria };

/** The filters in use, each with the search that remains if it is removed. */
export function filtersInUse(criteria: Criteria): Filter[] {
  const { q, location, minPrice, maxPrice, type, beds, baths, status } = criteria;
  const list: Filter[] = [];
  const add = (name: string, label: string, change: Partial<Criteria>) => list.push({ name, label, without: { ...criteria, ...change } });
  if (q) add("keyword", `“${q}”`, { q: undefined });
  if (location) add("location", findLocation(location)?.name ?? location, { location: undefined });
  if (minPrice) add("lowest price", `From ${formatPrice(minPrice)}`, { minPrice: undefined });
  if (maxPrice) add("highest price", `Up to ${formatPrice(maxPrice)}`, { maxPrice: undefined });
  if (type) add("property type", typeChoices[type] ?? type, { type: undefined });
  if (beds) add("bedrooms", `${beds}+ bedrooms`, { beds: undefined });
  if (baths) add("bathrooms", `${baths}+ bathrooms`, { baths: undefined });
  if (status !== "active") add("status", statusChoices[status], { status: "active" });
  return list;
}
