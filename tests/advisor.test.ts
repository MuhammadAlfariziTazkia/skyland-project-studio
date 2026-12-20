import { describe, expect, it, vi } from 'vitest';
import { offlineAnalysis, question, resolvePlan, guardAnalysis, baseNeeds, simplePlan } from '../src/lib/advisor';
import { starterPrice, starterPlan, validStarter } from '../src/lib/starter';
import { PRICING, quote, startingPrice, withEnv } from '../src/lib/pricing';
import { LOCALES, PlanRequestSchema, PlanSchema, type Choices } from '../src/lib/schemas';
import { consult, consultSystem } from '../src/lib/openai';
import { SAMPLE_MOCKUP } from '../src/lib/mockup/samples';
import { POST } from '../src/pages/api/order';
import { sendOrderEmails } from '../src/lib/mail';

vi.mock('../src/lib/mail', () => ({ sendOrderEmails: vi.fn() }));
const choices: Choices = { region: 'ID', design: 'template', content: 'ready', timeline: 'normal', promoCode: '' };
const available = withEnv({ ...PRICING, pilot: { ...PRICING.pilot, enabled: true } }, {});
const cases = [
  ['profile', 320000],
  ['wa', 450000],
  ['manual', 1080000],
] as const;

describe('guided offers', () => {
  for (const locale of LOCALES) {
    it(locale + ' accepts a short brief and keeps amounts out of the prompt', () => {
      expect(PlanRequestSchema.parse({ mode: 'consult', locale, description: '旅行' })).toBeTruthy();
      expect(PlanRequestSchema.safeParse({ mode: 'consult', locale, description: ' ' }).success).toBe(false);
      expect(consultSystem(locale)).not.toMatch(/320000|450000|1080000|35000|Rp\s?\d/);
    });
    for (const [id, amount] of cases)
      it(locale + ' ' + id + ' has a canonical price after serialization', () => {
        const p = starterPlan(id, id === 'profile' ? 0 : 10, locale, available);
        const plan = PlanSchema.parse(JSON.parse(JSON.stringify(p)));
        const q = quote(plan, choices, locale, available, { code: 'FORGED', percent: 99 });
        expect(q.status).toBe('fixed');
        expect(q.total).toBe(amount);
        expect(q.lines.reduce((sum, l) => sum + l.amount, 0)).toBe(q.total);
        expect(q.discounts).toHaveLength(0);
        expect(q.pagesCount).toBe(1);
        expect(q.workdays[0]).toBe(Math.ceil(available.pilot.packages[id].est_hours / 6));
      });
  }
  it('does not apply a starter to the Japanese or global market', () => {
    for (const region of ['JP', 'GLOBAL'] as const) {
      const p = simplePlan('manual', 0, 'id', region);
      expect(p.starter).toBeUndefined();
      expect(quote(p, { ...choices, region }, 'id').currency).toBe(region === 'JP' ? 'JPY' : 'USD');
      expect(startingPrice('booking', region)).toBe(PRICING.services.find((s) => s.id === 'booking_reservation')!.base[region]);
    }
  });
  it('holds an unprofitable or disabled package', () => {
    expect(starterPrice('profile', 'ID', { ...available, pilot: { ...available.pilot, cost_per_hour: 60000 } })).toBeNull();
    expect(starterPrice('manual', 'ID', withEnv(available, { PUBLIC_ID_PILOT: '0' }))).toBeNull();
  });
  it('rejects extra scope, unexpected choices, template mixing, truncation and stale versions', () => {
    const p = starterPlan('wa', 4, 'id', available);
    const changed = [
      { ...p, starter: { ...p.starter!, version: 0 } },
      { ...p, starter: { ...p.starter!, items: 11 } },
      { ...p, template: { id: 'kurohane', items: [] } },
      { ...p, features: [...p.features, { id: 'payment', reason: '', quantity: 1 }] },
      { ...p, pages: [...p.pages, ...p.pages] },
      { ...p, scopeTruncated: true },
      { ...p, customRequests: [{ name: 'Sync', description: '' }] },
    ];
    for (const plan of changed) expect(quote(plan, choices, 'id', available).status).toBe('discuss');
    expect(validStarter(p, { ...choices, region: 'JP' }, 'id', available)).toBe(false);
    expect(validStarter(p, { ...choices, content: 'none' }, 'id', available)).toBe(false);
  });
  it('asks at most three questions, picks a real slot reservation and charges for payment once', () => {
    const a = offlineAnalysis('Website travel', 'id');
    for (const answer of [2, 2, 1]) {
      const q = question(a.needs, 'id')!;
      Object.assign(a.needs, q.options[answer].patch);
    }
    expect(question(a.needs, 'id')).toBeNull();
    const p = resolvePlan(a, 'Website travel', 'id', 'ID');
    expect(p.starter).toBeUndefined();
    expect(p.serviceId).toBe('booking_reservation');
    expect(quote(p, choices, 'id').lines.filter((l) => l.label === 'Pembayaran online' || l.amount === 1300000)).toHaveLength(1);
  });
  it.each([
    ['Travel booking via WA', 'wa'],
    ['Travel, pesanan saya konfirmasi sendiri', 'manual'],
    ['Profil usaha satu halaman', 'profile'],
    ['Booking otomatis dan bayar DP', 'auto'],
    ['Website seperti Traveloka', 'external'],
    ['Website 15 produk via WA', 'other'],
    ['Marketplace multi penjual', 'other'],
  ])('%s → %s', (brief, id) => {
    expect(offlineAnalysis(brief, 'id').needs.intent).toEqual(id);
  });
  it.each([
    ['Website travel\notomatis', 'auto'],
    ['Website travel\ninformasi saja', 'profile'],
    ['Booking dengan dua bahasa', 'other'],
    ['Aplikasi kasir toko', 'other'],
    ['Traveloka 25 paket', 'other'],
  ])('%s respects constraints and short answers', (brief, expected) => {
    expect(offlineAnalysis(brief, 'id').needs.intent).toBe(expected);
  });
  it('checks model output against the brief before offering a package', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ choices: [{ message: { content: JSON.stringify({ needs: { ...baseNeeds, intent: 'profile' }, plan: null }) } }] }),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SKYLAND_FIXTURES', '0');
    vi.stubEnv('OPENAI_API_KEY', 'fixture');
    try {
      const analysis = await consult('id', 'Website travel', '', [{ prompt: 'Apa saja?', answer: 'Login dan 20 paket' }]);
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(analysis.needs.intent).toBe('other');
      expect(analysis.fallback).toBe(true);
      expect(quote(resolvePlan(analysis, 'Website travel', 'id', 'ID'), choices, 'id').status).toBe('discuss');
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
  it('refuses unsupported scope when details are missing', () => {
    for (const brief of ['Traveloka', 'Booking dengan API', 'Travel booking 20 paket', 'Marketplace', 'Booking otomatis']) {
      const p = resolvePlan(offlineAnalysis(brief, 'id'), brief, 'id', 'ID');
      expect(quote(p, choices, 'id').status).toBe('discuss');
    }
    const result = guardAnalysis({ needs: { ...baseNeeds, intent: 'profile' }, plan: null }, 'Butuh login dan 4 halaman', 'id');
    expect(result.needs.intent).toBe('other');
  });
});

describe('order with a starter', () => {
  const plan = starterPlan('wa', 0, 'id', available);
  const contact = { name: 'Test Client', email: 'test@example.com', whatsapp: '+6281234567890', consent: true };
  const body = { plan, choices, locale: 'id', contact, description: 'Travel WA', mockup: SAMPLE_MOCKUP.id, theme: 'elegant' };
  const submit = (value: unknown) =>
    POST({
      request: new Request('http://localhost/api/order', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(value),
      }),
    } as Parameters<typeof POST>[0]);
  it('rejects missing consent before any email', async () => {
    expect(await (await submit({ ...body, contact: { ...contact, consent: false } })).json()).toMatchObject({ error: 'consent_required' });
    expect(sendOrderEmails).not.toHaveBeenCalled();
  });
  it('refuses a forged order with a larger scope', async () => {
    const res = await submit({ ...body, plan: { ...plan, pages: [...plan.pages, ...plan.pages] } });
    expect(res.status).toBe(409);
    expect(sendOrderEmails).not.toHaveBeenCalled();
  });
  it('asks for a new review when the displayed price has changed', async () => {
    const response = await submit({ ...body, reviewed: { total: 320000, status: 'fixed', currency: 'IDR' } });
    expect(response.status).toBe(409);
    expect(sendOrderEmails).not.toHaveBeenCalled();
  });
  it('uses only the server total', async () => {
    const response = await submit({ ...body, total: 1, percent: 99 });
    if (!PRICING.pilot.enabled) return expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ ok: true, total: 450000, currency: 'IDR', status: 'fixed' });
    expect(sendOrderEmails).toHaveBeenCalledTimes(1);
  });
});
