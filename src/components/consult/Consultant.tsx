import { advisor } from '../../i18n/advisor';
import { offlineAnalysis, question, resolvePlan, type Analysis, type Decision } from '../../lib/advisor';
import { OfferStep } from './OfferStep';
import { validStarter } from '../../lib/starter';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import pricing from '../../../data/pricing.json';
import { consultStrings } from '../../i18n/consult';
import { renderMockup } from '../../lib/mockup/render';
import { MULTIPLIER_COPY, NOT_INCLUDED_COPY, RECURRING_COPY } from '../../i18n/catalog';
import { conceptPath, type ConceptKey } from '../../i18n/routes';
import { TEMPLATE_COPY } from '../../i18n/templates';
import {
  PRICING,
  quote as computeQuote,
  defaultChoices,
  formatPrice,
  formatShort,
  getTemplate,
  quotePriceText,
  type Promo,
} from '../../lib/pricing';
import { planKey } from '../../lib/samples/plan';
import { PlanSchema, type Choices, type Locale, type Mockup, type Plan, type ThemeId } from '../../lib/schemas';
import { LivePrice, PlanStep, livePrice } from './PlanStep';
import { StylePicker } from './StylePicker';
import { PromoField } from './PromoField';
import { Segmented } from './Segmented';
import { OrderStep, type ContactForm } from './OrderStep';
import { MockupFrame } from './MockupFrame';
import { useMarket } from '../useMarket';
import { Loading } from './Loading';
import './consult.css';
import './advisor.css';

type Turn = { prompt: string; answer: string; before: Analysis; suggested: boolean };
type Step = 'offer' | 'describe' | 'plan' | 'theme' | 'result' | 'order' | 'done';
interface State {
  step: Step;
  analysis: Analysis | null;
  turns: Turn[];
  suggested: boolean;
  guided: boolean;
  description: string;
  reference: string;
  plan: Plan | null;
  revision: string;
  revisionUsed: boolean;
  reviseNote: string;
  answers: Record<number, number>;
  choices: Choices;
  promo: Promo | null;
  theme: ThemeId;
  mockup: Mockup | null;
  mockupKey: string;
  contact: ContactForm;
  quoteId: string;
}

interface Props {
  locale: Locale;
  whatsapp: string;
  privacyHref: string;
  turnstileSiteKey: string;
}

const STORE = 'skyland-consult-v2';
const load = (): Partial<State> | null => {
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<State>;
    if (saved.step === 'done') return null;
    if (saved.guided && (!Array.isArray(saved.turns) || saved.turns.length > 3)) return null;
    // A plan saved by an older version may miss newer fields (page areas, flows): run it through the schema
    // so defaults are filled in, and drop it if it no longer fits rather than crash the consultant.
    if (saved.plan) {
      const parsed = PlanSchema.safeParse(saved.plan);
      if (parsed.success) saved.plan = parsed.data;
      else return { ...saved, plan: null, mockup: null, step: 'describe' };
    }
    return saved;
  } catch {
    return null;
  }
};
const save = (s: State) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
};

async function post<T>(url: string, body: unknown, t: typeof consultStrings.en): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error(t.errors.network);
  }
  const data = await res.json().catch(() => ({}));
  // The API answers with a short code, never prose, so the visitor reads the reason in their own language.
  if (!res.ok) {
    const code = (data as { error?: string }).error ?? '';
    throw new Error(t.errors.codes[code] ?? t.errors.generic);
  }
  return data as T;
}

export default function Consultant({ locale, whatsapp, privacyHref, turnstileSiteKey }: Props) {
  const t = consultStrings[locale];
  const c = advisor(locale);
  const [reply, setReply] = useState('');
  const initial: State = {
    step: 'describe',
    analysis: null,
    turns: [],
    suggested: false,
    guided: true,
    description: '',
    reference: '',
    plan: null,
    revision: '',
    revisionUsed: false,
    reviseNote: '',
    answers: {},
    choices: defaultChoices(locale),
    promo: null,
    theme: 'minimal',
    mockup: null,
    mockupKey: '',
    contact: { name: '', email: '', whatsapp: '', company: '', notes: '', consent: false },
    quoteId: '',
  };
  const [s, setS] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState<keyof typeof t.loading | null>(null);
  const [error, setError] = useState('');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const topRef = useRef<HTMLDivElement>(null);
  const tsRef = useRef<HTMLDivElement>(null);

  const set = (patch: Partial<State>) => setS((prev) => ({ ...prev, ...patch }));
  /**
   * A plan bought from a template price list (`plan.template`) is scoped on its concept page, not in the
   * plan step: the AI plan editor works on catalog features the template list does not price. "Edit plan"
   * therefore goes back to the concept page.
   */
  const template = s.plan?.template;
  const templateHref = template ? conceptPath(template.id as ConceptKey, locale) : '';
  const go = (step: Step) => {
    if (step === 'plan' && templateHref) {
      location.href = templateHref;
      return;
    }
    set({ step });
    setError('');
    requestAnimationFrame(() => {
      const root = topRef.current;
      if (!root) return;
      root.focus({ preventScroll: true });
      if (step === 'describe' && !root.querySelector('.conversation')) window.scrollTo({ top: 0 });
      else root.scrollIntoView({ block: 'start' });
    });
  };

  useEffect(() => {
    const saved = load();
    if (saved) {
      setS((prev) => ({
        ...prev,
        ...saved,
        guided: saved.guided ?? !saved.plan,
        // The saved region is deliberately dropped. It used to win over detection, which made sense while
        // a currency picker existed; without one it only meant a stale market — a region captured on an
        // older visit, or carried in from a concept page — outranked where the visitor actually is, and
        // then travelled into the order email. `region` below is always the device's answer.
        choices: { ...prev.choices, ...saved.choices, region: prev.choices.region },
        // Consent is restored unticked whatever was stored. A box the system ticks on the visitor's
        // behalf is not consent, so the only thing that can tick it is the visitor, on this visit.
        contact: { ...prev.contact, ...saved.contact, consent: false },
        step: saved.step === 'done' ? 'describe' : (saved.step ?? 'describe'),
      }));
    }
    if (matchMedia('(max-width: 639px)').matches) setDevice('mobile');
    setHydrated(true);
  }, []);
  // One resolver for the whole app, shared with the concept page's panel. Kept in sync with `choices`
  // because the quote, the mockup and the order email all read the market from there.
  const market = useMarket(locale);
  useEffect(() => {
    setS((prev) => (prev.choices.region === market ? prev : { ...prev, choices: { ...prev.choices, region: market } }));
  }, [market]);

  useEffect(() => {
    if (hydrated) save(s);
  }, [s, hydrated]);

  useEffect(() => {
    if (!hydrated || !s.plan?.starter) return;
    if (!validStarter(s.plan, { ...s.choices, region: market }, locale, PRICING)) {
      set({ ...initial, description: s.description, choices: { ...initial.choices, region: market } });
      setError(c.stale);
    }
  }, [hydrated, market, locale, s.plan]);

  // Optional Cloudflare Turnstile on the first AI call
  useEffect(() => {
    if (!turnstileSiteKey || busy || s.step !== 'describe' || !tsRef.current) return;
    setTurnstileToken('');
    const w = window as unknown as { turnstile?: { render: (el: HTMLElement, o: object) => void } };
    const render = () => {
      if (tsRef.current)
        w.turnstile?.render(tsRef.current, {
          sitekey: turnstileSiteKey,
          callback: setTurnstileToken,
          'expired-callback': () => setTurnstileToken(''),
        });
    };
    if (w.turnstile) return render();
    const sc = document.createElement('script');
    sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    sc.async = true;
    sc.onload = render;
    document.head.appendChild(sc);
    return () => {
      sc.onload = null;
    };
  }, [turnstileSiteKey, s.step, busy]);

  const q = useMemo(() => (s.plan ? computeQuote(s.plan, s.choices, locale, undefined, s.promo) : null), [s.plan, s.choices, locale, s.promo]);

  // The browser only learns the percentage; the code itself never ships in the bundle.
  const applyPromo = async (code: string): Promise<boolean> => {
    try {
      const res = await post<{ ok: boolean; code?: string; percent?: number }>('/api/promo', { code }, t);
      if (!res.ok || !res.code || !res.percent) return false;
      set({ contact: { ...s.contact, consent: false }, promo: { code: res.code, percent: res.percent } });
      return true;
    } catch {
      return false;
    }
  };
  const choose = (patch: Partial<Choices>) => set({ contact: { ...s.contact, consent: false }, choices: { ...s.choices, ...patch } });
  const multi = (key: keyof typeof MULTIPLIER_COPY) =>
    Object.entries(MULTIPLIER_COPY[key].options).map(([id, o]) => ({ id, label: o[locale].label }));
  const mockHtml = useMemo(
    () => (s.mockup ? renderMockup(s.mockup, s.theme, { locale, watermark: t.result.draftRibbon }) : ''),
    [s.mockup, s.theme, locale, t],
  );

  const run = async (kind: keyof typeof t.loading, fn: () => Promise<void>) => {
    setBusy(kind);
    setError('');
    try {
      await fn();
    } catch (e) {
      if (e instanceof Error && e.message === t.errors.codes.quote_changed) editBrief();
      setError(e instanceof Error ? e.message : t.errors.generic);
    } finally {
      setBusy(null);
    }
  };

  const prompt = s.analysis ? question(s.analysis.needs, locale) : null;
  const fullBrief = (turns: Turn[]) => [s.description, ...turns.map((t) => t.answer)].join('\n');
  const clearQuote = {
    plan: null,
    mockup: null,
    mockupKey: '',
    promo: null,
    quoteId: '',
    revisionUsed: false,
    revision: '',
    reviseNote: '',
    answers: {},
    contact: { ...s.contact, consent: false },
  };
  const advance = (analysis: Analysis, turns: Turn[]) => {
    setReply('');
    const suggested = turns.some((t) => t.suggested) || !!analysis.fallback;
    const patch = { ...clearQuote, analysis, turns, suggested, guided: true };
    if (question(analysis.needs, locale) && turns.length < 3) {
      set(patch);
      go('describe');
      return;
    }
    // Never promise an unresolved request even when the question budget is exhausted.
    const n = analysis.needs;
    const plan = resolvePlan(analysis, fullBrief(turns), locale, market);
    set({
      ...patch,
      plan,
      theme: n.theme ?? plan.styles[0] ?? (n.intent === 'profile' ? 'corporate' : 'elegant'),
      choices: { region: market, content: n.content, design: n.design, timeline: n.timeline, promoCode: '' },
    });
    go('offer');
  };
  const respond = (choice: Decision, suggested = false) => {
    if (!prompt || !s.analysis) return;
    const turn = { prompt: prompt.title, answer: suggested ? c.notSure : choice.label, before: s.analysis, suggested };
    advance({ ...s.analysis, needs: { ...s.analysis.needs, ...choice.patch } }, [...s.turns, turn]);
  };
  const editBrief = () => {
    setReply('');
    set({ ...clearQuote, analysis: null, turns: [], suggested: false, guided: true });
    go('describe');
  };
  const undo = () => {
    const last = s.turns.at(-1);
    if (!last) return editBrief();
    setReply('');
    set({ ...clearQuote, analysis: last.before, turns: s.turns.slice(0, -1) });
    go('describe');
  };
  const generatePlan = () =>
    run('plan', async () => {
      const turns =
        prompt && s.analysis ? [...s.turns, { prompt: prompt.title, answer: reply.trim(), before: s.analysis, suggested: false }] : [];
      const description = s.description;
      let analysis: Analysis;
      try {
        analysis = await post<Analysis>(
          '/api/plan',
          {
            mode: 'consult',
            locale,
            description,
            answers: turns.map(({ prompt, answer }) => ({ prompt, answer })),
            reference: s.reference,
            website: honeypot,
            turnstileToken: turnstileToken || undefined,
          },
          t,
        );
      } catch (err) {
        if (
          !(err instanceof Error) ||
          ![t.errors.codes.ai_busy, t.errors.codes.ai_truncated, t.errors.codes.ai_unconfigured, t.errors.network].includes(err.message)
        )
          throw err;
        analysis = { ...offlineAnalysis(fullBrief(turns), locale), fallback: true };
      }
      advance(analysis, turns);
    });

  const revisePlan = () =>
    run('revise', async () => {
      const { plan, note } = await post<{ plan: Plan; note: string }>(
        '/api/plan',
        { mode: 'revise', locale, description: s.description, plan: s.plan, instruction: s.revision, website: honeypot },
        t,
      );
      set({ plan, revisionUsed: true, reviseNote: note, mockup: null, contact: { ...s.contact, consent: false } });
    });

  const generateMockup = () => {
    const key = planKey(s.plan);
    if (s.mockup && s.mockupKey === key) return go('result');
    run('mockup', async () => {
      const { mockup } = await post<{ mockup: Mockup }>('/api/mockup', { locale, plan: s.plan, description: s.description }, t);
      set({ mockup, mockupKey: key });
      go('result');
    });
  };

  const submitOrder = () =>
    run('order', async () => {
      const res = await post<{ quoteId: string }>(
        '/api/order',
        {
          locale,
          choices: { ...s.choices, promoCode: s.promo?.code ?? '' },
          description: s.description,
          revision: s.revisionUsed ? s.revision : '',
          answers: s.turns.map(({ prompt, answer }) => ({ prompt, answer })),
          reviewed: q && { total: q.total, totalHigh: q.totalHigh, status: q.status, currency: q.currency },
          plan: s.plan,
          theme: s.theme,
          mockup: s.mockup,
          contact: s.contact,
          website: honeypot,
        },
        t,
      );
      set({ quoteId: res.quoteId });
      go('done');
    });

  const restart = () => {
    if (!confirm(t.restartConfirm)) return;
    setS({ ...initial, choices: { ...initial.choices, region: market } });
    setReply('');
    setError('');
  };

  const stepIndex = { offer: 1, describe: 0, plan: 1, theme: 2, result: 3, order: 3, done: 3 }[s.step];
  const canVisit = (i: number) => i < stepIndex || (i === 1 && !!s.plan) || (i === 2 && !!s.plan) || (i === 3 && !!s.mockup);
  const stepTargets: Step[] = ['describe', 'plan', 'theme', 'result'];

  return (
    <div class={`cs ${['describe', 'offer', 'order', 'done'].includes(s.step) ? 'compact-guide' : ''}`} ref={topRef} tabIndex={-1}>
      {s.guided ? (
        <ol class="guide-steps" aria-label={c.chat}>
          {[c.chat, c.offer, c.preview].map((label, i) => {
            const current = s.step === 'describe' ? 0 : ['offer', 'plan', 'theme'].includes(s.step) ? 1 : 2;
            return (
              <li aria-current={i === current ? 'step' : undefined} class={i <= current ? 'active' : ''}>
                <span>{i < current ? '✓' : i + 1}</span>
                {label}
              </li>
            );
          })}
        </ol>
      ) : (
        <ol class="cs-progress" aria-label="Progress">
          {t.steps.map((label, i) => (
            <li class={i === stepIndex ? 'on' : i < stepIndex ? 'done' : ''}>
              <button
                type="button"
                disabled={!canVisit(i) || !!busy || s.step === 'done'}
                onClick={() => go(stepTargets[i])}
                aria-current={i === stepIndex ? 'step' : undefined}
              >
                <span class="dot">{i < stepIndex ? '✓' : i + 1}</span>
                <span class="lbl">{label}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <div class="cs-card">
        <input
          class="hp"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          name="website"
          value={honeypot}
          onInput={(e) => setHoneypot((e.target as HTMLInputElement).value)}
        />

        {busy && <Loading messages={t.loading[busy]} />}

        {!busy && s.step === 'describe' && (
          <form
            class="cs-body guide"
            onSubmit={(e) => {
              e.preventDefault();
              if ((prompt ? reply : s.description).trim() && (!turnstileSiteKey || turnstileToken)) generatePlan();
            }}
          >
            {prompt ? (
              <>
                <div class="conversation">
                  <p class="said">{s.description}</p>
                  {s.turns.map((turn) => (
                    <>
                      <p>{turn.prompt}</p>
                      <p class="said">{turn.answer}</p>
                    </>
                  ))}
                </div>
                {s.analysis?.fallback && <p class="notice">{c.fallback}</p>}
                <h2 aria-live="polite">{prompt.title}</h2>
                <div class="guide-options">
                  {prompt.options.map((o) => (
                    <button type="button" onClick={() => respond(o)}>
                      {o.label}
                      <span aria-hidden="true">→</span>
                    </button>
                  ))}
                  <button type="button" class="unsure" onClick={() => respond(prompt.options[prompt.suggested], true)}>
                    {c.notSure}
                    <span aria-hidden="true">✦</span>
                  </button>
                </div>
                <div class="reply">
                  <input
                    type="text"
                    aria-label={c.reply}
                    placeholder={c.reply}
                    maxLength={300}
                    value={reply}
                    onInput={(e) => setReply(e.currentTarget.value)}
                  />
                  <button class="btn btn-primary" disabled={!reply.trim() || (!!turnstileSiteKey && !turnstileToken)}>
                    {c.send}
                  </button>
                </div>
                <button type="button" class="link" onClick={undo}>
                  ← {c.changeAnswer}
                </button>
              </>
            ) : (
              <>
                <label class="guide-label" for="cs-desc">
                  <span aria-hidden="true">✦</span>
                  {c.label}
                </label>
                <div class="composer">
                  <textarea
                    id="cs-desc"
                    rows={3}
                    maxLength={1500}
                    placeholder={c.placeholder}
                    value={s.description}
                    onInput={(e) => set({ description: e.currentTarget.value })}
                  />
                  <div class="composer-end">
                    <span>{s.description.length}/1500</span>
                    <button class="btn btn-primary" type="submit" disabled={!s.description.trim() || (!!turnstileSiteKey && !turnstileToken)}>
                      {c.go} <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
                <div class="examples">
                  <span>{c.examples}</span>
                  {[c.sample1, c.sample2, c.sample3].map((sample) => (
                    <button
                      class="chip"
                      type="button"
                      onClick={() => {
                        set({ description: sample });
                        document.getElementById('cs-desc')?.focus();
                      }}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
                <details class="guide-detail">
                  <summary>{t.describe.reference}</summary>
                  <input
                    type="text"
                    aria-label={t.describe.reference}
                    maxLength={200}
                    placeholder={t.describe.referencePh}
                    value={s.reference}
                    onInput={(e) => set({ reference: e.currentTarget.value })}
                  />
                </details>
                <p class="fine">{t.describe.privacy}</p>
              </>
            )}
            {turnstileSiteKey && <div ref={tsRef} class="ts" />}
            {error && (
              <p class="err" role="alert">
                {error}
              </p>
            )}
          </form>
        )}

        {!busy && s.step === 'offer' && s.plan && q && (
          <>
            {s.analysis?.fallback && <p class="notice">{c.fallback}</p>}
            <OfferStep
              key={s.plan.starter?.id || 'regular'}
              plan={s.plan}
              locale={locale}
              q={q}
              choices={s.choices}
              suggested={s.suggested}
              onBack={s.turns.length ? undo : editBrief}
              onAdvanced={() => go('plan')}
              onPreview={generateMockup}
              onReplace={(plan) =>
                set({
                  ...clearQuote,
                  plan,
                  suggested: true,
                  choices: { region: market, design: 'template', timeline: 'normal', content: 'ready', promoCode: '' },
                })
              }
            />
            {error && (
              <p class="err" role="alert">
                {error}
              </p>
            )}
          </>
        )}

        {!busy && s.step === 'plan' && s.plan && q && (
          <PlanStep
            t={t}
            locale={locale}
            plan={s.plan}
            q={q}
            onChange={(plan) => set({ plan, mockup: null, contact: { ...s.contact, consent: false } })}
            answers={s.answers}
            onAnswer={(answers) => set({ answers })}
            reviseNote={s.reviseNote}
            revision={s.revision}
            onRevision={(revision) => set({ revision })}
            revisionUsed={s.revisionUsed}
            onRevise={revisePlan}
            error={error}
            onBack={editBrief}
            onNext={() => go('theme')}
          />
        )}

        {!busy && s.step === 'theme' && (
          <div class="cs-body">
            <div class="cs-head">
              <h2>{t.theme.title}</h2>
              <p>{t.theme.hint}</p>
            </div>
            <StylePicker
              t={t}
              locale={locale}
              plan={s.plan}
              value={s.theme}
              onChange={(theme) => set({ theme, contact: { ...s.contact, consent: false } })}
            />
            {/* A template's design is the template; the design multiplier does not apply to its price list. */}
            {!template && (
              <div class="design">
                <h3>{MULTIPLIER_COPY.design_level.question[locale]}</h3>
                <div class="levels" role="radiogroup" aria-label={MULTIPLIER_COPY.design_level.question[locale]}>
                  {pricing.multipliers.design_level.map((m) => {
                    const c = MULTIPLIER_COPY.design_level.options[m.id][locale];
                    return (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={s.choices.design === m.id}
                        class={`level ${s.choices.design === m.id ? 'sel' : ''}`}
                        onClick={() => choose({ design: m.id })}
                      >
                        <b>{c.label}</b>
                        <span>{c.hint}</span>
                        <em>{m.value === 1 ? t.plan.inPackage : `+${Math.round((m.value - 1) * 100)}%`}</em>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {!template && (
              <fieldset class="quick">
                <legend>{c.edit}</legend>
                <Segmented
                  label={MULTIPLIER_COPY.content_readiness.question[locale]}
                  value={s.choices.content}
                  options={multi('content_readiness')}
                  onChange={(content) => choose({ content })}
                />
                <Segmented
                  label={MULTIPLIER_COPY.timeline.question[locale]}
                  value={s.choices.timeline}
                  options={multi('timeline')}
                  onChange={(timeline) => choose({ timeline })}
                />
              </fieldset>
            )}
            {error && (
              <p class="err" role="alert">
                {error}
              </p>
            )}
            <div class="cs-actions sticky">
              <button type="button" class="btn btn-ghost" onClick={() => go('plan')}>
                ← {t.theme.back}
              </button>
              <div class="next-wrap">
                {q && <LivePrice {...livePrice(q, t)} />}
                <button type="button" class="btn btn-primary" onClick={generateMockup}>
                  {t.theme.next} →
                </button>
              </div>
            </div>
          </div>
        )}

        {!busy && s.step === 'result' && s.mockup && q && (
          <div class="cs-body result">
            <div class="res-grid">
              <div class="res-mock">
                <div class="res-top">
                  <div class="res-title">
                    <h2>{t.result.title}</h2>
                    <span class="draft-badge">⚡ {t.result.draftBadge}</span>
                  </div>
                  <div class="seg device-seg" role="group">
                    <button type="button" aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>
                      <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
                        <rect x="2" y="3" width="16" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" />
                        <path d="M7 17h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                      </svg>
                      {t.result.desktop}
                    </button>
                    <button type="button" aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')}>
                      <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
                        <rect x="5.5" y="2" width="9" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.6" />
                        <path d="M9 15h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                      </svg>
                      {t.result.mobile}
                    </button>
                  </div>
                </div>
                <div class="try-styles">
                  <span class="k">{t.result.tryStyles}</span>
                  <StylePicker
                    t={t}
                    locale={locale}
                    plan={s.plan}
                    value={s.theme}
                    onChange={(theme) => set({ theme, contact: { ...s.contact, consent: false } })}
                    compact
                  />
                </div>
                <MockupFrame html={mockHtml} device={device} title={s.mockup.brandName} exploreLabel={t.result.explore} />
                <p class="fine">{t.result.concept}</p>
                <details class="draft-more">
                  <summary>{t.result.notYet}</summary>
                  <ul>
                    {t.result.notYetItems.map((i) => (
                      <li>{i}</li>
                    ))}
                  </ul>
                  <p class="fine">{t.result.notYetNote}</p>
                </details>
              </div>

              <aside class="price-card">
                <div class="pc-head">
                  <span>{q.status === 'fixed' ? t.result.priceTitle : q.status === 'range' ? t.result.rangeTitle : t.result.discussTitle}</span>
                </div>
                {q.status === 'discuss' ? (
                  <p class="warn">
                    {q.risk.blocking.length > 0 ? t.result.discussBlocked(q.risk.blocking.join(', ').toLowerCase()) : c.needsReview}
                  </p>
                ) : (
                  <>
                    {q.savings > 0 && (
                      <div class="saves">
                        <div class="save-row">
                          <span>{t.result.normalPrice}</span>
                          <s>
                            {q.status === 'range'
                              ? `${formatPrice(q.price, q.region)} – ${formatPrice(q.priceHigh, q.region)}`
                              : formatPrice(q.price, q.region)}
                          </s>
                        </div>
                        {q.discounts
                          .filter((d) => d.amount > 0)
                          .map((d) => (
                            <div class="save-row off">
                              <span>
                                ✓ {d.label} ({d.percent}%)
                              </span>
                              <b>−{formatPrice(d.amount, q.region)}</b>
                            </div>
                          ))}
                      </div>
                    )}
                    <b class={`total ${q.status}`}>{quotePriceText(q)}</b>
                    {q.savings > 0 && <span class="saved">{t.result.youSave(formatPrice(q.savings, q.region), q.savingsPercent)}</span>}
                    {q.status === 'range' ? (
                      <p class="warn">{t.result.rangeNote}</p>
                    ) : (
                      <span class="final">
                        {t.result.final} · {t.result.valid(q.validDays)}
                      </span>
                    )}
                    {!PRICING.discount_policy.no_discount_markets.includes(q.region) && (
                      <PromoField
                        t={t}
                        promo={s.promo}
                        onApply={applyPromo}
                        onRemove={() => set({ promo: null, contact: { ...s.contact, consent: false } })}
                      />
                    )}
                  </>
                )}
                {s.plan?.starter && (
                  <div class="incl">
                    <b>{s.plan.summary}</b>
                    <ul>
                      {s.plan.flows.map((f) => (
                        <li>{f.does}</li>
                      ))}
                      {s.plan.assumptions.slice(0, 2).map((a) => (
                        <li>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <ul class="facts">
                  <li>
                    <span>{t.result.timeline}</span>
                    <b>{t.result.workdays(q.workdays[0], q.workdays[1])}</b>
                  </li>
                </ul>
                {q.status !== 'discuss' && (
                  <details class="bd">
                    <summary>{t.result.breakdown}</summary>
                    <table>
                      <tbody>
                        {q.lines.map((l) => (
                          <tr class={l.kind}>
                            <td>
                              {l.label}
                              {l.quantity > 1 ? ` × ${l.quantity}` : ''}
                              {l.detail && <small>{l.detail}</small>}
                            </td>
                            <td>
                              {l.included ? (
                                <span class="inc">{t.result.included}</span>
                              ) : l.amount === 0 ? (
                                <span class="inc">{t.result.free}</span>
                              ) : (
                                `${l.amount < 0 ? '−' : ''}${formatPrice(Math.abs(l.amount), q.region)}`
                              )}
                            </td>
                          </tr>
                        ))}
                        {q.discounts.some((d) => d.amount > 0) && (
                          <tr class="sub">
                            <td>{t.result.price}</td>
                            <td>{formatPrice(q.price, q.region)}</td>
                          </tr>
                        )}
                        {q.discounts
                          .filter((d) => d.amount > 0)
                          .map((d) => (
                            <tr class="disc">
                              <td>
                                {d.label} ({d.percent}%)
                              </td>
                              <td>−{formatPrice(d.amount, q.region)}</td>
                            </tr>
                          ))}
                        <tr class="tot">
                          <td>{t.result.total}</td>
                          <td>{formatPrice(q.total, q.region)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </details>
                )}
                <p class="fine pay">
                  {pricing.payment_terms.down_payment_percent === 0
                    ? t.result.paymentNoDeposit
                    : t.result.payment(pricing.payment_terms.down_payment_percent, pricing.payment_terms.final_payment_percent)}
                </p>
                <div class="incl">
                  <b>{t.result.everyProject}</b>
                  <ul>
                    {t.result.everyItems.map((i) => (
                      <li>✓ {i}</li>
                    ))}
                  </ul>
                </div>
                <div class="incl muted">
                  <b>{t.result.notIncluded}</b>
                  <ul>
                    {pricing.not_included.map((r) => {
                      const c = NOT_INCLUDED_COPY[r.id][locale];
                      const [lo, hi] = r.estimate[q.region];
                      return (
                        <li>
                          {c.name} · <span>{t.result.estimate(`${formatShort(lo, q.region)}–${formatShort(hi, q.region)}`, c.billing)}</span>
                          <em>{c.note}</em>
                        </li>
                      );
                    })}
                    {template &&
                      getTemplate(template.id)
                        ?.client_paid.filter((p) => p.id !== 'hosting_domain' && (!p.requires || template.items.includes(p.requires)))
                        .map((p) => {
                          const c = TEMPLATE_COPY[template.id]?.clientPaid[p.id]?.[locale];
                          return (
                            c && (
                              <li>
                                {c.name}
                                <em>{c.note}</em>
                              </li>
                            )
                          );
                        })}
                  </ul>
                </div>
                {/* A template is paid once; the optional monthly care offer belongs to catalog projects. */}
                {!template && (
                  <div class="incl muted">
                    <b>{t.result.recurring}</b>
                    <ul>
                      {pricing.recurring.map((r) => (
                        <li>
                          {RECURRING_COPY[r.id][locale].name} ·{' '}
                          <span>
                            {formatPrice(r.price[q.region], q.region)}
                            {t.result.per(RECURRING_COPY[r.id][locale].billing)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div class="cs-actions sticky col">
                  <p class="fine from-draft">{t.result.fromDraft}</p>
                  <button type="button" class="btn btn-primary" onClick={() => go('order')}>
                    {q.status === 'discuss' ? t.result.discussOrder : t.result.order} →
                  </button>
                  <div class="row">
                    <button type="button" class="link" onClick={() => go(s.guided ? 'offer' : 'plan')}>
                      {t.result.editPlan}
                    </button>
                    {!s.plan?.starter && (
                      <button type="button" class="link" onClick={() => go('theme')}>
                        {t.result.changeTheme}
                      </button>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {!busy && s.step === 'order' && q && (
          <OrderStep
            t={t}
            contact={s.contact}
            onChange={(contact) => set({ contact })}
            privacyHref={privacyHref}
            error={error}
            onBack={() => go('result')}
            onSubmit={submitOrder}
            total={quotePriceText(q) || t.plan.discuss}
          />
        )}

        {!busy && s.step === 'done' && (
          <div class="cs-body done-step">
            <div class="big-check">✓</div>
            <h2>{t.done.title}</h2>
            <p>{t.done.text}</p>
            <p class="ref">
              {t.done.ref}: <b>{s.quoteId}</b>
            </p>
            <div class="cs-actions center">
              {whatsapp && (
                <a
                  class="btn btn-primary"
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(t.done.waText(s.quoteId))}`}
                  target="_blank"
                  rel="noopener"
                >
                  {t.done.wa}
                </a>
              )}
              <button type="button" class="btn btn-ghost" onClick={() => setS({ ...initial, choices: { ...initial.choices, region: market } })}>
                {t.done.again}
              </button>
            </div>
          </div>
        )}
      </div>

      {s.step !== 'describe' && s.step !== 'done' && !busy && (
        <button type="button" class="restart link" onClick={restart}>
          ↺ {t.restart}
        </button>
      )}
    </div>
  );
}
