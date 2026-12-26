import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { costUsd } from '../src/lib/ai-cost';
import { HttpError } from '../src/lib/guard';
import { DAY_MS, LIMITS } from '../src/lib/limits';
import { Quota, dailyBudgetUsd, memoryStore, signDevice, signSession, verifyDevice, verifySession } from '../src/lib/quota';
import { markExhausted, nextStartAt, recordStart, startsLeft } from '../src/components/chat/quota';
import { ChatRequestSchema, MockupRequestSchema } from '../src/lib/schemas';

/*
 * The AI cost guard. None of this calls OpenAI or a Durable Object: the memory store has the same contract as
 * src/lib/quota-do.ts, and the browser helper runs against a stand-in localStorage.
 */
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return e instanceof HttpError ? `${e.status} ${e.message}` : String(e);
  }
};

describe('memory counter', () => {
  it('counts up to the limit, refuses past it, and starts again after the window', async () => {
    vi.useFakeTimers();
    const c = memoryStore().counter('k');
    expect((await c.hit(2, 1000)).ok).toBe(true);
    expect((await c.hit(2, 1000)).ok).toBe(true);
    expect((await c.hit(2, 1000)).ok).toBe(false);
    expect((await c.peek()).count).toBe(2);
    vi.advanceTimersByTime(1001);
    expect((await c.peek()).count).toBe(0);
    expect((await c.hit(2, 1000)).ok).toBe(true);
    vi.useRealTimers();
  });
  it('adds amounts, and refuses one that would pass the limit without counting it', async () => {
    const c = memoryStore().counter('k');
    expect((await c.hit(10, 1000, 7)).count).toBe(7);
    expect((await c.hit(10, 1000, 4)).ok).toBe(false);
    expect((await c.peek()).count).toBe(7);
  });
});

describe('consultation token and device cookie', () => {
  it('round-trips, and refuses forged, edited or expired tokens', () => {
    const now = Date.now();
    const token = signSession('abc', now);
    expect(verifySession(token, now)).toBe('abc');
    const [sid, exp, sig] = token.split('.');
    expect(() => verifySession(`xyz.${exp}.${sig}`, now)).toThrow('session_expired');
    expect(() => verifySession(`${sid}.${Number(exp) + 1}.${sig}`, now)).toThrow('session_expired');
    expect(() => verifySession(`${sid}.${exp}.${'0'.repeat(32)}`, now)).toThrow('session_expired');
    expect(() => verifySession(undefined, now)).toThrow('session_expired');
    expect(() => verifySession('garbage', now)).toThrow('session_expired');
    expect(() => verifySession(token, now + LIMITS.sessionTtlMs + 1)).toThrow('session_expired');
  });
  it('accepts only device cookies it signed', () => {
    const value = signDevice('dev1');
    expect(verifyDevice(value)).toBe('dev1');
    expect(verifyDevice('dev2.' + value.split('.')[1])).toBeNull();
    expect(verifyDevice(undefined)).toBeNull();
    expect(verifyDevice('nodot')).toBeNull();
  });
});

describe('Quota', () => {
  it('allows two consultations per device (the first and one "Start over"), then refuses', async () => {
    const q = new Quota(memoryStore(), false);
    expect(verifySession(await q.start('1.1.1.1', 'd1'))).toBeTruthy();
    await q.start('1.1.1.1', 'd1');
    expect(await codeOf(q.start('1.1.1.1', 'd1'))).toBe('429 consult_limit');
    // Another device on the same network still has its own two.
    expect(await codeOf(q.start('1.1.1.1', 'd2'))).toBe('ok');
  });
  it('gives the device its consultations back after three days', async () => {
    vi.useFakeTimers();
    const q = new Quota(memoryStore(), false);
    await q.start('ip', 'd');
    await q.start('ip', 'd');
    expect(await codeOf(q.start('ip', 'd'))).toBe('429 consult_limit');
    vi.advanceTimersByTime(LIMITS.deviceWindowMs + 1);
    expect(await codeOf(q.start('ip', 'd'))).toBe('ok');
    vi.useRealTimers();
  });
  it('caps consultations per IP across devices, loosely enough for a shared network', async () => {
    const q = new Quota(memoryStore(), false);
    for (let i = 0; i < LIMITS.ipPerDay; i++) await q.start('9.9.9.9', `dev${i}`);
    expect(await codeOf(q.start('9.9.9.9', 'another'))).toBe('429 consult_limit');
    expect(await codeOf(q.start('8.8.8.8', 'another'))).toBe('ok');
  });
  it('does not use up the network allowance for a device that is already out', async () => {
    const store = memoryStore();
    const q = new Quota(store, false);
    await q.start('ip', 'd');
    await q.start('ip', 'd');
    for (let i = 0; i < 5; i++) await codeOf(q.start('ip', 'd'));
    // Only the two real consultations counted against the IP: four more devices fit.
    for (let i = 0; i < LIMITS.ipPerDay - 2; i++) expect(await codeOf(q.start('ip', `x${i}`))).toBe('ok');
  });
  it('caps every step of one consultation, revisions separately', async () => {
    const q = new Quota(memoryStore(), false);
    for (const [step, n] of Object.entries(LIMITS.steps) as [keyof typeof LIMITS.steps, number][]) {
      for (let i = 0; i < n; i++) await q.spend('s1', step);
      expect(await codeOf(q.spend('s1', step))).toBe('429 consult_limit');
    }
    expect(LIMITS.steps.prd).toBe(3);
    expect(LIMITS.steps.prdRevise).toBe(2);
    expect(await codeOf(q.spend('s2', 'prd'))).toBe('ok');
  });
  it('brakes bursts per IP', async () => {
    const q = new Quota(memoryStore(), false);
    for (let i = 0; i < LIMITS.ipBurst; i++) await q.burst('ip');
    expect(await codeOf(q.burst('ip'))).toBe('429 rate_limited');
  });
  it('pauses the AI once the day’s spend reaches the budget', async () => {
    const q = new Quota(memoryStore(), false);
    await q.checkBudget();
    // gpt-5.4: 100k output tokens = $1.50; two of them reach the default $3.
    await q.meter('gpt-5.4', { prompt_tokens: 0, completion_tokens: 100_000 });
    expect(await codeOf(q.checkBudget())).toBe('ok');
    await q.meter('gpt-5.4', { prompt_tokens: 0, completion_tokens: 100_000 });
    expect(await codeOf(q.checkBudget())).toBe('503 ai_paused');
  });
  it('lets the local test mode through everything', async () => {
    const q = new Quota(memoryStore(), true);
    for (let i = 0; i < 20; i++) await q.start('ip', 'd');
    for (let i = 0; i < 20; i++) await q.spend('s', 'prd');
    for (let i = 0; i < 50; i++) await q.burst('ip');
    await q.meter('gpt-5.4', { prompt_tokens: 0, completion_tokens: 10_000_000 });
    expect(await codeOf(q.checkBudget())).toBe('ok');
  });
});

describe('budget and cost', () => {
  afterEach(() => {
    delete process.env.AI_DAILY_BUDGET_USD;
  });
  it('reads AI_DAILY_BUDGET_USD, with 0 as a kill switch and junk falling back to the default', () => {
    expect(dailyBudgetUsd()).toBe(LIMITS.dailyBudgetUsd);
    process.env.AI_DAILY_BUDGET_USD = '10';
    expect(dailyBudgetUsd()).toBe(10);
    process.env.AI_DAILY_BUDGET_USD = '0';
    expect(dailyBudgetUsd()).toBe(0);
    process.env.AI_DAILY_BUDGET_USD = 'lots';
    expect(dailyBudgetUsd()).toBe(LIMITS.dailyBudgetUsd);
  });
  it('prices cached input lower, snapshots like their family, and unknown models like a flagship', () => {
    const u = { prompt_tokens: 1_000_000, completion_tokens: 0, prompt_tokens_details: { cached_tokens: 1_000_000 } };
    expect(costUsd('gpt-5.4', u)).toBeCloseTo(0.25);
    expect(costUsd('gpt-5.4-mini', { prompt_tokens: 1_000_000, completion_tokens: 1_000_000 })).toBeCloseTo(5.25);
    expect(costUsd('gpt-5.4-mini-2026-03-17', { prompt_tokens: 0, completion_tokens: 1_000_000 })).toBeCloseTo(4.5);
    expect(costUsd('gpt-9-ultra', { prompt_tokens: 0, completion_tokens: 1_000_000 })).toBeGreaterThanOrEqual(15);
  });
});

describe('request schemas carry the consultation token', () => {
  it('accepts session on later chat steps and on the mockup, and keeps the mockup honeypot', () => {
    const r = ChatRequestSchema.parse({ mode: 'prd', locale: 'id', brief: 'kafe', session: 'a.1.b' });
    expect(r.mode === 'prd' && r.session).toBe('a.1.b');
    expect(MockupRequestSchema.parse({ locale: 'en', description: 'x', session: 'a.1.b' }).session).toBe('a.1.b');
    expect(() => MockupRequestSchema.parse({ locale: 'en', description: 'x', website: 'spam' })).toThrow();
  });
});

describe('browser consultation counter', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('has two consultations per three days, and says when the next one opens', () => {
    const t0 = Date.UTC(2026, 11, 25, 9);
    expect(startsLeft(t0)).toBe(2);
    recordStart(t0);
    expect(startsLeft(t0)).toBe(1);
    recordStart(t0 + 1000);
    expect(startsLeft(t0 + 2000)).toBe(0);
    expect(nextStartAt(t0 + 2000)).toBe(t0 + 3 * DAY_MS);
    expect(startsLeft(t0 + 3 * DAY_MS + 1)).toBe(1);
  });
  it('trusts a server refusal over its own count', () => {
    const now = Date.now();
    markExhausted(now);
    expect(startsLeft(now)).toBe(0);
  });
  it('survives junk in storage', () => {
    localStorage.setItem('skyland-chat-quota-v1', '{"starts":"nope"}');
    expect(startsLeft()).toBe(2);
    localStorage.setItem('skyland-chat-quota-v1', 'not json');
    expect(startsLeft()).toBe(2);
  });
});

describe('test mode and the consultation token', () => {
  it('needs a valid token outside test mode, and accepts none inside it', () => {
    expect(() => new Quota(memoryStore(), false).session(undefined)).toThrow('session_expired');
    expect(new Quota(memoryStore(), true).session(undefined)).toBe('test');
    expect(new Quota(memoryStore(), true).session(signSession('real'))).toBe('real');
  });
});
