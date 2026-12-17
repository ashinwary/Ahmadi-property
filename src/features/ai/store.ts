import "server-only";
import { secretDatabase } from "@/lib/supabase/secret";
import type { StoredMessage } from "./provider";
import type { ActionDraft, Draft, ProposedAction } from "./tools";

/** Why the database refused a request. Shown to visitors only as one of the plain messages in errors.ts. */
export class AdvisorRefusal extends Error {
  constructor(readonly reason: string) { super(`advisor:${reason}`); }
}

export type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;

export type OpenTurn = { provider: string; model: string; promptVersion: string; draft: Draft; messageCount: number; history: StoredMessage[] };
export type SavedMessage = { role: "user" | "assistant"; text: string; payload: StoredMessage; tools: string[]; slugs: string[] };
export type ConversationView = {
  messageCount: number;
  messages: { role: "user" | "assistant"; text: string; slugs: string[] }[];
  actions: ProposedAction[];
};
export type ConfirmedContact = { fullName: string; email: string; phone: string; preferredContact: "email" | "phone" | "text" | "whatsapp"; message: string; preferredTimes: string };

/** Every call goes through the database functions in supabase/migrations/20261210120000_advisor.sql. */
export function advisorStore(rpc: Rpc) {
  return {
    start: (visitorHash: string, provider: string, model: string, promptVersion: string) =>
      rpc("advisor_start", { visitor_hash: visitorHash, provider, model, prompt_version: promptVersion }) as Promise<string>,
    view: (conversation: string) => rpc("advisor_view", { conversation }) as Promise<ConversationView | null>,
    openTurn: (conversation: string, visitorHash: string, dailyBudget: number) =>
      rpc("advisor_open_turn", { conversation, visitor_hash: visitorHash, daily_budget: dailyBudget }) as Promise<OpenTurn>,
    finishTurn: (conversation: string, messages: SavedMessage[], inputTokens: number, outputTokens: number, cost: number) =>
      rpc("advisor_finish_turn", { conversation, messages, input_tokens: inputTokens, output_tokens: outputTokens, cost: Number(cost.toFixed(4)) }) as Promise<number | null>,
    saveDraft: async (conversation: string, draft: Draft) => { await rpc("advisor_save_draft", { conversation, draft }); },
    propose: (conversation: string, draft: ActionDraft) => rpc("advisor_propose", { conversation, kind: draft.kind, draft }) as Promise<string>,
    cancel: async (conversation: string, action: string) => { await rpc("advisor_cancel", { conversation, action }); },
    confirm: (conversation: string, action: string, contact: ConfirmedContact, consent: { version: string; wording: string }) =>
      rpc("advisor_confirm", { conversation, action, contact, consent }) as Promise<string | null>,
    remove: (conversation: string) => rpc("advisor_delete", { conversation }) as Promise<boolean>,
  };
}
export type AdvisorStore = ReturnType<typeof advisorStore>;

/** The live store, using the secret key. Errors carry only a reason or a code: never message text. */
export const liveAdvisorStore = () => advisorStore(async (name, args) => {
  const { data, error } = await secretDatabase().rpc(name, args);
  if (!error) return data;
  const reason = /advisor:([a-z_]+)/.exec(error.message)?.[1];
  if (reason) throw new AdvisorRefusal(reason);
  console.error(`Advisor database error in ${name}: ${error.code ?? "unknown"}`);
  throw new Error("Advisor database error");
});
