import names from "@/data/places.json";

/**
 * The areas the website covers and the towns in each, from official boundaries (scripts/build-region-map.mjs).
 * Names only: safe for browser code. The outlines are in region-map.json, which only server code may import.
 */
export type Region = "durham-region" | "toronto" | "york-region" | "peel-region" | "halton-region" | "niagara-region" | "waterloo-region" | "oxford-county";
export type Place = { slug: string; name: string; region: Region; parent: string | null };

export const regions = names.regions as { slug: Region; name: string }[];
const all = names.places as Place[];

export const placesIn = (region: Region) => all.filter((place) => place.region === region);
export const findPlace = (slug: string) => all.find((place) => place.slug === slug);
export const findRegion = (slug: string) => regions.find((region) => region.slug === slug);
export const regionNames = Object.fromEntries(regions.map(({ slug, name }) => [slug, name])) as Record<Region, string>;

/**
 * Anything a visitor can search by: a town, or a whole area. Toronto is both, and is the same place either way.
 * Searching an area finds homes in all its towns; searching a town finds homes in the places within it too.
 */
export const findLocation = (slug: string) => findPlace(slug) ?? findRegion(slug);
export const isLocation = (slug: string) => Boolean(findLocation(slug));

/** A region's whole-area choice, named for a menu. */
export const wholeRegion = (region: Region) => (region === "toronto" ? "All of the City of Toronto" : `All of ${regionNames[region]}`);

/** For location menus: each area, its whole-area choice first, then its towns. */
export const placeGroups = regions.map(({ slug, name }) => ({
  label: name,
  places: [{ slug, name: wholeRegion(slug) }, ...placesIn(slug).filter((place) => place.slug !== slug).map(({ slug, name }) => ({ slug, name }))],
}));

/** Every location slug, for checking input from visitors and from Ahmadi AI. */
export const locationSlugs = [...new Set([...regions.map(({ slug }) => slug), ...all.map(({ slug }) => slug)])];

/** How the website names the whole area it covers. Durham Region comes first: it is where the practice is based. */
export const serviceArea = "Durham Region, the Greater Toronto Area, Niagara Region, Waterloo Region and Oxford County";
export const serviceAreaShort = "Durham, the GTA, Niagara, Waterloo and Oxford";
