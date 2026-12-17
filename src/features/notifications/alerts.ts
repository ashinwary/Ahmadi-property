import "server-only";
import { identity } from "@/config/identity";
import { secretDatabase } from "@/lib/supabase/secret";
import { emailSettings, EmailError, sendEmail, type EmailSettings } from "./email";

type Claimed = {
  id: number; kind: string; attempts: number;
  lead: { id: number; fullName: string; leadType: string; source: string; home: string | null; viewing: boolean; appointment?: string | null; callback?: boolean } | null;
};

const sources: Record<string, string> = {
  website_form: "the contact form", ai_assistant: "Ahmadi AI", viewing_request: "a viewing request",
  consultation: "a consultation request", valuation_request: "a valuation request",
};

/**
 * The agent's alert. Deliberately brief: the name, the kind of request and a dashboard link. Contact details and
 * the message stay in the dashboard, behind its sign-in, rather than travelling by email.
 */
export function leadAlert(settings: Pick<EmailSettings, "siteUrl">, lead: NonNullable<Claimed["lead"]>) {
  const appointments: Record<string, string> = { viewing: "viewing request", consultation: "consultation request", valuation_consultation: "valuation consultation request" };
  const kind = (lead.appointment && appointments[lead.appointment]) ?? (lead.viewing ? "viewing request" : lead.callback ? "callback request" : `${lead.leadType} lead`);
  return {
    subject: `New ${kind} from the website`,
    text: [
      `${lead.fullName} sent ${lead.viewing ? "a viewing request" : `a request through ${sources[lead.source] ?? "the website"}`}${lead.home ? ` about ${lead.home}` : ""}.`,
      "",
      `Open it in the dashboard: ${settings.siteUrl}/admin/leads/${lead.id}`,
      "",
      "Contact details and the message are in the dashboard. Please reply promptly; the visitor was told the agent will be in touch.",
      "",
      `${identity.brandFull} website`,
    ].join("\n"),
  };
}

/**
 * Sends the alerts that are due. Called straight after a lead is saved, and by the scheduled job, which retries
 * failures. Returns counts only.
 */
export async function deliverAlerts(batch = 10) {
  const settings = emailSettings();
  if (!settings) return { sent: 0, failed: 0, waiting: true };
  const database = secretDatabase();
  const { data, error } = await database.rpc("notifications_claim", { batch });
  if (error) { console.error(`Alert queue error: ${error.code ?? "unknown"}`); return { sent: 0, failed: 0, waiting: false }; }
  let sent = 0, failed = 0;
  for (const alert of data as Claimed[]) {
    let ok = true, failure: string | null = null;
    if (alert.kind === "new_lead" && alert.lead) {
      try {
        await sendEmail(settings, { to: settings.leadAlertsTo, ...leadAlert(settings, alert.lead), idempotencyKey: `lead-alert-${alert.id}` });
      } catch (problem) {
        ok = false;
        failure = problem instanceof EmailError ? `status ${problem.status}` : "no answer";
      }
    }
    const { error: recordError } = await database.rpc("notification_result", { notification: alert.id, sent: ok, failure });
    if (recordError) console.error(`Alert queue error: ${recordError.code ?? "unknown"}`);
    if (ok) sent += 1; else failed += 1;
  }
  if (failed) console.error(`Lead alerts not sent this time: ${failed}`);
  return { sent, failed, waiting: false };
}
