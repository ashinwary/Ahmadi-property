import type { Usage } from "./config";

/**
 * The rest of the website talks to the AI through this small interface, not through one company's library,
 * so the provider can be replaced. A conversation stays with the provider and model that started it.
 */

/** One message in the provider's own format. Stored and sent back exactly as received, never edited. */
export type StoredMessage = { role: "user" | "assistant"; content: unknown };

export type ToolDefinition = { name: string; description: string; inputSchema: Record<string, unknown> };
export type ToolCall = { id: string; name: string; input: unknown };
export type ToolResult = { id: string; content: string; isError: boolean };

/**
 * How a reply ended. Only "tools" lets the server run tools. "refused" and "cut_off" run nothing,
 * because a reply that was stopped part-way may hold an incomplete tool request.
 */
export type Ending = "done" | "tools" | "refused" | "cut_off";

export type AiEvent =
  | { type: "text"; text: string }
  | { type: "finished"; message: StoredMessage; text: string; toolCalls: ToolCall[]; ending: Ending; usage: Usage };

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  streamTurn(input: { system: string; history: StoredMessage[]; tools: ToolDefinition[]; signal: AbortSignal }): AsyncIterable<AiEvent>;
  userMessage(text: string): StoredMessage;
  toolResults(results: ToolResult[]): StoredMessage;
}
