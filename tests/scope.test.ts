import { beforeEach, describe, expect, it, vi } from 'vitest';
import pricing from '../data/pricing.json';
import { PRICING } from '../src/lib/pricing';
import {
  completePrerequisites,
  defaultSelection,
  entryOffer,
  entryPrice,
  foundationPrice,
  itemHours,
  itemPrice,
  points,
  serviceKey,
  resolveSelection,
  sanitizeScope,
  scopeQuote,
  startingPrice,
  tierOf,
  type Drivers,
  type Scope,
  type ScopeItem,
} from '../src/lib/scope';
import { signScope, verifyScope } from '../src/lib/quote-id';
import { devInterview, devScope } from '../src/lib/dev-fixtures';
import { InterviewSchema, LOCALES, REGIONS, ScopeSchema } from '../src/lib/schemas';
import { chatStrings } from '../src/i18n/chat';
import { POST } from '../src/pages/api/order';
import { sendScopeEmails } from '../src/lib/mail';

vi.mock('../src/lib/mail', () => ({ sendScopeEmails: vi.fn(), sendBriefEmails: vi.fn(), sendOrderEmails: vi.fn() }));

const d = (p: Partial<Drivers> = {}): Drivers => ({ screens: 0, dataTypes: 0, roles: 0, workflow: false, external: 0, rules: 0, ...p });
const item = (key: string, p: Partial<ScopeItem> = {}): ScopeItem => ({ key, name: key, does: '', anchor: '', drivers: d(), requires: [], recommended: true, external: false, qty: 0, ...p });
const scope = (items: ScopeItem[], p: Partial<Scope> = {}): Scope =>
  sanitizeScope({ version: 1, title: 'Test', summary: '', items, outOfScope: [], assumptions: [], pages: [], services: [], ...p });

describe('rubric: drivers → tier → price', () => {
  it('maps points to the tier bands', () => {
    expect(tierOf({ anchor: '', drivers: d() })).toBe('xs');
    expect(tierOf({ anchor: '', drivers: d({ screens: 1 }) })).toBe('xs');
    expect(tierOf({ anchor: '', drivers: d({ dataTypes: 1 }) })).toBe('s');
    expect(tierOf({ anchor: '', drivers: d({ dataTypes: 1, roles: 1 }) })).toBe('m');
    expect(tierOf({ anchor: '', drivers: d({ dataTypes: 1, roles: 1, workflow: true }) })).toBe('l');
    expect(tierOf({ anchor: '', drivers: d({ dataTypes: 2, roles: 1, workflow: true, rules: 2 }) })).toBe('xl');
    expect(tierOf({ anchor: '', drivers: d({ dataTypes: 3, roles: 2, workflow: true, external: 1 }) })).toBeNull();
  });

  it('lets a named anchor win over the drivers', () => {
    // A payment gateway is always L, however the drivers were counted, so the price never wobbles.
    expect(tierOf({ anchor: 'payment_gateway', drivers: d() })).toBe('l');
    expect(tierOf({ anchor: 'payment_gateway', drivers: d({ dataTypes: 5, roles: 3, external: 2 }) })).toBe('l');
  });

  it('prices the same work the same way every time', () => {
    const a = item('x', { drivers: d({ dataTypes: 1, roles: 1 }) });
    const b = item('y', { name: 'Other words', does: 'Different text', drivers: d({ dataTypes: 1, roles: 1 }) });
    for (const r of REGIONS) expect(itemPrice(a, r)).toBe(itemPrice(b, r));
  });

  it('has an anchor for every tier and only known tiers and prerequisites', () => {
    const tiers = pricing.rubric.tiers.map((t) => t.id);
    const ids = new Set(pricing.rubric.anchors.map((a) => a.id));
    for (const a of pricing.rubric.anchors) {
      expect(tiers, a.id).toContain(a.tier);
      for (const r of a.requires) expect(ids, `${a.id} requires ${r}`).toContain(r);
    }
    for (const t of tiers) expect(pricing.rubric.anchors.some((a) => a.tier === t), t).toBe(true);
  });

  it('keeps tier hours and points increasing', () => {
    const t = pricing.rubric.tiers;
    for (let i = 1; i < t.length; i++) {
      expect(t[i].hours).toBeGreaterThan(t[i - 1].hours);
      expect(t[i].max_points).toBeGreaterThan(t[i - 1].max_points);
    }
    expect(points(d({ screens: 1, dataTypes: 1, roles: 1, workflow: true, external: 1, rules: 1 }))).toBe(1 + 2 + 2 + 3 + 4 + 1);
  });

  it('rounds every price to the market step and charges Rp50,000 an hour in Indonesia', () => {
    expect(pricing.rubric.hourly_rate.ID).toBe(50000);
    expect(foundationPrice('ID')).toBe(600000);
    for (const r of REGIONS)
      for (const t of pricing.rubric.tiers) expect(itemPrice({ anchor: '', drivers: d({ screens: t.max_points }) }, r) % PRICING.regions[r].catalog_round, `${r}/${t.id}`).toBe(0);
  });
});

describe('dependencies', () => {
  const s = scope([
    item('info'),
    item('admin', { anchor: 'admin_panel' }),
    item('products', { anchor: 'managed_list', requires: ['admin'] }),
    item('cart', { anchor: 'cart_checkout', requires: ['admin'] }),
    item('pay', { anchor: 'payment_gateway', requires: ['cart'], external: true }),
    item('gallery', { anchor: 'gallery', recommended: false }),
  ]);

  it('switching a prerequisite off switches off everything that needs it', () => {
    const r = resolveSelection(s, defaultSelection(s), { key: 'admin', on: false });
    expect(r.selected).toEqual(['info']);
    expect(r.also.map((a) => a.key).sort()).toEqual(['cart', 'pay', 'products']);
  });

  it('switching a feature on switches its prerequisites on', () => {
    const r = resolveSelection(s, ['info'], { key: 'pay', on: true });
    expect(r.selected).toEqual(['info', 'admin', 'cart', 'pay']);
    expect(r.also.every((a) => a.on)).toBe(true);
  });

  it('never prices an item whose prerequisite is off, whatever the browser sends', () => {
    const q = scopeQuote(s, ['info', 'pay'], 'ID', 'id');
    expect(q.lines.map((l) => l.key)).toEqual(['foundation', 'info']);
  });

  it('starts with the recommended items only', () => {
    expect(defaultSelection(s)).toEqual(['info', 'admin', 'products', 'cart', 'pay']);
  });

  it('repairs AI output: unknown and self references, cycles, duplicate keys, too many items', () => {
    const fixed = scope([
      item('A', { requires: ['b', 'a', 'ghost'] }),
      item('b', { requires: ['a'] }),
      item('b'),
      ...Array.from({ length: 20 }, (_, i) => item(`x${i}`)),
    ]);
    expect(fixed.items).toHaveLength(pricing.rubric.max_items);
    expect(new Set(fixed.items.map((i) => i.key)).size).toBe(fixed.items.length);
    // a ⇄ b is a cycle: the first edge that closes it is dropped, deterministically.
    expect(fixed.items[0]).toMatchObject({ key: 'a', requires: [] });
    expect(fixed.items[1]).toMatchObject({ key: 'b', requires: ['a'] });
    expect(fixed.items[2].key).not.toBe('b');
  });

  it('charges an anchor once: a part split off it folds back in, but content lists may repeat', () => {
    const fixed = scope([
      item('lessons', { anchor: 'course_lessons', requires: ['login'] }),
      item('login', { anchor: 'member_login' }),
      item('progress', { anchor: 'course_lessons', requires: ['admin'], recommended: false }),
      item('admin', { anchor: 'admin_panel' }),
      item('quiz', { anchor: 'quiz', requires: ['progress'] }),
      item('rooms', { anchor: 'managed_list', requires: ['admin'] }),
      item('tours', { anchor: 'managed_list', requires: ['admin'] }),
    ]);
    expect(fixed.items.map((i) => i.key)).toEqual(['lessons', 'login', 'admin', 'quiz', 'rooms', 'tours']);
    expect(fixed.items[0].requires.sort()).toEqual(['admin', 'login']);
    expect(fixed.items.find((i) => i.key === 'quiz')!.requires).toEqual(['lessons']);
  });

  it('wires an anchor to its prerequisite item even when the AI forgot to', () => {
    const fixed = scope([item('products', { anchor: 'managed_list' }), item('blog', { anchor: 'blog' }), item('panel', { anchor: 'admin_panel' })]);
    expect(fixed.items.find((i) => i.key === 'products')!.requires).toEqual(['panel']);
    expect(resolveSelection(fixed, defaultSelection(fixed), { key: 'panel', on: false }).selected).toEqual([]);
    // Without such an item nothing is invented.
    expect(scope([item('products', { anchor: 'managed_list' })]).items[0].requires).toEqual([]);
  });

  it('adds a prerequisite the AI left out, named in the visitor language', () => {
    const raw = { version: 1, title: 'T', summary: '', outOfScope: [], assumptions: [], pages: [], services: [], items: [item('svc', { anchor: 'managed_list' }), item('slots', { anchor: 'booking_slots' })] };
    const fixed = sanitizeScope(completePrerequisites(raw, 'id'));
    expect(fixed.items.map((i) => i.anchor)).toEqual(['admin_panel', 'managed_list', 'booking_slots']);
    expect(fixed.items[0].name).toBe('Panel admin dan login pemilik');
    expect(fixed.items[1].requires).toEqual(['admin_panel']);
    // Nothing is added when the prerequisite is already there.
    expect(completePrerequisites(fixed, 'id').items).toHaveLength(3);
  });

  it('turns a prerequisite of a recommended item into a recommended one', () => {
    const fixed = scope([item('admin', { recommended: false }), item('list', { requires: ['admin'] })]);
    expect(fixed.items[0].recommended).toBe(true);
  });
});

describe('scopeQuote', () => {
  const s = scope([item('info', { anchor: 'info_pages' }), item('wa', { anchor: 'whatsapp_click' })]);

  it('adds up to its total and lists the foundation first', () => {
    for (const r of REGIONS) {
      const q = scopeQuote(s, defaultSelection(s), r, 'en');
      expect(q.lines[0].key).toBe('foundation');
      expect(q.lines.reduce((sum, l) => sum + l.amount, 0)).toBe(q.subtotal);
      expect(q.total).toBe(q.subtotal - q.savings);
      expect(q.workdays[1] - q.workdays[0]).toBe(2);
    }
  });

  it('gives Indonesia promo codes but no founding offer, and at most one discount anywhere', () => {
    const promo = { code: 'X', percent: 10 };
    expect(scopeQuote(s, defaultSelection(s), 'ID', 'id').savings).toBe(0);
    const id = scopeQuote(s, defaultSelection(s), 'ID', 'id', { promo });
    expect(id.discounts.map((x) => x.kind)).toEqual(['promo']);
    expect(id.savings).toBeGreaterThan(0);
    expect(id.total).toBeGreaterThanOrEqual(foundationPrice('ID'));
    const jp = scopeQuote(s, defaultSelection(s), 'JP', 'ja', { promo });
    expect(jp.discounts.filter((x) => x.amount > 0).length).toBeLessThanOrEqual(1);
    expect(jp.total).toBeGreaterThanOrEqual(foundationPrice('JP'));
  });

  it('rounds a discount like its lines, so 10% stays about 10% on a small quote', () => {
    const promo = { code: 'X', percent: 10 };
    for (const r of ['JP', 'GLOBAL'] as const) {
      const q = scopeQuote(s, defaultSelection(s), r, 'en', { promo });
      const step = PRICING.regions[r].catalog_round;
      expect(q.savings % step).toBe(0);
      expect(Math.abs(q.savings - q.subtotal * 0.1)).toBeLessThanOrEqual(step / 2);
    }
  });

  it('asks to discuss for a blocked domain, a required need we do not build, an oversize item or a huge total', () => {
    expect(scopeQuote(s, [], 'ID', 'id', { brief: 'website marketplace multi penjual' }).status).toBe('discuss');
    expect(scopeQuote(scope(s.items, { outOfScope: [{ need: 'Sync with airlines', required: true, alternative: '' }] }), [], 'ID', 'id').status).toBe('discuss');
    expect(scopeQuote(scope(s.items, { outOfScope: [{ need: 'Sync with airlines', required: false, alternative: 'Own quota' }] }), [], 'ID', 'id').status).toBe('fixed');
    const huge = scope([item('big', { drivers: d({ dataTypes: 5, roles: 3, workflow: true, external: 2 }) })]);
    expect(scopeQuote(huge, ['big'], 'ID', 'id').reasons.oversize).toEqual(['big']);
    expect(scopeQuote(huge, ['big'], 'ID', 'id').status).toBe('discuss');
  });
});

describe('quantities and content services', () => {
  it('charges information pages beyond the five included, up to the anchor maximum', () => {
    const unit = pricing.rubric.anchors.find((a) => a.id === 'info_pages')!.unit!;
    const base = itemHours(item('info', { anchor: 'info_pages' }));
    expect(itemHours(item('info', { anchor: 'info_pages', qty: unit.included }))).toBe(base);
    expect(itemHours(item('info', { anchor: 'info_pages', qty: unit.included + 3 }))).toBe(base + 3 * unit.per_unit_hours);
    expect(itemHours(item('info', { anchor: 'info_pages', qty: 999 }))).toBe(base + (unit.max - unit.included) * unit.per_unit_hours);
    // qty means nothing on an anchor without a unit.
    expect(itemHours(item('g', { anchor: 'gallery', qty: 40 }))).toBe(itemHours(item('g', { anchor: 'gallery' })));
  });

  const svc = scope([item('info', { anchor: 'info_pages', qty: 6 })], {
    services: [
      { kind: 'copywriting', qty: 7, reason: 'No texts yet' },
      { kind: 'visual_assets', qty: 12, reason: 'No photos' },
      { kind: 'copywriting', qty: 3, reason: 'dup' },
      { kind: 'simple_logo', qty: 4, reason: 'No logo' },
    ],
  });

  it('cleans AI services: one line per kind, the larger quantity, clamped to the rate', () => {
    expect(svc.services.map((x) => [x.kind, x.qty])).toEqual([
      ['copywriting', 7],
      ['visual_assets', 12],
      ['simple_logo', 1],
    ]);
    const parsed = ScopeSchema.parse({ ...svc, services: [{ kind: 'seo_magic', qty: 3, reason: '' }, ...svc.services] });
    expect(parsed.services).toHaveLength(3);
    // A scope saved before services existed still parses.
    const { services: _drop, ...old } = svc;
    expect(ScopeSchema.parse(old).services).toEqual([]);
  });

  it('prices services per unit, lists them after the features and lets them be switched off', () => {
    const q = scopeQuote(svc, defaultSelection(svc), 'ID', 'id');
    expect(q.lines.map((l) => l.kind)).toEqual(['base', 'feature', 'service', 'service', 'service']);
    const amount = (k: string) => q.lines.find((l) => l.key === k)!.amount;
    expect(amount(serviceKey('copywriting'))).toBe(7 * 1.5 * 50000);
    expect(amount(serviceKey('visual_assets'))).toBe(3 * 2 * 50000); // 12 images = 3 sets of 5
    expect(amount(serviceKey('simple_logo'))).toBe(150000);
    expect(q.lines.reduce((sum, l) => sum + l.amount, 0)).toBe(q.subtotal);
    expect(q.lines[1].qty).toEqual({ n: 6, noun: 'page' });

    const off = resolveSelection(svc, defaultSelection(svc), { key: serviceKey('copywriting'), on: false });
    expect(off.selected).toEqual(['info', serviceKey('visual_assets'), serviceKey('simple_logo')]);
    expect(off.also).toEqual([]);
    const q2 = scopeQuote(svc, off.selected, 'ID', 'id');
    expect(q2.total).toBe(q.total - amount(serviceKey('copywriting')));
    // Switching a feature off never touches the services, and unknown service keys are ignored.
    expect(resolveSelection(svc, [...defaultSelection(svc), 'svc:seo_magic'], { key: 'info', on: false }).selected).toEqual(svc.services.map((x) => serviceKey(x.kind)));
  });

  it('adds service hours to the workday estimate', () => {
    const q = scopeQuote(svc, defaultSelection(svc), 'ID', 'id');
    expect(q.hours).toBe(q.lines.reduce((sum, l) => sum + l.hours, 0));
    expect(q.hours).toBeGreaterThan(scopeQuote(svc, ['info'], 'ID', 'id').hours);
  });
});

describe('calibration (fixtures stand in for the AI)', () => {
  const l = chatStrings.id;
  const price = (text: string, answers: string[]) => {
    const sc = sanitizeScope(devScope('id', [text, ...answers].join('\n')));
    return scopeQuote(sc, defaultSelection(sc), 'ID', 'id').total;
  };
  const within = (actual: number, target: number) => expect(Math.abs(actual - target) / target, `${actual} vs ${target}`).toBeLessThanOrEqual(0.1);
  const q = (brief: string) => devInterview('id', brief).questions;

  it('a simple café website with a fixed menu is about Rp1,1 juta', () => {
    const qs = q('website kafe');
    within(price('website kafe', [qs[0].options[0].label, qs[1].options[0].label]), 1_100_000);
  });

  it('an online shop with cart and online payment is about Rp5 juta', () => {
    const qs = q('toko online');
    within(price('toko online', [qs[0].options[1].label, qs[1].options[1].label, qs[2].options[0].label]), 5_000_000);
  });

  it('a travel site with booking requests sits in between', () => {
    const qs = q('website travel');
    within(price('website travel', [qs[0].options[1].label, qs[1].options[0].label, qs[2].options[0].label]), 2_200_000);
  });

  it('missing texts and photos become priced content services', () => {
    const qs = q('website kafe');
    const mat = qs[qs.length - 1];
    const plain = price('website kafe', [qs[0].options[0].label, qs[1].options[0].label, mat.options[0].label]);
    const none = price('website kafe', [qs[0].options[0].label, qs[1].options[0].label, mat.options[2].label]);
    expect(none).toBe(plain + 4 * 1.5 * 50000 + 2 * 2 * 50000);
  });

  it('entry prices for the Indonesian marketing pages come from the same rubric', () => {
    expect(entryPrice('profile', 'ID').price).toBe(850000);
    expect(entryPrice('wa', 'ID').price).toBe(1050000);
    expect(entryPrice('manual', 'ID').price).toBe(2000000);
    expect(startingPrice('company_profile', 'ID')).toBe(850000);
    expect(entryOffer('online_store', 'ID')).toBeNull();
    expect(startingPrice('landing', 'ID')).toBe(entryPrice('profile', 'ID').price);
    // JP and GLOBAL keep their catalog "from" prices until the catalog moves to the rubric.
    for (const r of ['JP', 'GLOBAL'] as const) {
      expect(entryOffer('booking', r)).toBeNull();
      expect(startingPrice('company_profile', r)).toBe(PRICING.services.find((x) => x.id === 'company_profile')!.base[r]);
    }
  });

  it('every fixture parses, and its copy names work rather than results', () => {
    const PROMISES = /cepat|premium|meyakinkan|mudah ditemukan|konversi|ranking|\b(fast|faster|rank\w*|convert\w*|easy to find|more customers)\b|速|上位|成果/i;
    for (const locale of LOCALES)
      for (const brief of ['website kafe', 'toko online', 'website travel']) {
        expect(InterviewSchema.safeParse(devInterview(locale, brief)).success).toBe(true);
        const sc = devScope(locale, brief + l.examples.join(' '));
        expect(ScopeSchema.safeParse(sc).success).toBe(true);
        for (const it of sc.items) expect(`${it.name} ${it.does}`, `${locale}/${it.key}`).not.toMatch(PROMISES);
      }
  });
});

// Rubric v3 (23 Dec 2026). The owner's reference points: a static landing page like Bunsky Rp1–1,5 juta, an
// interactive tool like Cygest Rp3 juta, a barbershop with online booking Rp4–5 juta, a shop with cart and online
// payment Rp5–6 juta. Target = beginner freelancer average in Indonesia, a little lower. See docs/PRICING_RUBRIC.md.
describe('calibration v3 against the owner reference projects', () => {
  const from = (anchors: (string | [string, number])[], services: Scope['services'] = []) => {
    const s = scope(
      anchors.map((a) => (Array.isArray(a) ? item(a[0], { anchor: a[0], qty: a[1] }) : item(a, { anchor: a }))),
      { services },
    );
    return scopeQuote(s, defaultSelection(s), 'ID', 'id').total;
  };
  const within15 = (actual: number, target: number) => expect(Math.abs(actual - target) / target, `${actual} vs ${target}`).toBeLessThanOrEqual(0.15);

  it('static landing page like Bunsky: about Rp1,1 juta, about Rp1,5 juta with texts written for the client', () => {
    within15(from(['info_pages', 'static_list', 'whatsapp_click']), 1_100_000);
    within15(from(['info_pages', 'static_list', 'whatsapp_click'], [{ kind: 'copywriting', qty: 5, reason: '' }]), 1_500_000);
  });
  it('contractor company profile, 5 static pages: about Rp1,3 juta', () => {
    within15(from(['info_pages', 'gallery', 'contact_form', 'whatsapp_click', 'map_embed']), 1_300_000);
  });
  it('interactive tool like Cygest, with copywriting and images: about Rp3 juta', () => {
    within15(
      from(['info_pages', 'static_list', 'data_charts', 'guided_flow', 'offline_app'], [
        { kind: 'copywriting', qty: 5, reason: '' },
        { kind: 'visual_assets', qty: 10, reason: '' },
      ]),
      3_000_000,
    );
  });
  it('barbershop with automatic booking slots: about Rp4,3 juta', () => {
    within15(from(['info_pages', 'gallery', 'admin_panel', 'managed_list', 'booking_slots', 'email_notifications', 'whatsapp_click', 'map_embed']), 4_300_000);
  });
  it('online shop with cart and online payment: about Rp5,3 juta', () => {
    within15(from(['info_pages', 'admin_panel', 'managed_list', 'cart_checkout', 'payment_gateway', 'search_filter', 'email_notifications', 'shipping_flat']), 5_300_000);
  });
  it('online course with accounts, lessons and quizzes: about Rp4 juta', () => {
    within15(from(['admin_panel', 'member_login', 'course_lessons', 'quiz']), 4_000_000);
  });
  it('more information pages cost more, in steps the client can read', () => {
    expect(from([['info_pages', 8]]) - from([['info_pages', 5]])).toBe(3 * 1.5 * 50000);
  });
});

describe('signed scope and the order API', () => {
  const answers = devInterview('id', 'toko online').questions;
  const sc = sanitizeScope(devScope('id', ['toko online', answers[0].options[1].label, answers[1].options[1].label].join('\n')));
  const sig = signScope(sc);
  const contact = { name: 'Test Client', email: 'test@example.com', whatsapp: '+6281234567890', consent: true };
  const selected = defaultSelection(sc);
  const q = scopeQuote(sc, selected, 'ID', 'id', { brief: 'toko online' });
  const body = {
    kind: 'scope', locale: 'id', region: 'ID', promoCode: '', brief: 'toko online', answers: [], extra: '', scope: sc, sig, selected, theme: 'minimal',
    mockup: null, reviewed: { total: q.total, status: q.status, currency: q.currency }, contact,
  };
  const submit = (value: unknown) =>
    POST({ request: new Request('http://localhost/api/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) }) } as Parameters<typeof POST>[0]);
  beforeEach(() => vi.mocked(sendScopeEmails).mockClear());

  it('verifies only an untouched scope', () => {
    expect(verifyScope(sc, sig)).toBe(true);
    expect(verifyScope({ ...sc, services: [{ kind: 'copywriting', qty: 1, reason: '' }] }, sig)).toBe(false);
    expect(verifyScope({ ...sc, items: sc.items.map((i) => ({ ...i, qty: i.qty + 1 })) }, sig)).toBe(false);
    const cheaper = { ...sc, items: sc.items.map((i) => ({ ...i, anchor: 'whatsapp_click' })) };
    expect(verifyScope(cheaper, sig)).toBe(false);
    expect(verifyScope({ ...sc, title: 'Other' }, sig)).toBe(false);
  });

  it('accepts a real order and prices it on the server', async () => {
    const res = await submit({ ...body, total: 1 });
    expect(await res.json()).toMatchObject({ ok: true, total: q.total, currency: 'IDR', status: 'fixed' });
    expect(sendScopeEmails).toHaveBeenCalledTimes(1);
  });

  it('refuses an edited breakdown', async () => {
    const forged = { ...sc, items: sc.items.map((i) => ({ ...i, anchor: 'whatsapp_click' })) };
    expect((await submit({ ...body, scope: forged })).status).toBe(409);
    expect(sendScopeEmails).not.toHaveBeenCalled();
  });

  it('asks for a new look when the shown total no longer matches', async () => {
    expect((await submit({ ...body, reviewed: { ...body.reviewed, total: 100 } })).status).toBe(409);
    expect(sendScopeEmails).not.toHaveBeenCalled();
  });

  it('rejects missing consent before anything else', async () => {
    expect(await (await submit({ ...body, contact: { ...contact, consent: false } })).json()).toMatchObject({ error: 'consent_required' });
  });

  it('prices only what the selection can support', async () => {
    // Without the admin panel, everything that needs it is dropped server-side, so the reviewed total must match.
    const without = selected.filter((k) => k !== 'admin_panel');
    const res = await submit({ ...body, selected: without });
    expect(res.status).toBe(409);
    const qq = scopeQuote(sc, without, 'ID', 'id', { brief: 'toko online' });
    const ok = await submit({ ...body, selected: without, reviewed: { total: qq.total, status: qq.status, currency: qq.currency } });
    expect(await ok.json()).toMatchObject({ ok: true, total: qq.total });
  });
});
