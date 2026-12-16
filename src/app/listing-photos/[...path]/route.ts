import { createClient } from "@supabase/supabase-js";
import { publicDatabaseEnv } from "@/lib/env";
import { readLimit, timedFetch } from "@/lib/supabase/timed-fetch";

/**
 * Listing photographs, read from private storage as a visitor. The database lets a visitor read a photograph only
 * while its listing is public, so a sold or expired listing's photographs stop at once (after at most five minutes
 * in browser and delivery caches).
 */
export async function GET(_: Request, { params }: RouteContext<"/listing-photos/[...path]">) {
  const path = (await params).path.join("/");
  const env = publicDatabaseEnv();
  if (!env || !/^\d{1,12}\/[0-9a-f-]{36}(-card)?\.webp$/.test(path)) return new Response("Not found", { status: 404 });
  const client = createClient(env.url, env.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: timedFetch(readLimit) } });
  const { data, error } = await client.storage.from("property-images").download(path);
  if (error || !data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  return new Response(data, {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=300, s-maxage=300", "X-Content-Type-Options": "nosniff" },
  });
}
