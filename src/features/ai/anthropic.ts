import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { AdvisorSettings } from "./config";
import type { AiProvider, Ending, ToolCall } from "./provider";

const endings: Record<string, Ending> = {
  end_turn: "done", stop_sequence: "done", tool_use: "tools", refusal: "refused",
  max_tokens: "cut_off", model_context_window_exceeded: "cut_off", pause_turn: "cut_off",
};

/**
 * Claude, through Anthropic's Messages API. Our own server runs the tool loop, so retention, limits and the
 * visitor's confirmation step stay under our control. The key is read on the server only.
 */
export function anthropicProvider(settings: Pick<AdvisorSettings, "apiKey" | "model" | "baseURL">): AiProvider {
  const client = new Anthropic({ apiKey: settings.apiKey, baseURL: settings.baseURL, maxRetries: 1, timeout: 60_000 });
  return {
    name: "anthropic",
    model: settings.model,
    async *streamTurn({ system, history, tools, signal }) {
      const stream = client.messages.stream({
        model: settings.model,
        max_tokens: 8000,
        // The model decides how much to think. Low effort keeps chat replies quick; raise it only if tests show a benefit.
        output_config: { effort: "low" },
        // The same system text and tools on every request, so they are served from the cache.
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        tools: tools.map((tool) => ({
          name: tool.name, description: tool.description, eager_input_streaming: true,
          input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
        })),
        // Caches the conversation so far, so each new message pays full price only for what is new.
        cache_control: { type: "ephemeral" },
        messages: history as Anthropic.MessageParam[],
      }, { signal });
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield { type: "text", text: event.delta.text };
      }
      const message = await stream.finalMessage();
      const toolCalls: ToolCall[] = message.content.flatMap((block) => (block.type === "tool_use" ? [{ id: block.id, name: block.name, input: block.input }] : []));
      let ending = endings[message.stop_reason ?? ""] ?? "cut_off";
      if (ending === "tools" && toolCalls.length === 0) ending = "done";
      yield {
        type: "finished",
        message: { role: "assistant", content: message.content },
        text: message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join(""),
        toolCalls,
        ending,
        usage: {
          inputTokens: message.usage.input_tokens,
          cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
          cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
          outputTokens: message.usage.output_tokens,
        },
      };
    },
    userMessage: (text) => ({ role: "user", content: [{ type: "text", text }] }),
    toolResults: (results) => ({
      role: "user",
      content: results.map((result) => ({ type: "tool_result", tool_use_id: result.id, content: result.content, is_error: result.isError })),
    }),
  };
}
