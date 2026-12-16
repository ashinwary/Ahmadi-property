import { filtersInUse, type Criteria, type Filter } from "./criteria";
import { repository } from "./repository";
import { findPlace } from "@/data/places";
import type { PropertyDetails, PublicProperty, SearchResult } from "./types";

export const PAGE_SIZE = 12;
export const MAP_LIMIT = 200;

/** The one public search, used by the website and by Ahmadi AI. */
export async function searchProperties(criteria: Criteria, page = 1, size = PAGE_SIZE): Promise<SearchResult> {
  const first = await repository.search(criteria, (page - 1) * size, size);
  const pages = Math.max(1, Math.ceil(first.total / size));
  if (page <= pages) return { ...first, page, pages };
  return { ...(await repository.search(criteria, (pages - 1) * size, size)), page: pages, pages };
}

/** When nothing matches: which single filter, if removed, would show homes? */
export async function findWaysOut(criteria: Criteria): Promise<(Filter & { total: number })[]> {
  const tried = await Promise.all(filtersInUse(criteria).map(async (filter) => ({ ...filter, total: (await repository.search(filter.without, 0, 1)).total })));
  return tried.filter(({ total }) => total > 0);
}

export const getFeaturedProperties = () => repository.featured(3);

export const isSlug = (slug: string) => /^[a-z0-9-]{1,80}$/.test(slug);

/** One home, or null if it does not exist or may not be shown. */
export const getPropertyDetails = (slug: string) => (isSlug(slug) ? repository.details(slug) : Promise.resolve(null));

/**
 * Up to three other homes for sale: the same area and type first, then the same area, then the same type at a
 * similar price. Uses only the public search, so it follows every visibility rule.
 */
export async function getSimilarProperties(home: PropertyDetails, limit = 3): Promise<PublicProperty[]> {
  const area = findPlace(home.community)?.parent ?? home.community;
  const band = home.price === null ? {} : { minPrice: Math.round(home.price * 0.75), maxPrice: Math.round(home.price * 1.25) };
  const [nearby, alike] = await Promise.all([
    repository.search({ status: "active", sort: "newest", location: area }, 0, 24),
    repository.search({ status: "active", sort: "newest", type: home.type, ...band }, 0, 24),
  ]);
  const score = (other: PublicProperty) =>
    (nearby.homes.some(({ slug }) => slug === other.slug) ? 2 : 0) + (other.type === home.type ? 1.5 : 0) +
    (home.price !== null && other.price !== null && Math.abs(other.price - home.price) <= home.price * 0.25 ? 1 : 0);
  const unique = [...nearby.homes, ...alike.homes].filter((other, index, all) => other.slug !== home.slug && all.findIndex(({ slug }) => slug === other.slug) === index);
  const distance = (other: PublicProperty) => (home.price === null || other.price === null ? Infinity : Math.abs(other.price - home.price));
  return unique.sort((a, b) => score(b) - score(a) || distance(a) - distance(b)).slice(0, limit);
}

export const MAX_SAVED = 50;
export const getPropertiesBySlug = (slugs: string[]) =>
  repository.bySlugs([...new Set(slugs)].filter(isSlug).slice(0, MAX_SAVED));
