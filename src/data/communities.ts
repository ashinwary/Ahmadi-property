import facts from "./community-facts.json";
import map from "./region-map.json";
import { findPlace } from "./places";

type Source = { label: string; url: string };
type Highlight = { title: string; text: string; source: Source };
type Community = { summary: string; intro: string; highlights: Highlight[] };

const rougeVisit = { label: "Parks Canada", url: "https://parks.canada.ca/pn-np/on/rouge/visit" };
const claringtonShore = {
  label: "Municipality of Clarington",
  url: "https://www.clarington.net/parks-and-recreation/outdoor-recreation-and-nature/waterfront-and-boat-launches/",
};
const brooklinDowntown = { label: "Town of Whitby", url: "https://www.whitby.ca/explore-and-enjoy/downtowns-whitby-and-brooklin/" };
const oshawaShore = { label: "City of Oshawa", url: "https://www.oshawa.ca/explore-play/waterfront/" };
const ajaxShore = { label: "Town of Ajax", url: "https://www.ajax.ca/en/play-and-discover/waterfront.aspx" };
const bramptonParks = {
  label: "City of Brampton",
  url: "https://www.brampton.ca/EN/Arts-Culture-Tourism/Experience-Brampton/Activities-and-Attractions/Pages/Parks-and-Conservation-Areas.aspx",
};

/**
 * Each highlight was read on its linked official page on 2026-12-08. Introductions use only those
 * pages, official boundaries and the federal place-name database.
 * Do not add a claim without a source, and do not describe who lives somewhere:
 * the Human Rights Code applies to how housing is advertised.
 */
export const communities: Record<string, Community> = {
  pickering: {
    summary: "Frenchman's Bay, a lakeside trail and hamlets to the north",
    intro: "Pickering begins at Lake Ontario, where the shoreline opens into Frenchman's Bay, and runs north to hamlets such as Whitevale and Claremont. It is the first Durham community east of Toronto.",
    highlights: [
      { title: "Along the lake", text: "The waterfront trail is mapped in three parts: 3.5 km from the Rouge River to Frenchman's Bay, 4.7 km around the bay, and 4.2 km on to the Ajax border. Check the City's page for closures.", source: { label: "City of Pickering", url: "https://www.pickering.ca/parks-recreation-culture/waterfront/waterfront-trail/" } },
      { title: "Nautical Village", text: "Marinas, a yacht club and local businesses sit beside the bay, with concerts at Millennium Square.", source: { label: "City of Pickering", url: "https://www.pickering.ca/parks-recreation-culture/waterfront/nautical-village/" } },
      { title: "Rouge National Urban Park", text: "The national park spans parts of Pickering, Toronto, Markham and Uxbridge.", source: rougeVisit },
    ],
  },
  ajax: {
    summary: "A public shoreline across the whole south side of town",
    intro: "Ajax meets Lake Ontario along its entire southern edge, and the shoreline is open to the public. Pickering Village, despite its name, is in Ajax.",
    highlights: [
      { title: "The waterfront trail", text: "More than seven kilometres of paved trail follow the lake, as part of the longer Waterfront Trail and the Trans Canada Trail.", source: ajaxShore },
      { title: "Rotary Park", text: "At the mouth of Duffins Creek, with a beach, fishing and a small launch for canoes and kayaks.", source: ajaxShore },
      { title: "Lion's Point", text: "The highest point on the Ajax waterfront, about 20 metres above the shore.", source: ajaxShore },
    ],
  },
  whitby: {
    summary: "Two downtowns, a harbour and more than 60 km of trails",
    intro: "Whitby has a harbour on Lake Ontario and two downtowns: its own, and the one in the village of Brooklin to the north.",
    highlights: [
      { title: "Port Whitby Marina", text: "A full-service marina with 420 slips, set in a natural harbour on Lake Ontario.", source: { label: "Town of Whitby", url: "https://www.whitby.ca/explore-and-enjoy/marina/" } },
      { title: "Trails", text: "The Town counts more than 60 km of local trails for walking, cycling and hiking.", source: { label: "Town of Whitby", url: "https://www.whitby.ca/explore-and-enjoy/parks-and-recreation/trails/" } },
    ],
  },
  oshawa: {
    summary: "Second Marsh, Lakeview Park and the peony garden",
    intro: "Oshawa stretches from a Lake Ontario beach and a protected marsh, along Oshawa Creek, to Columbus and Raglan in the north.",
    highlights: [
      { title: "Oshawa Second Marsh", text: "A 123-hectare, provincially significant wetland in the southeast of the city, with boardwalks and lookout towers open to the public.", source: oshawaShore },
      { title: "The waterfront parks", text: "Lakeview Park has the beach and the museum. A bridge over Oshawa Creek connects it with Ed Broadbent Waterfront Park.", source: oshawaShore },
      { title: "Oshawa Valley Botanical Gardens", text: "The peony garden holds more than 300 varieties and usually blooms from late May to the last week of June.", source: { label: "City of Oshawa", url: "https://www.oshawa.ca/explore-play/parks-and-trails/gardens/oshawa-valley-botanical-gardens/" } },
    ],
  },
  clarington: {
    summary: "Four downtowns and about 30 km of Lake Ontario shore",
    intro: "Clarington is a municipality of separate towns and hamlets at the eastern end of Durham. Bowmanville, Courtice, Newcastle and Orono each have their own downtown.",
    highlights: [
      { title: "The shoreline", text: "About 30 km of waterfront, with public access at eight locations.", source: claringtonShore },
      { title: "Samuel Wilmot Nature Area", text: "A 77-hectare natural area beside the lake in Newcastle, with trails and viewing platforms.", source: claringtonShore },
      { title: "Festivals and motorsport", text: "The Apple Festival in Bowmanville, the Orono Fair and Canadian Tire Motorsport Park are all in the municipality.", source: { label: "Municipality of Clarington", url: "https://www.clarington.net/invest-clarington/community-profile/downtown-destinations/" } },
    ],
  },
  bowmanville: {
    summary: "A historic downtown joined to the lake by the valley trail",
    intro: "Bowmanville is one of Clarington's four downtowns and home to its municipal offices. The town reaches Lake Ontario at Port Darlington.",
    highlights: [
      { title: "From downtown to the lake", text: "A 600-metre extension carries the Bowmanville Valley Trail under Highway 401 to the Waterfront Trail.", source: { label: "Municipality of Clarington", url: "https://www.clarington.net/news/posts/new-bowmanville-valley-trail-extension-links-kilometres-of-trail-through-downtown-to-the-waterfront/" } },
      { title: "Port Darlington beaches", text: "West Beach has sand and a summer access mat. East Beach has a playground, a water play area and a small beach.", source: claringtonShore },
    ],
  },
  courtice: {
    summary: "Clarington's western community, beside Darlington Provincial Park",
    intro: "Courtice is the part of Clarington closest to Oshawa. Its southern edge is a bluff above Lake Ontario.",
    highlights: [
      { title: "Courtice Waterfront Trail", text: "About 1.3 km of paved trail on top of the bluff. The views are over the lake, but there is no way down to the water.", source: claringtonShore },
      { title: "Darlington Provincial Park", text: "A provincial park with campsites and a boat launch, on Darlington Park Road.", source: claringtonShore },
    ],
  },
  brooklin: {
    summary: "A village centre protected as a heritage district",
    intro: "Brooklin is a village within the Town of Whitby. It has its own historic downtown, community centre and library branch.",
    highlights: [
      { title: "The heritage district", text: "Downtown Brooklin is a designated heritage conservation district under the Ontario Heritage Act. Ask what that means for exterior changes before buying inside it.", source: brooklinDowntown },
      { title: "Grass Park and the community centre", text: "Grass Park is at the centre of the village. The community centre nearby includes the library branch and a gymnasium.", source: brooklinDowntown },
    ],
  },
  uxbridge: {
    summary: "Oak Ridges Moraine country with its own provincial park",
    intro: "Uxbridge is a township on the Oak Ridges Moraine. The town of Uxbridge is its centre, with smaller places such as Goodwood, Leaskdale and Zephyr around it.",
    highlights: [
      { title: "Uxbridge Urban Provincial Park", text: "The park protects 532 hectares of the moraine.", source: { label: "Government of Ontario", url: "https://www.ontario.ca/page/uxbridge-urban-provincial-park-management-plan" } },
      { title: "Trails", text: "The local trail guide lists each route with its length, difficulty, surface and parking.", source: { label: "Discover Uxbridge", url: "https://discoveruxbridge.ca/trails/" } },
      { title: "Rouge National Urban Park", text: "The national park's lands extend into Uxbridge.", source: rougeVisit },
    ],
  },
  scugog: {
    summary: "Port Perry and the countryside around Lake Scugog",
    intro: "Scugog is a township on the shores of Lake Scugog. Port Perry has the township offices and the waterfront downtown, with countryside and small hamlets around it.",
    highlights: [
      { title: "Downtown Port Perry", text: "The Township describes its character as countryside, small hamlets and the heritage of downtown Port Perry, on the shore of the lake.", source: { label: "Township of Scugog", url: "https://www.scugog.ca/parks-recreation-culture/scugog-tourism/" } },
      { title: "Parks in town", text: "Palmer Park and Joe Fowler Park are both on Water Street in Port Perry.", source: { label: "Township of Scugog", url: "https://www.scugog.ca/parks-recreation-culture/parks-trails-and-conservation-areas/parks-and-playgrounds/" } },
    ],
  },
  brock: {
    summary: "Lake Simcoe, and the towns of Beaverton, Cannington and Sunderland",
    intro: "Brock is Durham's northernmost township, on the east shore of Lake Simcoe. The Township puts it about an hour and a half from Toronto.",
    highlights: [
      { title: "Three towns", text: "Beaverton stands where the Beaver River meets the lake. Cannington and Sunderland are inland. In winter, Beaverton's harbour is a busy base for ice fishing.", source: { label: "Township of Brock", url: "https://www.townshipofbrock.ca/resident-services/about-brock-township/" } },
      { title: "Beaverton Harbour Park", text: "A park on the shore of Lake Simcoe, with a beach and marina.", source: { label: "Township of Brock", url: "https://www.townshipofbrock.ca/recreation-and-events/parks-and-trails/" } },
    ],
  },
  toronto: {
    summary: "The city's 158 official neighbourhoods, from the islands north",
    intro: "Toronto is many housing markets in one city. Choosing the neighbourhood and the kind of home usually comes before choosing the home itself.",
    highlights: [
      { title: "158 neighbourhoods", text: "The City publishes a profile of each one, which is a useful place to compare areas on facts.", source: { label: "City of Toronto", url: "https://www.toronto.ca/city-government/data-research-maps/neighbourhoods-communities/neighbourhood-profiles/" } },
      { title: "The waterfront", text: "The City lists 10 designated swimming beaches, and the Toronto Islands are a park facing the skyline.", source: { label: "City of Toronto", url: "https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/" } },
      { title: "Buying costs", text: "Homes in Toronto may carry the City's own land transfer tax as well as Ontario's.", source: { label: "Government of Ontario", url: "https://www.ontario.ca/document/land-transfer-tax" } },
    ],
  },
  scarborough: {
    summary: "Toronto's east side, above the Scarborough Bluffs",
    intro: "Scarborough is the eastern part of Toronto and the part that borders Durham. Agincourt, Malvern, Birch Cliff and Highland Creek are all within it.",
    highlights: [
      { title: "The Scarborough Bluffs", text: "The cliffs run for about 15 km along Lake Ontario, from the Eastern Beaches to East Point Park.", source: { label: "City of Toronto", url: "https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/scarborough-bluffs/" } },
      { title: "Rouge National Urban Park", text: "The national park extends into Toronto. Its landscapes include forest, farms, marsh and a beach on Lake Ontario.", source: rougeVisit },
    ],
  },
  "north-york": {
    summary: "North Toronto, with subway stations and Edwards Gardens",
    intro: "North York is the northern part of Toronto, from Downsview in the west to Don Mills in the east.",
    highlights: [
      { title: "Edwards Gardens", text: "Privately owned until the City bought it in 1955. It has an extensive rockery in the valley, with perennials and roses above. The Toronto Botanical Garden is on the same site.", source: { label: "City of Toronto", url: "https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/gardens-and-horticulture/public-gardens/feature-garden-parks/" } },
      { title: "Neighbourhood by neighbourhood", text: "The City of Toronto publishes a separate profile for each of its 158 neighbourhoods, including those in North York.", source: { label: "City of Toronto", url: "https://www.toronto.ca/city-government/data-research-maps/neighbourhoods-communities/neighbourhood-profiles/" } },
      { title: "Buying costs", text: "North York is within Toronto, so a purchase may carry the City's land transfer tax as well as Ontario's.", source: { label: "Government of Ontario", url: "https://www.ontario.ca/document/land-transfer-tax" } },
    ],
  },
  markham: {
    summary: "Unionville, Toogood Pond and the Rouge River valley",
    intro: "Markham lies directly north of Scarborough and west of Pickering. Unionville, Milliken and Buttonville are among the communities within the city.",
    highlights: [
      { title: "Rouge Valley Trail", text: "A multi-use trail for walking and cycling that the City has been building in phases to connect neighbourhoods.", source: { label: "City of Markham", url: "https://www.markham.ca/about-city-markham/news/news-releases/markham-opens-next-phase-rouge-valley-trail" } },
      { title: "City parks", text: "Toogood Pond and Milne Dam Conservation Park are both in the City's parks listing.", source: { label: "City of Markham", url: "https://www.markham.ca/sports-recreation-fitness/parks-trails/parks" } },
      { title: "Rouge National Urban Park", text: "The national park spans parts of Markham, Toronto, Pickering and Uxbridge.", source: rougeVisit },
    ],
  },
  "richmond-hill": {
    summary: "Lake Wilcox, a historic observatory and 162 km of trails",
    intro: "Richmond Hill runs north from Markham and Vaughan to Oak Ridges and Lake Wilcox.",
    highlights: [
      { title: "Parks and trails", text: "The City counts 171 parks and 162 km of recreational trails.", source: { label: "City of Richmond Hill", url: "https://www.richmondhill.ca/parks-recreation-culture/parks-and-trails/" } },
      { title: "David Dunlap Observatory", text: "When it opened in 1935, its 74-inch telescope was the second largest in the world. The federal government has recognized its national historic significance.", source: { label: "City of Richmond Hill", url: "https://www.richmondhill.ca/news/posts/government-of-canada-honours-national-historic-significance-of-the-david-dunlap-observatory/" } },
      { title: "Lake Wilcox Park", text: "A waterfront park. Parking was paid from April to September in 2026, with a free pass for residents.", source: { label: "City of Richmond Hill", url: "https://www.richmondhill.ca/news/posts/2026-lake-wilcox-parking-passes-now-available/" } },
    ],
  },
  vaughan: {
    summary: "Two subway stations and almost 700 hectares of Humber greenway",
    intro: "Vaughan joins Toronto along its northern edge. It takes in Woodbridge, Maple, Kleinburg, Concord and part of Thornhill.",
    highlights: [
      { title: "Kortright Centre for Conservation", text: "More than 16 km of hiking trails through forest, meadow and marsh, open all year.", source: { label: "Kortright Centre", url: "https://kortright.org/plan-your-visit/" } },
      { title: "William Granger Greenway", text: "Almost 700 hectares of conservation land in the Humber River watershed.", source: { label: "Toronto and Region Conservation Authority", url: "https://trca.ca/parks/william-granger-greenway/" } },
    ],
  },
  brampton: {
    summary: "Gage Park downtown, and the Claireville conservation lands",
    intro: "Brampton lies north of Mississauga and west of Vaughan. Bramalea, Mount Pleasant and Castlemore are among its communities.",
    highlights: [
      { title: "Gage Park", text: "A year-round park in downtown Brampton, at Main Street South and Wellington Street West.", source: { label: "City of Brampton", url: "https://www.brampton.ca/EN/residents/parks/pages/gage-park.aspx" } },
      { title: "Chinguacousy Park", text: "A large park on Bramalea Road with a ski hill, a curling rink, a greenhouse and a track and field stadium.", source: bramptonParks },
      { title: "Claireville Conservation Area", text: "Nearly 850 acres of wetland, forest and grassland along the west branch of the Humber River.", source: bramptonParks },
    ],
  },
  mississauga: {
    summary: "Port Credit, Streetsville and more than 500 parks",
    intro: "Mississauga borders Toronto on the west and meets Lake Ontario at Port Credit and Clarkson. Streetsville, Cooksville and Malton are among its communities.",
    highlights: [
      { title: "Parks", text: "The City lists more than 500, from small green spaces to large destination parks.", source: { label: "City of Mississauga", url: "https://www.mississauga.ca/events-and-attractions/parks/" } },
      { title: "Riverwood", text: "Trails through forest, meadow, ravine and wetland, near the middle of the city.", source: { label: "City of Mississauga", url: "https://www.mississauga.ca/city-of-mississauga-news/news/mississaugas-fall-colours-return-to-parks-and-trails-across-the-city/" } },
      { title: "Port Credit Harbour", text: "The City is turning the west bank into a public waterfront with a promenade.", source: { label: "City of Mississauga", url: "https://www.mississauga.ca/events-and-attractions/parks/" } },
    ],
  },
};

const durhamTransit = { label: "Durham Region Transit", url: "https://www.durhamregiontransit.com/" };
const yorkTransit = { label: "York Region Transit", url: "https://www.yrt.ca/" };
const services: Record<string, Source[]> = {
  pickering: [{ label: "City of Pickering", url: "https://www.pickering.ca/" }, { label: "Pickering Public Library", url: "https://pickeringlibrary.ca/" }, durhamTransit],
  ajax: [{ label: "Town of Ajax", url: "https://www.ajax.ca/" }, { label: "Ajax Public Library", url: "https://www.ajaxlibrary.ca/" }, durhamTransit],
  whitby: [{ label: "Town of Whitby", url: "https://www.whitby.ca/" }, { label: "Whitby Public Library", url: "https://whitbylibrary.ca/" }, durhamTransit],
  oshawa: [{ label: "City of Oshawa", url: "https://www.oshawa.ca/" }, { label: "Oshawa Public Libraries", url: "https://oshawalibrary.ca/" }, durhamTransit],
  clarington: [{ label: "Municipality of Clarington", url: "https://www.clarington.net/" }, { label: "Clarington Library, Museums and Archives", url: "https://www.cplma.ca/" }, durhamTransit],
  scugog: [{ label: "Township of Scugog", url: "https://www.scugog.ca/" }, { label: "Scugog Public Library", url: "https://www.scugoglibrary.ca/" }, durhamTransit],
  uxbridge: [{ label: "Township of Uxbridge", url: "https://www.uxbridge.ca/" }, { label: "Uxbridge Public Library", url: "https://uxlib.com/" }, durhamTransit],
  brock: [{ label: "Township of Brock", url: "https://www.townshipofbrock.ca/" }, { label: "Brock Township Public Library", url: "https://brocklibraries.ca/" }, durhamTransit],
  toronto: [{ label: "City of Toronto", url: "https://www.toronto.ca/" }, { label: "Toronto Public Library", url: "https://www.torontopubliclibrary.ca/" }, { label: "TTC", url: "https://www.ttc.ca/" }],
  markham: [{ label: "City of Markham", url: "https://www.markham.ca/" }, { label: "Markham Public Library", url: "https://markhampubliclibrary.ca/" }, yorkTransit],
  "richmond-hill": [{ label: "City of Richmond Hill", url: "https://www.richmondhill.ca/" }, { label: "Richmond Hill Public Library", url: "https://www.rhpl.ca/" }, yorkTransit],
  vaughan: [{ label: "City of Vaughan", url: "https://www.vaughan.ca/" }, { label: "Vaughan Public Libraries", url: "https://www.vaughanpl.info/" }, yorkTransit],
  brampton: [{ label: "City of Brampton", url: "https://www.brampton.ca/" }, { label: "Brampton Library", url: "https://www.bramptonlibrary.ca/" }, { label: "Brampton Transit", url: "https://www.brampton.ca/EN/residents/transit/Pages/Welcome.aspx" }],
  mississauga: [{ label: "City of Mississauga", url: "https://www.mississauga.ca/" }, { label: "Mississauga Library", url: "https://www.mississauga.ca/library/" }, { label: "MiWay", url: "https://www.mississauga.ca/miway-transit/" }],
};

type Facts = {
  censusArea: string; population: number; homes: number; homeTypes: Record<string, number>; settlements: string[];
  goStations: string[]; goLines: string[]; goBuses: string[]; subway: string[]; nearestGo: { name: string; km: number } | null;
};
const allFacts = facts.places as Record<string, Facts>;
const list = new Intl.ListFormat("en-CA", { type: "conjunction" });

function gettingAround(name: string, f: Facts): string[] {
  const lines: string[] = [];
  const stations = f.goStations.map((station) => station.replace(/ (Station )?GO$/, ""));
  const routes = `${list.format(f.goLines)} ${f.goLines.length === 1 ? "line" : "lines"}`;
  if (stations.length > 10) lines.push(`GO trains stop at ${stations.length} stations, on the ${routes}.`);
  else if (stations.length === 1) lines.push(`GO trains stop at ${f.goStations[0]}, on the ${routes}.`);
  else if (stations.length) lines.push(`GO trains stop at ${list.format(stations)}, on the ${routes}.`);
  else if (f.nearestGo) lines.push(`The closest GO train station is ${f.nearestGo.name}, about ${f.nearestGo.km} km away in a straight line.`);
  else if (f.goBuses.length) lines.push(`There is no GO train station. GO bus ${f.goBuses.length === 1 ? "route" : "routes"} ${list.format(f.goBuses)} ${f.goBuses.length === 1 ? "stops" : "stop"} here.`);
  else lines.push(`The GO Transit timetable shows no train or bus stops in ${name}.`);
  if (f.subway.length > 20) lines.push("The TTC subway runs through the city.");
  else if (f.subway.length) lines.push(`Subway stations: ${list.format(f.subway.map((station) => station.replace(/ Station$/, "")))}.`);
  return lines;
}

const typeNames: [string, string][] = [
  ["detached", "Detached houses"], ["semi", "Semi-detached houses"], ["row", "Row houses and townhouses"],
  ["highRise", "Apartments, five storeys or more"], ["lowRise", "Apartments, under five storeys"], ["duplex", "Duplex apartments"],
];

export const factsChecked = facts.checked;

/** Towns with a written guide. The other towns in each area are search choices until a guide is written. */
export const hasGuide = (slug: string) => slug in communities && slug in allFacts;
export const guideSlugs = () => Object.keys(communities).filter(hasGuide);

export function getCommunity(slug: string) {
  const place = findPlace(slug), content = communities[slug], f = allFacts[slug];
  if (!place || !content || !f) return null;
  const parent = place.parent ? findPlace(place.parent) : undefined;
  const share = (count: number) => (count / f.homes < 0.01 ? "Under 1%" : `${Math.round((count / f.homes) * 100)}%`);
  const here = map.places.find((p) => p.slug === slug)?.at ?? [0, 0];
  const distance = (at: number[]) => Math.hypot((at[0] ?? 0) - (here[0] ?? 0), (at[1] ?? 0) - (here[1] ?? 0));
  return {
    ...place, ...content, parent,
    settlements: f.settlements.filter((name) => name !== place.name),
    transit: gettingAround(place.name, f),
    timetables: f.subway.length ? "GO Transit and TTC timetables" : "GO Transit timetable",
    services: [...(services[f.censusArea] ?? []), { label: "GO Transit", url: "https://www.gotransit.com/" }],
    // Census figures exist for whole municipalities, so smaller places link to theirs instead of repeating them.
    housing: parent ? null : {
      homes: f.homes.toLocaleString("en-CA"), population: f.population.toLocaleString("en-CA"),
      types: typeNames.map(([key, label]) => ({ label, count: f.homeTypes[key] ?? 0 })).sort((a, b) => b.count - a.count)
        .map(({ label, count }) => ({ label, share: share(count) })),
    },
    nearby: map.places.filter((p) => p.slug !== slug && hasGuide(p.slug)).sort((a, b) => distance(a.at) - distance(b.at)).slice(0, 4)
      .map((p) => ({ slug: p.slug, name: findPlace(p.slug)?.name ?? p.slug })),
  };
}
