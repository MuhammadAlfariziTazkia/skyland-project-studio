import { useEffect, useRef, useState } from 'preact/hooks';
import pricing from '../../../data/pricing.json';
import type { ChatStrings } from '../../i18n/chat';
import { consultStrings } from '../../i18n/consult';
import { formatPrice, formatShort, quotePriceText, type Promo, type Quote } from '../../lib/pricing';
import type { Locale, Region } from '../../lib/schemas';
import { foundationCopy, hoursPrice, itemPrice, itemQty, qtyText, serviceCopy, serviceHours, serviceKey, serviceRate, type Scope, type ScopeQuote } from '../../lib/scope';
import { PromoField } from '../consult/PromoField';

/** Eases a changing total instead of snapping, so a toggle visibly moves the number. */
function useTween(value: number): number {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 380);
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)));
      current.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

interface Common {
  t: ChatStrings;
  locale: Locale;
  region: Region;
  promo: Promo | null;
  onPromo: (code: string) => Promise<boolean>;
  onPromoRemove: () => void;
  onOrder: () => void;
  onPreview: () => void;
  previewOpen: boolean;
}

const Hosting = ({ t, region }: { t: ChatStrings; region: Region }) => {
  const [lo, hi] = pricing.not_included[0].estimate[region];
  return <li>{t.invoice.hosting(`${formatShort(lo, region)}–${formatShort(hi, region)}`)}</li>;
};

/** Promo codes apply in every market (ID has no founding offer, but a code still counts), so the field is always there. */
const PromoBox = ({ locale, promo, onPromo, onPromoRemove }: Pick<Common, 'locale' | 'promo' | 'onPromo' | 'onPromoRemove'>) => (
  <PromoField t={consultStrings[locale]} promo={promo} onApply={onPromo} onRemove={onPromoRemove} defaultOpen />
);

interface ScopeProps extends Common {
  scope: Scope;
  selected: string[];
  q: ScopeQuote;
  note: string;
  onToggle: (key: string, on: boolean) => void;
  onEdit: () => void;
}

/** The dynamic invoice: every feature with its price and a switch, totals that follow, then the next step. */
export function ScopeInvoice(p: ScopeProps) {
  const { t, locale, region, scope, selected, q } = p;
  const i = t.invoice;
  const total = useTween(q.total);
  const names = new Map(scope.items.map((it) => [it.key, it.name]));
  const core = scope.items.filter((it) => it.recommended);
  const extra = scope.items.filter((it) => !it.recommended);
  const external = scope.items.filter((it) => it.external && selected.includes(it.key)).map((it) => it.name);
  const discuss = q.status === 'discuss';

  const row = (it: Scope['items'][number]) => {
    const on = selected.includes(it.key);
    const qty = itemQty(it);
    return (
      <li class={`inv-row ${on ? '' : 'off'}`}>
        <button type="button" role="switch" class="switch" aria-checked={on} aria-label={i.include(it.name)} onClick={() => p.onToggle(it.key, !on)} />
        <span class="inv-text">
          <span class="inv-name">
            {it.name}
            {qty && <span class="inv-qty"> · {qtyText(locale, { n: qty.qty, noun: qty.noun })}</span>}
          </span>
          {it.does && <span class="inv-does">{it.does}</span>}
          {it.requires.length > 0 && <span class="inv-needs">{i.needs(it.requires.map((k) => names.get(k)).join(', '))}</span>}
        </span>
        <span class="inv-price">{discuss ? '' : formatPrice(itemPrice(it, region), region)}</span>
      </li>
    );
  };
  const serviceRow = (svc: Scope['services'][number]) => {
    const key = serviceKey(svc.kind);
    const on = selected.includes(key);
    const copy = serviceCopy(svc.kind, locale);
    const rate = serviceRate(svc.kind);
    return (
      <li class={`inv-row svc ${on ? '' : 'off'}`}>
        <button type="button" role="switch" class="switch" aria-checked={on} aria-label={i.include(copy.label)} onClick={() => p.onToggle(key, !on)} />
        <span class="inv-text">
          <span class="inv-name">
            {copy.label}
            {rate && rate.max_qty > 1 && <span class="inv-qty"> · {qtyText(locale, { n: Math.min(svc.qty, rate.max_qty), noun: rate.noun })}</span>}
          </span>
          <span class="inv-does">{copy.detail}</span>
          {svc.reason && <span class="inv-needs">{svc.reason}</span>}
        </span>
        <span class="inv-price">{discuss ? '' : formatPrice(hoursPrice(serviceHours(svc), region), region)}</span>
      </li>
    );
  };

  return (
    <div class="inv">
      <div class="inv-head">
        <h3>{scope.title}</h3>
        <span>{i.title}</span>
      </div>
      {scope.summary && <p class="inv-sum">{scope.summary}</p>}
      {p.note && (
        <p class="inv-note" role="status">
          {p.note}
        </p>
      )}
      <ul class="inv-list">
        <li class="inv-row base">
          <span class="inv-lock" title={i.always} aria-label={i.always}>
            🔒
          </span>
          <span class="inv-text">
            <span class="inv-name">{foundationCopy(locale).label}</span>
            <span class="inv-does">{foundationCopy(locale).detail}</span>
            <span class="inv-needs">{i.always}</span>
          </span>
          <span class="inv-price">{discuss ? '' : formatPrice(q.lines[0].amount, region)}</span>
        </li>
        <li class="inv-group">{i.features}</li>
        {core.map(row)}
        {extra.length > 0 && <li class="inv-group">{i.optional}</li>}
        {extra.map(row)}
        {scope.services.length > 0 && (
          <li class="inv-group">
            {i.services}
            <span class="inv-group-note">{i.servicesNote}</span>
          </li>
        )}
        {scope.services.map(serviceRow)}
      </ul>

      <div class="inv-tot" aria-live="polite">
        {!discuss && q.savings > 0 && (
          <>
            <div class="r">
              <span>{i.subtotal}</span>
              <span>{formatPrice(q.subtotal, region)}</span>
            </div>
            {q.discounts
              .filter((d) => d.amount > 0)
              .map((d) => (
                <div class="r off">
                  <span>
                    {d.label} ({d.percent}%)
                  </span>
                  <span>−{formatPrice(d.amount, region)}</span>
                </div>
              ))}
          </>
        )}
        <div class="big">
          <span>{i.total}</span>
          {discuss ? <b class="discuss">{i.discussTotal}</b> : <b>{formatPrice(total, region)}</b>}
        </div>
        {discuss ? (
          <p class="inv-note">{q.reasons.blocking.length ? i.discussBlocked(q.reasons.blocking.join(', ').toLowerCase()) : i.discussNote}</p>
        ) : (
          <span class="meta">
            {i.days(q.workdays[0], q.workdays[1])} · {i.valid(q.validDays)}
          </span>
        )}
      </div>

      {!discuss && <PromoBox {...p} />}

      {scope.outOfScope.length > 0 && (
        <div class="inv-box">
          <b>{i.outTitle}</b>
          <ul>
            {scope.outOfScope.map((o) => (
              <li>
                {o.need}
                {o.alternative && (
                  <>
                    <br />
                    {i.instead} {o.alternative}
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div class="inv-box">
        <b>{i.notIncluded}</b>
        <ul>
          <Hosting t={t} region={region} />
          {external.length > 0 && <li>{i.externalFee(external.join(', '))}</li>}
        </ul>
        {scope.assumptions.length > 0 && (
          <>
            <b>{i.notes}</b>
            <ul>
              {scope.assumptions.map((a) => (
                <li>{a}</li>
              ))}
            </ul>
          </>
        )}
        <span>{i.payment(pricing.payment_terms.down_payment_percent, pricing.payment_terms.final_payment_percent)}</span>
      </div>

      <div class="inv-actions">
        <button type="button" class="btn btn-primary" onClick={p.onOrder}>
          {i.cta} →
        </button>
        <div class="row">
          <button type="button" class="link" onClick={p.onPreview}>
            {p.previewOpen ? i.hidePreview : i.preview}
          </button>
          <button type="button" class="link" onClick={p.onEdit}>
            {i.editAnswers}
          </button>
        </div>
      </div>
    </div>
  );
}

interface CatalogProps extends Common {
  title: string;
  q: Quote;
  backHref: string;
}

/** A concept page hand-off: the catalog quote, read-only here; features are changed on the concept page. */
export function CatalogInvoice(p: CatalogProps) {
  const { t, locale, region, q } = p;
  const i = t.invoice;
  const r = consultStrings[locale].result;
  const discuss = q.status === 'discuss';
  return (
    <div class="inv">
      <div class="inv-head">
        <h3>{p.title}</h3>
        <span>{i.title}</span>
      </div>
      <ul class="inv-list">
        {q.lines.map((l) => (
          <li class="inv-row">
            <span class="inv-lock" aria-hidden="true">
              {l.kind === 'feature' ? '✓' : '·'}
            </span>
            <span class="inv-text">
              <span class="inv-name">
                {l.label}
                {l.quantity > 1 ? ` × ${l.quantity}` : ''}
              </span>
              {l.detail && <span class="inv-does">{l.detail}</span>}
            </span>
            <span class="inv-price">
              {discuss ? '' : l.included ? r.included : l.amount === 0 ? r.free : `${l.amount < 0 ? '−' : ''}${formatPrice(Math.abs(l.amount), region)}`}
            </span>
          </li>
        ))}
      </ul>
      <div class="inv-tot">
        {q.discounts
          .filter((d) => d.amount > 0)
          .map((d) => (
            <div class="r off">
              <span>
                {d.label} ({d.percent}%)
              </span>
              <span>−{formatPrice(d.amount, region)}</span>
            </div>
          ))}
        <div class="big">
          <span>{i.total}</span>
          {discuss ? <b class="discuss">{i.discussTotal}</b> : <b>{quotePriceText(q)}</b>}
        </div>
        {discuss ? <p class="inv-note">{i.discussNote}</p> : <span class="meta">{i.days(q.workdays[0], q.workdays[1])} · {i.valid(q.validDays)}</span>}
        {q.status === 'range' && <p class="inv-note">{r.rangeNote}</p>}
      </div>
      {!discuss && <PromoBox {...p} />}
      <div class="inv-box">
        <b>{i.notIncluded}</b>
        <ul>
          <Hosting t={t} region={region} />
        </ul>
        <span>{i.payment(pricing.payment_terms.down_payment_percent, pricing.payment_terms.final_payment_percent)}</span>
      </div>
      <div class="inv-actions">
        <button type="button" class="btn btn-primary" onClick={p.onOrder}>
          {i.cta} →
        </button>
        <div class="row">
          <button type="button" class="link" onClick={p.onPreview}>
            {p.previewOpen ? i.hidePreview : i.preview}
          </button>
          <a class="link" href={p.backHref}>
            {t.concept.change}
          </a>
        </div>
      </div>
    </div>
  );
}
