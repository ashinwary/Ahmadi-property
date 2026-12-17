import type { ListingStatus } from "@/components/property/status-mark";

export const propertyTypes = {
  detached: "Detached", semi_detached: "Semi-detached", townhouse: "Townhouse", condo: "Condominium",
  investment: "Investment", commercial: "Commercial", vacant_land: "Vacant land",
} as const;
export type PropertyType = keyof typeof propertyTypes;
export type Drawing = "detached" | "semi" | "townhouse" | "condo" | "commercial" | "land";

/** Everything stored about a listing. Never sent to the browser as it is. */
export type PropertyRecord = {
  slug: string; title: string; description: string; features: string[];
  type: PropertyType; isLuxury: boolean; listPrice: number; community: string;
  bedrooms: number | null; bathrooms: number | null; squareFeet: number | null;
  status: ListingStatus; listingBrokerage: string; drawing: Drawing;
  isFeatured: boolean; isPublished: boolean; isVerified: boolean; isDemo: boolean;
  advertiseFrom: string; advertiseUntil: string; listedAt: string;
  lotSize: string | null; parkingSpaces: number | null;
  /** The board or brokerage number, exactly as supplied. Never invented, so always empty for demonstration homes. */
  listingReference: string | null;
  /** Private unless the seller agrees to show it. */
  streetAddress: string | null; postalCode: string | null; showExactAddress: boolean;
};

/** A processed listing photograph, served through /listing-photos while the listing is public. */
export type Photo = { path: string; alt: string; width: number; height: number };

/** What a visitor may see. */
export type PublicProperty = {
  slug: string; title: string; type: PropertyType; price: number | null; place: string; community: string;
  bedrooms: number | null; bathrooms: number | null; squareFeet: number | null;
  status: ListingStatus; listingBrokerage: string; drawing: Drawing; isDemo: boolean;
  /** The cover photograph, once the listing has one. Demonstration homes use drawings instead. */
  photo?: Photo;
};

/** Everything a visitor may see on one home's page. */
export type PropertyDetails = PublicProperty & {
  description: string; features: string[]; lotSize: string | null; parkingSpaces: number | null;
  listingReference: string | null; address: string | null; listedAt: string;
  photos?: Photo[];
};

export type SearchResult = { homes: PublicProperty[]; total: number; page: number; pages: number };
