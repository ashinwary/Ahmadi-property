import map from "@/data/region-map.json";
import { findPlace, regionNames, regions, type Region } from "@/data/places";
import { hasGuide } from "@/data/communities";
import { RegionMapPicker, type MapPlace } from "./region-map-picker";

/** A map's frame: one area, or all of them. */
export type View = Region | "all";
type Box = [number, number, number, number];
const frameOf = (view: View) => map.views[view] as Box;

/**
 * Only the outlines near the frame. The data covers everything from Oxford County to Durham Region; a page needs
 * the land it shows, plus a margin: a tall map in a wide column shows about 15% more on each side than planned.
 * The map of all areas uses the area outlines, which are simpler than every town's.
 */
function landNear(view: View) {
  const [left, top, width, height] = frameOf(view);
  const near = ([x1, y1, x2, y2]: number[]) =>
    x2! > left - width / 2 && x1! < left + width * 1.5 && y2! > top - height / 3 && y1! < top + height * (4 / 3);
  const shapes = view === "all" ? map.regions : map.places;
  return [...map.context, ...shapes].filter((shape) => shape.path && shape.box && near(shape.box)).map((shape) => shape.path).join("");
}

const WATER_LINES = [92, 68, 47, 29, 13]; // widest first: each covers the inside of the one before

/**
 * The lake and the land around the region. Every map draws the region's own places on top, so the land is
 * defined once and reused for both the shoreline and the fill: the outlines are the largest part of the page.
 */
export function MapBackdrop({ view: region }: { view: View }) {
  const land = landNear(region);
  const [left, top, width, height] = frameOf(region);
  return (
    <>
      <defs>
        <path id={`land-${region}`} d={land} />
        {/* The water lines belong to Lake Ontario, at the foot of the map. Inland lakes near the top edge would
            appear as ripples floating on dark ground, cut off by the frame, so the lines fade out going north. */}
        <linearGradient id={`shore-fade-${region}`} gradientUnits="userSpaceOnUse" x1="0" y1={top} x2="0" y2={top + height}>
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        {/* A wide frame shows more than the planned view. The map data stops about 125 units east and west of
            it, and that straight cut must not be drawn as a shore, so the lines also fade out just past each side. */}
        <linearGradient id={`side-fade-${region}`} gradientUnits="userSpaceOnUse" x1={left - 60} y1="0" x2={left + width + 60} y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset={60 / (width + 120)} stopColor="#fff" stopOpacity="1" />
          <stop offset={1 - 60 / (width + 120)} stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {/* Larger than the frame, for the search map's closer views: the fades' end colours carry on past it. */}
        {(["shore", "side"] as const).map((kind) => (
          <mask key={kind} id={`${kind}-${region}`} maskUnits="userSpaceOnUse" x={left - width} y={top - height} width={width * 3} height={height * 3}>
            <rect x={left - width} y={top - height} width={width * 3} height={height * 3} fill={`url(#${kind}-fade-${region})`} />
          </mask>
        ))}
      </defs>
      <g mask={`url(#side-${region})`}>
        <g className="map-water" mask={`url(#shore-${region})`}>
          {WATER_LINES.map((line, index) => (
            <g key={line} style={{ "--step": WATER_LINES.length - 1 - index } as React.CSSProperties}>
              <use href={`#land-${region}`} stroke="#6f7f90" strokeWidth={line} />
              <use href={`#land-${region}`} stroke="#101d2c" strokeWidth={line - 2} />
            </g>
          ))}
        </g>
      </g>
      <use href={`#land-${region}`} fill="#101d2c" stroke="#101d2c" strokeWidth="2" />
    </>
  );
}

/** Labels read the same size on every map: the Durham map, about 730 units wide, is the measure. */
const labelScaleFor = (view: View) => Math.max(1, Math.round((frameOf(view)[2] / frameOf("durham-region")[2]) * 10) / 10);

/** Where a place on a map leads: its guide when there is one, otherwise the homes there. */
const linkFor = (slug: string, name: string) =>
  hasGuide(slug) ? { href: `/communities/${slug}`, label: `Explore ${name}` } : { href: `/properties?location=${slug}`, label: `See homes in ${name}` };

/** The signature: an area drawn from its shoreline north, with its towns. Shapes are official boundaries. */
export function RegionMap({ region, withLinks = false }: { region: Region; withLinks?: boolean }) {
  const places: MapPlace[] = map.places.flatMap(({ slug, at, path }) => {
    const place = findPlace(slug);
    if (!place || place.region !== region) return [];
    return [{ slug, name: place.name, parent: place.parent, at: [at[0] ?? 0, at[1] ?? 0], path, link: linkFor(slug, place.name) }];
  });
  // Towns first, then the smaller places within them, as in every other list.
  places.sort((a, b) => Number(Boolean(a.parent)) - Number(Boolean(b.parent)) || a.name.localeCompare(b.name));

  return (
    <RegionMapPicker places={places} withLinks={withLinks} viewBox={frameOf(region).join(" ")} regionName={regionNames[region]}
      labelScale={labelScaleFor(region)}>
      <MapBackdrop view={region} />
    </RegionMapPicker>
  );
}

/** Every area the website covers, each leading to its own page. */
export function AreasMap() {
  const places: MapPlace[] = map.regions.map(({ slug, at, path }) => {
    const name = regionNames[slug as Region];
    return { slug, name, label: [name], parent: null, at: [at[0] ?? 0, at[1] ?? 0], path, link: { href: `/communities/${slug}`, label: `Explore ${name}` } };
  });
  places.sort((a, b) => regions.findIndex((r) => r.slug === a.slug) - regions.findIndex((r) => r.slug === b.slug));
  return (
    <RegionMapPicker places={places} withLinks viewBox={frameOf("all").join(" ")} regionName="Areas we cover" listLabel="Areas we cover"
      labelScale={labelScaleFor("all")}>
      <MapBackdrop view="all" />
    </RegionMapPicker>
  );
}

export const mapCredit =
  "Contains information licensed under the Open Government Licence – Ontario, the Open Government Licence – Canada, the Open Government Licence – Toronto and the Open Government Licence – Ontario – Metrolinx.";
