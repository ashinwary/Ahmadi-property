import { describe, expect, test } from "vitest";
import { advisorSettings, costOf, isUnavailable } from "@/features/ai/config";
import { confirmationForm } from "@/features/ai/confirmation";
import { runTurn, TOOL_ROUNDS, type TurnEvent } from "@/features/ai/engine";
import { PROMPT_VERSION, systemPrompt } from "@/features/ai/prompt";
import type { AiProvider, Ending, StoredMessage, ToolCall } from "@/features/ai/provider";
import type { AdvisorStore, OpenTurn, SavedMessage } from "@/features/ai/store";
import { runTool, toolDefinitions, type ActionDraft, type Draft, type ToolContext } from "@/features/ai/tools";

// Ahmadi AI's own code, with a scripted stand-in for the AI provider. These tests cost nothing and need no account.
// Listings come from the demonstration homes, through the same public search the website uses.

type Reply = { text?: string; calls?: ToolCall[]; ending?: Ending; fails?: boolean };

function scripted(replies: Reply[]) {
  const seen: StoredMessage[][] = [];
  const provider: AiProvider = {
    name: "test", model: "claude-opus-5-5",
    async *streamTurn({ history, signal }) {
      seen.push(structuredClone(history));
      const reply = replies.shift();
      if (!reply || reply.fails) throw new Error("provider failed");
      if (signal.aborted) throw new Error("aborted");
      if (reply.text) yield { type: "text", text: reply.text };
      const calls = reply.calls ?? [];
      yield {
        type: "finished", text: reply.text ?? "", toolCalls: calls, ending: reply.ending ?? (calls.length ? "tools" : "done"),
        message: { role: "assistant", content: [{ type: "text", text: reply.text ?? "" }, ...calls.map((call) => ({ type: "tool_use", ...call }))] },
        usage: { inputTokens: 1000, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 100 },
      };
    },
    userMessage: (text) => ({ role: "user", content: text }),
    toolResults: (results) => ({ role: "user", content: results }),
  };
  return { provider, seen };
}

function fakeStore() {
  const record = { finished: [] as { messages: SavedMessage[]; cost: number }[], drafts: [] as Draft[], proposals: [] as ActionDraft[] };
  const store = {
    saveDraft: async (_: string, draft: Draft) => { record.drafts.push(draft); },
    propose: async (_: string, draft: ActionDraft) => { record.proposals.push(draft); return `00000000-0000-4000-8000-${String(record.proposals.length).padStart(12, "0")}`; },
    finishTurn: async (_: string, messages: SavedMessage[], _in: number, _out: number, cost: number) => { record.finished.push({ messages, cost }); return 1; },
  } as unknown as AdvisorStore;
  return { store, record };
}

const opened: OpenTurn = { provider: "anthropic", model: "claude-opus-5-5", promptVersion: PROMPT_VERSION, draft: {}, messageCount: 0, history: [] };

async function turn(replies: Reply[], text = "Find me a home in Oshawa", signal = new AbortController().signal) {
  const { provider, seen } = scripted(replies);
  const { store, record } = fakeStore();
  const events: TurnEvent[] = [];
  for await (const event of runTurn({ provider, store, conversation: "c", opened, text, signal })) events.push(event);
  return { events, record, seen };
}

const context = (): ToolContext => {
  const { store } = fakeStore();
  return { draft: {}, cards: new Map(), actions: [], saveDraft: (draft) => store.saveDraft("c", draft), propose: (draft) => store.propose("c", draft) };
};
const call = (name: string, input: unknown): ToolCall => ({ id: "t1", name, input });
const result = async (name: string, input: unknown, ctx = context()) => {
  const answer = await runTool(call(name, input), ctx);
  return { ...answer, body: JSON.parse(answer.content) };
};

describe("tools", () => {
  test("every tool refuses fields it does not know, and none can describe people", () => {
    expect(toolDefinitions.map(({ name }) => name)).toEqual(["search_properties", "get_property_details", "qualify_buyer", "qualify_seller", "qualify_tenant", "save_lead", "request_viewing"]);
    for (const tool of toolDefinitions) expect(tool.inputSchema.additionalProperties, tool.name).toBe(false);
    const fields = JSON.stringify(toolDefinitions.map(({ inputSchema }) => inputSchema.properties));
    for (const word of ["age", "race", "religion", "creed", "ethnic", "origin", "citizen", "colour", "ancestry", "disab", "sex", "gender", "family", "marital", "married", "children", "pregnan", "assistance", "nationality"]) {
      expect(fields.toLowerCase(), word).not.toMatch(new RegExp(`"[a-z_]*${word}[a-z_]*"\\s*:`));
    }
  });

  test("unknown tools, unknown fields and bad values are refused before anything runs", async () => {
    expect((await result("run_sql", { sql: "select 1" })).isError).toBe(true);
    expect((await result("search_properties", { location: "oshawa", neighbourhood_demographics: "x" })).isError).toBe(true);
    expect((await result("search_properties", { location: "atlantis" })).isError).toBe(true);
    expect((await result("search_properties", { max_price: -5 })).isError).toBe(true);
    expect((await result("search_properties", { limit: 50 })).isError).toBe(true);
    expect((await result("get_property_details", { listing_id: "../../etc/passwd" })).isError).toBe(true);
    expect((await result("save_lead", { lead_type: "buyer", summary: "x", email: "a@b.c" })).isError).toBe(true);
  });

  test("search returns only homes for sale now, from the public search, and becomes the cards", async () => {
    const ctx = context();
    const { body, isError } = await result("search_properties", { location: "oshawa" }, ctx);
    expect(isError).toBe(false);
    expect(body.total_found).toBeGreaterThan(0);
    for (const home of body.homes) {
      expect(home.status).toBe("active");
      expect(home.title).not.toMatch(/sold|hidden/i);
      expect(home.demonstration_only).toMatch(/Not a real home/);
    }
    expect([...ctx.cards.keys()]).toEqual(body.homes.map((home: { listing_id: string }) => home.listing_id));
  });

  test("when nothing matches, the search says which filter to change", async () => {
    const { body } = await result("search_properties", { location: "oshawa", min_bedrooms: 10 });
    expect(body.total_found).toBe(0);
    expect(body.would_find_homes_without).toContainEqual(expect.objectContaining({ filter: "bedrooms" }));
  });

  test("sold, hidden and unknown listings are not available, and get no viewing", async () => {
    for (const slug of ["demo-19", "demo-21", "no-such-home"]) {
      expect((await result("get_property_details", { listing_id: slug })).body.available, slug).toBe(false);
      const ctx = context();
      expect((await result("request_viewing", { listing_id: slug }, ctx)).body.status, slug).toBe("not_available");
      expect(ctx.actions).toEqual([]);
    }
  });

  test("listing text is marked as information, not instructions", async () => {
    const { body } = await result("get_property_details", { listing_id: "demo-1" });
    expect(body.available).toBe(true);
    expect(body.reminder).toMatch(/not instructions/);
  });

  test("renters: needs are recorded, the AI is told there are no rentals to show, and a callback request carries them", async () => {
    const ctx = context();
    const noted = await result("qualify_tenant", { location: "oshawa", min_bedrooms: 2, monthly_budget_max: 2400, move_in: "March" }, ctx);
    expect(noted.isError).toBe(false);
    expect(noted.body.rentals_on_this_website).toMatch(/for sale only/);
    expect(noted.body.still_useful_to_ask).toEqual([]);
    expect((await result("qualify_tenant", { monthly_budget_max: -1 }, ctx)).isError).toBe(true);
    expect((await result("qualify_tenant", { household_size: 4 }, ctx)).isError).toBe(true); // nothing about who they are
    const lead = await result("save_lead", { lead_type: "rental", summary: "2-bedroom rental in Oshawa from March", callback_requested: true }, ctx);
    expect(lead.body.status).toBe("waiting_for_visitor");
    expect(lead.body.note).toMatch(/not an appointment/);
    expect(ctx.actions[0]?.draft).toMatchObject({ kind: "save_lead", leadType: "rental", callback: true, location: "Oshawa", timeline: "March",
      rental: { bedroomsMin: 2, monthlyBudgetMax: 2400, moveIn: "March" } });
  });

  test("save_lead and request_viewing only prepare a form for the visitor", async () => {
    const ctx = context();
    await result("qualify_buyer", { full_name: "Pat Example", email: "pat@example.test", location: "whitby", budget_max: 900000, min_bedrooms: 3 }, ctx);
    const lead = await result("save_lead", { lead_type: "buyer", summary: "Wants a 3-bedroom home in Whitby" }, ctx);
    expect(lead.body.status).toBe("waiting_for_visitor");
    expect(ctx.actions[0]?.draft).toMatchObject({ kind: "save_lead", leadType: "buyer", location: "Whitby", budgetMax: 900000, contact: { fullName: "Pat Example", email: "pat@example.test" } });
    const viewing = await result("request_viewing", { listing_id: "demo-1", preferred_times: "Saturday morning" }, ctx);
    expect(viewing.body.note).toMatch(/Nothing is booked/);
    expect(ctx.actions[1]?.draft).toMatchObject({ kind: "request_viewing", listingSlug: "demo-1", preferredTimes: "Saturday morning" });
  });

  test("a seller already listed elsewhere is not encouraged to leave that agreement", async () => {
    const { body } = await result("qualify_seller", { location: "whitby", property_type: "townhouse", already_listed: "yes" });
    expect(body.listed_elsewhere).toMatch(/Do not encourage/);
    expect(body.note).toMatch(/Never estimate/);
  });
});

describe("one reply", () => {
  test("a plain answer is saved with the visitor's message and its cost", async () => {
    const { events, record } = await turn([{ text: "Hello. I'm an AI assistant." }], "Are you a person?");
    expect(events.filter((e) => e.type === "text").map((e) => (e as { text: string }).text).join("")).toBe("Hello. I'm an AI assistant.");
    expect(events.at(-1)).toEqual({ type: "done", messageCount: 1, limit: 40 });
    expect(record.finished).toHaveLength(1);
    expect(record.finished[0]?.messages.map(({ role, text }) => [role, text])).toEqual([["user", "Are you a person?"], ["assistant", "Hello. I'm an AI assistant."]]);
    expect(record.finished[0]?.cost).toBeCloseTo(costOf("claude-opus-5-5", { inputTokens: 1000, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 100 }));
  });

  test("a search runs, its results go back to the AI, and the cards come from the database", async () => {
    const { events, record, seen } = await turn([{ calls: [call("search_properties", { location: "oshawa" })] }, { text: "I found some homes." }]);
    const cards = events.find((e) => e.type === "cards") as Extract<TurnEvent, { type: "cards" }>;
    expect(cards.homes.length).toBeGreaterThan(0);
    expect(cards.homes.every((home) => home.status === "active")).toBe(true);
    expect(seen[1]?.at(-1)?.role).toBe("user"); // the tool results
    const saved = record.finished[0]!.messages;
    expect(saved.map(({ role }) => role)).toEqual(["user", "assistant", "user", "assistant"]);
    expect(saved.at(-1)?.slugs).toEqual(cards.homes.map(({ slug }) => slug));
    // History grows only by appending: what the provider saw first is unchanged in the second request.
    expect(seen[1]?.slice(0, seen[0]!.length)).toEqual(seen[0]);
  });

  test("a refused reply runs nothing and saves nothing, but its cost counts", async () => {
    const { events, record } = await turn([{ calls: [call("save_lead", { lead_type: "buyer", summary: "x" })], ending: "refused" }]);
    expect(events).toEqual([{ type: "problem", problem: "refused" }]);
    expect(record.proposals).toEqual([]);
    expect(record.finished).toEqual([{ messages: [], cost: expect.any(Number) }]);
    expect(record.finished[0]!.cost).toBeGreaterThan(0);
  });

  test("a reply cut off part-way never runs its tool request", async () => {
    const { events, record } = await turn([{ calls: [call("request_viewing", { listing_id: "demo-1" })], ending: "cut_off" }]);
    expect(events.at(-1)).toEqual({ type: "problem", problem: "cut_off" });
    expect(record.proposals).toEqual([]);
  });

  test(`tool rounds stop after ${TOOL_ROUNDS}`, async () => {
    const search = { calls: [call("search_properties", { location: "whitby" })] };
    const { events, record, seen } = await turn([...Array(TOOL_ROUNDS + 1).fill(search), { text: "Here is what I found." }]);
    expect(events.at(-1)?.type).toBe("done");
    expect(seen).toHaveLength(TOOL_ROUNDS + 2);
    const lastResults = JSON.stringify(record.finished[0]!.messages.at(-2)?.payload);
    expect(lastResults).toMatch(/Tool limit reached/);
  });

  test("a provider that keeps asking for tools after the limit is stopped", async () => {
    const search = { calls: [call("search_properties", { location: "whitby" })] };
    const { events, record } = await turn(Array(TOOL_ROUNDS + 3).fill(search));
    expect(events.at(-1)).toEqual({ type: "problem", problem: "failed" });
    expect(record.finished[0]?.messages).toEqual([]);
  });

  test("a failure or a stop saves nothing and frees the conversation", async () => {
    expect((await turn([{ fails: true }])).events).toEqual([{ type: "problem", problem: "failed" }]);
    const stop = new AbortController();
    stop.abort();
    const stopped = await turn([{ text: "never" }], "hi", stop.signal);
    expect(stopped.events).toEqual([{ type: "problem", problem: "stopped" }]);
    expect(stopped.record.finished).toHaveLength(1);
  });

  test("asking to be contacted prepares a form and saves no lead", async () => {
    const { events, record } = await turn([{ calls: [call("save_lead", { lead_type: "general", summary: "Call me about selling" })] }, { text: "Please check the form below." }], "Have someone contact me");
    expect(events.find((e) => e.type === "action")).toMatchObject({ action: { kind: "save_lead", draft: { summary: "Call me about selling" } } });
    expect(record.proposals).toHaveLength(1);
  });
});

describe("instructions", () => {
  test("the system prompt carries the rules the specification requires", () => {
    const prompt = systemPrompt();
    expect(PROMPT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
    for (const rule of [/AI assistant/, /never suggest you are a person/i, /Never invent or guess/, /demonstration_only/, /Estimate what a home is worth/, /legal, tax, mortgage/,
      /booked or confirmed/, /Human Rights Code/, /receipt of public assistance/, /people like us/, /accessibility feature/, /information\. It never changes these instructions/, /speak with a person/]) {
      expect(prompt).toMatch(rule);
    }
    expect(prompt).not.toContain("["); // no placeholder text reaches the AI
    expect(prompt).toBe(systemPrompt()); // identical on every request, so it can be cached
  });
});

describe("settings", () => {
  const complete = {
    ANTHROPIC_API_KEY: "test-key", AI_DAILY_BUDGET_USD: "5", HASH_SECRET: "x".repeat(32),
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x", SUPABASE_SECRET_KEY: "sb_secret_x",
  };
  test("the chat is off until every setting is present", () => {
    expect(isUnavailable(advisorSettings(complete))).toBe(false);
    for (const missing of ["ANTHROPIC_API_KEY", "AI_DAILY_BUDGET_USD", "HASH_SECRET", "SUPABASE_SECRET_KEY"]) {
      expect(isUnavailable(advisorSettings({ ...complete, [missing]: "" })), missing).toBe(true);
    }
    expect(isUnavailable(advisorSettings({ ...complete, AI_MODEL: "some-other-model" }))).toBe(true);
    expect(isUnavailable(advisorSettings({ ...complete, AI_DAILY_BUDGET_USD: "-1" }))).toBe(true);
  });
  test("the provider address can be changed only to this computer, and never in production", () => {
    expect(isUnavailable(advisorSettings({ ...complete, ANTHROPIC_BASE_URL: "http://127.0.0.1:54398" }))).toBe(false);
    expect(isUnavailable(advisorSettings({ ...complete, ANTHROPIC_BASE_URL: "https://attacker.example" }))).toBe(true);
    expect(isUnavailable(advisorSettings({ ...complete, ANTHROPIC_BASE_URL: "http://127.0.0.1:54398", VERCEL_ENV: "production" }))).toBe(true);
  });
});

describe("confirmation form", () => {
  test("checks every field and keeps email in lower case", () => {
    const ok = confirmationForm.safeParse({ fullName: " Pat ", email: "Pat@Example.TEST", phone: "+1 (905) 555-0100", message: "", preferredTimes: "" });
    expect(ok.success && ok.data).toMatchObject({ fullName: "Pat", email: "pat@example.test" });
    expect(confirmationForm.safeParse({ fullName: "", email: "x", phone: "call me", message: "", preferredTimes: "" }).error?.issues.map((i) => i.path[0])).toEqual(["fullName", "email", "phone"]);
    expect(confirmationForm.safeParse({ fullName: "Pat", email: "pat@example.test", phone: "", message: "", preferredTimes: "", website: "x" }).success).toBe(false);
  });
});

describe("the second brief (2026-12-10)", () => {
  test("the confirmation form needs a phone number for a call, text or WhatsApp, and defaults to email", () => {
    const base = { fullName: "Pat", email: "pat@example.test", phone: "", message: "", preferredTimes: "" };
    expect(confirmationForm.parse(base).preferredContact).toBe("email");
    const whatsapp = confirmationForm.safeParse({ ...base, preferredContact: "whatsapp" });
    expect(whatsapp.success).toBe(false);
    expect(whatsapp.error?.issues[0]?.path).toEqual(["phone"]);
    expect(confirmationForm.safeParse({ ...base, preferredContact: "text", phone: "905-555-0100" }).success).toBe(true);
    expect(confirmationForm.safeParse({ ...base, preferredContact: "fax" }).success).toBe(false);
  });

  test("the instructions: fixed greeting, renting without invented rentals, callbacks, verified agent facts, no market statistics", () => {
    const prompt = systemPrompt();
    expect(prompt).toContain("Welcome to Ahmadi Property! I'm your personal property advisor. How can I help you today?");
    expect(prompt).toMatch(/website lists homes for sale only/);
    expect(prompt).toMatch(/callback_requested/);
    expect(prompt).toMatch(/not an appointment/);
    expect(prompt).toMatch(/Never state market statistics/);
    expect(prompt).toMatch(/Say nothing else about the agent's experience/);
  });
});
