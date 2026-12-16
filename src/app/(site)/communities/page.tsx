import type { Metadata } from "next";
import Link from "next/link";
import { AreasMap } from "@/components/site/region-map";
import { areaPageSlugs } from "@/data/areas";
import { communities, guideSlugs, hasGuide } from "@/data/communities";
import { findPlace, placesIn, regions, serviceArea } from "@/data/places";

export const metadata: Metadata = {
  title: "Communities and areas we cover",
  description: `Eight areas across ${serviceArea}, with guides to ${guideSlugs().length} communities and sourced facts about homes, transit and parks.`,
  alternates: { canonical: "/communities" },
};

const counting = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

export default function CommunitiesPage() {
  return (
    <>
      <section className="shell pt-20 pb-4 lg:pt-28">
        <h1 className="max-w-[13ch] text-display">Know the place before the house</h1>
        <p className="mt-7 max-w-[54ch] text-lead">
          {counting[regions.length]?.replace(/^./, (c) => c.toUpperCase())} areas, from Durham Region to Oxford County. Each area page lists its
          towns and its homes; {counting[guideSlugs().length] ?? guideSlugs().length} communities also have a full guide that names its sources.
        </p>
      </section>

      <section className="on-navy mt-12">
        <div className="shell py-20 lg:py-24">
          <h2 className="text-h1">Choose an area</h2>
          <p className="mt-4 mb-12 max-w-[54ch] text-lead text-mist">Every outline is an official boundary.</p>
          <AreasMap />
        </div>
      </section>

      {regions.map(({ slug: region, name }) => {
        const guides = placesIn(region).filter((place) => hasGuide(place.slug));
        const others = placesIn(region).filter((place) => !hasGuide(place.slug) && !place.parent);
        const page = areaPageSlugs().includes(region as never) ? `/communities/${region}` : null;
        return (
          <section key={region} className="shell grid gap-x-[min(4vw,4rem)] gap-y-8 py-16 lg:grid-cols-12 lg:py-20">
            <div className="lg:col-span-4">
              <h2 className="text-h2">{name}</h2>
              {page && <p className="mt-3"><Link className="text-link inline-flex min-h-11 items-center" href={page}>About {name}</Link></p>}
            </div>
            <div className="lg:col-span-8">
              {guides.length > 0 && (
                <ul className="border-t border-outline">
                  {guides.map(({ slug, name: town, parent }) => (
                    <li key={slug} className="border-b border-grey">
                      <Link href={`/communities/${slug}`} className="group grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-baseline">
                        <span className="font-serif text-h3 text-navy underline decoration-transparent decoration-1 underline-offset-8 transition-colors group-hover:decoration-bronze">{town}</span>
                        <span>
                          {communities[slug]?.summary}
                          {parent && <span className="block text-small text-slate">Part of {findPlace(parent)?.name}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {others.length > 0 && (
                <div className={guides.length ? "mt-8" : "border-t border-outline pt-5"}>
                  <h3 className="text-small font-medium text-slate">{guides.length ? "Homes in the other towns" : "Homes by town"}</h3>
                  <ul className="mt-2 flex flex-wrap gap-x-7">
                    {others.map(({ slug, name: town }) => (
                      <li key={slug}><Link className="text-link inline-flex min-h-11 items-center" href={`/properties?location=${slug}`}>{town}</Link></li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
}
