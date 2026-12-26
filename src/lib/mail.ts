import nodemailer from 'nodemailer';
import tls from 'node:tls';
import { env } from './env';
import pricing from '../../data/pricing.json';
import { SITE } from '../config/site';
import { PAGE_COPY, FEATURE_COPY, MULTIPLIER_COPY, SERVICE_COPY } from '../i18n/catalog';
import { formatPrice, visiblePages, quotePriceText, type Quote, getTemplate, templateSelection } from './pricing';
import type { BriefOrder, Locale, OrderRequest, Prd, ScopeOrder } from './schemas';
import { foundationCopy, qtyText, serviceCopy, serviceKey, tierOf, type ScopeQuote } from './scope';
import { THEMES } from './mockup/themes';

/** The template items the price actually covers (unknown ids and orphan add-ons dropped, as the engine does). */
const templateItemsText = (tpl: { id: string; items: string[] }) => {
  const def = getTemplate(tpl.id);
  const items = def ? templateSelection(def, tpl.items) : [];
  return items.length ? items.join(', ') : 'paket dasar saja';
};
const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const nl2br = (s: string) => esc(s).replace(/\n/g, '<br>');

const GMAIL_HOST = 'smtp.gmail.com';
function transport() {
  const user = env('GMAIL_USER');
  const pass = env('GMAIL_APP_PASSWORD');
  if (!user || !pass) throw new Error('GMAIL_USER / GMAIL_APP_PASSWORD are not set');
  return nodemailer.createTransport({
    host: GMAIL_HOST,
    port: 465,
    secure: true,
    auth: { user, pass: pass.replace(/\s+/g, '') },
    // Nodemailer resolves the host to an IP before connecting, and the Cloudflare Workers runtime cannot
    // open TLS to that bare IP. Handing it a socket opened by hostname works there and in Node alike.
    getSocket(_opts, cb) {
      const socket = tls.connect({ host: GMAIL_HOST, port: 465, servername: GMAIL_HOST });
      socket.once('secureConnect', () => cb(null, { connection: socket, secured: true }));
      socket.once('error', (err) => cb(err, false));
    },
  });
}

const box = (inner: string) =>
  `<div style="background:#f3f6fc;padding:24px 12px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b1a3a"><div style="max-width:640px;margin:0 auto;background:#fff;border:1px solid #e3eaf6;border-radius:16px;overflow:hidden">${inner}</div></div>`;
const h = (s: string) => `<h3 style="margin:24px 0 8px;font-size:15px;color:#0b1a3a">${s}</h3>`;
const row = (k: string, v: string) => `<tr><td style="padding:6px 12px 6px 0;color:#6a7894;font-size:13px;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:6px 0;font-size:14px">${v}</td></tr>`;

function priceTable(q: Quote, lang: Locale) {
  const L =
    lang === 'ja' ? {inc:'含む',free:'無料',price:'通常料金',total:'確定料金',est:'概算',discuss:'要相談'} : lang === 'id'
      ? { inc: 'termasuk', free: 'gratis', price: 'Harga normal', total: 'Total harga pasti', est: 'Estimasi (dikonfirmasi lewat obrolan singkat)', discuss: 'Perlu diskusi langsung' }
      : { inc: 'included', free: 'free', price: 'Normal price', total: 'Fixed total', est: 'Estimate (confirmed in a short call)', discuss: 'To be discussed' };
  const money = (n: number) => (n < 0 ? `−${formatPrice(-n, q.region)}` : formatPrice(n, q.region));
  const lines = q.lines
    .map(
      (l) =>
        `<tr><td style="padding:7px 0;border-bottom:1px solid #edf1f8;font-size:13.5px">${esc(l.label)}${l.quantity > 1 ? ` × ${l.quantity}` : ''}${l.detail ? `<br><span style="color:#8a97b0;font-size:12px">${esc(l.detail)}</span>` : ''}</td><td style="padding:7px 0;border-bottom:1px solid #edf1f8;text-align:right;font-size:13.5px;white-space:nowrap">${l.included ? `<span style="color:#16a36a">${L.inc}</span>` : l.amount === 0 ? `<span style="color:#16a36a">${L.free}</span>` : money(l.amount)}</td></tr>`,
    )
    .join('');
  const label = q.status === 'fixed' ? L.total : q.status === 'range' ? L.est : L.discuss;
  const discounted = q.discounts.some((d) => d.amount > 0);
  return `<table style="width:100%;border-collapse:collapse">${lines}
${discounted ? `<tr><td style="padding:8px 0;font-size:13.5px">${L.price}</td><td style="text-align:right;font-size:13.5px">${formatPrice(q.price, q.region)}</td></tr>` : ''}
${q.discounts
    .filter((d) => d.amount > 0)
    .map((d) => `<tr><td style="padding:4px 0;font-size:13.5px;color:#16a36a">${esc(d.label)} (${d.percent}%)</td><td style="text-align:right;font-size:13.5px;color:#16a36a">−${formatPrice(d.amount, q.region)}</td></tr>`)
    .join('')}
<tr><td style="padding:10px 0;font-size:16px;font-weight:800">${label}</td><td style="text-align:right;font-size:18px;font-weight:800">${quotePriceText(q) || '—'}</td></tr></table>`;
}

function planHtml(o: OrderRequest, lang: Locale, forOwner = false) {
  const p = o.plan;
  const L =
    lang === 'ja' ? {flows:'機能',visitor:'訪問者',member:'会員',owner:'管理者',content:'ページ',featurePages:'機能ページ',memberArea:'会員ページ',admin:'管理画面',feats:'機能一覧',custom:'要相談',ass:'前提条件'} : lang === 'id'
      ? { flows: 'Yang bisa dilakukan', visitor: 'Pengunjung', member: 'Member', owner: 'Pemilik', content: 'Halaman konten (dihitung)', featurePages: 'Halaman yang ikut fitur', memberArea: 'Area member (setelah login)', admin: 'Panel admin', feats: 'Fitur', custom: 'Perlu diskusi', ass: 'Asumsi' }
      : { flows: 'What people can do', visitor: 'Visitor', member: 'Member', owner: 'Owner', content: 'Content pages (counted)', featurePages: 'Pages that come with a feature', memberArea: 'Member area (after login)', admin: 'Admin panel', feats: 'Features', custom: 'To discuss', ass: 'Assumptions' };
  const pages = visiblePages(p);
  // The page type (e.g. product_detail) tells the developer which template to build.
  const pageList = (list: typeof pages, title: string) => {
    if (!list.length) return '';
    return `${h(title)}<ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.55">${list
      .map(
        (pg) =>
          `<li style="margin-bottom:6px"><b>${esc(pg.name)}</b>${pg.type ? ` <code style="color:#8a97b0;font-size:12px">${esc(forOwner ? pg.type : (PAGE_COPY[pg.type]?.[lang] ?? pg.type))}</code>` : ''}${pg.feature ? ` <span style="color:#8a97b0;font-size:12px">(${esc(FEATURE_COPY[pg.feature]?.[lang].name ?? pg.feature)})</span>` : ''}<br><span style="color:#4a5876">${esc(pg.purpose)}</span>${pg.sections.length ? `<br><span style="color:#6a7894;font-size:13px">${pg.sections.map(esc).join(' · ')}</span>` : ''}</li>`,
      )
      .join('')}</ol>`;
  };
  const pub = pages.filter((pg) => pg.area === 'public');
  return `${p.flows.length ? `${h(L.flows)}<ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.55">${p.flows.map((f) => `<li><span style="color:#6a7894">${L[f.who]}:</span> ${esc(f.does)}</li>`).join('')}</ul>` : ''}
${pageList(pub.filter((pg) => !pg.feature), L.content)}${pageList(pub.filter((pg) => pg.feature), L.featurePages)}${pageList(pages.filter((pg) => pg.area === 'member'), L.memberArea)}${pageList(pages.filter((pg) => pg.area === 'admin'), L.admin)}
${h(L.feats)}<ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.55">${p.features.map((f) => `<li><b>${esc(FEATURE_COPY[f.id]?.[lang].name ?? f.id)}</b>${f.quantity > 1 ? ` × ${f.quantity}` : ''}${f.reason ? ` <span style="color:#6a7894">– ${esc(f.reason)}</span>` : ''}</li>`).join('')}</ul>
${p.customRequests.length ? `${h(L.custom)}<ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.55">${p.customRequests.map((c) => `<li><b>${esc(c.name)}</b> – ${esc(c.description)}</li>`).join('')}</ul>` : ''}
${p.assumptions.length ? `${h(L.ass)}<ul style="margin:0;padding-left:20px;font-size:13.5px;color:#4a5876">${p.assumptions.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}`;
}

export async function sendOrderEmails(o: OrderRequest, q: Quote, id: string, mockupHtml: string) {
  if (import.meta.env.DEV && !env('GMAIL_APP_PASSWORD')) {
    console.log(`[dev] Gmail not configured, skipping emails for ${id} (${q.status}: ${quotePriceText(q) || 'discuss'}) to ${o.contact.email}`);
    return;
  }
  const t = transport();
  const owner = env('OWNER_EMAIL') || env('GMAIL_USER');
  const from = `"${SITE.name}" <${env('GMAIL_USER')}>`;
  const c = o.contact;
  const waNum = c.whatsapp.replace(/\D/g, '').replace(/^0/, '62');
  const typeName = SERVICE_COPY[o.plan.serviceId].id.name;
  const TO_DISCUSS: Record<Locale, string> = { en: 'to discuss', id: 'perlu diskusi', ja: '要相談' };
  const totalText = quotePriceText(q) || TO_DISCUSS[o.locale];
  const choice = (k: keyof typeof MULTIPLIER_COPY, v: string) => MULTIPLIER_COPY[k].options[v].id.label;
  const attachments = [
    { filename: `mockup-${id}.html`, content: mockupHtml, contentType: 'text/html' },
    { filename: `consultation-${id}.json`, content: JSON.stringify({ quoteId: id, createdAt: new Date().toISOString(), ...o, quote: q }, null, 2), contentType: 'application/json' },
  ];

  const ownerHtml = box(`
<div style="background:#2459e0;color:#fff;padding:20px 24px"><div style="font-size:12px;letter-spacing:.1em;opacity:.8">ORDER BARU · ${id}</div><div style="font-size:22px;font-weight:800;margin-top:4px">${esc(o.plan.projectName || typeName)} — ${totalText}</div></div>
<div style="padding:8px 24px 24px">
${h('Kontak klien')}<table>${row('Nama', esc(c.name))}${c.company ? row('Perusahaan', esc(c.company)) : ''}${row('Email', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`)}${row('WhatsApp', `<a href="https://wa.me/${waNum}?text=${encodeURIComponent(`Halo ${c.name}, saya Alfarizi dari Skyland. Terima kasih sudah memesan (${id}).`)}">${esc(c.whatsapp)}</a>`)}${row('Bahasa / region', `${o.locale.toUpperCase()} / ${q.region} (${q.currency})`)}${row('Tema', THEMES[o.theme].name.id)}${o.plan.template ? row('Template', esc(`${o.plan.template.id}: ${templateItemsText(o.plan.template)} (harga dari daftar template, bukan katalog)`)) : ''}${row('Desain', choice('design_level', o.choices.design))}${row('Konten', choice('content_readiness', o.choices.content))}${row('Waktu', `${choice('timeline', o.choices.timeline)} · ${q.workdays[0]}–${q.workdays[1]} hari kerja`)}${o.choices.promoCode ? row('Kode promo', esc(o.choices.promoCode)) : ''}</table>
${c.notes ? `${h('Catatan klien')}<p style="margin:0;font-size:14px;color:#33415e">${nl2br(c.notes)}</p>` : ''}
${q.status !== 'fixed' ? `<p style="margin:16px 0 0;padding:12px 14px;background:#fff7e6;border:1px solid #f5d9a8;border-radius:10px;font-size:13.5px">⚠️ ${q.status === 'range' ? 'Ada kebutuhan di luar katalog: harga ditampilkan sebagai rentang, konfirmasi lewat obrolan singkat.' : 'Melebihi batas harga otomatis: angka tidak ditampilkan ke klien, perlu diskusi langsung.'}</p>` : ''}
${h('Brief asli')}<p style="margin:0;font-size:14px;color:#33415e;background:#f7faff;border-radius:10px;padding:12px 14px">${nl2br(o.description)}</p>
${(o.answers??[]).map(t=>'<p>'+esc(t.prompt)+'<br>'+esc(t.answer)+'</p>').join('')}
${o.revision ? `${h('Permintaan revisi')}<p style="margin:0;font-size:14px;color:#33415e">${nl2br(o.revision)}</p>` : ''}
${h('Ringkasan')}<table>${row('Jenis', typeName)}${row('Ringkasan', esc(o.plan.summary))}${row('Target', esc(o.plan.audience))}${o.plan.business ? row('Bisnis', esc(o.plan.business)) : ''}</table>
${planHtml(o, 'id', true)}
${h('Rincian harga')}${priceTable(q, 'id')}
<p style="margin:20px 0 0;font-size:12.5px;color:#8a97b0">Lampiran: mockup homepage (buka file .html di browser) dan data konsultasi lengkap (.json).</p>
</div>`);

  await t.sendMail({ from, to: owner, replyTo: `"${c.name}" <${c.email}>`, subject: `[Skyland] Order baru ${id}: ${o.plan.projectName || typeName} (${totalText})`, html: ownerHtml, attachments });

  const en = o.locale === 'en';
  const ja = o.locale === 'ja';
  const pay = pricing.payment_terms;
  const clientHtml = box(`
<div style="background:#2459e0;color:#fff;padding:20px 24px"><div style="font-size:12px;letter-spacing:.1em;opacity:.8">${ja ? 'お見積もり' : en ? 'YOUR QUOTE' : 'PENAWARAN ANDA'} · ${id}</div><div style="font-size:22px;font-weight:800;margin-top:4px">${ja ? `${esc(c.name)} 様、お申し込みありがとうございます。` : en ? `Thanks, ${esc(c.name)}! We received your project.` : `Terima kasih, ${esc(c.name)}! Proyek Anda sudah kami terima.`}</div></div>
<div style="padding:8px 24px 24px">
<p style="font-size:14.5px;line-height:1.6;color:#33415e">${
    ja ? `1営業日以内にご連絡します。お見積もりの有効期間は${q.validDays}日です。` : en
      ? `We'll review your plan and contact you on WhatsApp or email within 1 business day to confirm the details and next steps. Your price is valid for ${q.validDays} days.`
      : `Kami akan meninjau rencana Anda dan menghubungi Anda lewat WhatsApp atau email dalam 1 hari kerja untuk konfirmasi detail dan langkah selanjutnya. Harga ini berlaku ${q.validDays} hari.`
  }</p>
${planHtml(o, o.locale)}
${h(ja ? '料金の内訳' : en ? 'Price breakdown' : 'Rincian harga')}${priceTable(q, o.locale)}
<p style="font-size:13px;color:#6a7894;line-height:1.6">${
    ja ? `着手時に${pay.down_payment_percent}％、承認後に${pay.final_payment_percent}％をお支払いください。ドメイン・サーバー・外部サービスは別料金です。` : pay.down_payment_percent === 0
      ? en
        ? 'Payment: nothing upfront. You pay in full after you approve the finished website, before it goes live. Hosting, domain and third-party subscriptions are paid directly to those providers.'
        : 'Pembayaran: tanpa DP. Anda bayar penuh setelah menyetujui website yang sudah jadi, sebelum online. Hosting, domain, dan langganan pihak ketiga dibayar langsung ke penyedianya.'
      : en
        ? `Payment: ${pay.down_payment_percent}% to start, ${pay.final_payment_percent}% after you approve the finished website. Hosting, domain and third-party subscriptions are paid directly to those providers.`
        : `Pembayaran: ${pay.down_payment_percent}% di awal, ${pay.final_payment_percent}% setelah Anda menyetujui website yang sudah jadi. Hosting, domain, dan langganan pihak ketiga dibayar langsung ke penyedianya.`
  }</p>
<p style="font-size:13px;color:#6a7894">${
    ja ? 'トップページのイメージを添付しました。ブラウザで開いてご確認ください。' : en
      ? 'Your homepage draft is attached — open it in any browser. It is an automatic draft made in seconds, without your real photos or content; the design we build starts there and gets better with you.'
      : 'Draft homepage Anda terlampir — buka di browser mana saja. Ini draft otomatis yang dibuat dalam hitungan detik, tanpa foto dan konten asli Anda; desain yang kami kerjakan dimulai dari sana lalu ditingkatkan bersama Anda.'
  }</p>
<p style="font-size:14px;margin-top:20px">— Muhammad Alfarizi Tazkia<br><span style="color:#6a7894">${SITE.name}</span></p>
</div>`);

  // The owner already has the order; a failed confirmation must not fail the request.
  await t.sendMail({
    from,
    to: `"${c.name}" <${c.email}>`,
    replyTo: owner,
    subject: ja ? `Skyland お見積もり ${id} ${totalText}` : en ? `Your Skyland quote ${id}: ${totalText}` : `Penawaran Skyland ${id}: ${totalText}`,
    html: clientHtml,
    attachments: [attachments[0]],
  }).catch((err) => console.error('Client confirmation email failed', err));
}

// ---------------------------------------------------------------------------------------------------------
// Chat orders
// ---------------------------------------------------------------------------------------------------------

const waLink = (c: { name: string; whatsapp: string }, id: string) => {
  const num = c.whatsapp.replace(/\D/g, '').replace(/^0/, '62');
  return `<a href="https://wa.me/${num}?text=${encodeURIComponent(`Halo ${c.name}, saya Alfarizi dari Skyland. Terima kasih sudah menghubungi kami (${id}).`)}">${esc(c.whatsapp)}</a>`;
};
const contactTable = (c: ScopeOrder['contact'], id: string, extra: string) =>
  `<table>${row('Nama', esc(c.name))}${c.company ? row('Perusahaan', esc(c.company)) : ''}${row('Email', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`)}${row('WhatsApp', waLink(c, id))}${extra}</table>`;
const transcript = (o: { brief: string; answers: { question: string; answer: string }[]; extra: string }, lang: Locale) => {
  const L = { en: ['Your request', 'Extra notes'], id: ['Permintaan', 'Tambahan'], ja: ['ご依頼内容', '追加のご要望'] }[lang];
  return `${h(L[0])}<p style="margin:0;font-size:14px;color:#33415e;background:#f7faff;border-radius:10px;padding:12px 14px">${nl2br(o.brief)}</p>
${o.answers.map((a) => `<p style="margin:10px 0 0;font-size:13.5px"><span style="color:#6a7894">${esc(a.question)}</span><br><b>${esc(a.answer)}</b></p>`).join('')}
${o.extra ? `${h(L[1])}<p style="margin:0;font-size:14px;color:#33415e">${nl2br(o.extra)}</p>` : ''}`;
};

/**
 * The compact PRD the client approved in the chat. It describes, it does not price: the signed scope does that.
 * The owner's copy marks the PM's assumptions and the sources each point rests on.
 */
function prdHtml(prd: Prd | null | undefined, lang: Locale, forOwner: boolean) {
  if (!prd) return '';
  const L = {
    en: { title: 'The website you approved', pages: 'Pages', visitors: 'Visitors can', owner: 'You manage', content: 'Material', client: 'from you', us: 'by us', out: 'Not included', alt: 'Instead', ass: 'Assumptions', changed: 'Changed on request' },
    id: { title: 'Gambaran website yang disetujui', pages: 'Halaman', visitors: 'Pengunjung bisa', owner: 'Dikelola sendiri', content: 'Materi', client: 'dari klien', us: 'kami buatkan', out: 'Tidak termasuk', alt: 'Sebagai gantinya', ass: 'Asumsi', changed: 'Diubah atas permintaan' },
    ja: { title: 'ご承認いただいたサイト概要', pages: 'ページ', visitors: '訪問者ができること', owner: 'ご自身で管理', content: '素材', client: 'お客様', us: '当方で作成', out: '含まないもの', alt: '代わりに', ass: '前提条件', changed: 'ご要望による変更' },
  }[lang];
  const tag = (p: { basis: string; refs: number[] }) => (forOwner ? ` <code style="color:#8a97b0;font-size:11px">${p.basis === 'assumed' ? 'ASUMSI' : p.basis === 'standard' ? 'standar' : `sumber ${p.refs.join(',')}`}</code>` : '');
  const list = (items: string[]) => (items.length ? `<ul style="margin:0;padding-left:20px;font-size:13.5px;color:#33415e;line-height:1.55">${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');
  const sub = (label: string) => `<p style="margin:12px 0 4px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8a97b0">${label}</p>`;
  return `${h(L.title)}<div style="border:1px solid #e3e9f5;border-radius:12px;padding:14px 16px">
<p style="margin:0;font-size:15px;font-weight:800;color:#0b1a3a">${esc(prd.title)}</p><p style="margin:4px 0 0;font-size:14px;color:#33415e">${esc(prd.oneLiner)}</p>
${prd.changes.length ? `${sub(L.changed)}${list(prd.changes.map(esc))}` : ''}
${prd.pages.length ? `${sub(L.pages)}${list(prd.pages.map((p) => `<b>${esc(p.name)}</b> — ${esc(p.purpose)}${p.contains.length ? `<br><span style="color:#6a7894;font-size:12.5px">${esc(p.contains.join(' · '))}</span>` : ''}${tag(p)}`))}` : ''}
${prd.visitorCan.length ? `${sub(L.visitors)}${list(prd.visitorCan.map((p) => `${esc(p.text)}${tag(p)}`))}` : ''}
${prd.ownerCan.length ? `${sub(L.owner)}${list(prd.ownerCan.map((p) => `${esc(p.text)}${tag(p)}`))}` : ''}
${prd.content.length ? `${sub(L.content)}${list(prd.content.map((p) => `${esc(p.text)} <span style="color:#6a7894">(${p.by === 'us' ? L.us : L.client})</span>${tag(p)}`))}` : ''}
${prd.notIncluded.length ? `${sub(L.out)}${list(prd.notIncluded.map((n) => `<b>${esc(n.need)}</b>${n.alternative ? `<br>${L.alt}: ${esc(n.alternative)}` : ''}`))}` : ''}
${prd.assumptions.length ? `${sub(L.ass)}${list(prd.assumptions.map(esc))}` : ''}
</div>`;
}

function scopeTable(o: ScopeOrder, selected: readonly string[], q: ScopeQuote, lang: Locale, forOwner: boolean) {
  const L = {
    en: { off: 'Not included (switched off)', total: 'Total', discuss: 'To be discussed', out: 'Not built automatically', alt: 'Instead', ass: 'Notes', features: 'Features we build', services: 'Content services' },
    id: { off: 'Tidak termasuk (dimatikan)', total: 'Total', discuss: 'Perlu diskusi', out: 'Tidak kami kerjakan otomatis', alt: 'Sebagai gantinya', ass: 'Catatan', features: 'Fitur yang dibuat', services: 'Jasa konten' },
    ja: { off: '含まない項目（オフ）', total: '合計', discuss: '要相談', out: '自動見積もりの対象外', alt: '代わりに', ass: '前提条件', features: '制作する機能', services: 'コンテンツ制作' },
  }[lang];
  const money = (n: number) => formatPrice(n, q.region);
  const byKey = new Map(o.scope.items.map((i) => [i.key, i]));
  const meta = (key: string) => {
    if (!forOwner) return '';
    if (key === 'foundation') return ` <code style="color:#8a97b0;font-size:11px">${q.lines[0].hours}j</code>`;
    const svc = q.lines.find((l) => l.key === key && l.kind === 'service');
    if (svc) return ` <code style="color:#8a97b0;font-size:11px">${svc.hours}j</code>`;
    const i = byKey.get(key);
    if (!i) return '';
    const d = i.drivers;
    return ` <code style="color:#8a97b0;font-size:11px">${(tierOf(i) ?? 'OVER').toUpperCase()} · ${i.anchor || 'drivers'} · s${d.screens} d${d.dataTypes} r${d.roles} w${d.workflow ? 1 : 0} x${d.external} b${d.rules}</code>`;
  };
  const group = (label: string) => `<tr><td colspan="2" style="padding:14px 0 4px;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:#8a97b0;font-weight:700">${label}</td></tr>`;
  const firstService = q.lines.findIndex((l) => l.kind === 'service');
  const lines = q.lines
    .map((l, idx) => {
      const detail = l.key === 'foundation' || l.kind === 'service' ? (l.kind === 'service' ? (l.detail ?? '') : foundationCopy(lang).detail) : (byKey.get(l.key)?.does ?? '');
      const qty = l.qty ? ` · ${esc(qtyText(lang, l.qty))}` : '';
      const head = idx === 1 && l.kind === 'feature' ? group(L.features) : idx === firstService ? group(L.services) : '';
      return `${head}<tr><td style="padding:8px 0;border-bottom:1px solid #edf1f8;font-size:13.5px"><b>${esc(l.label)}</b>${qty}${meta(l.key)}<br><span style="color:#6a7894;font-size:12.5px">${esc(detail)}</span></td><td style="padding:8px 0;border-bottom:1px solid #edf1f8;text-align:right;font-size:13.5px;white-space:nowrap;vertical-align:top">${q.status === 'discuss' && !forOwner ? '' : money(l.amount)}</td></tr>`;
    })
    .join('');
  const off = [
    ...o.scope.items.filter((i) => !selected.includes(i.key)).map((i) => ({ key: i.key, name: i.name })),
    ...o.scope.services.filter((s) => !selected.includes(serviceKey(s.kind))).map((s) => ({ key: serviceKey(s.kind), name: serviceCopy(s.kind, lang).label })),
  ];
  const totalText = q.status === 'discuss' ? L.discuss : money(q.total);
  return `<table style="width:100%;border-collapse:collapse">${lines}
${q.discounts.filter((d) => d.amount > 0).map((d) => `<tr><td style="padding:4px 0;font-size:13.5px;color:#16a36a">${esc(d.label)} (${d.percent}%)</td><td style="text-align:right;font-size:13.5px;color:#16a36a">−${money(d.amount)}</td></tr>`).join('')}
<tr><td style="padding:10px 0;font-size:16px;font-weight:800">${L.total}</td><td style="text-align:right;font-size:18px;font-weight:800">${totalText}</td></tr></table>
${off.length ? `${h(L.off)}<ul style="margin:0;padding-left:20px;font-size:13.5px;color:#6a7894">${off.map((i) => `<li>${esc(i.name)}${meta(i.key)}</li>`).join('')}</ul>` : ''}
${o.scope.outOfScope.length ? `${h(L.out)}<ul style="margin:0;padding-left:20px;font-size:13.5px;color:#4a5876">${o.scope.outOfScope.map((x) => `<li><b>${esc(x.need)}</b>${x.required && forOwner ? ' <span style="color:#b45309">(wajib menurut klien)</span>' : ''}${x.alternative ? `<br>${L.alt}: ${esc(x.alternative)}` : ''}</li>`).join('')}</ul>` : ''}
${o.scope.assumptions.length ? `${h(L.ass)}<ul style="margin:0;padding-left:20px;font-size:13.5px;color:#4a5876">${o.scope.assumptions.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}`;
}

const paymentNote = (lang: Locale) => {
  const pay = pricing.payment_terms;
  return {
    en: `Payment: ${pay.down_payment_percent}% to start, ${pay.final_payment_percent}% after you approve the finished website. Hosting, domain and third-party fees (such as a payment provider) are paid directly to those providers.`,
    id: `Pembayaran: ${pay.down_payment_percent}% di awal, ${pay.final_payment_percent}% setelah Anda menyetujui website yang sudah jadi. Hosting, domain, dan biaya pihak ketiga (seperti penyedia pembayaran) dibayar langsung ke penyedianya.`,
    ja: `着手時に${pay.down_payment_percent}％、完成・承認後に${pay.final_payment_percent}％をお支払いください。ドメイン・サーバー・決済サービスなどの外部料金は各社へ直接お支払いください。`,
  }[lang];
};

const devSkip = (what: string, email: string) => {
  if (import.meta.env.DEV && !env('GMAIL_APP_PASSWORD')) {
    console.log(`[dev] Gmail not configured, skipping emails for ${what} to ${email}`);
    return true;
  }
  return false;
};

export async function sendScopeEmails(o: ScopeOrder, selected: readonly string[], q: ScopeQuote, id: string, mockupHtml: string | null) {
  const TO_DISCUSS: Record<Locale, string> = { en: 'to discuss', id: 'perlu diskusi', ja: '要相談' };
  const totalText = q.status === 'discuss' ? TO_DISCUSS[o.locale] : formatPrice(q.total, q.region);
  if (devSkip(`${id} (${q.status}: ${totalText})`, o.contact.email)) return;
  const t = transport();
  const owner = env('OWNER_EMAIL') || env('GMAIL_USER');
  const from = `"${SITE.name}" <${env('GMAIL_USER')}>`;
  const c = o.contact;
  const json = { filename: `consultation-${id}.json`, content: JSON.stringify({ quoteId: id, createdAt: new Date().toISOString(), ...o, selected, quote: q }, null, 2), contentType: 'application/json' };
  const mock = mockupHtml ? [{ filename: `mockup-${id}.html`, content: mockupHtml, contentType: 'text/html' }] : [];
  const reasons = q.reasons;
  const why = [
    ...reasons.blocking.map((b) => `bidang ditolak: ${b}`),
    ...reasons.required.map((r) => `kebutuhan wajib di luar layanan: ${r}`),
    ...reasons.oversize.map((r) => `fitur terlalu besar: ${r}`),
    ...(reasons.overMax ? ['di atas batas harga otomatis'] : []),
  ];

  const ownerHtml = box(`
<div style="background:#2459e0;color:#fff;padding:20px 24px"><div style="font-size:12px;letter-spacing:.1em;opacity:.8">ORDER BARU (CHAT) · ${id}</div><div style="font-size:22px;font-weight:800;margin-top:4px">${esc(o.scope.title)} — ${totalText}</div></div>
<div style="padding:8px 24px 24px">
${h('Kontak klien')}${contactTable(c, id, `${row('Bahasa / pasar', `${o.locale.toUpperCase()} / ${q.region} (${q.currency})`)}${row('Gaya', THEMES[o.theme].name.id)}${row('Estimasi', `${q.hours} jam · ${q.workdays[0]}–${q.workdays[1]} hari kerja`)}${o.promoCode ? row('Kode promo', esc(o.promoCode)) : ''}`)}
${c.notes ? `${h('Catatan klien')}<p style="margin:0;font-size:14px;color:#33415e">${nl2br(c.notes)}</p>` : ''}
${why.length ? `<p style="margin:16px 0 0;padding:12px 14px;background:#fff7e6;border:1px solid #f5d9a8;border-radius:10px;font-size:13.5px">⚠️ Angka tidak ditampilkan ke klien: ${esc(why.join('; '))}.</p>` : ''}
${transcript(o, 'id')}
${prdHtml(o.prd, 'id', true)}
${h('Ringkasan')}<p style="margin:0;font-size:14px;color:#33415e">${esc(o.scope.summary)}</p>
${h('Rincian fitur dan harga')}${scopeTable(o, selected, q, 'id', true)}
<p style="margin:20px 0 0;font-size:12.5px;color:#8a97b0">Kode di samping fitur: tier · anchor · driver (s layar, d jenis data, r peran, w alur status, x layanan luar, b aturan). Lampiran: data konsultasi (.json)${mock.length ? ' dan contoh beranda (.html)' : ''}.</p>
</div>`);
  await t.sendMail({ from, to: owner, replyTo: `"${c.name}" <${c.email}>`, subject: `[Skyland] Order baru ${id}: ${o.scope.title} (${totalText})`, html: ownerHtml, attachments: [...mock, json] });

  const lang = o.locale;
  const T = {
    en: { kicker: 'YOUR QUOTE', title: `Thanks, ${esc(c.name)}! We received your project.`, body: `We'll review it and contact you on WhatsApp or email within 1 business day. Your price is valid for ${q.validDays} days.`, breakdown: 'Features and price', subject: `Your Skyland quote ${id}: ${totalText}` },
    id: { kicker: 'PENAWARAN ANDA', title: `Terima kasih, ${esc(c.name)}! Proyek Anda sudah kami terima.`, body: `Kami akan meninjaunya dan menghubungi Anda lewat WhatsApp atau email dalam 1 hari kerja. Harga ini berlaku ${q.validDays} hari.`, breakdown: 'Rincian fitur dan harga', subject: `Penawaran Skyland ${id}: ${totalText}` },
    ja: { kicker: 'お見積もり', title: `${esc(c.name)} 様、お申し込みありがとうございます。`, body: `内容を確認し、1営業日以内にWhatsAppまたはメールでご連絡します。お見積もりの有効期間は${q.validDays}日です。`, breakdown: '機能と料金', subject: `Skyland お見積もり ${id} ${totalText}` },
  }[lang];
  const clientHtml = box(`
<div style="background:#2459e0;color:#fff;padding:20px 24px"><div style="font-size:12px;letter-spacing:.1em;opacity:.8">${T.kicker} · ${id}</div><div style="font-size:22px;font-weight:800;margin-top:4px">${T.title}</div></div>
<div style="padding:8px 24px 24px">
<p style="font-size:14.5px;line-height:1.6;color:#33415e">${T.body}</p>
${o.prd ? prdHtml(o.prd, lang, false) : `${h(esc(o.scope.title))}<p style="margin:0;font-size:14px;color:#33415e">${esc(o.scope.summary)}</p>`}
${h(T.breakdown)}${scopeTable(o, selected, q, lang, false)}
<p style="font-size:13px;color:#6a7894;line-height:1.6">${paymentNote(lang)}</p>
<p style="font-size:14px;margin-top:20px">— Muhammad Alfarizi Tazkia<br><span style="color:#6a7894">${SITE.name}</span></p>
</div>`);
  // The owner already has the order; a failed confirmation must not fail the request.
  await t.sendMail({ from, to: `"${c.name}" <${c.email}>`, replyTo: owner, subject: T.subject, html: clientHtml, attachments: mock }).catch((err) => console.error('Client confirmation email failed', err));
}

export async function sendBriefEmails(o: BriefOrder, id: string) {
  if (devSkip(`${id} (brief only)`, o.contact.email)) return;
  const t = transport();
  const owner = env('OWNER_EMAIL') || env('GMAIL_USER');
  const from = `"${SITE.name}" <${env('GMAIL_USER')}>`;
  const c = o.contact;
  const ownerHtml = box(`
<div style="background:#2459e0;color:#fff;padding:20px 24px"><div style="font-size:12px;letter-spacing:.1em;opacity:.8">BRIEF TANPA HARGA · ${id}</div><div style="font-size:20px;font-weight:800;margin-top:4px">Rincian otomatis gagal dibuat — perlu dihitung manual</div></div>
<div style="padding:8px 24px 24px">
${h('Kontak klien')}${contactTable(c, id, `${row('Bahasa / pasar', `${o.locale.toUpperCase()} / ${o.region}`)}${row('Gaya', THEMES[o.theme].name.id)}`)}
${c.notes ? `${h('Catatan klien')}<p style="margin:0;font-size:14px;color:#33415e">${nl2br(c.notes)}</p>` : ''}
${transcript(o, 'id')}
${prdHtml(o.prd, 'id', true)}
</div>`);
  await t.sendMail({ from, to: owner, replyTo: `"${c.name}" <${c.email}>`, subject: `[Skyland] Brief baru ${id} (tanpa harga)`, html: ownerHtml });
  const T = {
    en: ['We received your request', `Thanks, ${esc(c.name)}. We'll work out the features and price ourselves and contact you within 1 business day.`, `Skyland: we received your request ${id}`],
    id: ['Permintaan Anda sudah kami terima', `Terima kasih, ${esc(c.name)}. Kami akan menyusun rincian fitur dan harganya, lalu menghubungi Anda dalam 1 hari kerja.`, `Skyland: permintaan ${id} sudah kami terima`],
    ja: ['ご依頼を受け付けました', `${esc(c.name)} 様、ありがとうございます。機能と料金をこちらでまとめ、1営業日以内にご連絡します。`, `Skyland：ご依頼 ${id} を受け付けました`],
  }[o.locale];
  const clientHtml = box(`<div style="background:#2459e0;color:#fff;padding:20px 24px"><div style="font-size:12px;letter-spacing:.1em;opacity:.8">${id}</div><div style="font-size:20px;font-weight:800;margin-top:4px">${T[0]}</div></div><div style="padding:8px 24px 24px"><p style="font-size:14.5px;line-height:1.6;color:#33415e">${T[1]}</p>${transcript(o, o.locale)}<p style="font-size:14px;margin-top:20px">— Muhammad Alfarizi Tazkia<br><span style="color:#6a7894">${SITE.name}</span></p></div>`);
  await t.sendMail({ from, to: `"${c.name}" <${c.email}>`, replyTo: owner, subject: T[2], html: clientHtml }).catch((err) => console.error('Client confirmation email failed', err));
}
