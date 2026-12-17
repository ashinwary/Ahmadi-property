import "server-only";
import type { PublicProperty } from "@/features/properties/types";
import { addUsage, costOf, noUsage, type Model, type Usage } from "./config";
import { systemPrompt } from "./prompt";
import type { AiEvent, AiProvider, StoredMessage, ToolResult } from "./provider";
import type { AdvisorStore, OpenTurn, SavedMessage } from "./store";
import { runTool, toolDefinitions, type ProposedAction, type ToolContext } from "./tools";

export const MESSAGE_LIMIT = 40;
export const TOOL_ROUNDS = 5;
export const REPLY_SECONDS = 60;

export type Problem = "refused" | "cut_off" | "failed" | "stopped";
export type TurnEvent =
  | { type: "text"; text: string }
  | { type: "cards"; homes: PublicProperty[] }
  | { type: "action"; action: ProposedAction }
  | { type: "done"; messageCount: number; limit: number }
  | { type: "problem"; problem: Problem };

/**
 * One visitor message and the reply, with any tool rounds in between.
 * The conversation was opened (and every limit checked) by the caller. Whatever happens, the conversation is
 * freed and the cost recorded. Only a complete reply is saved, so the stored history is always valid.
 */
export async function* runTurn({ provider, store, conversation, opened, text, signal }: {
  provider: AiProvider; store: AdvisorStore; conversation: string; opened: OpenTurn; text: string; signal: AbortSignal;
}): AsyncGenerator<TurnEvent> {
  const added: SavedMessage[] = [];
  const add = (payload: StoredMessage, shown: string, tools: string[] = []) => added.push({ role: payload.role, text: shown, payload, tools, slugs: [] });
  add(provider.userMessage(text), text);
  let usage: Usage = noUsage;
  let problem: Problem | null = null;
  let toolRounds = 0, written = "";
  const context: ToolContext = {
    draft: opened.draft ?? {}, cards: new Map(), actions: [],
    saveDraft: (draft) => store.saveDraft(conversation, draft),
    propose: (draft) => store.propose(conversation, draft),
  };

  try {
    for (;;) {
      let finished: Extract<AiEvent, { type: "finished" }> | null = null;
      let separated = written === "";
      for await (const event of provider.streamTurn({ system: systemPrompt(), history: [...opened.history, ...added.map(({ payload }) => payload)], tools: toolDefinitions, signal })) {
        if (event.type === "text") {
          const piece = separated ? event.text : `\n\n${event.text}`;
          separated = true;
          written += piece;
          yield { type: "text", text: piece };
        } else finished = event;
      }
      if (!finished) throw new Error("The reply ended without a final message");
      usage = addUsage(usage, finished.usage);
      if (finished.ending === "refused" || finished.ending === "cut_off") { problem = finished.ending; break; }
      add(finished.message, finished.text, finished.toolCalls.map(({ name }) => name));
      if (finished.ending === "done") break;

      toolRounds += 1;
      if (toolRounds > TOOL_ROUNDS + 1) { problem = "failed"; break; } // asked again after being told to stop
      const results: ToolResult[] = [];
      for (const call of finished.toolCalls) {
        results.push(toolRounds > TOOL_ROUNDS
          ? { id: call.id, content: JSON.stringify({ error: "Tool limit reached for this message. Answer now with what you have." }), isError: true }
          : await runTool(call, context));
      }
      add(provider.toolResults(results), "");
    }
  } catch (error) {
    problem = signal.aborted ? "stopped" : "failed";
    // The kind of failure only: never message text, which could contain what the visitor wrote.
    if (problem === "failed") console.error(`Advisor reply failed: ${error instanceof Error ? error.name : "unknown"} ${(error as { status?: number }).status ?? ""}`.trim(), process.env.ADVISOR_DEBUG ? error : "");
  }

  const cost = costOf(opened.model as Model, usage);
  const input = usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
  if (problem) {
    await store.finishTurn(conversation, [], input, usage.outputTokens, cost);
    yield { type: "problem", problem };
    return;
  }
  const homes = [...context.cards.values()].slice(0, 6);
  const last = added.findLast(({ role }) => role === "assistant");
  if (last) last.slugs = homes.map(({ slug }) => slug);
  if (homes.length) yield { type: "cards", homes };
  for (const action of context.actions) yield { type: "action", action };
  const messageCount = await store.finishTurn(conversation, added, input, usage.outputTokens, cost);
  yield { type: "done", messageCount: messageCount ?? opened.messageCount + 1, limit: MESSAGE_LIMIT };
}
