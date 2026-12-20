import { useState } from 'preact/hooks';
import { advisor } from '../../i18n/advisor';
import { consultStrings } from '../../i18n/consult';
import { MULTIPLIER_COPY, SERVICE_COPY } from '../../i18n/catalog';
import { formatPrice, quote, quotePriceText, type Quote } from '../../lib/pricing';
import { simplePlan } from '../../lib/advisor';
import type { Choices, Locale, Plan } from '../../lib/schemas';

interface Props {
  plan: Plan;
  choices: Choices;
  q: Quote;
  locale: Locale;
  suggested: boolean;
  onPreview: () => void;
  onBack: () => void;
  onAdvanced: () => void;
  onReplace: (p: Plan) => void;
}

export function OfferStep({ plan, choices, q, locale, suggested, onPreview, onBack, onAdvanced, onReplace }: Props) {
  const c = advisor(locale),
    t = consultStrings[locale];
  const [compare, setCompare] = useState(false);
  const id = plan.starter?.id;
  const cheaper =
    id === 'manual' ? 'wa' : id === 'wa' ? 'profile' : !id && plan.serviceId === 'booking_reservation' ? 'manual' : !id ? 'profile' : null;
  const alt = cheaper && q.status !== 'discuss' ? simplePlan(cheaper, 0, locale, choices.region) : null;
  const other = alt && quote(alt, { ...choices, design: 'template', content: 'ready', timeline: 'normal' }, locale);
  return (
    <div class="cs-body guide offer-step">
      <div class="offer-head">
        <div>
          <span class="guide-kicker">{id ? c.standard : c.offer}</span>
          <h2>{id ? c[id] : plan.projectName || SERVICE_COPY[plan.serviceId][locale].name}</h2>
        </div>
        <div class="offer-total">
          <span>{q.status === 'fixed' ? t.result.priceTitle : q.status === 'range' ? t.result.rangeTitle : ''}</span>
          <strong>{quotePriceText(q) || t.plan.discuss}</strong>
        </div>
      </div>
      {suggested && <p class="notice">{c.suggested}</p>}
      {q.status === 'discuss' ? (
        <p class="notice">{q.risk.blocking.length ? t.result.discussBlocked(q.risk.blocking.join(', ')) : c.needsReview}</p>
      ) : (
        <div class="guide-meta">
          {t.result.workdays(...q.workdays)} · {q.status === 'fixed' ? t.result.valid(q.validDays) : t.result.rangeNote}
        </div>
      )}
      {!id && plan.summary !== plan.projectName && <p>{plan.summary}</p>}
      <ul class="capabilities">
        {plan.flows.slice(0, 5).map((f) => (
          <li>{f.does}</li>
        ))}
      </ul>
      {plan.flows.length > 5 && (
        <details class="guide-detail">
          <summary>{t.plan.features}</summary>
          <ul class="capabilities">
            {plan.flows.slice(5).map((f) => (
              <li>{f.does}</li>
            ))}
          </ul>
        </details>
      )}
      {plan.customRequests.map((r) => (
        <p class="notice">
          {r.name} · {r.description}
        </p>
      ))}
      <div class="limits">
        {plan.assumptions.map((line) => (
          <p>{line}</p>
        ))}
        {!plan.assumptions.includes(c.outside) && <p>{c.outside}</p>}
        {!id && q.status !== 'discuss' && (
          <p>
            {MULTIPLIER_COPY.content_readiness.options[choices.content][locale].label} ·{' '}
            {MULTIPLIER_COPY.timeline.options[choices.timeline][locale].label}
          </p>
        )}
      </div>
      {q.status !== 'discuss' && (
        <details class="guide-detail">
          <summary>{t.result.breakdown}</summary>
          {q.lines.map((line) => (
            <div>
              <span>
                {line.label}
                {line.quantity > 1 ? ' × ' + line.quantity : ''} {line.detail}
              </span>
              <b>{line.included ? t.result.included : formatPrice(line.amount, q.region)}</b>
            </div>
          ))}
          {q.discounts.map((d) => (
            <div>
              <span>{d.label}</span>
              <b>−{formatPrice(d.amount, q.region)}</b>
            </div>
          ))}
        </details>
      )}
      {compare && alt && other && (
        <div class="alternative">
          <b>
            {alt.summary} · {quotePriceText(other)}
          </b>
          {alt.flows.map((f) => (
            <p>{f.does}</p>
          ))}
          {alt.assumptions.map((a) => (
            <p>{a}</p>
          ))}
          <p>
            {c.saved} {formatPrice(q.total - other.total, q.region)}
          </p>
          <button type="button" class="btn btn-ghost" onClick={() => onReplace(alt)}>
            {c.instead}
          </button>
        </div>
      )}
      <div class="guide-actions">
        <button type="button" class="btn btn-primary" onClick={onPreview}>
          {c.preview} →
        </button>
        <button type="button" class="link" onClick={onBack}>
          {c.change}
        </button>
        {other && other.total < q.total && (
          <button class="link" type="button" aria-expanded={compare} onClick={() => setCompare(!compare)}>
            {c.less}
          </button>
        )}
        {!id && (
          <button type="button" class="link" onClick={onAdvanced}>
            {c.edit}
          </button>
        )}
      </div>
    </div>
  );
}
