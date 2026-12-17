import type { Drawing, PropertyRecord, PropertyType } from "./types";

/**
 * Invented homes for building and testing. Repeated digits make the prices obviously unreal, there are no
 * addresses, and every one is labelled wherever it appears. They are never part of the public site.
 */
type Row = [number: number, type: PropertyType, title: string, community: string, price: number, beds: number | null, baths: number | null, feet: number | null, drawing: Drawing, change?: Partial<PropertyRecord>];

const rows: Row[] = [
  [1, "detached", "Detached home with a garden suite", "oshawa", 777777, 4, 3, 2222, "detached", { isFeatured: true, features: ["Garden suite", "Double garage"] }],
  [2, "townhouse", "Townhouse near the station", "whitby", 666666, 3, 2.5, 1666, "townhouse", { isFeatured: true }],
  [3, "condo", "Corner condominium", "pickering", 444444, 1, 1, 666, "condo", { isFeatured: true, features: ["Balcony"] }],
  [4, "semi_detached", "Semi-detached home", "oshawa", 555555, 3, 2, 1444, "semi"],
  [5, "detached", "Large detached home", "oshawa", 999999, 5, 4, 3111, "detached", { features: ["Finished basement"] }],
  [6, "detached", "Detached home by the valley", "bowmanville", 888888, 4, 3, 2333, "detached"],
  [7, "townhouse", "End-unit townhouse", "courtice", 666666, 3, 3, 1777, "townhouse"],
  [8, "detached", "Village home with a porch", "brooklin", 1111111, 4, 3.5, 2777, "detached", { isLuxury: true }],
  [9, "condo", "Two-bedroom condominium", "ajax", 555555, 2, 2, 999, "condo", { features: ["Step-free entrance"] }],
  [10, "vacant_land", "Building lot", "scugog", 333333, null, null, null, "land"],
  [11, "detached", "Country home with a workshop", "uxbridge", 2222222, 5, 4.5, 4444, "detached", { isLuxury: true, features: ["Workshop"] }],
  [12, "commercial", "Main street shop", "brock", 777777, null, 1, 2111, "commercial"],
  [13, "investment", "Two-unit house", "scarborough", 1111111, 5, 3, 2444, "semi"],
  [14, "condo", "High-floor condominium", "north-york", 777777, 2, 2, 888, "condo"],
  [15, "detached", "Detached home with a courtyard", "markham", 1555555, 4, 4, 3222, "detached", { isLuxury: true }],
  [16, "townhouse", "Three-storey townhouse", "mississauga", 888888, 3, 2.5, 1888, "townhouse"],
  [17, "condo", "One-bedroom condominium", "toronto", 555555, 1, 1, 555, "condo"],
  [18, "semi_detached", "Semi-detached home, sale pending", "ajax", 777777, 3, 2, 1555, "semi", { status: "pending" }],
  [19, "detached", "Detached home, sold", "oshawa", 888888, 4, 3, 2111, "detached", { status: "sold" }],
  [20, "condo", "Condominium, leased", "vaughan", 444444, 1, 1, 611, "condo", { status: "leased" }],
  // These four must never appear anywhere. The tests look for them.
  [21, "detached", "Hidden: unavailable", "oshawa", 777777, 4, 3, 2000, "detached", { status: "unavailable", isFeatured: true }],
  [22, "detached", "Hidden: not verified", "oshawa", 777777, 4, 3, 2000, "detached", { isVerified: false, isFeatured: true }],
  [23, "detached", "Hidden: not published", "oshawa", 777777, 4, 3, 2000, "detached", { isPublished: false, isFeatured: true }],
  [24, "detached", "Hidden: permission ended", "oshawa", 777777, 4, 3, 2000, "detached", { advertiseUntil: "2026-01-31T00:00:00Z", isFeatured: true }],
];

const lots = ["40 × 110 ft", "50 × 120 ft", "30 × 100 ft", "60 × 150 ft"];
const kinds: Record<PropertyType, string> = {
  detached: "detached home", semi_detached: "semi-detached home", townhouse: "townhouse", condo: "condominium",
  investment: "investment property", commercial: "commercial property", vacant_land: "piece of land",
};

function describe(type: PropertyType, community: string) {
  const place = community.split("-").map((word) => word[0]!.toUpperCase() + word.slice(1)).join(" ");
  return [
    `This ${kinds[type]} in ${place} is invented. It was made up to build and test this website, and it is not for sale.`,
    "The price, size and features were chosen to be obviously unreal. The photograph is a stock image of a similar building, and the drawings show the kind of building; neither is this home.",
    "A real listing would describe the home here in the seller's and listing brokerage's words, checked before publishing.",
  ].join("\n\n");
}

export const demoRecords: PropertyRecord[] = rows.map(([number, type, title, community, listPrice, bedrooms, bathrooms, squareFeet, drawing, change]) => ({
  slug: `demo-${number}`, title, type, community, listPrice, bedrooms, bathrooms, squareFeet, drawing,
  description: describe(type, community), features: [], isLuxury: false, status: "active",
  lotSize: type === "condo" ? null : lots[number % lots.length]!, parkingSpaces: type === "vacant_land" ? null : type === "condo" ? 1 : 2,
  listingReference: null, streetAddress: null, postalCode: null, showExactAddress: false,
  listingBrokerage: "[Brokerage name]", isFeatured: false, isPublished: true, isVerified: true, isDemo: true,
  advertiseFrom: "2026-01-01T00:00:00Z", advertiseUntil: "2099-12-31T00:00:00Z",
  listedAt: `2026-11-${String(30 - number).padStart(2, "0")}`,
  ...change,
}));
