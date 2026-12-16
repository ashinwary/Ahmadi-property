import { deliverAlerts } from "@/features/notifications/alerts";
import { fromScheduler, refused } from "@/lib/cron";

/** The scheduled job that retries the agent's lead alerts. Only the scheduler, which knows CRON_SECRET, may run it. */
export async function GET(request: Request) {
  if (!fromScheduler(request)) return refused();
  return Response.json(await deliverAlerts(20), { headers: { "Cache-Control": "no-store" } });
}
