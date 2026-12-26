/**
 * Estimated cost of one OpenAI call, for the daily budget breaker (src/lib/quota.ts). USD per 1M tokens,
 * standard tier, from openai.com/api/pricing (checked 25 Dec 2026). An unknown model is priced like the
 * most expensive flagship, so a model switch can only make the breaker trip early, never late.
 */
const PRICES: Record<string, { input: number; cached: number; output: number }> = {
  'gpt-5.4': { input: 2.5, cached: 0.25, output: 15 },
  'gpt-5.4-mini': { input: 0.75, cached: 0.075, output: 4.5 },
};
const UNKNOWN = { input: 5, cached: 0.5, output: 30 };

export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  prompt_tokens_details?: { cached_tokens?: number };
}

export function costUsd(model: string, usage: Usage): number {
  // Dated snapshots (gpt-5.4-mini-2026-03-17) share their family's price.
  const key = Object.keys(PRICES)
    .sort((a, b) => b.length - a.length)
    .find((k) => model === k || model.startsWith(`${k}-2`));
  const p = key ? PRICES[key] : UNKNOWN;
  const cached = Math.min(usage.prompt_tokens_details?.cached_tokens ?? 0, usage.prompt_tokens);
  return ((usage.prompt_tokens - cached) * p.input + cached * p.cached + usage.completion_tokens * p.output) / 1_000_000;
}
