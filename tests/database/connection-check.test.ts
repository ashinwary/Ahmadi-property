import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { publicRpc } from "@/lib/supabase/public";
import { timedFetch } from "@/lib/supabase/timed-fetch";
import { checkDatabase } from "../../scripts/check-database.mjs";
import { standIn } from "../stand-in/accounts";

// `npm run db:check`, run against the stand-in (real migrations and access rules) on its own port.
const port = 54391, url = `http://127.0.0.1:${port}`;
const env = { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: standIn.publishableKey, SUPABASE_SECRET_KEY: standIn.secretKey };
const sql = (query: string) => fetch(`${url}/__sql`, { method: "POST", body: JSON.stringify({ sql: query }) });
const failures = async () => (await checkDatabase(env)).filter((result) => result.ok === false).map((result) => result.name);
let server: ChildProcess;

beforeAll(async () => {
  server = spawn(process.execPath, ["tests/stand-in/supabase-server.mjs"], { env: { ...process.env, STAND_IN_PORT: String(port) }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((ready, failed) => {
    server.stdout!.on("data", (text) => { if (String(text).includes("stand-in on")) ready(); });
    server.on("exit", () => failed(new Error("The stand-in did not start")));
  });
});
afterAll(() => { server.kill(); });

describe("the database connection check", () => {
  test("passes on a correctly set up database, and never prints a key", async () => {
    const results = await checkDatabase(env);
    expect(results.filter((result) => result.ok === false)).toEqual([]);
    expect(results.length).toBeGreaterThan(15);
    expect(JSON.stringify(results)).not.toMatch(/sb_secret|sb_publishable/);
  });

  test("fails when visitors can read leads, when a migration is missing, and when the key is wrong", async () => {
    await sql("grant select on public.leads to anon");
    expect(await failures()).toEqual(["Visitors are refused: leads"]);
    await sql("revoke select on public.leads from anon");
    await sql("alter table public.communities rename column province to province_gone");
    expect(await failures()).toEqual(["Migration 20261216120000_schema_additions (communities.province)"]);
    await sql("alter table public.communities rename column province_gone to province");
    expect((await checkDatabase({ ...env, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_wrong" })).at(-1)).toMatchObject({ ok: false, name: "Connection: public listing search" });
    expect((await checkDatabase({}))[0]).toMatchObject({ ok: false, name: "Settings" });
  });

  test("the website's own visitor client reads through it", async () => {
    Object.assign(process.env, env);
    try {
      expect(await publicRpc()!("search_properties", { criteria: {}, result_limit: 1 })).toMatchObject({ total: expect.any(Number) });
    } finally {
      for (const name of Object.keys(env)) delete process.env[name];
    }
  });
});

test("a database that never answers is abandoned after the time limit", async () => {
  const silent = createServer(() => {}).listen(0, "127.0.0.1");
  await new Promise((ready) => silent.once("listening", ready));
  const { port: silentPort } = silent.address() as { port: number };
  await expect(timedFetch(200)(`http://127.0.0.1:${silentPort}/`)).rejects.toThrow(/timeout|aborted/i);
  silent.closeAllConnections();
  silent.close();
});
