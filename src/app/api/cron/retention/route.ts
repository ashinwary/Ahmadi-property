import { secretDatabase } from "@/lib/supabase/secret";
import { fromScheduler, refused } from "@/lib/cron";

/**
 * The daily clean-up: deletes what has passed its retention period (SECURITY_AND_PRIVACY.md §3). Only the scheduler,
 * which knows CRON_SECRET, may run it. Answers with counts only.
 */
export async function GET(request: Request) {
  if (!fromScheduler(request)) return refused();
  const { data, error } = await secretDatabase().rpc("retention_purge");
  if (error) {
    console.error(`Retention job error: ${error.code ?? "unknown"}`);
    return Response.json({ error: "failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
