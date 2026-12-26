import { env } from './env';
// Cheap abuse protection for the AI endpoints (no database needed).
// The in-memory limiter is best effort: Worker isolates don't share memory. Pair it with an
// OpenAI project spend limit and, ideally, a Cloudflare WAF rate-limiting rule on /api/*.

const MAX_BODY = 64 * 1024;
const WINDOW_MS = 60 * 60 * 1000;
const buckets = new Map<string, { count: number; reset: number }>();

export class HttpError extends Error {
  /** `extra` travels next to the code in the JSON body (the interview's consultation token, for instance). */
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export function clientIp(request: Request): string {
  // Cloudflare sets cf-connecting-ip to the real visitor; the others cover `astro dev` and other proxies.
  return request.headers.get('cf-connecting-ip') || (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'local';
}

export function rateLimit(key: string, limit: number) {
  // Only the explicit offline dev server can run the full multi-market suite in a single window.
  if (import.meta.env.DEV && process.env.SKYLAND_FIXTURES === '1' && /^(ai|order):/.test(key)) return;
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + WINDOW_MS });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    return;
  }
  if (++b.count > limit) throw new HttpError(429, 'rate_limited');
}

/**
 * `maxBytes` raises the body limit for the one endpoint family that carries a photo (src/pages/api/hair/).
 * `requireOrigin` (the AI endpoints, production only): a browser always sends Origin with a POST from fetch(), so a
 * request without one is a script. It does not stop a script that sets the header; the quota does that.
 */
export async function readJson(request: Request, maxBytes = MAX_BODY, { requireOrigin = false } = {}): Promise<unknown> {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (requireOrigin && !origin && !import.meta.env.DEV) throw new HttpError(403, 'forbidden');
  let originHost = '';
  try {
    originHost = origin ? new URL(origin).host : '';
  } catch {
    throw new HttpError(403, 'forbidden');
  }
  if (origin && host && originHost !== host) throw new HttpError(403, 'forbidden');
  // Refuse an oversized body before reading it, when its size is declared.
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes * 4) throw new HttpError(413, 'too_large');
  const raw = await request.text();
  if (raw.length > maxBytes) throw new HttpError(413, 'too_large');
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'bad_request');
  }
}

let warnedTurnstile = false;
export async function verifyTurnstile(token: string | undefined, ip: string) {
  const secret = env('TURNSTILE_SECRET_KEY');
  if (!secret) {
    if (!import.meta.env.DEV && !warnedTurnstile) {
      warnedTurnstile = true;
      console.warn('[guard] TURNSTILE_SECRET_KEY is not set: new consultations are not bot-checked');
    }
    return;
  }
  if (!token) throw new HttpError(400, 'turnstile_missing');
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  });
  const data = (await res.json()) as { success: boolean };
  if (!data.success) throw new HttpError(400, 'turnstile_failed');
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * Errors travel as short codes, not prose. The browser owns the wording so the client reads it in
 * their own language, and the server stops narrating its internals into a box the client sees.
 */
export function errorResponse(err: unknown) {
  if (err instanceof HttpError) return json({ ...err.extra, error: err.message }, err.status);
  if (err && typeof err === 'object' && 'issues' in err) return json({ error: 'bad_input', issues: (err as { issues: unknown }).issues }, 400);
  console.error(err);
  return json({ error: 'server_error' }, 500);
}
