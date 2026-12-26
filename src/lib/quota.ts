import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { costUsd, type Usage } from './ai-cost';
import { env } from './env';
import { HttpError } from './guard';
import { DAY_MS, LIMITS, type QuotaStep } from './limits';

/*
 * Server-side quota for the AI consultant: what stops a script (or a visitor clearing localStorage) from running
 * up the OpenAI bill. Four layers, cheapest first:
 *   - burst per IP: 12 AI calls / 10 min;
 *   - a consultation token (`session`) issued by the interview, needed by every later AI step, with a cap per step;
 *   - consultations per device (signed cookie) and per IP;
 *   - a daily spend breaker for the whole site.
 * Counters live in a Durable Object (src/lib/quota-do.ts) in production; `astro dev` and vitest use a Map.
 * Server-only: it reads QUOTE_SECRET.
 */

export interface Counter {
  hit(limit: number, windowMs: number, amount?: number): Promise<{ ok: boolean; count: number; reset: number }>;
  peek(): Promise<{ count: number; reset: number }>;
}
export interface QuotaStore {
  counter(key: string): Counter;
}
/** The slice of a DurableObjectNamespace this module uses, so it needs no Workers types. */
interface CounterNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): Counter;
}

export function memoryStore(): QuotaStore {
  const map = new Map<string, { count: number; reset: number }>();
  return {
    counter(key) {
      return {
        async hit(limit, windowMs, amount = 1) {
          const now = Date.now();
          let b = map.get(key);
          if (!b || b.reset <= now) {
            b = { count: 0, reset: now + windowMs };
            map.set(key, b);
            if (map.size > 5000) for (const [k, v] of map) if (v.reset <= now) map.delete(k);
          }
          if (b.count + amount > limit) return { ok: false, count: b.count, reset: b.reset };
          b.count += amount;
          return { ok: true, count: b.count, reset: b.reset };
        },
        async peek() {
          const b = map.get(key);
          return b && b.reset > Date.now() ? { ...b } : { count: 0, reset: 0 };
        },
      };
    },
  };
}

const devStore = memoryStore();
let warnedNoBinding = false;
/**
 * The Durable Object store when the Worker has its `QUOTA` binding. `astro dev` always uses memory: the platform
 * proxy cannot run a Durable Object defined by the Worker it is proxying.
 */
export function quotaStore(locals: unknown): QuotaStore {
  const ns = (locals as { runtime?: { env?: { QUOTA?: CounterNamespace } } } | undefined)?.runtime?.env?.QUOTA;
  if (import.meta.env.DEV || !ns) {
    if (!import.meta.env.DEV && !warnedNoBinding) {
      warnedNoBinding = true;
      console.warn('[quota] QUOTA Durable Object binding missing: falling back to per-isolate memory counters');
    }
    return devStore;
  }
  return { counter: (key) => ns.get(ns.idFromName(key)) };
}

/** Local test mode only (`npm run dev` with fixtures or a pinned market): no AI limits. Never in a production build. */
export const unlimited = () =>
  import.meta.env.DEV && (process.env.SKYLAND_FIXTURES === '1' || !!String(import.meta.env.PUBLIC_TEST_MARKET ?? '').trim());

const secret = () => env('QUOTE_SECRET') || 'dev-secret';
const mac = (label: string, payload: string, len: number) => createHmac('sha256', secret()).update(`${label}:${payload}`).digest('hex').slice(0, len);
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const newId = () => randomBytes(12).toString('base64url');

// ---- consultation token -------------------------------------------------------------------------------------
export function signSession(sid = newId(), now = Date.now()): string {
  const exp = now + LIMITS.sessionTtlMs;
  return `${sid}.${exp}.${mac('consult-session', `${sid}.${exp}`, 32)}`;
}
/** The consultation id, or `session_expired` for a missing, forged or old token. */
export function verifySession(token: string | undefined, now = Date.now()): string {
  const [sid, exp, sig] = (token ?? '').split('.');
  if (!sid || !exp || !sig || !/^\d+$/.test(exp) || !same(sig, mac('consult-session', `${sid}.${exp}`, 32)) || Number(exp) < now)
    throw new HttpError(401, 'session_expired');
  return sid;
}

// ---- device cookie ------------------------------------------------------------------------------------------
export const DEVICE_COOKIE = 'sky_d';
export const signDevice = (id = newId()) => `${id}.${mac('device', id, 24)}`;
/** The device id behind a valid cookie value, or null (missing or edited: a new one is issued). */
export function verifyDevice(value: string | undefined): string | null {
  const [id, sig] = (value ?? '').split('.');
  return id && sig && same(sig, mac('device', id, 24)) ? id : null;
}

const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
/** Spend is counted in micro-dollars so the counter stays an integer. */
const MICRO = 1_000_000;
export function dailyBudgetUsd(): number {
  const raw = env('AI_DAILY_BUDGET_USD').trim();
  const n = raw === '' ? NaN : Number(raw);
  // 0 is a valid kill switch: the AI stays paused until the variable changes.
  return Number.isFinite(n) && n >= 0 ? n : LIMITS.dailyBudgetUsd;
}

export class Quota {
  constructor(
    private store: QuotaStore,
    private off = unlimited(),
  ) {}

  private ipKey = (ip: string) => mac('ip', ip, 32);

  /** The consultation behind a token; the local test mode also accepts none (its scripts mock the interview). */
  session(token: string | undefined): string {
    if (!this.off) return verifySession(token);
    try {
      return verifySession(token);
    } catch {
      return 'test';
    }
  }

  /** Every AI step, every endpoint: a cheap brake on bursts from one address. */
  async burst(ip: string) {
    if (this.off) return;
    const r = await this.store.counter(`burst:${this.ipKey(ip)}`).hit(LIMITS.ipBurst, LIMITS.ipBurstWindowMs);
    if (!r.ok) throw new HttpError(429, 'rate_limited');
  }

  /** A new consultation: counted against the device and the IP, then a token for its later steps. */
  async start(ip: string, device: string): Promise<string> {
    if (this.off) return signSession();
    const dev = this.store.counter(`dev:${device}`);
    // Checked first so a device that is out of consultations does not also use up its network's allowance.
    if ((await dev.peek()).count >= LIMITS.devicePerWindow) throw new HttpError(429, 'consult_limit');
    if (!(await this.store.counter(`ip:${this.ipKey(ip)}`).hit(LIMITS.ipPerDay, DAY_MS)).ok) throw new HttpError(429, 'consult_limit');
    if (!(await dev.hit(LIMITS.devicePerWindow, LIMITS.deviceWindowMs)).ok) throw new HttpError(429, 'consult_limit');
    return signSession();
  }

  /** One AI call of a consultation's step (followup, prd, a revision, scope, mockup). */
  async spend(sid: string, step: QuotaStep) {
    if (this.off) return;
    const r = await this.store.counter(`sid:${sid}:${step}`).hit(LIMITS.steps[step], LIMITS.sessionTtlMs);
    if (!r.ok) throw new HttpError(429, 'consult_limit');
  }

  /** The site-wide breaker: once today's estimated spend reaches the budget, the AI pauses until 00:00 UTC. */
  async checkBudget() {
    if (this.off) return;
    const budget = dailyBudgetUsd() * MICRO;
    if ((await this.store.counter(`spend:${utcDay()}`).peek()).count >= budget) throw new HttpError(503, 'ai_paused');
  }

  /** Called by chatJson after each OpenAI answer with the tokens it was billed for. Never fails the request. */
  meter = async (model: string, usage: Usage) => {
    if (this.off) return;
    try {
      const micro = Math.ceil(costUsd(model, usage) * MICRO);
      if (micro > 0) await this.store.counter(`spend:${utcDay()}`).hit(Number.MAX_SAFE_INTEGER, 2 * DAY_MS, micro);
    } catch (err) {
      console.error('[quota] could not record AI spend', err);
    }
  };

  /** A stable, non-reversible id for OpenAI's abuse monitoring (`safety_identifier`). */
  static user = (sid: string) => mac('openai-user', sid, 32);
}
