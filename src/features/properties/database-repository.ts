import { z } from "zod";
import type { Criteria } from "./criteria";
import type { PropertyRepository } from "./repository";
import { propertyTypes, type PropertyType } from "./types";

/** Calls one of the public listing functions in the database. */
export type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;

const types = Object.keys(propertyTypes) as [PropertyType, ...PropertyType[]];
const count = z.number().int().nonnegative();

// Only these fields leave this module. Anything else the database sends is dropped.
const photo = z.object({
  path: z.string().regex(/^\d{1,12}\/[0-9a-f-]{36}\.webp$/),
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const card = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  title: z.string(),
  type: z.enum(types),
  price: z.number().positive().nullable(),
  place: z.string(),
  community: z.string(),
  bedrooms: count.nullable(),
  bathrooms: z.number().nonnegative().nullable(),
  squareFeet: z.number().int().positive().nullable(),
  status: z.enum(["active", "pending", "sold", "leased"]),
  listingBrokerage: z.string().nullable().transform((value) => value ?? ""),
  drawing: z.enum(["detached", "semi", "townhouse", "condo", "commercial", "land"]),
  isDemo: z.boolean(),
  photo: photo.optional(),
});

const details = card.extend({
  description: z.string(),
  features: z.array(z.string()),
  lotSize: z.string().nullable(),
  parkingSpaces: count.nullable(),
  listingReference: z.string().nullable(),
  address: z.string().nullable(),
  listedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  photos: z.array(photo).optional(),
});

const searchResult = z.object({ homes: z.array(card), total: count });

/** Reads listings from the database. Visibility is decided there, by the same rules as the demonstration data. */
export function databaseRepository(rpc: Rpc): PropertyRepository {
  return {
    async search(criteria: Criteria, offset, limit) {
      return searchResult.parse(await rpc("search_properties", { criteria, result_offset: offset, result_limit: limit }));
    },
    async featured(limit) {
      return z.array(card).parse(await rpc("featured_properties", { result_limit: limit }));
    },
    async bySlugs(slugs) {
      return slugs.length === 0 ? [] : z.array(card).parse(await rpc("properties_by_slugs", { slugs }));
    },
    async details(slug) {
      return details.nullable().parse(await rpc("property_details", { listing_slug: slug }));
    },
  };
}
