import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { indexable, siteUrl } from "@/config/site";
import { areaPageSlugs } from "@/data/areas";
import { guideSlugs } from "@/data/communities";
import { searchProperties } from "@/features/properties/service";
import type { PublicProperty } from "@/features/properties/types";

const pages = ["/", "/buy", "/sell", "/properties", "/communities", "/about", "/contact", "/consultation", "/privacy", "/terms", "/accessibility"];

/** Homes for sale or sale pending, read at request time. Demonstration homes are never listed. */
async function listedHomes() {
  const homes: PublicProperty[] = [];
  for (const status of ["active", "pending"] as const) {
    for (let page = 1; page <= 20; page++) {
      const found = await searchProperties({ status, sort: "newest" }, page, 100);
      homes.push(...found.homes);
      if (page * 100 >= found.total) break;
    }
  }
  return homes.filter((home) => !home.isDemo);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // a sold home leaves the sitemap at once
  if (!indexable) return [];
  const communities = [...areaPageSlugs(), ...guideSlugs()].map((slug) => `/communities/${slug}`);
  return [
    ...[...pages, ...communities].map((path) => ({ url: `${siteUrl}${path === "/" ? "" : path}` })),
    ...(await listedHomes()).map((home) => ({ url: `${siteUrl}/properties/${home.slug}` })),
  ];
}
