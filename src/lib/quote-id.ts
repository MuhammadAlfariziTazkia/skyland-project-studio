import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import type { Quote } from './pricing';
import type { Choices, Plan } from './schemas';
import type { Scope, ScopeQuote } from './scope';

const secret = () => env('QUOTE_SECRET') || 'dev-secret';
const hmac = (payload: string) => createHmac('sha256', secret()).update(payload).digest('hex');

/** Short, verifiable quote reference: same plan + price → same ID, and it can't be forged without QUOTE_SECRET. */
export function quoteId(plan: Plan, choices: Choices, quote: Quote): string {
  const payload = JSON.stringify({ plan, choices, total: quote.total, status: quote.status });
  return `SKY-${hmac(payload).slice(0, 8).toUpperCase()}`;
}

/** Same idea for a chat order: the signed scope, what was left on, and the price. */
export function scopeQuoteId(sig: string, selected: readonly string[], q: ScopeQuote): string {
  return `SKY-${hmac(JSON.stringify({ sig, selected, total: q.total, region: q.region, status: q.status })).slice(0, 8).toUpperCase()}`;
}

/**
 * The fields that decide the price, in a fixed order. Names and descriptions are covered too, so the email the
 * owner reads describes exactly the work that was priced.
 */
const canonical = (s: Scope) =>
  JSON.stringify([
    s.version,
    s.title,
    s.summary,
    s.items.map((i) => [i.key, i.name, i.does, i.anchor, [i.drivers.screens, i.drivers.dataTypes, i.drivers.roles, i.drivers.workflow, i.drivers.external, i.drivers.rules], i.requires, i.recommended, i.external, i.qty]),
    s.outOfScope.map((o) => [o.need, o.required, o.alternative]),
    s.assumptions,
    s.pages,
    // Quantities and content services change the price, so they are signed like the drivers.
    s.services.map((x) => [x.kind, x.qty, x.reason]),
  ]);

/**
 * The breakdown is written by the AI on the server and then lives in the browser until the order. Signing it
 * means an edited tier, driver or item cannot reach the price the server recomputes.
 */
export const signScope = (s: Scope) => hmac(canonical(s));

export function verifyScope(s: Scope, sig: string): boolean {
  const expected = Buffer.from(signScope(s), 'hex');
  const given = Buffer.from(sig, 'hex');
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Reference for a brief sent without a price (the breakdown could not be made). */
export const briefId = (brief: string, email: string) => `SKY-${hmac(JSON.stringify({ brief, email })).slice(0, 8).toUpperCase()}`;
