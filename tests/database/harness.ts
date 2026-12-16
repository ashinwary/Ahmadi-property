import { PGlite, type Transaction } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

/** A fresh database: the Supabase stand-in, every migration in order, and optionally the development seed. */
export async function freshDatabase({ seed = true } = {}) {
  const db = new PGlite();
  await db.exec(read("tests/database/supabase-stand-in.sql"));
  for (const file of readdirSync(new URL("supabase/migrations/", root)).filter((name) => name.endsWith(".sql")).sort()) {
    await db.exec(read(`supabase/migrations/${file}`));
  }
  if (seed) await db.exec(read("supabase/seed.sql"));
  return db;
}

export type Who =
  | { role: "anon" }
  | { role: "authenticated"; user: string; mfa?: boolean }
  | { role: "service_role" };

export const visitor: Who = { role: "anon" };

/** Runs SQL as a visitor, a logged-in user or the server, the way Supabase would, then undoes everything. */
export async function as<T = Record<string, unknown>>(db: PGlite, who: Who, sql: string, params: unknown[] = [], keep = false) {
  let rows: T[] = [];
  const run = async (tx: Transaction) => {
    const claims = who.role === "authenticated" ? { role: who.role, sub: who.user, aal: who.mfa ? "aal2" : "aal1" } : { role: who.role };
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await tx.exec(`set local role ${who.role}`);
    rows = (await tx.query<T>(sql, params)).rows;
    if (!keep) await tx.rollback();
  };
  try { await db.transaction(run); } catch (error) {
    if (!(error instanceof Error && /rollback/i.test(error.message))) throw error;
  }
  return rows;
}

/** Runs SQL as a visitor and returns the error message, or null if it was allowed. */
export async function refused(db: PGlite, who: Who, sql: string, params: unknown[] = []) {
  try { await as(db, who, sql, params); return null; } catch (error) { return (error as Error).message; }
}

const allowed = new Set(["search_properties", "featured_properties", "properties_by_slugs", "property_details"]);

/** Calls the public listing functions as a visitor, the way the Supabase client does over the network. */
export const visitorRpc = (db: PGlite) => async (name: string, args: Record<string, unknown>) => {
  if (!allowed.has(name)) throw new Error(`Unknown function ${name}`);
  const names = Object.keys(args);
  const values = names.map((key) => { const v = args[key]; return v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v; });
  const [row] = await as<{ result: unknown }>(db, visitor, `select public.${name}(${names.map((key, i) => `${key} => $${i + 1}`).join(", ")}) as result`, values);
  return row?.result ?? null;
};

/**
 * Calls any database function as the given person, the way the Supabase client does, keeping the change.
 * Errors arrive with their code and message, as the client reports them.
 */
export const rpcAs = (db: PGlite, who: Who) => async (name: string, args: Record<string, unknown>) => {
  const names = Object.keys(args);
  const values = names.map((key) => { const v = args[key]; return v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v; });
  try {
    const [row] = await as<{ result: unknown }>(db, who, `select public.${name}(${names.map((key, i) => `${key} => $${i + 1}`).join(", ")}) as result`, values, true);
    return row?.result ?? null;
  } catch (error) {
    throw Object.assign(new Error((error as Error).message), { code: (error as { code?: string }).code });
  }
};
