import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Rpc } from "@/features/properties/database-repository";
import { publicDatabaseEnv } from "@/lib/env";
import { readLimit, timedFetch } from "./timed-fetch";

/**
 * Reads public data as a visitor, with the publishable key and no login, so the database's visitor rules apply.
 * Returns null when no database is configured, and the site falls back to demonstration homes before launch.
 */
export function publicRpc(): Rpc | null {
  const env = publicDatabaseEnv();
  if (!env) return null;
  const client = createClient(env.url, env.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: timedFetch(readLimit) } });
  return async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    // The message names the function only. Database details stay in the server log.
    if (error) {
      console.error(`Listing database error in ${name}: ${error.code ?? ""} ${error.message}`);
      throw new Error(`The listing database could not be read (${name})`);
    }
    return data;
  };
}
