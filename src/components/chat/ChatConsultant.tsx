import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { chatStrings } from '../../i18n/chat';
import { consultStrings } from '../../i18n/consult';
import { renderMockup } from '../../lib/mockup/render';
import { THEMES } from '../../lib/mockup/themes';
import { quote as catalogQuote, quotePriceText, formatPrice, type Promo } from '../../lib/pricing';
import { FollowupSchema, InterviewSchema, MockupSchema, PlanSchema, PrdSchema, PRD_FEEDBACK_MAX, ScopeSchema, THEME_IDS, type Choices, type Followup, type Interview, type InterviewQuestion, type Locale, type Mockup, type Plan, type Prd, type ThemeId } from '../../lib/schemas';
import { defaultSelection, resolveSelection, scopePriceText, scopeQuote, type Scope } from '../../lib/scope';
import { MockupFrame } from '../consult/MockupFrame';
import { useMarket } from '../useMarket';
import { ContactCard, type ContactForm } from './ContactCard';
import { DirectContact, type DirectContext, type DirectReason } from './DirectContact';
import { CatalogInvoice, ScopeInvoice } from './Invoice';
import { PrdCard } from './PrdCard';
import { QuestionCard } from './QuestionCard';
import { ThemeCards } from './ThemeCards';
import { CHAT_STORE } from './store';
import { markExhausted, nextStartAt, recordStart, startsLeft } from './quota';
import '../consult/consult.css';
import './chat.css';


type Answer = { option: number | null; text: string; auto?: boolean };
export interface CatalogSeed {
  name: string;
  back: string;
  description: string;
  plan: Plan;
  mockup: Mockup;
  theme: ThemeId;
  choices: Pick<Choices, 'design' | 'content' | 'timeline'>;
}
interface State {
  brief: string;
  interview: Interview | null;
  fallback: boolean;
  /** The one follow-up round, asked after the key questions; done once it came back or failed. */
  followup: Followup | null;
  followupDone: boolean;
  answers: Record<string, Answer>;
  editing: string | null;
  /** The visitor's notes for the breakdown: the PRD revision note once they approve ('' when none). */
  extra: string | null;
  /** The compact PRD shown after the questions; after a revision, the revised version. */
  prd: Prd | null;
  /** The first version, kept (dimmed) once a revision replaced it. */
  prdPrev: Prd | null;
  /** The one revision note; null until written. */
  prdFeedback: string | null;
  prdApproved: boolean;
  /** No PRD: it could not be made, or the conversation predates it. The breakdown comes from the answers. */
  prdSkipped: boolean;
  /** The composer is open for the revision note. */
  revising: boolean;
  theme: ThemeId | null;
  scope: Scope | null;
  sig: string;
  selected: string[];
  promo: Promo | null;
  mockup: Mockup | null;
  mockupFor: string;
  showMockup: boolean;
  ordering: boolean;
  contact: ContactForm;
  quoteId: string;
  catalog: CatalogSeed | null;
  /** The consultation token from the interview; every later AI step sends it (src/lib/quota.ts). */
  session: string;
  /** How often the follow-up round was asked; changing a key answer asks it again only once. */
  followupRuns: number;
  /** How often a first-version PRD was written (not revisions); answers lock after two. */
  prdRuns: number;
  /** The daily AI budget is used up: the conversation goes on without AI. */
  aiPaused: boolean;
  /** A hand-over to a person at the end of the conversation (a second "Start over", "change needs", a quota). */
  direct: DirectReason | null;
  /** The "still want changes?" hand-over under the revised PRD is open. */
  prdMore: boolean;
}

const DIRECT_REASONS: readonly DirectReason[] = ['revise', 'edit', 'restart', 'limit', 'expired', 'paused'];
/** A quota refusal from the server, as the hand-over it leads to. */
const quotaReason = (code: string): DirectReason | null =>
  code === 'consult_limit' ? 'limit' : code === 'session_expired' ? 'expired' : code === 'ai_paused' ? 'paused' : null;

interface Props {
  locale: Locale;
  whatsapp: string;
  email: string;
  /** Local test mode only (`npm run dev` with fixtures or a pinned market): no consultation limits. */
  unlimited?: boolean;
  privacyHref: string;
  turnstileSiteKey: string;
}

const emptyContact: ContactForm = { name: '', email: '', whatsapp: '', company: '', notes: '', consent: false };
const initial: State = {
  brief: '',
  interview: null,
  fallback: false,
  followup: null,
  followupDone: false,
  answers: {},
  editing: null,
  extra: null,
  prd: null,
  prdPrev: null,
  prdFeedback: null,
  prdApproved: false,
  prdSkipped: false,
  revising: false,
  theme: null,
  scope: null,
  sig: '',
  selected: [],
  promo: null,
  mockup: null,
  mockupFor: '',
  showMockup: false,
  ordering: false,
  contact: emptyContact,
  quoteId: '',
  catalog: null,
  session: '',
  followupRuns: 0,
  prdRuns: 0,
  aiPaused: false,
  direct: null,
  prdMore: false,
};

/** Restores a saved conversation, dropping anything that no longer parses rather than crashing the chat. */
function load(): State | null {
  try {
    const raw = localStorage.getItem(CHAT_STORE);
    if (!raw) return null;
    const s = { ...initial, ...(JSON.parse(raw) as Partial<State>) };
    if (s.quoteId) return null;
    const ok = <T,>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T } }, v: unknown): T | null => {
      if (v == null) return null;
      const r = schema.safeParse(v);
      return r.success ? (r.data as T) : null;
    };
    s.interview = ok<Interview>(InterviewSchema, s.interview);
    s.followup = ok<Followup>(FollowupSchema, s.followup);
    // A follow-up round that never arrived is asked again rather than skipped.
    if (!s.followup) s.followupDone = false;
    s.scope = ok<Scope>(ScopeSchema, s.scope);
    s.prd = ok<Prd>(PrdSchema, s.prd);
    s.prdPrev = s.prd ? ok<Prd>(PrdSchema, s.prdPrev) : null;
    if (!s.prd) Object.assign(s, { prdFeedback: null, prdApproved: false });
    // A revision that never came back can be asked again.
    if (s.prdFeedback !== null && !s.prdPrev && !s.prdApproved) s.prdFeedback = null;
    // Conversations from before the PRD step keep their breakdown.
    if (s.scope && !s.prd) s.prdSkipped = true;
    s.revising = false;
    s.mockup = ok<Mockup>(MockupSchema, s.mockup);
    if (!s.scope) Object.assign(s, { sig: '', selected: [], ordering: false });
    if (s.catalog) {
      const plan = ok<Plan>(PlanSchema, s.catalog.plan);
      const mockup = ok<Mockup>(MockupSchema, s.catalog.mockup);
      s.catalog = plan && mockup ? { ...s.catalog, plan, mockup } : null;
    }
    if (s.theme && !(THEME_IDS as readonly string[]).includes(s.theme)) s.theme = null;
    if (typeof s.session !== 'string' || s.session.length > 200) s.session = '';
    if (!Number.isInteger(s.followupRuns) || s.followupRuns < 0) s.followupRuns = s.followupDone ? 1 : 0;
    if (!Number.isInteger(s.prdRuns) || s.prdRuns < 0) s.prdRuns = s.prd ? 1 : 0;
    s.aiPaused = s.aiPaused === true;
    s.prdMore = s.prdMore === true;
    if (s.direct && !DIRECT_REASONS.includes(s.direct)) s.direct = null;
    // A brief whose questions never arrived goes back into the composer instead of re-calling the AI unasked.
    if (s.brief && !s.interview && !s.fallback && !s.catalog) return { ...initial, brief: '' };
    // Consent is never restored: a box the system ticks on the visitor's behalf is not consent.
    return { ...s, contact: { ...emptyContact, ...s.contact, consent: false } };
  } catch {
    return null;
  }
}

async function post<T>(url: string, body: unknown, locale: Locale): Promise<T> {
  const t = consultStrings[locale].errors;
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error(t.network), { code: 'network' });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const { error: code = '', session } = data as { error?: string; session?: string };
    throw Object.assign(new Error(t.codes[code] ?? t.generic), { code, session });
  }
  return data as T;
}
type ErrorWhere = 'interview' | 'prd' | 'revise' | 'scope' | 'mockup' | 'order';
const codeOf = (e: unknown) => (e as { code?: string })?.code ?? '';
/** Failures where general questions are better than an error: the AI is down, not the request wrong. */
const AI_DOWN = ['ai_busy', 'ai_truncated', 'ai_unconfigured', 'ai_refused', 'ai_paused', 'network', 'server_error'];

function Ai({ children, wide = false }: { children: ComponentChildren; wide?: boolean; key?: string }) {
  return (
    <div class={`msg ai ${wide ? 'wide' : ''}`}>
      <span class="av" aria-hidden="true">
        S
      </span>
      <div class="bubble">{children}</div>
    </div>
  );
}
function Me({ children, sub, onChange, change }: { children: ComponentChildren; sub?: string; onChange?: () => void; change?: string }) {
  return (
    <div class="msg me">
      <div class="me-wrap">
        <div class="bubble">{children}</div>
        {sub && <span class="sub">{sub}</span>}
        {onChange && (
          <button type="button" class="link" onClick={onChange}>
            {change}
          </button>
        )}
      </div>
    </div>
  );
}
/** Waiting for the PRD: a document taking shape, with an honest estimate instead of fake progress. */
function PrdWait({ label }: { label: string }) {
  return (
    <Ai wide>
      <div class="prd-wait">
        <span class="typing" role="status">
          <span class="dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {label}
        </span>
        <div class="prd-skel" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
    </Ai>
  );
}
function Typing({ label }: { label: string }) {
  return (
    <Ai>
      <span class="typing" role="status">
        <span class="dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {label}
      </span>
    </Ai>
  );
}

export default function ChatConsultant({ locale, whatsapp, email, privacyHref, turnstileSiteKey, unlimited = false }: Props) {
  const t = chatStrings[locale];
  const market = useMarket(locale);
  const [s, setS] = useState<State>(initial);
  const [hydrated, setHydrated] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<'interview' | 'followup' | 'prd' | 'revise' | 'scope' | 'mockup' | 'order' | null>(null);
  const [error, setError] = useState<{ where: ErrorWhere; text: string; code?: string } | null>(null);
  const [note, setNote] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const scopeRun = useRef(0);
  const prdRun = useRef(0);
  const composer = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const tsRef = useRef<HTMLDivElement>(null);
  /** The own-words text of an answer being changed, so "Change" does not make the visitor retype it. */
  const [ownSeed, setOwnSeed] = useState('');
  const [unread, setUnread] = useState(false);
  const atBottom = useRef(true);
  const actedAt = useRef(0);
  const set = (patch: Partial<State>) => setS((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    const saved = load();
    if (saved) setS(saved);
    if (matchMedia('(max-width: 639px)').matches) setDevice('mobile');
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CHAT_STORE, JSON.stringify(s));
    } catch {
      /* storage unavailable */
    }
    // The page intro steps back once the conversation has started.
    document.documentElement.toggleAttribute('data-chat-started', !!(s.brief || s.catalog));
  }, [s, hydrated]);

  // ---- derived conversation state ------------------------------------------------------------------------
  const questions: InterviewQuestion[] = s.fallback ? t.fallbackQuestions : (s.interview?.questions ?? []);
  const extraQs = useMemo<InterviewQuestion[]>(() => (s.followupDone ? (s.followup?.questions ?? []) : []), [s.followupDone, s.followup]);
  const base = useMemo(() => {
    const out: InterviewQuestion[] = [];
    for (const q of questions) {
      if (!q.askIf) {
        out.push(q);
        continue;
      }
      const parent = out.find((p) => p.id === q.askIf!.question);
      const a = parent && s.answers[parent.id];
      if (parent && a && (a.option === null || q.askIf.options.includes(a.option))) out.push(q);
    }
    return out;
  }, [questions, s.answers]);
  const visible = useMemo(() => [...base, ...extraQs], [base, extraQs]);
  const current = s.editing ?? visible.find((q) => !s.answers[q.id])?.id ?? null;
  const asked = !!(s.interview || s.fallback);
  // The follow-up round runs once the key questions are answered; the general fallback questions skip it.
  const needFollowup = asked && !current && !s.fallback && !s.followupDone;
  const allAnswered = asked && !current && !needFollowup;
  const answerText = (q: InterviewQuestion, a: Answer) => (a.option === null ? a.text : q.options[a.option]?.label ?? a.text);
  const answersForAi = () =>
    visible
      .filter((q) => s.answers[q.id])
      .map((q) => {
        const a = s.answers[q.id];
        const o = a.option === null ? null : q.options[a.option];
        return { question: q.text, answer: o ? `${o.label}${o.hint ? ` (${o.hint})` : ''}${a.auto ? ' [chosen for the client]' : ''}` : a.text };
      });
  // The PRD follows the questions; the breakdown follows the PRD once it is approved (or when there is none).
  const needPrd = allAnswered && !s.prd && !s.prdSkipped;
  const prdDone = allAnswered && (s.prdApproved || s.prdSkipped);
  const mode: 'brief' | 'answer' | 'revise' | null = s.catalog ? null : !s.brief ? 'brief' : asked && current ? 'answer' : s.revising ? 'revise' : null;

  const sq = useMemo(
    () => (s.scope ? scopeQuote(s.scope, s.selected, market, locale, { promo: s.promo, brief: s.brief }) : null),
    [s.scope, s.selected, market, locale, s.promo, s.brief],
  );
  const cq = useMemo(
    () => (s.catalog ? catalogQuote(s.catalog.plan, { ...s.catalog.choices, region: market, promoCode: '' }, locale, undefined, s.promo) : null),
    [s.catalog, market, locale, s.promo],
  );
  const themeId: ThemeId = s.catalog?.theme ?? s.theme ?? 'minimal';
  const mockup = s.catalog ? s.catalog.mockup : s.mockup;
  const mockHtml = useMemo(
    () => (mockup && s.showMockup ? renderMockup(mockup, themeId, { locale, watermark: t.mockup.ribbon }) : ''),
    [mockup, s.showMockup, themeId, locale, t],
  );

  // ---- turnstile (first AI call only) --------------------------------------------------------------------
  useEffect(() => {
    if (!turnstileSiteKey || mode !== 'brief' || busy || !tsRef.current) return;
    setTurnstileToken('');
    const w = window as unknown as { turnstile?: { render: (el: HTMLElement, o: object) => void } };
    const render = () => {
      if (tsRef.current)
        w.turnstile?.render(tsRef.current, { sitekey: turnstileSiteKey, callback: setTurnstileToken, 'expired-callback': () => setTurnstileToken('') });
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
  }, [turnstileSiteKey, mode, busy]);

  // ---- actions --------------------------------------------------------------------------------------------
  const clearScope = { scope: null, sig: '', selected: [], mockup: null, mockupFor: '', showMockup: false, ordering: false, promo: null };
  const clearPrd = { prd: null, prdPrev: null, prdFeedback: null, prdApproved: false, prdSkipped: false, revising: false, extra: null };

  /** With the AI paused before this consultation got a token, a later step would only be refused: say so now. */
  const pausedWithoutSession = (where: ErrorWhere) => {
    if (!s.aiPaused || s.session) return false;
    setError({ where, text: consultStrings[locale].errors.codes.ai_paused, code: 'ai_paused' });
    return true;
  };

  const askInterview = async (brief: string) => {
    setBusy('interview');
    setError(null);
    try {
      const res = await post<Interview & { session?: string }>('/api/chat', { mode: 'interview', locale, brief, website: honeypot, turnstileToken: turnstileToken || undefined }, locale);
      set({ interview: InterviewSchema.parse(res), fallback: false, session: res.session ?? '' });
    } catch (e) {
      const code = codeOf(e);
      // A consultation counted before the AI failed still carries its token, so the general questions can go on.
      const session = (e as { session?: string }).session ?? '';
      if (code === 'consult_limit') {
        markExhausted();
        set({ direct: 'limit' });
      } else if (AI_DOWN.includes(code)) set({ fallback: true, session, aiPaused: code === 'ai_paused' });
      else setError({ where: 'interview', text: (e as Error).message, code });
    } finally {
      setBusy(null);
    }
  };

  const fetchFollowup = async () => {
    setBusy('followup');
    set({ followupRuns: s.followupRuns + 1 });
    try {
      const res = await post<Followup>(
        '/api/chat',
        { mode: 'followup', locale, brief: s.brief, understanding: s.interview?.understanding ?? '', unknowns: s.interview?.unknowns ?? [], answers: answersForAi(), website: honeypot, session: s.session },
        locale,
      );
      set({ followup: FollowupSchema.parse(res), followupDone: true });
    } catch {
      // Follow-ups are a bonus: without them the chat simply moves on to "anything to add?".
      set({ followup: { stillOpen: [], questions: [] }, followupDone: true });
    } finally {
      setBusy(null);
    }
  };
  useEffect(() => {
    if (hydrated && !s.catalog && needFollowup && !busy) fetchFollowup();
  }, [hydrated, needFollowup, s.catalog, busy]);

  /** The compact PRD; with `rev`, the one revision of the version the visitor read. */
  const fetchPrd = async (rev?: { previous: Prd; feedback: string }) => {
    const run = ++prdRun.current;
    const where = rev ? 'revise' : 'prd';
    if (pausedWithoutSession(where)) return;
    setBusy(where);
    setError(null);
    if (!rev) set({ prdRuns: s.prdRuns + 1 });
    try {
      const res = await post<{ prd: Prd }>(
        '/api/chat',
        { mode: 'prd', locale, brief: s.brief, understanding: s.interview?.understanding ?? '', answers: answersForAi(), previous: rev?.previous ?? null, feedback: rev?.feedback ?? '', website: honeypot, session: s.session },
        locale,
      );
      if (run !== prdRun.current) return;
      const prd = PrdSchema.parse(res.prd);
      set(rev ? { prdPrev: rev.previous, prd } : { prd });
    } catch (e) {
      if (run === prdRun.current) setError({ where, text: (e as Error).message, code: codeOf(e) });
    } finally {
      if (run === prdRun.current) setBusy(null);
    }
  };
  useEffect(() => {
    if (hydrated && !s.catalog && needPrd && !busy && error?.where !== 'prd') fetchPrd();
  }, [hydrated, needPrd, s.catalog, busy, error]);

  const approvePrd = () => set({ prdApproved: true, revising: false, extra: s.prdFeedback ?? '' });
  const skipPrd = () => {
    prdRun.current++;
    setError(null);
    set({ prdSkipped: true, prd: null, prdPrev: null, revising: false, extra: s.prdFeedback ?? '' });
  };

  const fetchScope = async (state: State) => {
    const run = ++scopeRun.current;
    if (pausedWithoutSession('scope')) return;
    setBusy('scope');
    setError(null);
    try {
      const res = await post<{ scope: Scope; sig: string }>(
        '/api/chat',
        { mode: 'scope', locale, brief: state.brief, understanding: state.interview?.understanding ?? '', answers: answersForAi(), extra: state.extra ?? '', prd: state.prdApproved ? state.prd : null, website: honeypot, session: state.session },
        locale,
      );
      if (run !== scopeRun.current) return;
      const scope = ScopeSchema.parse(res.scope);
      set({ scope, sig: res.sig, selected: defaultSelection(scope) });
    } catch (e) {
      if (run === scopeRun.current) setError({ where: 'scope', text: (e as Error).message, code: codeOf(e) });
    } finally {
      if (run === scopeRun.current) setBusy(null);
    }
  };

  // The breakdown is requested as soon as the questions are done, so it is usually ready by the time a style is picked.
  useEffect(() => {
    if (hydrated && !s.catalog && prdDone && !s.scope && busy !== 'scope' && error?.where !== 'scope') fetchScope(s);
  }, [hydrated, prdDone, s.scope, s.catalog, busy, error]);

  const send = () => {
    const text = draft.trim();
    if (!text || busy) return;
    if (mode === 'brief') {
      if (turnstileSiteKey && !turnstileToken) return;
      if (!unlimited) recordStart();
      set({ ...initial, brief: text });
      setDraft('');
      askInterview(text);
    } else if (mode === 'answer' && current) {
      set({ answers: { ...s.answers, [current]: { option: null, text } }, editing: null, ...clearScope });
      setDraft('');
    } else if (mode === 'revise' && s.prd && s.prdFeedback === null) {
      const previous = s.prd;
      set({ prdFeedback: text, revising: false });
      setDraft('');
      fetchPrd({ previous, feedback: text });
    }
  };
  const pick = (qid: string, option: number, auto = false) => set({ answers: { ...s.answers, [qid]: { option, text: '', auto } }, editing: null, ...clearScope });
  const answerOwn = (qid: string, text: string) => set({ answers: { ...s.answers, [qid]: { option: null, text } }, editing: null, ...clearScope });
  const followIds = new Set((s.followup?.questions ?? []).map((q) => q.id));
  const change = (qid: string) => {
    scopeRun.current++;
    prdRun.current++;
    setError(null);
    const prev = s.answers[qid];
    setOwnSeed(prev && prev.option === null ? prev.text : '');
    const answers = { ...s.answers };
    delete answers[qid];
    // Changing a key answer can change what is still unclear, so the follow-up round is asked again.
    const reset = !followIds.has(qid) && s.followupDone && (unlimited || s.followupRuns < 2);
    if (reset) for (const id of followIds) delete answers[id];
    set({ answers, editing: qid, ...(reset ? { followup: null, followupDone: false } : {}), ...clearScope, ...clearPrd });
  };
  // Once the PRD is on screen (it is written while a style is picked), answers are settled: changing one would
  // write the PRD, the costly step, again. The same after two first versions, so the one revision stays possible.
  const answersLocked = !unlimited && (s.prdSkipped || !!s.scope || (!!s.prd && !!s.theme) || s.prdRuns >= 2);
  const editAnswers = () => {
    if (answersLocked) {
      actedAt.current = Date.now();
      return set({ direct: 'edit' });
    }
    const first = visible[0];
    if (first) change(first.id);
  };

  const toggle = (key: string, on: boolean) => {
    if (!s.scope) return;
    const r = resolveSelection(s.scope, s.selected, { key, on });
    const names = (keys: string[]) => keys.map((k) => s.scope!.items.find((i) => i.key === k)?.name).join(', ');
    const cause = s.scope.items.find((i) => i.key === key)?.name ?? '';
    const moved = r.also.filter((a) => a.on === on).map((a) => a.key);
    setNote(moved.length ? (on ? t.invoice.alsoOn(names(moved), cause) : t.invoice.alsoOff(names(moved), cause)) : '');
    set({ selected: r.selected, contact: { ...s.contact, consent: false } });
  };

  const applyPromo = async (code: string) => {
    try {
      const res = await post<{ ok: boolean; code?: string; percent?: number }>('/api/promo', { code }, locale);
      if (!res.ok || !res.code || !res.percent) return false;
      set({ promo: { code: res.code, percent: res.percent }, contact: { ...s.contact, consent: false } });
      return true;
    } catch {
      return false;
    }
  };

  const preview = async () => {
    if (s.showMockup) return set({ showMockup: false });
    set({ showMockup: true });
    if (s.catalog || (s.mockup && s.mockupFor === s.sig)) return;
    setBusy('mockup');
    setError(null);
    try {
      const res = await post<{ mockup: Mockup }>('/api/mockup', { locale, scope: s.scope, description: s.brief, website: honeypot, session: s.session }, locale);
      set({ mockup: MockupSchema.parse(res.mockup), mockupFor: s.sig });
    } catch {
      setError({ where: 'mockup', text: t.mockup.failed });
    } finally {
      setBusy(null);
    }
  };

  const answersForOrder = () => visible.filter((q) => s.answers[q.id]).map((q) => ({ question: q.text, answer: answerText(q, s.answers[q.id]) }));
  const submit = async () => {
    setBusy('order');
    setError(null);
    try {
      const contact = s.contact;
      let body: unknown;
      if (s.catalog && cq) {
        body = {
          kind: 'plan',
          locale,
          choices: { ...s.catalog.choices, region: market, promoCode: s.promo?.code ?? '' },
          description: s.catalog.description,
          reviewed: { total: cq.total, totalHigh: cq.totalHigh, status: cq.status, currency: cq.currency },
          plan: s.catalog.plan,
          theme: s.catalog.theme,
          mockup: s.catalog.mockup,
          contact,
          website: honeypot,
        };
      } else if (s.scope && sq) {
        body = {
          kind: 'scope',
          locale,
          region: market,
          promoCode: s.promo?.code ?? '',
          brief: s.brief,
          answers: answersForOrder(),
          extra: s.extra ?? '',
          prd: s.prdApproved ? s.prd : null,
          scope: s.scope,
          sig: s.sig,
          selected: s.selected,
          theme: themeId,
          mockup: s.mockup && s.mockupFor === s.sig ? s.mockup : null,
          reviewed: { total: sq.total, status: sq.status, currency: sq.currency },
          contact,
          website: honeypot,
        };
      } else {
        body = { kind: 'brief', locale, region: market, brief: s.brief, answers: answersForOrder(), extra: s.extra ?? '', prd: s.prdApproved ? s.prd : null, theme: themeId, contact, website: honeypot };
      }
      const res = await post<{ quoteId: string }>('/api/order', body, locale);
      set({ quoteId: res.quoteId });
    } catch (e) {
      setError({ where: 'order', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const restart = () => {
    // The one "Start over" is used: keep the conversation and hand over to a person instead.
    if (!unlimited && !s.catalog && startsLeft() === 0) {
      actedAt.current = Date.now();
      if (s.direct === 'restart') requestAnimationFrame(scrollToNewest);
      return set({ direct: 'restart' });
    }
    if (!confirm(t.restartConfirm)) return;
    scopeRun.current++;
    prdRun.current++;
    setS(initial);
    setDraft('');
    setError(null);
    setNote('');
  };

  // ---- keep the newest message in view ---------------------------------------------------------------------
  const progress = [s.brief, asked, current, s.followupDone, !!s.prd, !!s.prdPrev, s.prdApproved, s.prdSkipped, s.revising, s.prdFeedback !== null, s.theme, !!s.scope, s.ordering, s.showMockup, s.quoteId, busy, error?.where, s.direct, s.prdMore].join('|');
  const firstPaint = useRef(true);
  const scrollToNewest = () => {
    const end = endRef.current;
    if (!end) return;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    // A tall newest message (the invoice) is read from its top, not scrolled past to its last line.
    const last = end.previousElementSibling as HTMLElement | null;
    if (last && last.offsetHeight > innerHeight * 0.6) last.scrollIntoView({ behavior, block: 'start' });
    else end.scrollIntoView({ behavior, block: 'end' });
    setUnread(false);
  };
  // Whether the newest message is in view; a visitor who scrolled up to re-read is not yanked back down.
  useEffect(() => {
    const onScroll = () => {
      const end = endRef.current;
      if (!end) return;
      atBottom.current = end.getBoundingClientRect().top < innerHeight + 220;
      if (atBottom.current) setUnread(false);
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    if (firstPaint.current) {
      firstPaint.current = false;
      return;
    }
    requestAnimationFrame(() => {
      if (atBottom.current || Date.now() - actedAt.current < 2000) scrollToNewest();
      else setUnread(true);
    });
  }, [progress, hydrated]);

  // The revision note is typed in the bottom composer: put the cursor there.
  useEffect(() => {
    if (s.revising) requestAnimationFrame(() => composer.current?.focus());
  }, [s.revising]);

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(''), 7000);
    return () => clearTimeout(id);
  }, [note]);

  // ---- render ---------------------------------------------------------------------------------------------
  // What the hand-over message carries: the PRD when there is one, else the breakdown, else the brief.
  const directContext: DirectContext = s.prd
    ? { title: s.prd.title, oneLiner: s.prd.oneLiner, pages: s.prd.pages.map((p) => p.name), brief: s.brief }
    : s.scope
      ? { title: s.scope.title, oneLiner: s.scope.summary, pages: s.scope.pages, brief: s.brief }
      : { brief: s.brief };
  const restartDate = () =>
    new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : locale === 'ja' ? 'ja-JP' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(nextStartAt());
  const direct = (reason: DirectReason) => (
    <DirectContact t={t} locale={locale} whatsapp={whatsapp} email={email} reason={reason} context={directContext} date={reason === 'restart' ? restartDate() : ''} />
  );
  /** `noAi`: the actions that still work when a quota refused the step (they make no AI call). */
  const errorBubble = (where: ErrorWhere, actions?: ComponentChildren, noAi?: ComponentChildren) => {
    if (error?.where !== where) return false;
    const reason = quotaReason(error.code ?? '');
    if (reason)
      return (
        <Ai>
          {direct(reason)}
          {noAi && <div class="err-actions">{noAi}</div>}
        </Ai>
      );
    return (
      <Ai>
        <p role="alert">{error.text}</p>
        {actions && <div class="err-actions">{actions}</div>}
      </Ai>
    );
  };

  const total = s.catalog && cq ? quotePriceText(cq) : sq ? scopePriceText(sq) : '';
  const transcript: ComponentChildren[] = [];
  // A device out of consultations is told so before it types a brief the server would refuse.
  const outOfStarts = hydrated && !unlimited && !s.brief && !s.catalog && startsLeft() === 0;

  if (s.catalog) {
    transcript.push(<Me>{t.concept.said(s.catalog.name)}</Me>);
    if (cq)
      transcript.push(
        <Ai>
          <p>{t.concept.intro}</p>
        </Ai>,
        <Ai wide>
          <CatalogInvoice
            t={t}
            locale={locale}
            region={market}
            title={s.catalog.name}
            q={cq}
            backHref={s.catalog.back}
            promo={s.promo}
            onPromo={applyPromo}
            onPromoRemove={() => set({ promo: null })}
            onOrder={() => set({ ordering: true })}
            onPreview={preview}
            previewOpen={s.showMockup}
          />
        </Ai>,
      );
  } else {
    transcript.push(
      <Ai>
        <p>{t.welcome}</p>
      </Ai>,
    );
    if (!s.brief && !outOfStarts)
      transcript.push(
        <div>
          <p class="examples-label">{t.examplesLabel}</p>
          <div class="chips examples">
            {t.examples.map((ex) => (
              <button
                type="button"
                class="chip-btn"
                onClick={() => {
                  setDraft(ex);
                  composer.current?.focus();
                }}
              >
                {ex}
              </button>
            ))}
          </div>
        </div>,
      );
    if (s.brief) transcript.push(<Me>{s.brief}</Me>);
    if (busy === 'interview') transcript.push(<Typing label={t.thinking} />);
    transcript.push(errorBubble('interview', <button type="button" class="btn btn-ghost btn-sm" onClick={() => askInterview(s.brief)}>{t.error.retry}</button>));

    if (asked) {
      transcript.push(
        <Ai>
          {s.fallback ? <p>{t.error.fallback}</p> : s.interview?.understanding && <p>{s.interview.understanding}</p>}
          <p>{visible.length ? t.intro : t.introNone}</p>
        </Ai>,
      );
      for (const [i, q] of visible.entries()) {
        const a = s.answers[q.id];
        if (i === base.length && extraQs.length)
          transcript.push(
            <Ai>
              <p>{t.followupIntro(extraQs.length)}</p>
            </Ai>,
          );
        if (q.id === current) {
          transcript.push(
            <Ai wide key={`q-${q.id}`}>
              <QuestionCard
                key={q.id}
                t={t}
                question={q}
                index={i + 1}
                total={visible.length}
                initialText={s.editing === q.id ? ownSeed : ''}
                onPick={(o, auto) => pick(q.id, o, auto)}
                onOwn={(text) => answerOwn(q.id, text)}
              />
            </Ai>,
          );
          break;
        }
        if (!a) break;
        transcript.push(
          <Ai>
            <p>{q.text}</p>
          </Ai>,
          <Me sub={a.auto ? t.chosenForYou(answerText(q, a)) : undefined} onChange={busy || answersLocked ? undefined : () => change(q.id)} change={t.change}>
            {a.auto ? t.chooseForMe : answerText(q, a)}
          </Me>,
        );
      }
    }

    if (busy === 'followup') transcript.push(<Typing label={t.followupThinking} />);

    if (allAnswered) {
      // The style is picked while the PRD is being written (it takes up to a minute), so the wait is never idle.
      transcript.push(
        <Ai wide>
          <p style={{ marginBottom: '12px' }}>{t.themeAsk}</p>
          <ThemeCards t={t} locale={locale} recommended={s.interview?.styles ?? []} value={s.theme} onPick={(theme) => set({ theme })} />
          <p class="fine">{t.themeNote}</p>
        </Ai>,
      );
      if (s.theme) transcript.push(<Me>{t.themePicked(THEMES[s.theme].name[locale])}</Me>);
    }
    // The compact PRD, once a style is picked: read it, then approve it or ask for one change.
    if (allAnswered && s.theme) {
      if (busy === 'prd') transcript.push(<PrdWait label={t.prd.thinking} />);
      transcript.push(
        errorBubble(
          'prd',
          <>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => fetchPrd()}>
              {t.error.retry}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" onClick={skipPrd}>
              {t.prd.skip}
            </button>
          </>,
          <button type="button" class="btn btn-ghost btn-sm" onClick={skipPrd}>
            {t.prd.skip}
          </button>,
        ),
      );
      if (s.prd) {
        const reviewing = !s.prdApproved && !busy;
        transcript.push(
          <Ai>
            <p>{t.prd.intro}</p>
          </Ai>,
          <Ai wide key="prd-1">
            <PrdCard t={t} prd={s.prdPrev ?? s.prd} superseded={!!s.prdPrev}>
              {reviewing && !s.prdPrev && s.prdFeedback === null && !s.revising && (
                <div class="prd-actions">
                  <div class="prd-btns">
                    <button type="button" class="btn btn-primary btn-sm" data-prd-approve onClick={approvePrd}>
                      ✓ {t.prd.approve}
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" data-prd-revise onClick={() => set({ revising: true })}>
                      ✎ {t.prd.revise}
                    </button>
                  </div>
                  <p class="fine">{t.prd.reviseNote}</p>
                </div>
              )}
            </PrdCard>
          </Ai>,
        );
        if (s.revising || s.prdFeedback !== null)
          transcript.push(
            <Ai>
              <p>{t.prd.reviseAsk}</p>
            </Ai>,
          );
        if (s.prdFeedback !== null) transcript.push(<Me>{s.prdFeedback}</Me>);
        if (busy === 'revise') transcript.push(<PrdWait label={t.prd.revising} />);
        transcript.push(
          errorBubble(
            'revise',
            <>
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => s.prd && fetchPrd({ previous: s.prd, feedback: s.prdFeedback ?? '' })}>
                {t.error.retry}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setError(null); approvePrd(); }}>
                {t.prd.approveFinal}
              </button>
            </>,
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setError(null); approvePrd(); }}>
              {t.prd.approveFinal}
            </button>,
          ),
        );
        if (s.prdPrev)
          transcript.push(
            <Ai>
              <p>{t.prd.introRevised}</p>
            </Ai>,
            <Ai wide key="prd-2">
              <PrdCard t={t} prd={s.prd} revised>
                {reviewing && (
                  <div class="prd-actions">
                    <div class="prd-btns">
                      <button type="button" class="btn btn-primary btn-sm" data-prd-approve onClick={approvePrd}>
                        ✓ {t.prd.approveFinal}
                      </button>
                    </div>
                    <p class="fine">{t.prd.finalNote}</p>
                    {/* No second AI revision: further changes go to a person, with the plan pre-filled. */}
                    <div class="prd-more">
                      {s.prdMore ? (
                        direct('revise')
                      ) : (
                        <p>
                          {t.limits.more}{' '}
                          <button type="button" class="link" data-prd-more onClick={() => set({ prdMore: true })}>
                            {t.limits.moreLink} →
                          </button>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </PrdCard>
            </Ai>,
          );
        if (s.prdApproved) transcript.push(<Me>{t.prd.approved}</Me>);
      }
      if (prdDone) {
        if (s.theme && busy === 'scope') transcript.push(<Typing label={t.building} />);
        if (s.theme || error?.where === 'scope')
          transcript.push(
            errorBubble(
              'scope',
              <>
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => fetchScope(s)}>
                  {t.error.retry}
                </button>
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setError(null); set({ ordering: true, theme: s.theme ?? 'minimal' }); }}>
                  {t.error.briefOnly}
                </button>
              </>,
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setError(null); set({ ordering: true, theme: s.theme ?? 'minimal' }); }}>
                {t.error.briefOnly}
              </button>,
            ),
          );
        if (error?.where === 'scope' && !quotaReason(error.code ?? '')) transcript.push(<Ai><p>{t.error.scopeFailed}</p></Ai>);
        if (s.theme && s.scope && sq)
          transcript.push(
            <Ai>
              <p>{s.prdApproved ? t.prd.invoiceIntro : t.invoiceIntro}</p>
            </Ai>,
            <Ai wide>
              <ScopeInvoice
                t={t}
                locale={locale}
                region={market}
                scope={s.scope}
                selected={s.selected}
                q={sq}
                note={note}
                onToggle={toggle}
                onEdit={editAnswers}
                promo={s.promo}
                onPromo={applyPromo}
                onPromoRemove={() => set({ promo: null })}
                onOrder={() => set({ ordering: true })}
                onPreview={preview}
                previewOpen={s.showMockup}
              />
            </Ai>,
          );
      }
    }
  }

  if (s.showMockup && (s.catalog || s.scope)) {
    if (busy === 'mockup') transcript.push(<Typing label={t.mockup.loading} />);
    transcript.push(errorBubble('mockup'));
    if (mockHtml)
      transcript.push(
        <Ai wide>
          <div class="mock-wrap">
            <div class="top">
              <p>{t.mockup.intro(THEMES[themeId].name[locale])}</p>
              <div class="seg device-seg" role="group">
                <button type="button" aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>
                  {t.mockup.desktop}
                </button>
                <button type="button" aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')}>
                  {t.mockup.mobile}
                </button>
              </div>
            </div>
            <MockupFrame html={mockHtml} device={device} title={mockup!.brandName} exploreLabel={t.mockup.explore} />
            {!s.catalog && (
              <>
                <span class="fine">{t.mockup.styles}</span>
                <div class="chips">
                  {THEME_IDS.map((id) => (
                    <button type="button" class={`chip-btn ${themeId === id ? 'sel' : ''}`} onClick={() => set({ theme: id })}>
                      {THEMES[id].name[locale]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </Ai>,
      );
  }

  if (s.ordering) {
    transcript.push(
      <Ai>
        <p>{t.contact.ask}</p>
      </Ai>,
    );
    if (!s.quoteId)
      transcript.push(
        <Ai wide>
          <ContactCard
            t={t}
            contact={s.contact}
            onChange={(contact) => set({ contact })}
            privacyHref={privacyHref}
            total={total ? t.contact.total(total) : ''}
            busy={busy === 'order'}
            onBack={() => set({ ordering: false })}
            onSubmit={submit}
          />
        </Ai>,
      );
    if (busy === 'order') transcript.push(<Typing label={consultStrings[locale].loading.order[0]} />);
    transcript.push(errorBubble('order'));
  }

  if (s.quoteId)
    transcript.push(
      <Ai wide>
        <div class="done-card">
          <h3>✓ {t.done.title}</h3>
          <p>{t.done.text}</p>
          <p class="ref">
            {t.done.ref}: <b>{s.quoteId}</b>
            {sq && sq.status === 'fixed' ? ` · ${formatPrice(sq.total, market)}` : ''}
          </p>
          <div class="row">
            {whatsapp && (
              <a class="btn btn-primary btn-sm" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(t.done.waText(s.quoteId))}`} target="_blank" rel="noopener">
                {t.done.wa}
              </a>
            )}
            {(unlimited || startsLeft() > 0) && (
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                onClick={() => {
                  setS(initial);
                  setDraft('');
                }}
              >
                {t.done.again}
              </button>
            )}
          </div>
        </div>
      </Ai>,
    );

  if (outOfStarts) transcript.push(<Ai>{direct('restart')}</Ai>);
  else if (s.direct) transcript.push(<Ai key={`direct-${s.direct}`}>{direct(s.direct)}</Ai>);

  // Answers to a question are typed in the question card itself, so the bottom composer is only for the brief
  // and for "anything to add?".
  const composerMode = mode === 'answer' || outOfStarts ? null : mode;
  const placeholder = mode === 'brief' ? t.placeholder.brief : t.prd.revisePlaceholder;
  const markActed = () => (actedAt.current = Date.now());
  return (
    <div class="cs chat">
      <div class="chat-card" onPointerDown={markActed} onKeyDown={markActed}>
        <input class="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={honeypot} onInput={(e) => setHoneypot((e.target as HTMLInputElement).value)} />
        <div class="chat-top">
          <div class="who">
            <span class="who-av" aria-hidden="true">
              S<i class="dot" />
            </span>
            <span class="who-text">
              <b>{t.assistant}</b>
              <span>
                <span class="online">{t.online}</span> · {t.status}
              </span>
            </span>
          </div>
          {(s.brief || s.catalog) && !s.quoteId && (
            <button type="button" class="link" onClick={restart} disabled={busy === 'order'}>
              ↺ {t.restart}
            </button>
          )}
        </div>
        <div class="chat-log" aria-live="polite">
          {transcript}
          <div ref={endRef} />
        </div>
        {unread && (
          <button type="button" class="new-msg" onClick={scrollToNewest}>
            ↓ {t.newMessage}
          </button>
        )}
        {composerMode && (
          <form
            class="composer-bar"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <div class="composer-row">
              <textarea
                ref={composer}
                rows={1}
                maxLength={composerMode === 'brief' ? 1500 : PRD_FEEDBACK_MAX}
                placeholder={placeholder}
                aria-label={placeholder}
                value={draft}
                disabled={busy === 'interview'}
                onInput={(e) => {
                  const el = e.currentTarget;
                  setDraft(el.value);
                  el.style.height = 'auto';
                  el.style.height = `${Math.min(160, el.scrollHeight)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button type="submit" class="send" aria-label={t.send} disabled={!draft.trim() || !!busy || (mode === 'brief' && !!turnstileSiteKey && !turnstileToken)}>
                ↑
              </button>
            </div>
            {mode === 'brief' && <p class="fine">{t.privacy}</p>}
            {mode === 'revise' && (
              <div class="composer-cancel">
                <button type="button" class="link" onClick={() => set({ revising: false })}>
                  {t.prd.cancel}
                </button>
              </div>
            )}
            {mode === 'brief' && turnstileSiteKey && <div ref={tsRef} class="ts" />}
          </form>
        )}
      </div>
    </div>
  );
}
