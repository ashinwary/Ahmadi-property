import { MapBackdrop } from "@/components/site/region-map";
import map from "@/data/region-map.json";
import { findPlace, type Region } from "@/data/places";

/** A quiet version of the region map that shows where one community is. */
export function LocatorMap({ slug, region }: { slug: string; region: Region }) {
  const places = map.places.filter((place) => findPlace(place.slug)?.region === region);
  const here = places.find((place) => place.slug === slug);
  return (
    <div data-seen="true">
      <svg viewBox={map.views[region].join(" ")} className="map-figure mx-auto block max-h-[34rem] w-full" aria-hidden="true">
        <MapBackdrop view={region} />
        {places.filter((place) => place.path).map((place) => (
          <path key={place.slug} d={place.path ?? ""} className="map-area pointer-events-none" data-place={place.slug}
            data-selected={place.slug === slug} />
        ))}
        {here && !here.path && <circle cx={here.at[0]} cy={here.at[1]} r="13" fill="#c5a46d" stroke="#101d2c" strokeWidth="3" />}
      </svg>
    </div>
  );
}

/**
 * Where one area sits among all the areas the website covers. Just the eight outlines: the page's own map, further
 * down, draws the land and the lake, and drawing them twice would make the page half as heavy again.
 */
export function AreaLocator({ region }: { region: Region }) {
  return (
    <div data-seen="true">
      <svg viewBox={map.views.all.join(" ")} className="map-figure mx-auto block max-h-[34rem] w-full" aria-hidden="true">
        {map.regions.map((area) => (
          <path key={area.slug} d={area.path} className="map-area pointer-events-none" data-place={area.slug} data-selected={area.slug === region} />
        ))}
      </svg>
    </div>
  );
}
