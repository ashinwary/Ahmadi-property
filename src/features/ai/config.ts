import "server-only";
import { secretDatabaseEnv } from "@/lib/env";

/**
 * Ahmadi AI settings, read from environment variables. The chat is offered only when every one is present:
 * an AI provider key, a daily spending limit, the secret used to hash visitors' addresses, and the database.
 */

/** Prices per million tokens in US dollars, checked 2026-12-08. Used to estimate spending against the daily limit. */
export const prices = {
  "claude-opus-5-5": { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
  "claude-sonnet-5-5": { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
} as const;
export type Model = keyof typeof prices;
export const isModel = (value: string): value is Model => Object.hasOwn(prices, value);

export type AdvisorSettings = {
  provider: "anthropic"; model: Model; apiKey: string; baseURL?: string;
  dailyBudget: number; hashSecret: string;
};

export type Unavailable = { reason: string };

/** The settings, or the reason the chat is switched off. The reason is for logs and tests, never for visitors. */
export function advisorSettings(env: Record<string, string | undefined> = process.env): AdvisorSettings | Unavailable {
  const provider = env.AI_PROVIDER?.trim() || "anthropic";
  if (provider !== "anthropic") return { reason: `AI_PROVIDER ${provider} is not supported` };
  const model = env.AI_MODEL?.trim() || "claude-opus-5-5";
  if (!isModel(model)) return { reason: `AI_MODEL ${model} has no price on record` };
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return { reason: "ANTHROPIC_API_KEY is not set" };
  const dailyBudget = Number(env.AI_DAILY_BUDGET_USD);
  if (!env.AI_DAILY_BUDGET_USD || !Number.isFinite(dailyBudget) || dailyBudget <= 0) return { reason: "AI_DAILY_BUDGET_USD is not set" };
  const hashSecret = env.HASH_SECRET?.trim() ?? "";
  if (hashSecret.length < 32) return { reason: "HASH_SECRET must be at least 32 characters" };
  try { secretDatabaseEnv(env); } catch (error) { return { reason: (error as Error).message }; }
  // Only for tests on this computer, which point the chat at a local stand-in instead of Anthropic.
  const baseURL = env.ANTHROPIC_BASE_URL?.trim() || undefined;
  if (baseURL && (env.VERCEL_ENV === "production" || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL))) {
    return { reason: "ANTHROPIC_BASE_URL may only point to this computer, and never in production" };
  }
  return { provider, model, apiKey, baseURL, dailyBudget, hashSecret };
}

export const isUnavailable = (settings: AdvisorSettings | Unavailable): settings is Unavailable => "reason" in settings;

export type Usage = { inputTokens: number; cacheWriteTokens: number; cacheReadTokens: number; outputTokens: number };
export const noUsage: Usage = { inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0 };
export const addUsage = (a: Usage, b: Usage): Usage => ({
  inputTokens: a.inputTokens + b.inputTokens, cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens, outputTokens: a.outputTokens + b.outputTokens,
});

/** Estimated cost in US dollars. */
export function costOf(model: Model, usage: Usage) {
  const price = prices[model];
  return (usage.inputTokens * price.input + usage.cacheWriteTokens * price.cacheWrite +
    usage.cacheReadTokens * price.cacheRead + usage.outputTokens * price.output) / 1_000_000;
}
