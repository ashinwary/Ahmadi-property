import "server-only";
import { createClient } from "@supabase/supabase-js";
import { secretDatabaseEnv } from "@/lib/env";
import { timedFetch, writeLimit } from "./timed-fetch";

/**
 * The secret key bypasses every database rule. Only the server modules named in eslint.config.mjs may import
 * this file: leads, consent, notifications, the AI advisor and scheduled jobs.
 */
export function secretDatabase() {
  const { url, key } = secretDatabaseEnv();
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: timedFetch(writeLimit) } });
}
