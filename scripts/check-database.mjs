// Checks the connection to Supabase and that visitors are kept out of private records. It only reads.
//   npm run db:check        (reads .env.local)
// Never prints a key or an address: only the name of the setting or table, and an error code.

import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { publicDatabaseEnv, secretDatabaseEnv } from "../src/lib/env.ts";
import { readLimit, timedFetch } from "../src/lib/supabase/timed-fetch.ts";

const privateTables = ["leads", "admin_users", "consent_records", "ai_messages", "audit_log", "newsletter_subscribers", "profiles", "contact_messages"];
// Something a later migration added. Present means that migration was run.
const added = [
  ["rental_requirements", "lead_id", "20261214120000_advisor_rentals_handoff"],
  ["properties", "listing_type", "20261216120000_schema_additions"],
  ["communities", "province", "20261216120000_schema_additions"],
];

/**
 * Returns one line per check. ok is null for something to know that is not a failure.
 * @param {Record<string, string | undefined>} [env]
 */
export async function checkDatabase(env = process.env) {
  const results = [];
  const note = (ok, name, detail = "") => results.push({ ok, name, detail });
  let visitorEnv, serverEnv;
  try {
    serverEnv = secretDatabaseEnv(env);
    visitorEnv = publicDatabaseEnv(env);
  } catch (error) {
    note(false, "Settings", error.message);
    return results;
  }
  const connect = ({ url, key }) => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timedFetch(readLimit) } });
  const visitor = connect(visitorEnv), server = connect(serverEnv);
  const code = (error) => error?.code || "no answer";

  const search = await visitor.rpc("search_properties", { criteria: {}, result_limit: 1 });
  if (search.error) {
    note(false, "Connection: public listing search", `failed (${code(search.error)}). Check the project address and publishable key, and that the migrations were run`);
    return results;
  }
  note(true, "Connection: public listing search", `${search.data.total} listing(s) visible to visitors`);

  for (const table of privateTables) {
    const { error } = await visitor.from(table).select("*").limit(1);
    const refused = error?.code === "42501";
    note(refused, `Visitors are refused: ${table}`, refused ? "" : error ? `could not be checked (${code(error)})` : "A VISITOR CAN READ THIS TABLE");
  }
  const price = await visitor.from("properties").select("list_price").limit(1);
  note(price.error?.code === "42501", "Visitors are refused: the private price column", price.error?.code === "42501" ? "" : "not refused");

  for (const [table, column, migration] of added) {
    const { error } = await server.from(table).select(column).limit(1);
    note(!error, `Migration ${migration} (${table}.${column})`, error ? `not found (${code(error)})` : "");
  }
  // Refused for a visitor whether or not the record exists, so nothing can change. A missing function answers differently.
  const withdraw = await visitor.rpc("admin_withdraw_consent", { consent_id: -1 });
  note(withdraw.error?.code === "42501", "Migration 20261215120000_listing_safeguards", withdraw.error?.code === "42501" ? "" : "not found, or open to visitors");

  const places = await server.from("communities").select("id", { count: "exact" }).limit(1);
  note(!places.error && places.count >= 57, "Migration 20261213120000_areas", places.error ? `could not be read (${code(places.error)})` : `${places.count} places`);

  const owners = await server.from("admin_users").select("id", { count: "exact" }).eq("role", "owner").limit(1);
  if (owners.error) note(false, "Secret key", `refused (${code(owners.error)}). Check SUPABASE_SECRET_KEY`);
  else note(owners.count > 0 ? true : null, "An owner login for the dashboard", owners.count > 0 ? "" : "none yet: see SUPABASE_SETUP.md, step 5");

  const demo = await server.from("properties").select("id", { count: "exact" }).eq("is_demo", "true").limit(1);
  if (!demo.error && demo.count > 0) note(null, "Demonstration homes", `${demo.count} present. Right for the development project, never for production`);

  const bucket = await server.storage.getBucket("property-images");
  note(bucket.data?.public === false, "Photograph storage is private", bucket.error ? "bucket property-images not found" : bucket.data.public ? "THE BUCKET IS PUBLIC" : "");

  try {
    const response = await timedFetch(readLimit)(`${visitorEnv.url}/auth/v1/settings`, { headers: { apikey: visitorEnv.key } });
    const settings = await response.json();
    note(settings.disable_signup === true, "Public sign-up is off", settings.disable_signup === true ? "" : "turn it off: SUPABASE_SETUP.md, step 2");
  } catch {
    note(false, "Public sign-up is off", "the login service did not answer");
  }
  return results;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const results = await checkDatabase();
  for (const { ok, name, detail } of results) console.log(`${ok === null ? "NOTE" : ok ? "PASS" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
  const failed = results.filter((result) => result.ok === false).length;
  console.log(failed ? `\n${failed} check(s) failed.` : "\nThe database is connected and visitors are kept out of private records.");
  process.exitCode = failed ? 1 : 0;
}
