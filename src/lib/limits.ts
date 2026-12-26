/**
 * How much AI one visitor can use. Shared by the server (which enforces it, src/lib/quota.ts) and the chat
 * (which explains it before the server has to say no). No secrets here: it is imported by the browser.
 */
export const DAY_MS = 24 * 60 * 60 * 1000;

export const LIMITS = {
  /** Consultations per device in `deviceWindowMs`: the first one plus one "Start over". */
  devicePerWindow: 2,
  deviceWindowMs: 3 * DAY_MS,
  /** Per IP address. Loose on purpose: Indonesian mobile carriers put many people behind one address (CGNAT). */
  ipPerDay: 6,
  /** Burst guard per IP across every AI step. */
  ipBurst: 12,
  ipBurstWindowMs: 10 * 60 * 1000,
  /** A consultation token lives as long as the device window, so a visitor can come back to approve the plan. */
  sessionTtlMs: 3 * DAY_MS,
  /**
   * AI calls per consultation and step. Followup: the round, plus once more after a key answer changes.
   * PRD: the first version, the one revision, and one retry. Revisions alone (`prdRevise`) stay within two
   * attempts. Scope and mockup: the call and one retry.
   */
  steps: { followup: 2, prd: 3, prdRevise: 2, scope: 2, mockup: 2 },
  /** Daily AI spend across the whole site, in USD; AI_DAILY_BUDGET_USD overrides it. */
  dailyBudgetUsd: 3,
} as const;

export type QuotaStep = keyof typeof LIMITS.steps;
