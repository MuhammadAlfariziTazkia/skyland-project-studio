// Price engine for the chat consultation (pricing.json `rubric`). Pure and isomorphic: the chat island uses it
// for the live invoice and /api/order recomputes with it. The AI never writes a number. Per feature it either
// names an anchor from the rubric or fills in complexity drivers; this file turns those into a tier, hours and
// a price per market. Same drivers → same tier → same price, whichever conversation produced them.
import { PRICING, SERVICE_PRICING_ID, discountRule, formatPrice, getService, type Discount, type PricingData, type Promo } from './pricing';
import type { ServiceKey } from '../i18n/routes';
import type { Currency, Locale, Region } from './schemas';

export const TIER_IDS = ['xs', 's', 'm', 'l', 'xl'] as const;
export type TierId = (typeof TIER_IDS)[number];

export interface Drivers {
  /** New public screens or pages. */
  screens: number;
  /** Kinds of data stored and managed (products, bookings, articles). */
  dataTypes: number;
  /** Roles besides the anonymous visitor (owner, member, staff). */
  roles: number;
  /** The data moves through statuses (pending → accepted → done). */
  workflow: boolean;
  /** Third-party services the feature cannot work without. */
  external: number;
  /** Non-trivial business rules (capacity, clashes, shipping zones). */
  rules: number;
}

export interface ScopeItem {
  key: string;
  name: string;
  does: string;
  /** Rubric anchor id, or '' when the drivers decide the tier. */
  anchor: string;
  drivers: Drivers;
  /** Keys of the items this one cannot work without. */
  requires: string[];
  /** Switched on by default. Extras nobody asked for are false. */
  recommended: boolean;
  /** Needs a third-party account (payment provider): the client pays its fees directly. */
  external: boolean;
  /** How many units an anchor with a `unit` covers (information pages). 0 = the anchor's included amount. */
  qty: number;
}

export type ServiceKind = 'copywriting' | 'visual_assets' | 'content_entry' | 'simple_logo';
export const SERVICE_KINDS: readonly ServiceKind[] = ['copywriting', 'visual_assets', 'content_entry', 'simple_logo'];

/** Content work besides building features (texts, images, entering products, a logo). The AI gives qty only. */
export interface ScopeService {
  kind: ServiceKind;
  /** Natural units: pages for copywriting, images, items, 1 logo. */
  qty: number;
  /** What the client said that calls for it, e.g. "No texts yet". */
  reason: string;
}

/** Selection key of a service line, so services toggle in the same `selected` list as features. */
export const serviceKey = (kind: ServiceKind) => `svc:${kind}`;

export interface OutOfScope {
  need: string;
  /** The client said the website cannot work without it. */
  required: boolean;
  alternative: string;
}

export interface Scope {
  version: number;
  title: string;
  summary: string;
  items: ScopeItem[];
  outOfScope: OutOfScope[];
  assumptions: string[];
  /** Page names for the homepage mockup menu. Not priced. */
  pages: string[];
  services: ScopeService[];
}

type Rubric = PricingData['rubric'];
export type Noun = 'page' | 'image' | 'item' | 'logo';
interface AnchorUnit {
  included: number;
  per_unit_hours: number;
  max: number;
  noun: Noun;
}
type Anchor = Omit<Rubric['anchors'][number], 'unit'> & { external?: boolean; repeatable?: boolean; unit?: AnchorUnit };
type ServiceRate = { id: ServiceKind; unit_size: number; hours_per_unit: number; max_qty: number; noun: Noun; what: string };
export const serviceRate = (kind: string, data: PricingData = PRICING): ServiceRate | undefined =>
  (data.rubric.services as ServiceRate[]).find((r) => r.id === kind);

export const anchorOf = (id: string, data: PricingData = PRICING): Anchor | undefined =>
  (data.rubric.anchors as Anchor[]).find((a) => a.id === id);

export function points(d: Drivers, data: PricingData = PRICING): number {
  const p = data.rubric.points;
  return d.screens * p.screens + d.dataTypes * p.dataTypes + d.roles * p.roles + (d.workflow ? p.workflow : 0) + d.external * p.external + d.rules * p.rules;
}

/** The tier of an item: its anchor's when it names one, otherwise from its points. null = too big to price. */
export function tierOf(item: Pick<ScopeItem, 'anchor' | 'drivers'>, data: PricingData = PRICING): TierId | null {
  const anchor = item.anchor ? anchorOf(item.anchor, data) : undefined;
  if (anchor) return anchor.tier as TierId;
  const pts = points(item.drivers, data);
  return (data.rubric.tiers.find((t) => pts <= t.max_points)?.id as TierId | undefined) ?? null;
}

const tierHours = (tier: TierId | null, data: PricingData) => {
  const tiers = data.rubric.tiers;
  return (tiers.find((t) => t.id === tier) ?? tiers[tiers.length - 1]).hours;
};

/** The units an item covers, clamped to its anchor's maximum; null when its anchor has no unit. */
export function itemQty(item: Pick<ScopeItem, 'anchor' | 'qty'>, data: PricingData = PRICING): { qty: number; noun: Noun; extra: number } | null {
  const unit = item.anchor ? anchorOf(item.anchor, data)?.unit : undefined;
  if (!unit) return null;
  const qty = Math.min(unit.max, item.qty > 0 ? Math.round(item.qty) : unit.included);
  return { qty, noun: unit.noun, extra: Math.max(0, qty - unit.included) };
}

/** Tier hours plus the extra units beyond what the anchor includes (6 information pages = 5 included + 1). */
export const itemHours = (item: Pick<ScopeItem, 'anchor' | 'drivers'> & { qty?: number }, data: PricingData = PRICING) => {
  const q = itemQty({ anchor: item.anchor, qty: item.qty ?? 0 }, data);
  const unit = item.anchor ? anchorOf(item.anchor, data)?.unit : undefined;
  return tierHours(tierOf(item, data), data) + (q && unit ? q.extra * unit.per_unit_hours : 0);
};

/** Billable units and hours of a content service: ceil(qty / unit_size) units × hours_per_unit. */
export function serviceHours(svc: Pick<ScopeService, 'kind' | 'qty'>, data: PricingData = PRICING): number {
  const rate = serviceRate(svc.kind, data);
  if (!rate || svc.qty <= 0) return 0;
  return Math.ceil(Math.min(svc.qty, rate.max_qty) / rate.unit_size) * rate.hours_per_unit;
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;
export const hoursPrice = (hours: number, region: Region, data: PricingData = PRICING) =>
  roundTo(hours * data.rubric.hourly_rate[region], data.regions[region].catalog_round);
export const foundationPrice = (region: Region, data: PricingData = PRICING) => hoursPrice(data.rubric.foundation_hours, region, data);
export const itemPrice = (item: Pick<ScopeItem, 'anchor' | 'drivers'> & { qty?: number }, region: Region, data: PricingData = PRICING) =>
  hoursPrice(itemHours(item, data), region, data);

export const workdaysFor = (hours: number, data: PricingData = PRICING): [number, number] => {
  const lo = Math.max(1, Math.ceil(hours / data.rubric.hours_per_day));
  return [lo, lo + 2];
};

/** Names for a prerequisite item the code adds when the AI used a feature but forgot what it builds on. */
const PREREQ_COPY: Record<string, Record<Locale, { name: string; does: string }>> = {
  admin_panel: {
    en: { name: 'Admin panel and owner login', does: 'You sign in with an owner account to manage what the site shows.' },
    id: { name: 'Panel admin dan login pemilik', does: 'Anda masuk dengan akun pemilik untuk mengelola isi website.' },
    ja: { name: '管理画面とログイン', does: 'オーナーアカウントでログインしてサイトの内容を管理します。' },
  },
  member_login: {
    en: { name: 'Customer accounts', does: 'Visitors sign up, log in and reset their password.' },
    id: { name: 'Akun pelanggan', does: 'Pengunjung bisa daftar, masuk, dan atur ulang kata sandi.' },
    ja: { name: '会員アカウント', does: '会員登録・ログイン・パスワード再設定ができます。' },
  },
  cart_checkout: {
    en: { name: 'Cart, checkout and order list', does: 'Customers add to cart and check out; you see and process each order.' },
    id: { name: 'Keranjang, checkout, dan daftar pesanan', does: 'Pelanggan memasukkan ke keranjang dan checkout; Anda memproses pesanan.' },
    ja: { name: 'カート・購入手続き・注文一覧', does: 'カートに入れて購入し、注文を管理画面で処理します。' },
  },
  booking_slots: {
    en: { name: 'Bookable time slots', does: 'Customers pick an open slot; capacity goes down and double booking is prevented.' },
    id: { name: 'Slot booking otomatis', does: 'Pelanggan memilih slot yang masih kosong; kuota berkurang otomatis dan tidak bisa bentrok.' },
    ja: { name: '予約枠の自動管理', does: '空き枠を選んで予約でき、重複予約を防ぎます。' },
  },
  course_lessons: {
    en: { name: 'Online course lessons', does: 'Members open lessons grouped into classes and their progress is saved.' },
    id: { name: 'Materi kursus online', does: 'Member membuka materi per kelas dan progres belajarnya tersimpan.' },
    ja: { name: 'オンライン講座', does: '会員がクラスごとのレッスンを受講し、進捗が保存されます。' },
  },
};

/**
 * Adds the item an anchor cannot work without when the AI used the anchor but left its prerequisite out (a
 * managed list without an admin panel). Runs on fresh AI output, before sanitizeScope() and signing, so the
 * price never misses the part everything else builds on.
 */
export function completePrerequisites(scope: Scope, locale: Locale, data: PricingData = PRICING): Scope {
  const items = [...scope.items];
  const has = (anchor: string) => items.some((i) => i.anchor === anchor);
  for (let i = 0; i < items.length; i++)
    for (const need of anchorOf(items[i].anchor, data)?.requires ?? []) {
      const copy = PREREQ_COPY[need]?.[locale];
      if (has(need) || !copy) continue;
      // Inserted before the first item that needs it, so the invoice reads foundation-first.
      items.splice(i, 0, { key: need, name: copy.name, does: copy.does, anchor: need, drivers: { screens: 0, dataTypes: 0, roles: 0, workflow: false, external: 0, rules: 0 }, requires: [], recommended: items[i].recommended, external: false, qty: 0 });
      i++;
    }
  return { ...scope, items };
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);

/**
 * Makes an AI-written scope safe to toggle: unique keys, at most `max_items` items, `requires` only pointing at
 * items that exist, no self-reference and no cycles, and a recommended item always has its prerequisites
 * recommended too, so the default selection is already consistent.
 */
export function sanitizeScope(scope: Scope, data: PricingData = PRICING): Scope {
  const seen = new Set<string>();
  let items = scope.items.slice(0, data.rubric.max_items).map((item, i) => {
    let key = slug(item.key) || `item_${i + 1}`;
    while (seen.has(key)) key = `${key}_${i + 1}`;
    seen.add(key);
    const anchor = anchorOf(item.anchor, data) ? item.anchor : '';
    const qty = Number.isFinite(item.qty) && item.qty > 0 ? Math.round(item.qty) : 0;
    return { ...item, key, anchor, qty, external: item.external || !!anchorOf(anchor, data)?.external, requires: item.requires.map(slug) };
  });
  // An anchor is one whole capability, so it is charged once: a second item with the same anchor (e.g. "progress"
  // split off course_lessons) folds into the first. Only content lists may repeat, one per kind of data.
  const alias = new Map<string, string>();
  const firstOf = new Map<string, (typeof items)[number]>();
  for (const item of items) {
    const first = item.anchor && !anchorOf(item.anchor, data)?.repeatable ? firstOf.get(item.anchor) : undefined;
    if (!first) {
      if (item.anchor) firstOf.set(item.anchor, item);
      continue;
    }
    alias.set(item.key, first.key);
    first.requires = [...first.requires, ...item.requires];
    first.recommended ||= item.recommended;
    first.external ||= item.external;
    first.qty = Math.max(first.qty, item.qty);
  }
  if (alias.size) {
    items = items.filter((i) => !alias.has(i.key));
    for (const item of items) item.requires = item.requires.map((k) => alias.get(k) ?? k);
  }
  // An anchor's own prerequisites are wired in by code, not left to the AI: a managed list always needs the admin
  // panel item when the scope has one, so switching the panel off can never leave the list billed on its own.
  const byAnchor = new Map<string, string>();
  for (const item of items) if (item.anchor && !byAnchor.has(item.anchor)) byAnchor.set(item.anchor, item.key);
  for (const item of items)
    for (const need of anchorOf(item.anchor, data)?.requires ?? []) {
      const key = byAnchor.get(need);
      if (key) item.requires = [...item.requires, key];
    }
  const keys = new Set(items.map((i) => i.key));
  for (const item of items) item.requires = [...new Set(item.requires)].filter((k) => k !== item.key && keys.has(k));

  // Drop any edge that closes a cycle (depth-first, in list order, so the result is deterministic).
  const byKey = new Map(items.map((i) => [i.key, i]));
  const reaches = (from: string, target: string, stack = new Set<string>()): boolean => {
    if (from === target) return true;
    if (stack.has(from)) return false;
    stack.add(from);
    return (byKey.get(from)?.requires ?? []).some((k) => reaches(k, target, stack));
  };
  for (const item of items) {
    const kept: string[] = [];
    for (const req of item.requires) {
      item.requires = kept;
      if (!reaches(req, item.key)) kept.push(req);
    }
    item.requires = kept;
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const item of items)
      if (item.recommended)
        for (const req of item.requires) {
          const r = byKey.get(req)!;
          if (!r.recommended) (r.recommended = true), (changed = true);
        }
  }
  // Content services: known kinds only, one line per kind (the larger quantity wins), qty clamped to the rate.
  const services: ScopeService[] = [];
  for (const svc of scope.services ?? []) {
    const rate = serviceRate(svc.kind, data);
    const qty = Math.min(rate?.max_qty ?? 0, Math.round(Number(svc.qty) || 0));
    if (!rate || qty <= 0) continue;
    const prev = services.find((s) => s.kind === svc.kind);
    if (prev) prev.qty = Math.max(prev.qty, qty);
    else services.push({ kind: rate.id, qty, reason: svc.reason });
  }
  services.sort((a, b) => SERVICE_KINDS.indexOf(a.kind) - SERVICE_KINDS.indexOf(b.kind));
  return { ...scope, items, services };
}

/** Items that are on, closed under their prerequisites: anything whose prerequisite is off is off too. */
function normalize(scope: Scope, on: Set<string>): Set<string> {
  const byKey = new Map(scope.items.map((i) => [i.key, i]));
  const services = serviceKeys(scope);
  const result = new Set([...on].filter((k) => byKey.has(k)));
  const svcOn = [...on].filter((k) => services.includes(k));
  let changed = true;
  while (changed) {
    changed = false;
    for (const k of result)
      if (byKey.get(k)!.requires.some((r) => !result.has(r))) {
        result.delete(k);
        changed = true;
      }
  }
  // Services stand alone: no feature requires them and they require none.
  for (const k of svcOn) result.add(k);
  return result;
}

const serviceKeys = (scope: Scope) => (scope.services ?? []).map((s) => serviceKey(s.kind));
/** Feature keys in scope order, then service keys in scope order. */
const ordered = (scope: Scope, on: Set<string>) => [...scope.items.map((i) => i.key), ...serviceKeys(scope)].filter((k) => on.has(k));

export const defaultSelection = (scope: Scope): string[] =>
  ordered(scope, normalize(scope, new Set([...scope.items.filter((i) => i.recommended).map((i) => i.key), ...serviceKeys(scope)])));

/**
 * Applies one toggle and keeps the selection consistent. Switching an item on also switches on what it needs;
 * switching it off also switches off everything that needs it. `also` lists the other items that moved, so the
 * invoice can say why. Without a toggle it only normalises (what the server does with a submitted selection).
 */
export function resolveSelection(
  scope: Scope,
  selected: readonly string[],
  toggle?: { key: string; on: boolean },
): { selected: string[]; also: { key: string; on: boolean }[] } {
  const byKey = new Map(scope.items.map((i) => [i.key, i]));
  const before = normalize(scope, new Set(selected));
  const next = new Set(before);
  if (toggle && serviceKeys(scope).includes(toggle.key)) {
    if (toggle.on) next.add(toggle.key);
    else next.delete(toggle.key);
  } else if (toggle && byKey.has(toggle.key)) {
    if (toggle.on) {
      const add = (k: string) => {
        if (next.has(k) || !byKey.has(k)) return;
        next.add(k);
        byKey.get(k)!.requires.forEach(add);
      };
      add(toggle.key);
    } else {
      const drop = (k: string) => {
        if (!next.delete(k)) return;
        scope.items.filter((i) => i.requires.includes(k)).forEach((i) => drop(i.key));
      };
      drop(toggle.key);
    }
  }
  const result = normalize(scope, next);
  const also = scope.items
    .filter((i) => i.key !== toggle?.key && before.has(i.key) !== result.has(i.key))
    .map((i) => ({ key: i.key, on: result.has(i.key) }));
  return { selected: ordered(scope, result), also };
}

export function blockedDomains(text: string, locale: Locale, data: PricingData = PRICING): string[] {
  const haystack = text.toLowerCase();
  return data.blocking_domains.filter((d) => d.keywords.some((k) => haystack.includes(k.toLowerCase()))).map((d) => d.label[locale]);
}

/** All client-visible text of a scope, for the blocking-domain check. */
export const scopeText = (scope: Scope, brief = '') =>
  [brief, scope.title, scope.summary, ...scope.items.flatMap((i) => [i.name, i.does]), ...scope.outOfScope.map((o) => o.need)].join(' \n ');

export interface ScopeLine {
  key: string;
  kind: 'base' | 'feature' | 'service';
  label: string;
  detail?: string;
  hours: number;
  tier: TierId | null;
  amount: number;
  /** Units the line covers (information pages, images, items), shown as "8 pages". */
  qty?: { n: number; noun: Noun };
}

export interface ScopeQuote {
  region: Region;
  currency: Currency;
  status: 'fixed' | 'discuss';
  lines: ScopeLine[];
  subtotal: number;
  discounts: Discount[];
  savings: number;
  savingsPercent: number;
  total: number;
  hours: number;
  workdays: [number, number];
  validDays: number;
  /** Why the quote has no number: a blocked domain, a required need we do not build, an oversize item, or above the market maximum. */
  reasons: { blocking: string[]; required: string[]; oversize: string[]; overMax: boolean };
}

const FOUNDATION: Record<Locale, { label: string; detail: string }> = {
  en: { label: 'Website foundation', detail: 'Design in your chosen style, homepage, mobile layout, going live, 2 revision rounds, 30 days of support' },
  id: { label: 'Dasar website', detail: 'Desain sesuai gaya pilihan, beranda, tampilan HP, pemasangan online, 2 putaran revisi, 30 hari dukungan' },
  ja: { label: 'サイトの基本', detail: 'お選びのスタイルでのデザイン、トップページ、スマホ対応、公開作業、修正2回、公開後30日のサポート' },
};
export const foundationCopy = (locale: Locale) => FOUNDATION[locale];

const SERVICE_COPY: Record<ServiceKind, Record<Locale, { label: string; detail: string }>> = {
  copywriting: {
    en: { label: 'Copywriting', detail: 'We write the texts for each page, in plain words that sell; you review them' },
    id: { label: 'Penulisan teks (copywriting)', detail: 'Kami tuliskan teks tiap halaman dengan bahasa yang enak dibaca dan menjual; Anda tinggal cek' },
    ja: { label: '原稿作成', detail: '各ページの文章をこちらで作成し、ご確認いただきます' },
  },
  visual_assets: {
    en: { label: 'Photos & illustrations', detail: 'Images made with AI or picked from licensed stock, edited to match your style' },
    id: { label: 'Foto & ilustrasi', detail: 'Gambar dibuat dengan AI atau dipilih dari stok berlisensi, disesuaikan dengan gaya website' },
    ja: { label: '写真・イラスト', detail: 'AI生成またはライセンス素材から選び、スタイルに合わせて調整します' },
  },
  content_entry: {
    en: { label: 'Content entry', detail: 'We enter your products or items (name, photo, price, description) for you' },
    id: { label: 'Input konten', detail: 'Kami masukkan produk atau item Anda (nama, foto, harga, deskripsi) ke website' },
    ja: { label: 'コンテンツ入力', detail: '商品や項目（名前・写真・価格・説明）をこちらで入力します' },
  },
  simple_logo: {
    en: { label: 'Simple logo', detail: 'A clean text-based logo in your chosen style' },
    id: { label: 'Logo sederhana', detail: 'Logo berbasis teks yang rapi sesuai gaya pilihan' },
    ja: { label: 'シンプルなロゴ', detail: 'お選びのスタイルに合う文字ロゴ' },
  },
};
export const serviceCopy = (kind: ServiceKind, locale: Locale) => SERVICE_COPY[kind][locale];

const NOUNS: Record<Locale, Record<Noun, (n: number) => string>> = {
  en: { page: (n) => `${n} page${n === 1 ? '' : 's'}`, image: (n) => `${n} image${n === 1 ? '' : 's'}`, item: (n) => `${n} item${n === 1 ? '' : 's'}`, logo: (n) => `${n} logo${n === 1 ? '' : 's'}` },
  id: { page: (n) => `${n} halaman`, image: (n) => `${n} gambar`, item: (n) => `${n} item`, logo: (n) => `${n} logo` },
  ja: { page: (n) => `${n}ページ`, image: (n) => `${n}点`, item: (n) => `${n}件`, logo: (n) => `${n}点` },
};
export const qtyText = (locale: Locale, q: { n: number; noun: Noun }) => NOUNS[locale][q.noun](q.n);

export function scopeQuote(
  scope: Scope,
  selected: readonly string[],
  region: Region,
  locale: Locale,
  opts: { promo?: Promo | null; brief?: string } = {},
  data: PricingData = PRICING,
): ScopeQuote {
  const on = new Set(resolveSelection(scope, selected).selected);
  const base = foundationPrice(region, data);
  const lines: ScopeLine[] = [
    { key: 'foundation', kind: 'base', label: FOUNDATION[locale].label, detail: FOUNDATION[locale].detail, hours: data.rubric.foundation_hours, tier: null, amount: base },
  ];
  const oversize: string[] = [];
  for (const item of scope.items) {
    if (!on.has(item.key)) continue;
    const tier = tierOf(item, data);
    if (!tier) oversize.push(item.name);
    const hours = itemHours(item, data);
    const q = itemQty(item, data);
    lines.push({ key: item.key, kind: 'feature', label: item.name, hours, tier, amount: hoursPrice(hours, region, data), ...(q ? { qty: { n: q.qty, noun: q.noun } } : {}) });
  }
  for (const svc of scope.services ?? []) {
    const key = serviceKey(svc.kind);
    const rate = serviceRate(svc.kind, data);
    if (!on.has(key) || !rate) continue;
    const hours = serviceHours(svc, data);
    const copy = SERVICE_COPY[svc.kind][locale];
    lines.push({ key, kind: 'service', label: copy.label, detail: copy.detail, hours, tier: null, amount: hoursPrice(hours, region, data), qty: { n: Math.min(svc.qty, rate.max_qty), noun: rate.noun } });
  }
  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const hours = lines.reduce((sum, l) => sum + l.hours, 0);
  const { discounts, savings } = discountRule(region, locale, data, opts.promo ?? null, { floor: base, step: data.regions[region].catalog_round })(subtotal);
  const blocking = blockedDomains(scopeText(scope, opts.brief), locale, data);
  const required = scope.outOfScope.filter((o) => o.required).map((o) => o.need);
  const overMax = subtotal > data.regions[region].max_price;
  const discuss = blocking.length > 0 || required.length > 0 || oversize.length > 0 || overMax;
  return {
    region,
    currency: data.regions[region].currency as Currency,
    status: discuss ? 'discuss' : 'fixed',
    lines,
    subtotal,
    discounts,
    savings,
    savingsPercent: subtotal > 0 ? Math.round((savings / subtotal) * 100) : 0,
    total: subtotal - savings,
    hours,
    workdays: workdaysFor(hours, data),
    validDays: data.quote_valid_days,
    reasons: { blocking, required, oversize, overMax },
  };
}

export const scopePriceText = (q: ScopeQuote) => (q.status === 'discuss' ? '' : formatPrice(q.total, q.region));

// ---------------------------------------------------------------------------------------------------------
// Entry prices for marketing ("from …" on the landing and service pages, the How It Works demo). They are the
// rubric price of a fixed small scope, so the number a visitor reads before the chat is a number the chat can
// actually produce.
// ---------------------------------------------------------------------------------------------------------

export type EntryId = keyof Rubric['entry'];
const NO_DRIVERS: Drivers = { screens: 0, dataTypes: 0, roles: 0, workflow: false, external: 0, rules: 0 };

export function entryPrice(id: EntryId, region: Region, data: PricingData = PRICING): { price: number; hours: number; days: [number, number] } {
  const anchors = data.rubric.entry[id].map((a) => ({ anchor: a, drivers: NO_DRIVERS, qty: 0 }));
  const hours = data.rubric.foundation_hours + anchors.reduce((sum, a) => sum + itemHours(a, data), 0);
  const price = foundationPrice(region, data) + anchors.reduce((sum, a) => sum + itemPrice(a, region, data), 0);
  return { price, hours, days: workdaysFor(hours, data) };
}

/**
 * The entry scope that a website type starts from, or null when it is priced from the catalog package.
 * Indonesia only for now: it replaces the old ID pilot packages, while JP and GLOBAL keep their catalog
 * "from" prices until the rest of the catalog moves to the rubric (owner decision, 22 Dec 2026).
 */
export function entryOffer(key: ServiceKey, region: Region, data: PricingData = PRICING) {
  const id: EntryId | null = key === 'booking' ? 'manual' : key === 'company_profile' || key === 'landing' ? 'profile' : null;
  if (!id || region !== 'ID') return null;
  const { price, days } = entryPrice(id, region, data);
  return { id, price, days };
}

export function startingPrice(key: ServiceKey, region: Region): number {
  return entryOffer(key, region)?.price ?? getService(SERVICE_PRICING_ID[key]).base[region];
}
