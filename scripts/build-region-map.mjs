// Builds the map data from official open data. Run by hand with: node scripts/build-region-map.mjs
// Writes two files:
//   src/data/places.json      names only (areas, towns, which area each town is in). Small: browsers may load it.
//   src/data/region-map.json  outlines and map views. Large: only server code may import it.
//
// Boundaries: Ontario, "Municipal Boundary - Lower and Single Tier", "Upper Tier and District" and the
//   reserve boundaries in the same service, Open Government Licence - Ontario.
// Smaller places: Natural Resources Canada, Canadian Geographical Names, Open Government Licence - Canada.
import { writeFile } from "node:fs/promises";

const LIO = "https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/LIO_OPEN_DATA/LIO_Open03/MapServer/";
// The projection is fixed at the first map's corner, so coordinates of existing places never move.
const ORIGIN = { west: -80.15, north: 44.7 };
// What is fetched: every municipality touching this box, whole. Wider than the areas, so no map shows a cut edge.
const FETCH = { west: -81.45, south: 42.45, east: -78.2, north: 44.7 };
const SCALE = 1000; // map units per degree of latitude
const SQUEEZE = Math.cos((44 * Math.PI) / 180); // keeps shapes true at this latitude

/** The areas the website covers, in the order they are listed. `upper` is the name in the boundary data. */
const AREAS = [
  { slug: "durham-region", name: "Durham Region", upper: "REGIONAL MUNICIPALITY OF DURHAM" },
  { slug: "toronto", name: "City of Toronto", single: "TORONTO" },
  { slug: "york-region", name: "York Region", upper: "REGIONAL MUNICIPALITY OF YORK" },
  { slug: "peel-region", name: "Peel Region", upper: "REGIONAL MUNICIPALITY OF PEEL" },
  { slug: "halton-region", name: "Halton Region", upper: "REGIONAL MUNICIPALITY OF HALTON" },
  { slug: "niagara-region", name: "Niagara Region", upper: "REGIONAL MUNICIPALITY OF NIAGARA" },
  { slug: "waterloo-region", name: "Waterloo Region", upper: "REGIONAL MUNICIPALITY OF WATERLOO" },
  { slug: "oxford-county", name: "Oxford County", upper: "COUNTY OF OXFORD" },
];
const NAMES = { "NIAGARA-ON-THE-LAKE": "Niagara-on-the-Lake" }; // where title case is wrong
// Canadian Geographical Names identifiers: communities inside a municipality, without a boundary of their own.
const POINTS = {
  FDGDW: ["bowmanville", "clarington"], FATMW: ["courtice", "clarington"], FALWV: ["brooklin", "whitby"],
  FDQBU: ["scarborough", "toronto"], FDQBX: ["north-york", "toronto"],
};

const round = (n) => Math.round(n * 10) / 10;
const project = ([lon, lat]) => [round((lon - ORIGIN.west) * SCALE * SQUEEZE), round((ORIGIN.north - lat) * SCALE)];
const titleCase = (s) => NAMES[s] ?? s.toLowerCase().replace(/(^|[\s-])\w/g, (c) => c.toUpperCase());
const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  const body = await response.json();
  if (body.exceededTransferLimit || body.properties?.exceededTransferLimit) throw new Error(`Too many features from ${url}`);
  return body;
}
const ringsOf = (geometry) => (geometry.type === "Polygon" ? geometry.coordinates : geometry.coordinates.flat());
function area(points) {
  let sum = 0;
  for (let i = 0; i < points.length - 1; i++) sum += points[i][0] * points[i + 1][1] - points[i + 1][0] * points[i][1];
  return sum / 2;
}
function centroid(points) {
  let x = 0, y = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const cross = points[i][0] * points[i + 1][1] - points[i + 1][0] * points[i][1];
    x += (points[i][0] + points[i + 1][0]) * cross;
    y += (points[i][1] + points[i + 1][1]) * cross;
  }
  const a = area(points) * 6;
  return [round(x / a), round(y / a)];
}
/** Douglas-Peucker: fewer points for the land around the areas, which is only background. */
function simplify(ring, tolerance) {
  if (ring.length < 5) return ring;
  const keep = new Uint8Array(ring.length);
  // A ring ends where it starts, so split it at its middle point first: a line from a point to itself measures nothing.
  const middle = ring.length >> 1;
  keep[0] = keep[middle] = keep[ring.length - 1] = 1;
  const stack = [[0, middle], [middle, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = ring[a], [bx, by] = ring[b], length = Math.hypot(bx - ax, by - ay) || 1;
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - ring[i][1]) - (ax - ring[i][0]) * (by - ay)) / length;
      if (d > far) { far = d; at = i; }
    }
    if (far > tolerance) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return ring.filter((_, i) => keep[i]);
}
const boxOf = (rings) => {
  const xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(round);
};
const toPath = (rings) => rings.map((r) => "M" + r.slice(0, -1).map((p) => p.join(" ")).join("L") + "Z").join("");
// The land around the areas drops islands under about 4 km²: at this scale they are specks, not places.
const land = (geometry, tolerance) => ringsOf(geometry)
  .map((ring) => ring.map(project))
  .filter((ring) => ring.length > 3 && Math.abs(area(ring)) > (tolerance ? 300 : 25))
  .map((ring) => (tolerance ? simplify(ring, tolerance) : ring))
  .filter((ring) => ring.length > 3);
const query = (layer, fields, offset, where = "MUNICIPAL_AREA_EXTENT_TYPE <> 'Water'") => LIO + layer + "/query?" + new URLSearchParams({
  where,
  geometry: [FETCH.west, FETCH.south, FETCH.east, FETCH.north].join(","),
  geometryType: "esriGeometryEnvelope", inSR: "4326", outSR: "4326", spatialRel: "esriSpatialRelIntersects",
  outFields: fields, returnGeometry: "true", maxAllowableOffset: String(offset), geometryPrecision: "5", f: "geojson",
});

const areaOfUpper = Object.fromEntries(AREAS.filter((a) => a.upper).map((a) => [a.upper, a.slug]));
const lower = await getJson(query(14, "MUNICIPAL_NAME_SHORTFORM,UPPER_TIER_MUNICIPALITY", 0.0004));
const context = [];
const towns = new Map();
for (const { properties, geometry } of lower.features) {
  const name = properties.MUNICIPAL_NAME_SHORTFORM;
  const region = areaOfUpper[properties.UPPER_TIER_MUNICIPALITY] ?? AREAS.find((a) => a.single === name && !properties.UPPER_TIER_MUNICIPALITY)?.slug;
  if (!region) {
    const rings = land(geometry, 1.2);
    if (rings.length) context.push({ path: toPath(rings), box: boxOf(rings) });
    continue;
  }
  const rings = land(geometry);
  const key = `${region}:${name}`;
  towns.set(key, { name, region, rings: [...(towns.get(key)?.rings ?? []), ...rings] });
}

// First Nations reserve lands are not part of any municipality. Without them their land would show as a lake.
const reserves = await getJson(query(12, "OBJECTID", 0.0004, "1=1"));
for (const { geometry } of reserves.features) {
  const rings = land(geometry, 1.2);
  if (rings.length) context.push({ path: toPath(rings), box: boxOf(rings) });
}

const places = [];
for (const { name, region, rings } of towns.values()) {
  const largest = rings.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
  const display = titleCase(name);
  places.push({ slug: slugOf(display), name: display, region, parent: null, at: centroid(largest), path: toPath(rings), box: boxOf(rings) });
}
for (const [id, [slug, parent]] of Object.entries(POINTS)) {
  const found = await getJson(`https://geogratis.gc.ca/services/geoname/en/geonames/${id}.json`);
  const item = found.items?.[0] ?? found;
  const region = places.find((p) => p.slug === parent)?.region;
  if (!region) throw new Error(`No municipality ${parent} for ${slug}`);
  places.push({ slug, name: item.name, region, parent, at: project([Number(item.longitude), Number(item.latitude)]), path: null, box: null });
}
if (new Set(places.map((p) => p.slug)).size !== places.length) throw new Error("Two places share a slug");
for (const { slug } of AREAS) if (slug !== "toronto" && places.some((p) => p.slug === slug)) throw new Error(`Area ${slug} clashes with a place`);

// Area outlines, for the map of all areas. Toronto has no upper tier: its own boundary is the area.
const upper = await getJson(query(13, "MUNICIPAL_NAME", 0.0008));
const regions = AREAS.map(({ slug, name, upper: upperName }) => {
  const rings = upperName
    ? upper.features.filter((f) => f.properties.MUNICIPAL_NAME === upperName).flatMap((f) => land(f.geometry))
    : places.filter((p) => p.region === slug && p.path).flatMap((p) => towns.get(`${slug}:${p.name.toUpperCase()}`)?.rings ?? []);
  if (!rings.length) throw new Error(`No outline for ${name}`);
  const largest = rings.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
  return { slug, name, at: centroid(largest), path: toPath(rings), box: boxOf(rings) };
});
for (const { slug } of AREAS) if (!places.some((p) => p.region === slug)) throw new Error(`No towns found in ${slug}`);

const views = {};
const frame = (boxes, bottom) => {
  const left = Math.min(...boxes.map((b) => b[0])) - 45, top = Math.min(...boxes.map((b) => b[1])) - 25;
  const right = Math.max(...boxes.map((b) => b[2])) + 45, low = Math.max(...boxes.map((b) => b[3])) + bottom;
  return [left, top, right - left, low - top].map(round);
};
for (const { slug } of AREAS) views[slug] = frame(places.filter((p) => p.region === slug && p.box).map((p) => p.box), 85); // room for the lake
// The map of all areas is wide, and every map fades out over its outer 9% (globals.css): leave that much spare.
{
  const [left, top, width, height] = frame(regions.map((r) => r.box), 60);
  views.all = [left - width * 0.08, top - height * 0.04, width * 1.16, height * 1.08].map(round);
}

const geometry = {
  builtOn: new Date().toISOString().slice(0, 10),
  views,
  context,
  regions: regions.map(({ slug, at, path, box }) => ({ slug, at, path, box })),
  places: places.map(({ slug, at, path, box }) => ({ slug, at, path, box })),
};
const names = {
  regions: AREAS.map(({ slug, name }) => ({ slug, name })),
  places: AREAS.flatMap((a) => places.filter((p) => p.region === a.slug).sort((x, y) => x.name.localeCompare(y.name))).map(({ slug, name, region, parent }) => ({ slug, name, region, parent })),
};
await writeFile(new URL("../src/data/region-map.json", import.meta.url), JSON.stringify(geometry));
await writeFile(new URL("../src/data/places.json", import.meta.url), JSON.stringify(names, null, 1) + "\n");
const kb = (value) => `${(JSON.stringify(value).length / 1024).toFixed(0)} KB`;
console.log(`${places.length} places, geometry ${kb(geometry)} (context ${kb(context)}, areas ${kb(geometry.regions)}), names ${kb(names)}`);
for (const a of AREAS) console.log(a.name, views[a.slug].join(" "), places.filter((p) => p.region === a.slug).map((p) => p.name).join(", "));
