import { createClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";
import { sortChoices, statusChoices, type Criteria } from "@/features/properties/criteria";
import { databaseRepository } from "@/features/properties/database-repository";
import { demoRecords } from "@/features/properties/demo-records";
import { memoryRepository } from "@/features/properties/repository";
import { publicDatabaseEnv } from "@/lib/env";

// Runs only when a development Supabase project with the seed is configured in .env.local:
//   set -a; . ./.env.local; set +a; npm run test:unit
// It checks that the real project, reached over the network as a visitor, answers like the demonstration data.
const env = publicDatabaseEnv();

describe.skipIf(!env)("the development Supabase project", () => {
  const client = env ? createClient(env.url, env.key, { auth: { persistSession: false } }) : null;
  const live = databaseRepository(async (name, args) => {
    const { data, error } = await client!.rpc(name, args);
    if (error) throw new Error(error.message);
    return data;
  });
  const demo = memoryRepository(demoRecords);

  test("answers searches, featured homes and home pages exactly as the demonstration data does", async () => {
    for (const status of Object.keys(statusChoices) as Criteria["status"][]) for (const sort of Object.keys(sortChoices) as Criteria["sort"][]) {
      expect(await live.search({ status, sort }, 0, 100)).toEqual(await demo.search({ status, sort }, 0, 100));
    }
    expect(await live.search({ status: "active", sort: "newest", location: "clarington", maxPrice: 900000 }, 0, 100))
      .toEqual(await demo.search({ status: "active", sort: "newest", location: "clarington", maxPrice: 900000 }, 0, 100));
    expect(await live.featured(3)).toEqual(await demo.featured(3));
    for (const slug of ["demo-1", "demo-19", "demo-22"]) expect(await live.details(slug)).toEqual(await demo.details(slug));
  });

  test("keeps private columns and people's information from visitors", async () => {
    expect((await client!.from("properties").select("list_price")).error?.message).toMatch(/permission denied/);
    expect((await client!.from("leads").select("*")).error?.message).toMatch(/permission denied/);
    expect((await client!.from("rate_limits").select("*")).error).not.toBeNull();
  });
});
