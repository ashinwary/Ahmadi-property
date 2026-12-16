import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { publicDatabaseEnv } from "@/lib/env";
import { adminCookieOptions } from "./session-cookies";
import { timedFetch, writeLimit } from "./timed-fetch";

/** A database connection acting as the signed-in admin, or null when no database is configured. */
export async function sessionClient() {
  await connection(); // decided per visit, even when the build had no database settings
  const env = publicDatabaseEnv();
  if (!env) return null;
  const store = await cookies();
  return createServerClient(env.url, env.key, {
    cookieOptions: adminCookieOptions,
    global: { fetch: timedFetch(writeLimit) },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // Pages cannot set cookies; proxy.ts and server actions can. A page's refreshed session is saved by proxy.ts.
        try { for (const { name, value, options } of list) store.set(name, value, options); } catch {}
      },
    },
  });
}

export type SessionClient = NonNullable<Awaited<ReturnType<typeof sessionClient>>>;
