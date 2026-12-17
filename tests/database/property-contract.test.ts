import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { sortChoices, statusChoices, type Criteria } from "@/features/properties/criteria";
import { databaseRepository } from "@/features/properties/database-repository";
import { demoRecords } from "@/features/properties/demo-records";
import { memoryRepository, type PropertyRepository } from "@/features/properties/repository";
import { freshDatabase, visitorRpc } from "./harness";

// The website must behave the same whether listings come from the demonstration data or the database.
// Every question below is put to both, and the answers must match exactly.

let db: PGlite;
let database: PropertyRepository;
const demo = memoryRepository(demoRecords);

beforeAll(async () => { db = await freshDatabase(); database = databaseRepository(visitorRpc(db)); });
afterAll(async () => { await db.close(); });

const statuses = Object.keys(statusChoices) as Criteria["status"][];
const sorts = Object.keys(sortChoices) as Criteria["sort"][];
const locations = [undefined, "oshawa", "clarington", "bowmanville", "toronto", "whitby", "brock", "richmond-hill", "durham-region", "york-region", "peel-region", "niagara-region"];
const types = [undefined, "detached", "condo", "vacant_land", "luxury", "semi_detached"] as const;
const words = [undefined, "garden", "WORKSHOP country", "step-free", "clarington", "café", "invented", "nothing-matches"];

// A fixed, varied set of searches, so a failure can be repeated exactly.
function* searches(): Generator<Criteria> {
  for (const status of statuses) for (const sort of sorts) yield { status, sort };
  let n = 0;
  for (const location of locations) for (const type of types) {
    n += 1;
    yield {
      status: "active", sort: sorts[n % sorts.length]!, location, type,
      minPrice: n % 3 === 0 ? 500000 : undefined, maxPrice: n % 4 === 0 ? 900000 : undefined,
      beds: n % 5 === 0 ? 3 : undefined, baths: n % 7 === 0 ? 2 : undefined, q: words[n % words.length],
    };
  }
  for (const location of locations) for (const sort of sorts) yield { status: "active", sort, location };
  for (const type of types) for (const status of statuses) yield { status, sort: "price_high", type };
  yield { status: "active", sort: "newest", minPrice: 1555555, maxPrice: 1555555 };
  yield { status: "sold", sort: "price_low", maxPrice: 900000 }; // a hidden price must not be filterable
}

describe("the database answers exactly as the demonstration data does", () => {
  test("every search, in full and page by page", async () => {
    let checked = 0, withHomes = 0;
    for (const criteria of searches()) {
      const label = JSON.stringify(criteria);
      const expected = await demo.search(criteria, 0, 100);
      expect(await database.search(criteria, 0, 100), label).toEqual(expected);
      if (expected.total > 0) withHomes += 1;
      for (const offset of [0, 5, 12, 40]) expect(await database.search(criteria, offset, 5), `${label} @${offset}`).toEqual(await demo.search(criteria, offset, 5));
      checked += 1;
    }
    expect(checked).toBe(162);
    expect(withHomes).toBeGreaterThanOrEqual(60); // agreeing on empty results alone would prove little
  });

  test("featured homes, saved homes and every home's page", async () => {
    expect(await database.featured(3)).toEqual(await demo.featured(3));
    expect(await database.featured(10)).toEqual(await demo.featured(10));
    const slugs = ["demo-3", "demo-22", "demo-1", "demo-19", "missing", "demo-3"];
    expect(await database.bySlugs(slugs)).toEqual(await demo.bySlugs(slugs));
    expect(await database.bySlugs([])).toEqual([]);
    for (const { slug } of demoRecords) expect(await database.details(slug), slug).toEqual(await demo.details(slug));
    expect(await database.details("nope")).toBeNull();
  });
});

describe("the database repository refuses anything unexpected from the database", () => {
  test("a private field or an unknown status never reaches the page", async () => {
    const card = (await demo.featured(1))[0]!;
    const leaky = databaseRepository(async () => [{ ...card, listPrice: 1, streetAddress: "x" }]);
    expect(Object.keys((await leaky.featured(1))[0]!)).not.toContain("listPrice");
    const odd = databaseRepository(async () => [{ ...card, status: "unavailable" }]);
    await expect(odd.featured(1)).rejects.toThrow();
  });
});
