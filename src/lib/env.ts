/**
 * Connection settings, checked before use. Values come from environment variables and never from the code.
 * The checks catch the most dangerous mistake: putting the secret key where browsers can see it.
 */

const jwtRole = (key: string) => {
  try {
    const payload = key.split(".")[1] ?? "";
    return String(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).role ?? "");
  } catch {
    return "";
  }
};
const looksSecret = (key: string) => key.startsWith("sb_secret_") || jwtRole(key) === "service_role";

function databaseUrl(url: string) {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a web address"); }
  if (parsed.protocol !== "https:" && parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must use https");
  }
  return parsed.origin;
}

/** The public connection, or null when no database is configured yet. */
export function publicDatabaseEnv(env: Record<string, string | undefined> = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim(), key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url && !key) return null;
  if (!url || !key) throw new Error("Set both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, or neither");
  if (looksSecret(key)) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key. Browsers can read it. Replace it and rotate the secret key");
  if (!key.startsWith("sb_publishable_") && jwtRole(key) !== "anon") throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not a publishable key");
  return { url: databaseUrl(url), key };
}

/** The secret connection, for the few server modules allowed to bypass the database rules. */
export function secretDatabaseEnv(env: Record<string, string | undefined> = process.env) {
  const connection = publicDatabaseEnv(env);
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!connection || !key) throw new Error("The database is not configured: SUPABASE_SECRET_KEY and the public settings are needed");
  if (!looksSecret(key)) throw new Error("SUPABASE_SECRET_KEY is not a secret key");
  return { url: connection.url, key };
}
