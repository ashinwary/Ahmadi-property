import { secretDatabaseEnv } from "../lib/env";
import { identity, isPlaceholder } from "./identity";
import { agentPortrait, heroPhoto } from "./photos";
import { policyReview } from "./policies";

const long = (value: string | undefined) => (value?.trim() ?? "").length >= 32;

/** Settings the public site cannot work without. Ahmadi AI is optional. Messages name the setting, never its value. */
function backendProblems(env: Record<string, string | undefined>) {
  const problems: string[] = [];
  try {
    if (!secretDatabaseEnv(env).url.startsWith("https://")) problems.push("NEXT_PUBLIC_SUPABASE_URL must be the production project's https address");
  } catch (error) { problems.push(`${error instanceof Error ? error.message : "The database is not configured"} (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY)`); }
  if (!long(env.HASH_SECRET)) problems.push("HASH_SECRET must be at least 32 random characters: without it the forms and the dashboard sign-in refuse everyone");
  if (!long(env.CRON_SECRET)) problems.push("CRON_SECRET must be at least 32 random characters: without it the daily jobs do not run");
  if (long(env.HASH_SECRET) && env.HASH_SECRET?.trim() === env.CRON_SECRET?.trim()) problems.push("HASH_SECRET and CRON_SECRET must be different");
  for (const name of ["RESEND_API_KEY", "EMAIL_FROM", "LEAD_NOTIFICATION_EMAIL"]) {
    if (!env[name]?.trim()) problems.push(`${name} is needed for the email alerts about new leads`);
  }
  return problems;
}

/**
 * What must be real before the public site goes live (ARCHITECTURE.md §5.7). Returns the problems; an empty list
 * means ready. Demonstration homes are refused separately, by the production database.
 */
export function launchProblems(env: Record<string, string | undefined> = process.env) {
  const problems: string[] = [];
  for (const [field, value] of Object.entries(identity)) if (isPlaceholder(value)) problems.push(`identity.${field} is still a placeholder`);
  if (!policyReview.reviewed || !policyReview.reviewedBy.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(policyReview.date)) {
    problems.push("the privacy policy, terms and accessibility statement have not been recorded as reviewed (src/config/policies.ts)");
  }
  // Commercial email must carry a valid mailing address (CASL). A Canadian postal code is the minimum sign of one.
  if (!isPlaceholder(identity.address) && !/\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/i.test(identity.address)) {
    problems.push("identity.address needs the town and postal code (it appears in every newsletter email)");
  }
  if (agentPortrait?.temporary) problems.push("the agent's portrait is a low-resolution stand-in; supply the original photograph (src/config/photos.ts)");
  if (!agentPortrait) problems.push("the agent's portrait is not set (src/config/photos.ts)");
  if (heroPhoto?.temporary) problems.push("the home page photograph is still the temporary one (src/config/photos.ts, options in DESIGN_SYSTEM.md §11)");
  if (!env.SITE_URL?.trim().startsWith("https://")) problems.push("SITE_URL must be the site's https address");
  return [...problems, ...backendProblems(env)];
}

/** Stops a production deployment build while anything is missing. Other builds (local, previews, tests) carry on. */
export function checkLaunchReadiness(env: Record<string, string | undefined> = process.env) {
  if (env.VERCEL_ENV !== "production") return;
  const problems = launchProblems(env);
  if (problems.length) throw new Error(`Not ready to launch:\n- ${problems.join("\n- ")}`);
}
