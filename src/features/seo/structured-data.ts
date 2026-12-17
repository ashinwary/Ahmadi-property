import { identity, isPlaceholder } from "@/config/identity";
import { siteUrl } from "@/config/site";
import { regions } from "@/data/places";
import type { PropertyDetails } from "@/features/properties/types";

/**
 * Structured data for search engines (schema.org). Only facts shown on the page, never ratings or reviews, and
 * nothing while a detail is still a placeholder.
 */
type Thing = Record<string, unknown>;
const url = (path: string) => `${siteUrl}${path === "/" ? "" : path}`;

/** The business, once its registered name and contact details are entered. */
export function business(): Thing | null {
  const { brandFull, brokerageName, phone, email, address } = identity;
  if ([brandFull, brokerageName, phone, email, address].some(isPlaceholder)) return null;
  return {
    "@context": "https://schema.org", "@type": "RealEstateAgent", name: brandFull, url: url("/"), telephone: phone, email, address,
    areaServed: regions.map(({ name }) => ({ "@type": "AdministrativeArea", name })),
    parentOrganization: { "@type": "Organization", name: brokerageName },
  };
}

export const breadcrumbs = (trail: [name: string, path: string][]): Thing => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: trail.map(([name, path], index) => ({ "@type": "ListItem", position: index + 1, name, item: url(path) })),
});

/** A home for sale. Demonstration homes and homes no longer on the market get none. */
export function listing(home: PropertyDetails): Thing | null {
  if (home.isDemo || (home.status !== "active" && home.status !== "pending")) return null;
  return {
    "@context": "https://schema.org", "@type": "RealEstateListing", name: home.title, url: url(`/properties/${home.slug}`),
    datePosted: home.listedAt.slice(0, 10),
    ...(home.price !== null ? { offers: { "@type": "Offer", price: home.price, priceCurrency: "CAD", availability: home.status === "active" ? "https://schema.org/InStock" : "https://schema.org/LimitedAvailability" } } : {}),
  };
}

/** For a <script type="application/ld+json">. "<" is escaped so the text cannot close the script element. */
export const asScript = (data: Thing) => JSON.stringify(data).replace(/</g, "\\u003c");
