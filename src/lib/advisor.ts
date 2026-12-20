import { PAGE_COPY } from '../i18n/catalog';
import { advisor } from '../i18n/advisor';
import { blockingDomains, PRICING } from './pricing';
import { starterPlan, starterPrice } from './starter';
import { NeedsSchema, PlanSchema, type Locale, type Needs, type Plan, type Region, type Starter } from './schemas';

export type Analysis = { needs: Needs; plan: Plan | null; fallback?: boolean };
export type Decision = { label: string; patch: Partial<Needs> };
export type Question = { title: string; options: Decision[]; suggested: number };

export function question(n: Needs, locale: Locale): Question | null {
  const c = advisor(locale);
  const choice = (label: string, intent: Needs['intent']): Decision => ({ label, patch: { intent } });
  const info = choice(c.infoOnly, 'profile'),
    wa = choice(c.chooseWa, 'wa');
  const manual = choice(c.chooseManual, 'manual'),
    auto = choice(c.chooseAuto, 'auto');
  switch (n.intent) {
    case 'unknown':
      return { title: c.purpose, options: [info, wa, choice(c.chooseBook, 'booking')], suggested: 0 };
    case 'travel':
      return { title: c.travel, options: [info, wa, choice(c.chooseBook, 'booking')], suggested: 1 };
    case 'shop':
      return { title: c.shop, options: [info, wa, choice(c.choosePay, 'checkout')], suggested: 1 };
    case 'booking':
      return { title: c.booking, options: [wa, manual, auto], suggested: 1 };
    case 'external':
      return { title: c.external, options: [choice(c.own, 'auto'), choice(c.sync, 'other')], suggested: 1 };
    case 'auto':
      if (n.payment === 'unknown')
        return {
          title: c.payment,
          options: [
            { label: c.chooseLater, patch: { payment: 'later' } },
            { label: c.choosePay, patch: { payment: 'online' } },
          ],
          suggested: 0,
        };
  }
  return null;
}

export const baseNeeds: Needs = {
  intent: 'unknown',
  payment: 'unknown',
  items: 0,
  content: 'ready',
  timeline: 'normal',
  design: 'template',
  extra: false,
};

// Conservative guards for high-impact signals. Used for offline examples and as a backstop
// when a model suggests an oversimplified quote.
export function signals(description: string) {
  const s = description
    .toLowerCase()
    .replace(/(?:tanpa|tidak perlu|no|without)\s+(?:pembayaran online|online payments?|dp|login|cms|payment gateway|booking otomatis)/g, '');
  const items = Math.min(1000000, Number(s.match(/(\d+)\s*(?:produk|paket|items?|products?|商品|件|点)/)?.[1] ?? 0));
  const external = /traveloka|airbnb|booking\.com|sinkron|sync with|外部連携/.test(s);
  const paid = /\bdp\b|payment gateway|bayar (?:di (?:web|situs)|online)|pay online|online payment|オンライン決済/.test(s);
  const auto =
    /booking otomatis|reservasi otomatis|^otomatis$|automatic booking|instant book|kuota|kursi langsung|langsung (?:dapat tempat|dapat kursi|terkonfirmasi)|reserve a spot instantly|自動予約|即時予約|その場で予約確定/m.test(
      s,
    );
  const extra =
    /\b(?:api|login|cms|erp|lms|aplikasi|app|kasir|inventori|inventory|pos|multi-?staff|member|integrasi|integration)\b|アプリ|在庫管理|banyak cabang|akun pelanggan|multi[ -]?bahasa|bilingual|multilingual|dua bahasa|2 bahasa|desain khusus|custom design|urgent|selesai besok|多言語|ログイン|会員|(?:[2-9]|\d{2,})\s*(?:pages?|halaman|ページ)/.test(
      s,
    );
  return { items, external, paid, auto, extra };
}

export function guardAnalysis(input: Analysis, text: string, locale: Locale): Analysis {
  const n = { ...input.needs };
  const a = signals(text);
  n.items = Math.max(n.items, a.items);
  if (a.paid) n.payment = 'online';
  if (n.items > 0 && n.intent === 'profile') n.intent = 'shop';
  const blocked = blockingDomains({ ...starterPlan('profile', 0, locale, PRICING), business: text }, locale).length;
  if (input.plan?.customRequests.length) n.extra = true;
  const complex =
    a.extra || n.items > PRICING.pilot.packages.wa.max_items || n.content !== 'ready' || n.design !== 'template' || n.timeline !== 'normal';
  if (!complex && (n.intent === 'external' || a.external)) n.intent = 'external';
  else if (n.extra || complex) n.intent = 'other';
  else if (n.intent !== 'other' && (a.auto || (n.payment === 'online' && ['booking', 'manual', 'travel'].includes(n.intent)))) n.intent = 'auto';
  else if (n.payment === 'online' && !['auto', 'checkout'].includes(n.intent)) n.intent = 'other';
  if (blocked || input.plan?.scopeTruncated || (input.plan && blockingDomains(input.plan, locale).length)) n.intent = 'other';
  return { ...input, needs: NeedsSchema.parse(n) };
}

export function offlineAnalysis(text: string, locale: Locale): Analysis {
  const s = text.toLowerCase();
  let intent: Needs['intent'] = 'unknown';
  if (/whatsapp|\bwa\b/.test(s)) intent = 'wa';
  else if (/saya (?:cek|konfirmasi)|saya yang (?:cek|konfirmasi)|request to review|manual|admin.*(?:pesanan|booking)|手動|承認/.test(s)) intent = 'manual';
  else if (/booking|reservasi|pesanan|pemesanan|reservation|予約/.test(s)) intent = 'booking';
  else if (/checkout|keranjang|カート/.test(s)) intent = 'checkout';
  else if (/profil|landing|informasi (?:saja|usaha)|read about my business|事業内容|会社|企業/.test(s)) intent = 'profile';
  else if (/travel|wisata|旅行/.test(s)) intent = 'travel';
  else if (/toko|kue|jualan|kopi|kafe|shop|store|ケーキ|店舗/.test(s)) intent = 'shop';
  const needs: Needs = { ...baseNeeds, intent };
  if (/bayar nanti|pay later|現地払い|tanpa dp|tanpa pembayaran online/.test(s)) needs.payment = 'later';
  if (/belum ada (teks|konten)|no content/.test(s)) needs.content = 'none';
  if (/butuh admin|panel admin|admin panel|bisa (?:edit|ubah) sendiri|kelola (?:produk|stok)|dasbor|dashboard/.test(s)) needs.extra = true;
  return guardAnalysis({ needs, plan: null }, text, locale);
}

export function simplePlan(id: Starter, items: number, locale: Locale, region: Region): Plan {
  const p = starterPlan(id, items, locale, PRICING);
  if (starterPrice(id, region, PRICING) !== null && items <= PRICING.pilot.packages[id].max_items) return p;
  // Outside the pilot, use the existing prices for the individual features.
  return { ...p, starter: undefined };
}

export function resolvePlan(analysis: Analysis, description: string, locale: Locale, region: Region): Plan {
  const c = advisor(locale);
  const { needs: n, plan } = analysis;
  const mode = n.intent;
  if (mode === 'profile' || mode === 'wa' || mode === 'manual') {
    return simplePlan(mode, mode === 'profile' ? 0 : n.items, locale, region);
  }
  if (!question(n, locale) && (mode === 'auto' || mode === 'checkout')) {
    const auto = mode === 'auto';
    const pay = !auto || n.payment === 'online';
    const title = auto ? c.auto : c.checkout;
    const features = auto
      ? ['booking_calendar', 'cms_admin', 'contact_form', 'email_notifications', ...(pay ? ['payment'] : [])]
      : ['product_catalog', 'shopping_cart', 'payment', 'cms_admin'];
    const pages = auto ? ['home', 'booking', 'manage_bookings'] : ['home', 'product_list', 'cart', 'checkout', 'orders'];
    return PlanSchema.parse({
      projectName: title,
      summary: title,
      business: description,
      serviceId: auto ? 'booking_reservation' : 'online_store',
      audience: '',
      styles: [],
      features: features.map((id) => ({ id, reason: '' })),
      flows: auto
        ? [
            { who: 'visitor', does: c.slots },
            { who: 'owner', does: c.manage },
            { who: 'visitor', does: pay ? c.pay : c.later },
          ]
        : [{ who: 'visitor', does: c.cart }],
      pages: pages.map((type, i) => ({ type, name: i === 0 ? title : PAGE_COPY[type][locale], purpose: '', sections: [] })),
      customRequests: [],
      questions: [],
      suggestions: [],
      assumptions: [c.outside],
    });
  }
  if (plan) {
    const external = signals(description).external;
    return {
      ...plan,
      questions: [],
      scopeTruncated:
        plan.scopeTruncated ||
        !!question(n, locale) ||
        (external && !plan.customRequests.length) ||
        !!blockingDomains({ ...plan, business: description }, locale).length,
    };
  }
  // An unsupported offline request must never become a fixed-price fallback.
  const title = signals(description).external ? c.integration : description.split('\n')[0].slice(0, 80);
  return PlanSchema.parse({
    serviceId: 'custom_web_app',
    projectName: title,
    summary: title,
    business: description,
    pages: [{ type: 'home', name: title, purpose: '', sections: [] }],
    audience: '',
    styles: [],
    suggestions: [],
    customRequests: [],
    questions: [],
    flows: [],
    features: [],
    assumptions: [],
    scopeTruncated: true,
  });
}
