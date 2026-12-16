import { advisorSettings, isUnavailable } from "@/features/ai/config";
import { PROMPT_VERSION } from "@/features/ai/prompt";
import { answer, conversationId, forgetConversation, fromThisSite, readJson, rememberConversation, visitorHash } from "@/features/ai/request";
import { AdvisorRefusal, liveAdvisorStore } from "@/features/ai/store";
import { MESSAGE_LIMIT } from "@/features/ai/engine";
import { getPropertiesBySlug } from "@/features/properties/service";

/** Whether the chat is on, and the visitor's conversation if they have one. */
export async function GET() {
  const settings = advisorSettings();
  if (isUnavailable(settings)) return answer(200, { available: false });
  const id = await conversationId();
  const view = id ? await liveAdvisorStore().view(id) : null;
  if (!view) return answer(200, { available: true, conversation: null, limit: MESSAGE_LIMIT });
  // Cards are drawn again from the database, so a home sold since then simply disappears.
  const homes = await getPropertiesBySlug(view.messages.flatMap(({ slugs }) => slugs));
  return answer(200, { available: true, conversation: view, homes, limit: MESSAGE_LIMIT });
}

/** The visitor accepted the notice: start a conversation. */
export async function POST(request: Request) {
  const settings = advisorSettings();
  if (isUnavailable(settings)) return answer(503, { error: "unavailable" });
  if (!fromThisSite(request)) return answer(403, { error: "forbidden" });
  const body = await readJson(request, 200);
  if (!body || typeof body !== "object" || (body as { acceptNotice?: unknown }).acceptNotice !== true) return answer(400, { error: "bad_request" });
  try {
    const id = await liveAdvisorStore().start(visitorHash(request, settings.hashSecret), settings.provider, settings.model, PROMPT_VERSION);
    await rememberConversation(id);
    return answer(201, { started: true, limit: MESSAGE_LIMIT });
  } catch (error) {
    if (error instanceof AdvisorRefusal) return answer(429, { error: error.reason });
    return answer(500, { error: "failed" });
  }
}

/** The visitor's Delete button. A request already confirmed stays with the agent. */
export async function DELETE(request: Request) {
  if (!fromThisSite(request)) return answer(403, { error: "forbidden" });
  const id = await conversationId();
  if (id && !isUnavailable(advisorSettings())) await liveAdvisorStore().remove(id);
  await forgetConversation();
  return answer(200, { deleted: true });
}
