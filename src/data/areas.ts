import areaFacts from "./area-facts.json";
import { communities, hasGuide } from "./communities";
import { findRegion, placesIn, type Region } from "./places";

/**
 * The page for a whole area. Everything on it comes from official data: the towns from Ontario's municipal
 * boundaries, the figures from the 2021 Census. Toronto is a single city, so its own guide is its area page.
 */
type Facts = { censusDivision: string; population: number; homes: number; homeTypes: Record<string, number> };
const allFacts = areaFacts.areas as Record<string, Facts>;
export const areaFactsChecked = areaFacts.checked;

const typeNames: [string, string][] = [
  ["detached", "Detached houses"], ["semi", "Semi-detached houses"], ["row", "Row houses and townhouses"],
  ["highRise", "Apartments, five storeys or more"], ["lowRise", "Apartments, under five storeys"], ["duplex", "Duplex apartments"],
];
const counting = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const list = new Intl.ListFormat("en-CA", { type: "conjunction" });

/** Area slugs that get their own page. */
export const areaPageSlugs = () => ["durham-region", "york-region", "peel-region", "halton-region", "niagara-region", "waterloo-region", "oxford-county"] satisfies Region[];

export function getArea(slug: string) {
  const region = findRegion(slug), facts = allFacts[slug];
  if (!region || !facts || region.slug === "toronto") return null;
  const towns = placesIn(region.slug).filter((place) => !place.parent);
  const share = (count: number) => (count / facts.homes < 0.01 ? "Under 1%" : `${Math.round((count / facts.homes) * 100)}%`);
  return {
    ...region,
    intro: `${region.name} is made up of ${counting[towns.length] ?? towns.length} municipalities: ${list.format(towns.map((town) => town.name))}.`,
    towns,
    guides: placesIn(region.slug).filter((place) => hasGuide(place.slug)).map((place) => ({ ...place, summary: communities[place.slug]?.summary ?? "" })),
    housing: {
      homes: facts.homes.toLocaleString("en-CA"), population: facts.population.toLocaleString("en-CA"),
      types: typeNames.map(([key, label]) => ({ label, count: facts.homeTypes[key] ?? 0 })).sort((a, b) => b.count - a.count)
        .map(({ label, count }) => ({ label, share: share(count) })),
    },
  };
}
