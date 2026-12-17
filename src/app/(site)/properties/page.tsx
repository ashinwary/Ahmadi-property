import type { Metadata } from "next";
import { ListingPicture } from "@/components/property/listing-picture";
import Link from "next/link";
import { PropertyCard, PropertyRow } from "@/components/property/property-card";
import { SavedLink } from "@/components/property/saved-link";
import { Filters, SortMenu } from "@/components/search/filters";
import { ResultsMap } from "@/components/search/results-map";
import { MapBackdrop } from "@/components/site/region-map";
import { ButtonLink } from "@/components/ui/button";
import { findLocation, findPlace, placeGroups, serviceArea, serviceAreaShort } from "@/data/places";
import map from "@/data/region-map.json";
import type { PublicProperty } from "@/features/properties/types";
import { filtersInUse, readParams, searchHref, sortChoices, viewChoices, type View } from "@/features/properties/criteria";
import { findWaysOut, MAP_LIMIT, PAGE_SIZE, searchProperties } from "@/features/properties/service";

export async function generateMetadata({ searchParams }: PageProps<"/properties">): Promise<Metadata> {
  const { criteria, view, page } = readParams(await searchParams);
  const { location } = criteria;
  // One indexable page per place: the plain list. Filtered, sorted, map and later pages point search engines to it.
  const plain = searchHref({ ...criteria, q: undefined, minPrice: undefined, maxPrice: undefined, type: undefined, beds: undefined, baths: undefined, status: "active", sort: "newest" });
  const narrowed = searchHref(criteria, view, page) !== plain;
  const place = location ? findLocation(location)?.name : undefined;
  return {
    title: place ? `Homes in ${place}` : `Properties in ${serviceAreaShort}`,
    description: `Search homes${place ? ` in ${place}` : ` across ${serviceArea}`} by price, type, bedrooms and bathrooms.`,
    alternates: { canonical: plain },
    ...(narrowed ? { robots: { index: false, follow: true } } : {}),
  };
}

/** The map shows only the towns that have results, so the page carries no outline it does not draw. */
function resultsMap(homes: PublicProperty[]) {
  const towns = new Set(homes.map((home) => home.community));
  const areas = map.places.filter(({ slug }) => towns.has(slug))
    .map(({ slug, at, path }) => ({ slug, name: findPlace(slug)?.name ?? slug, at: [at[0] ?? 0, at[1] ?? 0] as [number, number], path }));
  const inAreas = new Set(homes.map((home) => findPlace(home.community)?.region));
  const [only] = inAreas;
  return { areas, view: inAreas.size === 1 && only ? only : ("all" as const) };
}
const homeCount = (count: number) => `${count} ${count === 1 ? "home" : "homes"}`;

export default async function PropertiesPage({ searchParams }: PageProps<"/properties">) {
  const { criteria, view, page: wanted } = readParams(await searchParams);
  const onMap = view === "map";
  const { homes, total, page, pages } = await searchProperties(criteria, onMap ? 1 : wanted, onMap ? MAP_LIMIT : PAGE_SIZE);
  const filters = filtersInUse(criteria);
  const place = criteria.location ? findLocation(criteria.location)?.name : undefined;
  const results = resultsMap(homes);

  return (
    <div className="shell py-14 lg:py-20">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <h1 className="text-h1">{place ? `Homes in ${place}` : "Properties"}</h1>
        <SavedLink className="text-link inline-flex min-h-11 items-center" />
      </div>

      <div className="mt-10 grid gap-x-12 gap-y-8 lg:grid-cols-[min(15rem,28%)_minmax(0,1fr)]">
        <Filters criteria={criteria} view={view} groups={placeGroups} count={filters.length} />
        <section aria-labelledby="results" className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-outline pb-4">
            <h2 id="results" className="text-h3"><span role="status">{total === 0 ? "No homes match" : `${homeCount(total)} found`}</span></h2>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <SortMenu criteria={criteria} view={view} choices={sortChoices} />
              <nav aria-label="View">
                <ul className="flex flex-wrap gap-x-5">
                  {(Object.entries(viewChoices) as [View, string][]).map(([value, label]) => (
                    <li key={value}>
                      <Link href={searchHref(criteria, value)} scroll={false} aria-current={value === view ? "true" : undefined}
                        className="flex min-h-11 items-center border-b-2 border-transparent hover:border-outline aria-[current=true]:border-navy aria-[current=true]:font-semibold">{label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>

          {filters.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-3" aria-label="Filters in use">
              {filters.map(({ name, label, without }) => (
                <li key={name}>
                  <Link href={searchHref(without, view)} scroll={false} aria-label={`Remove ${name}: ${label}`}
                    className="flex min-h-11 items-center gap-2 rounded-control border border-outline bg-white px-3 text-small hover:border-navy">
                    <span className="wrap-anywhere">{label}</span><span aria-hidden="true">×</span>
                  </Link>
                </li>
              ))}
              <li><Link href={searchHref({ status: "active", sort: criteria.sort }, view)} scroll={false} className="text-link flex min-h-11 items-center">Clear all</Link></li>
            </ul>
          )}

          {total === 0 ? <NoHomes ways={await findWaysOut(criteria)} view={view} filtered={filters.length > 0} /> : (
            <div className="mt-8">
              {view === "grid" && (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-x-8 gap-y-12">
                  {homes.map((home) => <li key={home.slug}><PropertyCard property={home} image={<ListingPicture property={home} />} /></li>)}
                </ul>
              )}
              {view === "list" && (
                <ul className="-mt-8">
                  {homes.map((home) => <li key={home.slug} className="border-b border-grey"><PropertyRow property={home} image={<ListingPicture property={home} />} /></li>)}
                </ul>
              )}
              {onMap && <ResultsMap key={searchHref(criteria)} homes={homes} areas={results.areas}><MapBackdrop view={results.view} /></ResultsMap>}
              {!onMap && pages > 1 && (
                <nav aria-label="Pages of results" className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-outline pt-5">
                  <p>Page {page} of {pages}</p>
                  <div className="flex flex-wrap gap-4">
                    {page > 1 && <ButtonLink look="outline" href={searchHref(criteria, view, page - 1)}>Previous page</ButtonLink>}
                    {page < pages && <ButtonLink look="outline" href={searchHref(criteria, view, page + 1)}>Next page</ButtonLink>}
                  </div>
                </nav>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function NoHomes({ ways, view, filtered }: { ways: Awaited<ReturnType<typeof findWaysOut>>; view: View; filtered: boolean }) {
  return (
    <div className="max-w-[60ch] py-12">
      <p className="text-lead">{filtered ? "No home has everything you chose." : "No homes are listed right now."}</p>
      {ways.length > 0 && (
        <>
          <p className="mt-5">Changing one thing would help:</p>
          <ul className="mt-2">
            {ways.map(({ name, label, without, total }) => (
              <li key={name}><Link href={searchHref(without, view)} scroll={false} className="text-link inline-flex min-h-11 items-center">See {homeCount(total)} by removing: {label}</Link></li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-6">Tell us what you are looking for, and we can let you know if something suitable comes up.</p>
      <div className="mt-5"><ButtonLink href="/contact">Describe what you want</ButtonLink></div>
    </div>
  );
}
