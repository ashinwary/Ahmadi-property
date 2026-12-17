import { after } from "next/server";
import { advisorSettings, isUnavailable } from "@/features/ai/config";
import { answer, conversationId, fromThisSite, readJson, visitorHash } from "@/features/ai/request";
import { subscribe } from "@/features/consent/newsletter";
import { deliverAlerts } from "@/features/notifications/alerts";
import { AdvisorRefusal, liveAdvisorStore } from "@/features/ai/store";
import { confirmationForm } from "@/features/ai/confirmation";
import { contactConsent } from "@/features/ai/wording";

const isId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);

async function checked(request: Request, params: Promise<{ id: string }>) {
  const settings = advisorSettings();
  if (isUnavailable(settings)) return { error: answer(503, { error: "unavailable" }) };
  if (!fromThisSite(request)) return { error: answer(403, { error: "forbidden" }) };
  const { id } = await params;
  const conversation = await conversationId();
  if (!isId(id) || !conversation) return { error: answer(409, { error: "action_unavailable" }) };
  return { id, conversation, hashSecret: settings.hashSecret };
}

/**
 * The visitor pressed Confirm. This, not anything the AI said, is what saves a request. The form is checked here,
 * then the database saves the lead, the consent record and the agent's notification together.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/advisor/actions/[id]">) {
  const check = await checked(request, params);
  if ("error" in check) return check.error;
  const parsed = confirmationForm.safeParse(await readJson(request));
  if (!parsed.success) {
    return answer(422, { error: "invalid", fields: Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message])) });
  }
  try {
    const { marketing, ...contact } = parsed.data;
    const lead = await liveAdvisorStore().confirm(check.conversation, check.id, contact, contactConsent);
    if (!lead) return answer(410, { error: "expired" });
    after(() => deliverAlerts(5));
    // The newsletter is a separate choice, with its own consent and confirmation email.
    const newsletter = marketing ? await subscribe(contact.email, visitorHash(request, check.hashSecret), "ai_chat_confirmation") : undefined;
    return answer(200, { received: true, newsletter });
  } catch (error) {
    if (error instanceof AdvisorRefusal) return answer(409, { error: error.reason });
    return answer(500, { error: "failed" });
  }
}

/** The visitor dismissed the form. */
export async function DELETE(request: Request, { params }: RouteContext<"/api/advisor/actions/[id]">) {
  const check = await checked(request, params);
  if ("error" in check) return check.error;
  await liveAdvisorStore().cancel(check.conversation, check.id);
  return answer(200, { cancelled: true });
}
