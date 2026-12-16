import { describe, expect, test } from "vitest";
import { filtersInUse, readParams, searchHref, type Criteria } from "@/features/properties/criteria";
import { demoRecords } from "@/features/properties/demo-records";
import { memoryRepository } from "@/features/properties/repository";
import { findWaysOut, getPropertiesBySlug, searchProperties } from "@/features/properties/service";
import { placesIn, regions } from "@/data/places";

const base: Criteria = { status: "active", sort: "newest" };
const repository = memoryRepository(demoRecords, () => new Date("2026-12-08T12:00:00Z"));
const find = async (change: Partial<Criteria>) => (await repository.search({ ...base, ...change }, 0, 100)).homes;
const numbers = async (change: Partial<Criteria>) => (await find(change)).map((home) => Number(home.slug.slice(5))).sort((a, b) => a - b);

describe("who may be seen", () => {
  test("unavailable, unverified, unpublished and expired homes never appear", async () => {
    for (const status of ["active", "pending", "sold", "leased"] as const) expect((await find({ status })).filter((h) => h.title.startsWith("Hidden"))).toEqual([]);
    expect(await repository.bySlugs(["demo-21", "demo-22", "demo-23", "demo-24"])).toEqual([]);
    expect((await repository.featured(10)).map((h) => h.slug)).toEqual(["demo-1", "demo-2", "demo-3"]);
  });
  test("a home disappears the moment permission to advertise ends", async () => {
    const [home] = demoRecords;
    const at = (time: string) => memoryRepository([{ ...home!, advertiseUntil: "2026-12-08T12:00:00Z" }], () => new Date(time)).bySlugs([home!.slug]);
    expect(await at("2026-12-08T11:59:59Z")).toHaveLength(1);
    expect(await at("2026-12-08T12:00:00Z")).toHaveLength(0);
  });
  test("the default search shows only homes for sale, and a status change moves a home at once", async () => {
    expect((await find({})).every((h) => h.status === "active")).toBe(true);
    const changed = memoryRepository(demoRecords.map((h) => (h.slug === "demo-1" ? { ...h, status: "sold" as const } : h)));
    expect((await changed.search(base, 0, 100)).homes.map((h) => h.slug)).not.toContain("demo-1");
  });
  test("sold and leased prices, and private fields, are never sent", async () => {
    for (const home of [...(await find({ status: "sold" })), ...(await find({ status: "leased" }))]) expect(home.price).toBeNull();
    expect(Object.keys((await find({}))[0]!)).not.toEqual(expect.arrayContaining(["listPrice"]));
    expect(await find({ status: "sold", maxPrice: 900000 })).toEqual([]); // a filter must not reveal a hidden price
  });
});

describe("filters", () => {
  test("the brief's example: Oshawa under $800,000", async () => expect(await numbers({ location: "oshawa", maxPrice: 800000 })).toEqual([1, 4]));
  test("a municipality includes the communities inside it, but not the reverse", async () => {
    expect(await numbers({ location: "clarington" })).toEqual([6, 7]);
    expect(await numbers({ location: "toronto" })).toEqual([13, 14, 17]);
    expect(await numbers({ location: "bowmanville" })).toEqual([6]);
  });
  test("an area includes every town in it, and the places within those towns", async () => {
    for (const { slug: region } of regions) {
      const towns = placesIn(region).filter((place) => !place.parent && place.slug !== region);
      const each = new Set<number>();
      for (const town of towns) for (const n of await numbers({ location: town.slug })) each.add(n);
      if (region === "toronto") for (const n of await numbers({ location: "toronto" })) each.add(n);
      expect(await numbers({ location: region }), region).toEqual([...each].sort((a, b) => a - b));
    }
    expect(await numbers({ location: "durham-region" })).toEqual(expect.arrayContaining([1, 4, 6, 7]));
    expect(await numbers({ location: "niagara-region" })).toEqual([]);
  });
  test("price limits include the exact price", async () => {
    expect(await numbers({ minPrice: 1555555, maxPrice: 1555555 })).toEqual([15]);
    expect(await numbers({ minPrice: 1555556, maxPrice: 2222221 })).toEqual([]);
  });
  test("bedrooms, bathrooms, type and luxury", async () => {
    expect(await numbers({ beds: 5 })).toEqual([5, 11, 13]);
    expect(await numbers({ baths: 4 })).toEqual([5, 11, 15]);
    expect(await numbers({ type: "vacant_land" })).toEqual([10]);
    expect(await numbers({ type: "luxury" })).toEqual([8, 11, 15]);
  });
  test("keywords need every word, and look at features and places", async () => {
    expect(await numbers({ q: "WORKSHOP country" })).toEqual([11]);
    expect(await numbers({ q: "step-free" })).toEqual([9]);
    expect(await numbers({ q: "workshop oshawa" })).toEqual([]);
  });
  test("sorting", async () => {
    const prices = (await find({ sort: "price_low" })).map((h) => h.price!);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect((await find({ sort: "price_high" }))[0]!.slug).toBe("demo-11");
    const sizes = (await find({ sort: "largest" })).map((h) => h.squareFeet);
    expect([sizes[0], sizes.at(-1)]).toEqual([4444, null]);
  });
});

describe("web addresses", () => {
  test("an address survives a round trip", () => {
    const query = { q: "garden", location: "oshawa", min_price: "300000", max_price: "800000", type: "detached", beds: "3", baths: "2", status: "pending", sort: "price_low", view: "list", page: "2" };
    const { criteria, view, page } = readParams(query);
    expect(Object.fromEntries(new URL(searchHref(criteria, view, page), "http://x").searchParams)).toEqual(query);
    expect(filtersInUse(criteria)).toHaveLength(8);
  });
  test("nonsense is ignored, and reversed prices are put right", () => {
    const { criteria, view, page } = readParams({ location: "atlantis", max_price: "-5", min_price: "1e9", type: "constructor", beds: "99", baths: "<b>", status: "unavailable", sort: "toString", view: "x", page: "0", q: "  " });
    expect(searchHref(criteria, view, page)).toBe("/properties");
    const swapped = readParams({ min_price: "900000", max_price: "400000", location: ["oshawa", "ajax"] }).criteria;
    expect([swapped.minPrice, swapped.maxPrice, swapped.location]).toEqual([400000, 900000, "oshawa"]);
  });
});

describe("service", () => {
  test("pages do not repeat or skip homes, and a page past the end shows the last one", async () => {
    const one = await searchProperties(base, 1), two = await searchProperties(base, 2);
    expect([one.pages, one.homes.length, one.total]).toEqual([2, 12, 17]);
    expect(new Set([...one.homes, ...two.homes].map((h) => h.slug)).size).toBe(17);
    expect((await searchProperties(base, 99)).page).toBe(2);
  });
  test("no matches: suggests only changes that would show homes", async () => {
    const ways = await findWaysOut({ ...base, location: "oshawa", maxPrice: 400000 });
    expect(ways.map(({ name, total }) => [name, total])).toEqual([["location", 1], ["highest price", 3]]);
  });
  test("saved homes: bad and repeated names are dropped, order is kept", async () => {
    expect((await getPropertiesBySlug(["demo-3", "../x", "demo-1", "demo-3", "demo-22"])).map((h) => h.slug)).toEqual(["demo-3", "demo-1"]);
  });
});

describe("detail pages", () => {
  test("a home's page follows the same visibility rules", async () => {
    expect((await repository.details("demo-1"))?.title).toBe("Detached home with a garden suite");
    for (const slug of ["demo-21", "demo-22", "demo-23", "demo-24", "demo-99"]) expect(await repository.details(slug)).toBeNull();
    expect((await repository.details("demo-19"))?.price).toBeNull(); // sold: the page exists, the price does not
  });
  test("the address is shown only with the seller's agreement, and nothing private leaks", async () => {
    const [home] = demoRecords;
    const withAddress = { ...home!, streetAddress: "[Street address]", postalCode: "[Postal code]" };
    const read = (showExactAddress: boolean) => memoryRepository([{ ...withAddress, showExactAddress }]).details(home!.slug);
    expect((await read(false))?.address).toBeNull();
    expect((await read(true))?.address).toBe("[Street address], Oshawa [Postal code]");
    const keys = Object.keys((await read(false))!);
    for (const name of ["listPrice", "streetAddress", "postalCode", "isVerified", "advertiseUntil"]) expect(keys).not.toContain(name);
  });
  test("demonstration homes never carry an invented listing reference or address", () => {
    for (const home of demoRecords) expect([home.listingReference, home.streetAddress, home.postalCode]).toEqual([null, null, null]);
  });
});

describe("similar homes", () => {
  test("same area and type come first; never the home itself, never hidden or sold homes", async () => {
    const { getPropertyDetails, getSimilarProperties } = await import("@/features/properties/service");
    const similar = async (slug: string) => (await getSimilarProperties((await getPropertyDetails(slug))!)).map((h) => h.slug);
    expect(await similar("demo-1")).toEqual(["demo-5", "demo-6", "demo-4"]); // Oshawa detached; detached at a similar price nearby; Oshawa semi
    expect(await similar("demo-6")).toEqual(["demo-7", "demo-1", "demo-5"]); // Clarington includes Courtice
    for (const slug of ["demo-1", "demo-10", "demo-19"]) {
      const found = await similar(slug);
      expect(found).not.toContain(slug);
      expect(found.some((s) => ["demo-18", "demo-19", "demo-20", "demo-21", "demo-22", "demo-23", "demo-24"].includes(s))).toBe(false);
    }
  });
  test("bad names are refused before reaching the data", async () => {
    const { getPropertyDetails } = await import("@/features/properties/service");
    for (const slug of ["../demo-1", "DEMO-1", "", "a".repeat(81), "constructor"]) expect(await getPropertyDetails(slug)).toBeNull();
  });
});
