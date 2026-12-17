import { anthropicProvider } from "@/features/ai/anthropic";
import { advisorSettings, isModel, isUnavailable } from "@/features/ai/config";
import { REPLY_SECONDS, runTurn } from "@/features/ai/engine";
import { answer, conversationId, fromThisSite, readJson, visitorHash } from "@/features/ai/request";
import { AdvisorRefusal, liveAdvisorStore, type OpenTurn } from "@/features/ai/store";
import { MESSAGE_MOST } from "@/features/ai/wording";

export const maxDuration = 90;

const statusFor: Record<string, number> = {
  not_found: 409, conversation_full: 409, busy: 409, budget_reached: 503, slow_down: 429, daily_limit: 429, bad_request: 400,
};

/**
 * One visitor message. The browser sends only the new text, never the history, so the conversation cannot be
 * forged. The reply streams back as one JSON event per line.
 */
export async function POST(request: Request) {
  const settings = advisorSettings();
  if (isUnavailable(settings)) return answer(503, { error: "unavailable" });
  if (!fromThisSite(request)) return answer(403, { error: "forbidden" });
  const body = await readJson(request);
  const raw = body && typeof body === "object" ? (body as { text?: unknown }).text : undefined;
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text || text.length > MESSAGE_MOST) return answer(400, { error: "bad_request" });
  const conversation = await conversationId();
  if (!conversation) return answer(409, { error: "not_found" });

  const store = liveAdvisorStore();
  let opened: OpenTurn;
  try {
    opened = await store.openTurn(conversation, visitorHash(request, settings.hashSecret), settings.dailyBudget);
  } catch (error) {
    if (error instanceof AdvisorRefusal) return answer(statusFor[error.reason] ?? 400, { error: error.reason });
    return answer(500, { error: "failed" });
  }
  // A conversation stays with the provider and model that started it.
  if (opened.provider !== "anthropic" || !isModel(opened.model)) {
    await store.finishTurn(conversation, [], 0, 0, 0);
    return answer(409, { error: "not_found" });
  }
  const provider = anthropicProvider({ ...settings, model: opened.model });
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(REPLY_SECONDS * 1000)]);
  const events = runTurn({ provider, store, conversation, opened, text, signal });
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await events.next();
      if (next.done) controller.close();
      else controller.enqueue(encoder.encode(`${JSON.stringify(next.value)}\n`));
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
