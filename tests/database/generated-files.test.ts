import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { communitiesSql, seedSql } from "../../scripts/build-database-seed.mjs";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("the community list and the development seed match the website's own data", () => {
  expect(read("supabase/migrations/20261213120000_areas.sql"), "run node scripts/build-database-seed.mjs").toBe(communitiesSql());
  expect(read("supabase/seed.sql"), "run node scripts/build-database-seed.mjs").toBe(seedSql());
});

test("the set-up guide lists every migration, in order", () => {
  const files = readdirSync(new URL("../../supabase/migrations/", import.meta.url)).filter((name) => name.endsWith(".sql")).sort();
  expect([...read("SUPABASE_SETUP.md").matchAll(/^\d+\. `(\d{14}_\w+\.sql)`$/gm)].map((line) => line[1])).toEqual(files);
});

test("the seed is clearly marked as development only and contains no addresses or listing numbers", () => {
  const seed = read("supabase/seed.sql");
  expect(seed.split("\n")[0]).toMatch(/^-- DEVELOPMENT ONLY/);
  expect(seed).not.toMatch(/street_address|postal_code|latitude/);
});
