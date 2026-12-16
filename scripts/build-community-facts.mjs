// Builds src/data/community-facts.json from official open data.
// Run by hand when the facts need refreshing: node scripts/build-community-facts.mjs
// It stops if a place or a hand-picked settlement name cannot be confirmed.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const municipalities = {
  pickering: ["PICKERING", "3518001"], ajax: ["AJAX", "3518005"], whitby: ["WHITBY", "3518009"], oshawa: ["OSHAWA", "3518013"],
  clarington: ["CLARINGTON", "3518017"], scugog: ["SCUGOG", "3518020"], uxbridge: ["UXBRIDGE", "3518029"], brock: ["BROCK", "3518039"],
  vaughan: ["VAUGHAN", "3519028"], markham: ["MARKHAM", "3519036"], "richmond-hill": ["RICHMOND HILL", "3519038"],
  toronto: ["TORONTO", "3520005"], mississauga: ["MISSISSAUGA", "3521005"], brampton: ["BRAMPTON", "3521010"],
};
// Chosen for recognition. Each must exist, inside the boundary, in the federal place-name database.
const settlements = {
  pickering: ["Dunbarton", "Rosebank", "Whitevale", "Brougham", "Greenwood", "Claremont"],
  ajax: ["Pickering Village", "Pickering Beach", "Riverside", "Audley"],
  whitby: ["Port Whitby", "West Lynde", "Brooklin", "Myrtle", "Ashburn"],
  oshawa: ["Lakeview Park", "Cedar Dale", "Harmony", "North Oshawa", "Columbus", "Raglan"],
  clarington: ["Courtice", "Bowmanville", "Newcastle Village", "Orono", "Hampton", "Enniskillen", "Tyrone", "Newtonville"],
  scugog: ["Port Perry", "Prince Albert", "Blackstock", "Caesarea", "Greenbank", "Seagrave"],
  uxbridge: ["Uxbridge", "Goodwood", "Coppin's Corners", "Sandford", "Leaskdale", "Zephyr", "Udora"],
  brock: ["Beaverton", "Cannington", "Sunderland", "Gamebridge", "Wilfrid"],
  vaughan: ["Woodbridge", "Maple", "Kleinburg", "Concord", "Thornhill", "Vellore"],
  markham: ["Unionville", "Milliken", "Buttonville", "Box Grove", "Cachet", "Locust Hill"],
  "richmond-hill": ["Oak Ridges", "Richvale", "Elgin Mills", "Jefferson", "Wilcox Lake"],
  toronto: ["Etobicoke", "East York", "Scarborough", "North York", "Cabbagetown", "High Park", "Forest Hill", "Deer Park"],
  scarborough: ["Agincourt", "Bendale", "Birch Cliff", "Cliffcrest", "Highland Creek", "West Hill", "Malvern"],
  "north-york": ["Don Mills", "Willowdale", "Downsview", "Bayview Village", "Henry Farm", "Lansing"],
  brampton: ["Bramalea", "Mount Pleasant", "Castlemore", "Snelgrove", "Huttonville", "Churchville"],
  mississauga: ["Port Credit", "Streetsville", "Clarkson", "Cooksville", "Erin Mills", "Malton", "Meadowvale Village"],
};
// Communities without a published boundary: measured from their official point.
const points = { bowmanville: ["Bowmanville", "clarington"], courtice: ["Courtice", "clarington"], brooklin: ["Brooklin", "whitby"] };

const lio = "https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/LIO_OPEN_DATA/LIO_Open03/MapServer/";
const geonames = "https://geogratis.gc.ca/services/geoname/en/geonames.json?";
const toronto = "https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/";
const boundaryUrl = toronto + "833937f6-e190-49a2-9835-80137cf88c41/resource/4eadc3a3-bafa-44cf-a43f-f99a7fa98eb4/download/former-municipality-boundaries-data-4326.geojson";
const ttcUrl = toronto + "b811ead4-6eaf-4adb-8408-d389fb5a069c/resource/c920e221-7a1c-488b-8c5b-6d8cd4e85eaf/download/completegtfs.zip";
const goUrl = "https://assets.metrolinx.com/raw/upload/Documents/Metrolinx/Open%20Data/GO-GTFS.zip";

const load = async (url, options = {}) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(180000), ...options });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response;
};
const json = async (url) => (await load(url)).json();
const query = (values) => new URLSearchParams(values).toString();

const inRing = ([x, y], ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};
const within = (point, shapes) => shapes.some(([outer, ...holes]) => inRing(point, outer) && !holes.some((hole) => inRing(point, hole)));
const polygons = (geometry) => (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates);
const km = ([x1, y1], [x2, y2]) => {
  const r = Math.PI / 180;
  const a = Math.sin(((y2 - y1) * r) / 2) ** 2 + Math.cos(y1 * r) * Math.cos(y2 * r) * Math.sin(((x2 - x1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};

function csv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (const c of text.replace(/^﻿/, "").replace(/\r/g, "") + "\n") {
    if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) { row.push(cell); cell = ""; }
    else if (c === "\n" && !quoted) { row.push(cell); cell = ""; if (row.length > 1) rows.push(row); row = []; }
    else cell += c;
  }
  const [head, ...body] = rows;
  return body.map((values) => Object.fromEntries(head.map((name, i) => [name, values[i]])));
}

/** Stations where a route of the given type stops, from a published timetable. */
async function timetable(url, types) {
  const folder = mkdtempSync(join(tmpdir(), "timetable-"));
  try {
    const file = join(folder, "feed.zip");
    writeFileSync(file, Buffer.from(await (await load(url)).arrayBuffer()));
    const read = (name) => execFileSync("unzip", ["-p", file, name], { maxBuffer: 2 ** 30 }).toString("utf8");
    const routes = new Map(csv(read("routes.txt")).filter((r) => types.includes(r.route_type)).map((r) => [r.route_id, r]));
    const trips = new Map(csv(read("trips.txt")).filter((t) => routes.has(t.route_id)).map((t) => [t.trip_id, t.route_id]));
    const lines = new Map();
    const [head, ...times] = read("stop_times.txt").replace(/^﻿/, "").split(/\r?\n/);
    const columns = head.split(","), tripAt = columns.indexOf("trip_id"), stopAt = columns.indexOf("stop_id");
    for (const line of times) {
      const cells = line.split(","), route = trips.get(cells[tripAt]);
      if (route) (lines.get(cells[stopAt]) ?? lines.set(cells[stopAt], new Set()).get(cells[stopAt])).add(route);
    }
    return csv(read("stops.txt")).filter((s) => lines.has(s.stop_id)).map((s) => ({
      name: s.stop_name, at: [Number(s.stop_lon), Number(s.stop_lat)],
      routes: [...lines.get(s.stop_id)].map((id) => routes.get(id)),
    }));
  } finally { rmSync(folder, { recursive: true, force: true }); }
}

const shapes = {};
const boundaries = await json(lio + "14/query?" + query({
  where: `MUNICIPAL_NAME_SHORTFORM IN (${Object.values(municipalities).map(([name]) => `'${name}'`)}) AND MUNICIPAL_AREA_EXTENT_TYPE <> 'Water'`,
  outFields: "MUNICIPAL_NAME_SHORTFORM", outSR: "4326", returnGeometry: "true", maxAllowableOffset: "0.0003", geometryPrecision: "5", f: "geojson",
}));
for (const { properties, geometry } of boundaries.features) {
  const slug = Object.keys(municipalities).find((key) => municipalities[key][0] === properties.MUNICIPAL_NAME_SHORTFORM);
  (shapes[slug] ??= []).push(...polygons(geometry));
}
for (const { properties, geometry } of (await json(boundaryUrl)).features) {
  const name = Object.values(properties).find((value) => /^(scarborough|north york)$/i.test(String(value)));
  if (name) shapes[name.toLowerCase().replace(" ", "-")] = polygons(geometry);
}

const census = [];
for (const [, code] of Object.values(municipalities)) { // one at a time: the service refuses larger requests
  census.push(...csv(await (await load(
    `https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,DF_CSD/A5.2021A0005${code}.1.1+41+42+43+44+45+46+47.1`,
    { headers: { Accept: "application/vnd.sdmx.data+csv", "Accept-Language": "en" } })).text()));
}
const figure = (code, id) => Number(census.find((r) => r.REF_AREA.endsWith(code) && r.CHARACTERISTIC === String(id))?.OBS_VALUE ?? NaN);

const clean = (name) => name.replace(/\s+-\s+(Northbound|Southbound|Eastbound|Westbound|Subway|LRT).*$/i, "").replace(/ Platform.*$/i, "").trim();
const go = await timetable(goUrl, ["2"]);
const goBus = await timetable(goUrl, ["3"]);
const ttc = await timetable(ttcUrl, ["0", "1"]).then((all) => all.filter((s) => s.routes.some((r) => r.route_type === "1")));
const union = go.find((s) => /^Union Station/.test(s.name));
if (!union) throw new Error("Union Station not found in the GO timetable");
const parks = await json(lio + "4/query?" + query({
  where: "1=1", geometry: "-80,43.4,-78.4,44.6", geometryType: "esriGeometryEnvelope", inSR: "4326", outSR: "4326",
  spatialRel: "esriSpatialRelIntersects", returnGeometry: "true", maxAllowableOffset: "0.001", outFields: "COMMON_SHORT_NAME", f: "geojson",
}));

const officialPoint = async (name, shape) => {
  const found = (await json(geonames + query({ q: name, num: "200" }))).items
    .filter((i) => i.name === name && i.status?.code === "official" && within([+i.longitude, +i.latitude], shape));
  return found[0] && [+found[0].longitude, +found[0].latitude];
};
const unique = (list) => [...new Set(list)].sort((a, b) => a.localeCompare(b));

const facts = {};
for (const slug of [...Object.keys(municipalities), "scarborough", "north-york", ...Object.keys(points)]) {
  const parent = points[slug]?.[1] ?? (["scarborough", "north-york"].includes(slug) ? "toronto" : slug);
  const shape = points[slug] ? null : shapes[slug];
  if (!points[slug] && !shape) throw new Error(`No boundary for ${slug}`);
  const names = [];
  for (const name of settlements[slug] ?? []) {
    if (await officialPoint(name, shape)) names.push(name);
    else console.warn(`Dropped: ${name} is not confirmed inside ${slug}`);
  }
  const xs = shape?.flat(2).map((p) => p[0]), ys = shape?.flat(2).map((p) => p[1]);
  const at = points[slug] ? await officialPoint(points[slug][0], shapes[parent])
    : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  if (!at) throw new Error(`No official point for ${slug}`);
  const inside = (list) => (shape ? list.filter((s) => within(s.at, shape)) : []);
  const nearest = go.map((s) => ({ name: s.name, km: km(at, s.at) })).sort((a, b) => a.km - b.km)[0];
  const code = municipalities[parent][1], homes = figure(code, 41);
  facts[slug] = {
    censusArea: parent, population: figure(code, 1), homes,
    homeTypes: { detached: figure(code, 42), semi: figure(code, 43), row: figure(code, 44), duplex: figure(code, 45), lowRise: figure(code, 46), highRise: figure(code, 47) },
    settlements: names,
    goStations: unique(inside(go).map((s) => clean(s.name))),
    goLines: unique(inside(go).flatMap((s) => s.routes.map((r) => r.route_long_name))),
    goBuses: unique(inside(goBus).flatMap((s) => s.routes.map((r) => r.route_short_name.replace(/[A-Z]+$/, "")))),
    subway: unique(inside(ttc).map((s) => clean(s.name))),
    // Only for places measured from a point: straight-line distance to the closest GO train station.
    nearestGo: points[slug] ? { name: clean(nearest.name), km: Math.round(nearest.km) } : null,
    parks: shape ? unique(parks.features.filter((f) => polygons(f.geometry).some(([ring]) => ring.some((p) => within(p, shape)))).map((f) => f.properties.COMMON_SHORT_NAME)) : [],
  };
  if (![facts[slug].population, homes, ...Object.values(facts[slug].homeTypes)].every(Number.isFinite)) throw new Error(`Census gap for ${slug}`);
}
const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
writeFileSync(new URL("../src/data/community-facts.json", import.meta.url), JSON.stringify({ checked: today, places: facts }, null, 1) + "\n");
for (const [slug, f] of Object.entries(facts)) console.log(slug, JSON.stringify(f));
