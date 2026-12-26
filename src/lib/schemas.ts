import { z } from 'zod';
import pricing from '../../data/pricing.json';

export const LOCALES = ['en', 'id', 'ja'] as const;
export type Locale = (typeof LOCALES)[number];
export const CURRENCIES = ['IDR', 'JPY', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];

// The device determines the price market independently of the language of the brief.
export const REGIONS = ['ID', 'JP', 'GLOBAL'] as const;
export type Region = (typeof REGIONS)[number];
export const SERVICE_IDS = pricing.services.map((s) => s.id) as [string, ...string[]];
export const FEATURE_IDS = pricing.features.map((f) => f.id) as [string, ...string[]];
// Template price lists (pricing.json `templates`): a concept sold as a re-installed template, priced on its own.
export const TEMPLATE_IDS = Object.keys(pricing.templates) as [string, ...string[]];
const ids = (list: { id: string }[]) => list.map((o) => o.id) as [string, ...string[]];
export const DESIGN_IDS = ids(pricing.multipliers.design_level);
export const CONTENT_IDS = ids(pricing.multipliers.content_readiness);
export const TIMELINE_IDS = ids(pricing.multipliers.timeline);
export const THEME_IDS = ['minimal', 'bento', 'corporate', 'editorial', 'elegant', 'organic', 'retro', 'vibrant', 'neo_brutal', 'futuristic', 'aurora', 'luxury'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
// Public pages plus member/admin screens.
export const MAX_PAGES = 24;

// Strings and lists are clipped rather than rejected, so slightly verbose AI output still validates.
const text = (max: number) => z.string().trim().transform((s) => s.slice(0, max));
const list = <T extends z.ZodTypeAny>(item: T, max: number) => z.array(item).transform((a) => a.slice(0, max));
const featureId = z.enum(FEATURE_IDS);

export const PAGE_AREAS = ['public', 'member', 'admin'] as const;
export type PageArea = (typeof PAGE_AREAS)[number];
export const FLOW_ACTORS = ['visitor', 'member', 'owner'] as const;

// One thing someone must be able to do on the site ("visitor: browse books by genre"). The AI lists these
// first, then derives features and pages from them, so nothing the business needs is forgotten.
export const FlowSchema = z.object({ who: z.enum(FLOW_ACTORS).catch('visitor'), does: z.string().trim().min(1).transform((s) => s.slice(0, 120)) });

// Page types (pricing.json page_types) say what a page is for engineers, and decide its area and the
// feature that brings it. Only public pages without a feature ("content pages") are priced as pages.
type PageTypeDef = { id: string; area: PageArea; feature?: string };
export const PAGE_TYPES = new Map((pricing.page_types as PageTypeDef[]).map((t) => [t.id, t]));
export const PAGE_TYPE_IDS = pricing.page_types.map((t) => t.id) as [string, ...string[]];

// area/feature are derived from `type` (the AI only picks the type). Plans saved before page types
// existed keep their own area/feature, and defaults keep even older plans valid.
export const PageSchema = z
  .object({
    type: z.enum(PAGE_TYPE_IDS).optional().catch(undefined),
    name: z.string().trim().min(1).transform((s) => s.slice(0, 60)),
    area: z.enum(PAGE_AREAS).catch('public').default('public'),
    feature: z.string().trim().max(40).catch('').default(''),
    covers: list(z.number().int().min(0).max(30), 12).catch([]).default([]),
    purpose: text(240),
    sections: list(text(120), 10),
  })
  .transform((p) => {
    const t = p.type ? PAGE_TYPES.get(p.type) : undefined;
    return t ? { ...p, area: t.area, feature: t.feature ?? '' } : p;
  });

export const MAX_QUANTITY = 10;
// quantity only matters for features with unit "item" (e.g. extra languages, connected services).
export const FeatureSchema = z.object({ id: featureId, reason: text(240), quantity: z.number().int().min(1).max(MAX_QUANTITY).catch(1).default(1) });
export const CustomRequestSchema = z.object({ name: z.string().trim().min(1).transform((s) => s.slice(0, 80)), description: text(300) });
export const QuestionSchema = z.object({
  question: text(200),
  options: list(z.object({ label: text(60), add: list(featureId, 4), remove: list(featureId, 4) }), 3),
});

// `features` are switched on; `suggestions` are optional extras shown switched off (the client moves items between them).
const PlanObject = z.object({
  serviceId: z.enum(SERVICE_IDS),
  projectName: text(80),
  summary: text(600),
  audience: text(300),
  business: text(240).catch('').default(''),
  flows: list(FlowSchema, 12).catch([]).default([]),
  // Up to 3 visual styles the AI thinks fit this business (theme ids); invalid ids are dropped.
  styles: z
    .array(z.string())
    .catch([])
    .default([])
    .transform((a) => a.filter((id): id is ThemeId => (THEME_IDS as readonly string[]).includes(id)).slice(0, 3)),
  // Kept whole here; the object-level transform below trims and records that it had to.
  pages: z.array(PageSchema).min(1),
  features: list(FeatureSchema, FEATURE_IDS.length),
  suggestions: list(FeatureSchema, FEATURE_IDS.length),
  customRequests: list(CustomRequestSchema, 3),
  questions: list(QuestionSchema, 2),
  assumptions: list(text(240), 6),
  /**
   * True when the plan arrived with more pages than MAX_PAGES. Scope must never go missing quietly:
   * the pricing engine turns this into `discuss`, because a quote over an unknown remainder is not a quote.
   */
  scopeTruncated: z.boolean().catch(false).default(false),
  /**
   * Set only when the plan came from a template price list (a concept page in a market that has one). The
   * engine then prices `items` from that list instead of the consultation catalog. Item ids are checked by
   * the engine, not here, so an unknown id is ignored rather than failing the whole order.
   */
  template: z
    .object({ id: z.enum(TEMPLATE_IDS), items: list(z.string().trim().max(40), 24) })
    .optional()
    .catch(undefined),
});

/** Field schemas of the plan, for callers that parse a single field (page types, theme ids). */
export const PlanShape = PlanObject.shape;

export const PlanSchema = PlanObject.transform((plan) => {
  const over = plan.pages.length > MAX_PAGES;
  return { ...plan, pages: over ? plan.pages.slice(0, MAX_PAGES) : plan.pages, scopeTruncated: plan.scopeTruncated || over };
});
export type Plan = z.output<typeof PlanSchema>;

/** Only known catalog options can change a quote. Region comes from the device. */
export const ChoicesSchema = z.object({
  region: z.enum(REGIONS),
  design: z.enum(DESIGN_IDS),
  content: z.enum(CONTENT_IDS),
  timeline: z.enum(TIMELINE_IDS),
  // Only the code travels. Its discount is always looked up server-side (src/lib/promo.ts).
  promoCode: z.string().trim().max(32).optional().default(''),
});
export type Choices = z.infer<typeof ChoicesSchema>;

export const PromoRequestSchema = z.object({ code: z.string().trim().min(1).max(32) });

const hex = z.string().transform((s) => (/^#[0-9a-fA-F]{6}$/.test(s.trim()) ? s.trim() : '#2563eb'));

export const MockupSchema = z.object({
  brandName: z.string().trim().min(1).transform((s) => s.slice(0, 40)),
  nav: list(text(24), 5),
  accent: hex,
  hero: z.object({
    eyebrow: text(60),
    headline: text(90),
    subheadline: text(220),
    primaryCta: text(30),
    secondaryCta: text(30),
    icon: text(8),
  }),
  highlights: list(z.object({ icon: text(8), title: text(50), text: text(140) }), 3),
  sections: list(
    z.object({
      kind: z.enum(['cards', 'split', 'steps', 'stats', 'quote', 'cta']),
      eyebrow: text(40),
      title: text(90),
      text: text(260),
      items: list(z.object({ icon: text(8), title: text(60), text: text(160) }), 6),
    }),
    4,
  ),
  footerNote: text(120),
});
export type Mockup = z.output<typeof MockupSchema>;

// ---------------------------------------------------------------------------------------------------------
// Chat consultation
// ---------------------------------------------------------------------------------------------------------

export const MAX_QUESTIONS = pricing.rubric.max_questions;
const themeList = z
  .array(z.string())
  .catch([])
  .transform((a) => a.filter((id): id is ThemeId => (THEME_IDS as readonly string[]).includes(id)).slice(0, 3));

/** One key question from the freelancer step. `askIf` shows it only after a given answer to an earlier one. */
export const InterviewQuestionSchema = z.object({
  id: z.string().trim().min(1).max(20),
  text: z.string().trim().min(1).transform((s) => s.slice(0, 220)),
  options: z
    .array(z.object({ label: z.string().trim().min(1).transform((s) => s.slice(0, 80)), hint: text(160).catch(''), recommended: z.boolean().catch(false) }))
    .min(2)
    .transform((a) => a.slice(0, 4)),
  askIf: z
    .object({ question: z.string().trim().max(20), options: list(z.number().int().min(0).max(3), 4) })
    .nullable()
    .catch(null),
});
export type InterviewQuestion = z.output<typeof InterviewQuestionSchema>;

/** What the freelancer still has to learn before quoting: one dimension of the build and the open gap in it. */
export const UnknownSchema = z.object({ dimension: text(40), gap: text(200) });
export type Unknown = z.output<typeof UnknownSchema>;

const questionList = (max: number) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((a) => a.flatMap((q) => { const r = InterviewQuestionSchema.safeParse(q); return r.success ? [r.data] : []; }).slice(0, max));

export const InterviewSchema = z.object({
  understanding: text(400),
  projectName: text(80),
  styles: themeList,
  // Reasoning the model writes before its questions. Kept for the follow-up round, never shown.
  unknowns: list(UnknownSchema, 12).catch([]),
  // Questions that fail to parse are dropped rather than failing the whole interview.
  questions: questionList(MAX_QUESTIONS),
});
export type Interview = z.output<typeof InterviewSchema>;

/** The one follow-up round: gaps the answers left open, and at most 3 extra questions (none when ready). */
export const FOLLOWUP_MAX = 3;
export const FollowupSchema = z.object({
  stillOpen: list(text(200), 6).catch([]),
  questions: questionList(FOLLOWUP_MAX),
});
export type Followup = z.output<typeof FollowupSchema>;

/**
 * The compact PRD the product manager writes after the questions: what the site is, its pages, what visitors
 * and the owner can do, who prepares the material, and what is left out. Every point carries `refs` to the
 * sources it rests on (0 = brief, 1..n = answers, n+1 = the revision note) and a `basis`; `normalizePrd()`
 * (src/lib/prd.ts) turns a "client" point without a valid source into an "assumed" one.
 */
export const PRD_BASIS = ['client', 'standard', 'assumed'] as const;
export type PrdBasis = (typeof PRD_BASIS)[number];
export const PRD_MAX_SOURCE = 40;
const basis = z.enum(PRD_BASIS).catch('assumed');
const refs = z
  .array(z.unknown())
  .catch([])
  .transform((a) => [...new Set(a.filter((n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= PRD_MAX_SOURCE))].slice(0, 6));
/** A list whose malformed entries are dropped one by one instead of failing the whole document. */
const kept = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z
    .array(z.unknown())
    .catch([])
    .default([])
    .transform((a) => a.flatMap((x) => { const r = item.safeParse(x); return r.success ? [r.data as z.output<T>] : []; }).slice(0, max));
const line = (max: number) => z.string().trim().min(1).transform((s) => s.slice(0, max));
export const PrdPointSchema = z.object({ text: line(160), basis, refs });
export const PrdPageSchema = z.object({
  name: line(40),
  purpose: text(160).catch(''),
  contains: z.array(z.unknown()).catch([]).transform((a) => a.filter((s): s is string => typeof s === 'string' && !!s.trim()).map((s) => s.trim().slice(0, 80)).slice(0, 5)),
  basis,
  refs,
});
export const PrdContentSchema = PrdPointSchema.extend({ by: z.enum(['client', 'us']).catch('client') });
export const PrdSchema = z.object({
  // Reasoning written first and kept for the owner's email: what each source actually says.
  facts: kept(z.object({ source: z.number().int().min(0).max(PRD_MAX_SOURCE), says: line(200) }), 24),
  title: text(80),
  oneLiner: text(240),
  audience: text(200).catch(''),
  mainAction: text(160).catch(''),
  pages: kept(PrdPageSchema, 8),
  visitorCan: kept(PrdPointSchema, 6),
  ownerCan: kept(PrdPointSchema, 6),
  content: kept(PrdContentSchema, 6),
  notIncluded: kept(z.object({ need: line(160), alternative: text(240).catch('') }), 4),
  assumptions: kept(line(200), 4),
  // Filled only by a revision: what changed from the previous version.
  changes: kept(line(160), 4),
});
export type Prd = z.output<typeof PrdSchema>;
export type PrdPoint = z.output<typeof PrdPointSchema>;
export type PrdPage = z.output<typeof PrdPageSchema>;

const count = (max: number) => z.number().int().min(0).max(max).catch(0);
export const DriversSchema = z.object({
  screens: count(20),
  dataTypes: count(10),
  roles: count(5),
  workflow: z.boolean().catch(false),
  external: count(5),
  rules: count(10),
});
export const ScopeItemSchema = z.object({
  key: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).transform((s) => s.slice(0, 80)),
  does: text(240),
  anchor: z.string().trim().max(40).catch(''),
  drivers: DriversSchema,
  requires: list(z.string().trim().max(60), 6).catch([]),
  recommended: z.boolean().catch(true),
  external: z.boolean().catch(false),
  qty: z.number().int().min(0).max(100).catch(0).default(0),
});
export const ScopeServiceSchema = z.object({
  kind: z.enum(['copywriting', 'visual_assets', 'content_entry', 'simple_logo']),
  qty: z.number().int().min(0).max(1000).catch(0),
  reason: text(160).catch(''),
});
/**
 * The product-manager breakdown. Structural only: call `sanitizeScope()` (src/lib/scope.ts) on fresh AI output
 * before it is signed, so dependency edges are valid. A signed scope is already sanitized.
 */
export const ScopeSchema = z.object({
  version: z.number().int().min(1).catch(1),
  title: text(80),
  summary: text(400),
  items: z.array(ScopeItemSchema).min(1).max(pricing.rubric.max_items),
  outOfScope: list(z.object({ need: text(160), required: z.boolean().catch(false), alternative: text(240) }), 4).catch([]),
  assumptions: list(text(200), 5).catch([]),
  pages: list(text(40), 6).catch([]),
  // Scopes from before content services (and AI output that drops a malformed entry) still parse.
  services: z
    .array(z.unknown())
    .catch([])
    .default([])
    .transform((a) => a.flatMap((x) => { const r = ScopeServiceSchema.safeParse(x); return r.success ? [r.data] : []; }).slice(0, 4)),
});

/** What the visitor answered, in their own words or as the label of the option they picked. */
export const AnswerSchema = z.object({ question: text(240), answer: text(400) });
const Answers = z.array(AnswerSchema).max(MAX_QUESTIONS + FOLLOWUP_MAX + 2);
/** The one revision note a visitor may write about the PRD. */
export const PRD_FEEDBACK_MAX = 600;

/** The consultation token the interview hands out (src/lib/quota.ts); every later AI step sends it back. */
const Session = z.string().max(200).optional();
export const ChatRequestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('interview'),
    locale: z.enum(LOCALES),
    brief: z.string().trim().min(1).max(1500),
    website: z.string().max(0).optional(), // honeypot
    turnstileToken: z.string().max(2048).optional(),
  }),
  z.object({
    mode: z.literal('followup'),
    locale: z.enum(LOCALES),
    brief: z.string().trim().min(1).max(1500),
    understanding: text(400).optional().default(''),
    unknowns: list(UnknownSchema, 12).catch([]).default([]),
    answers: Answers.default([]),
    website: z.string().max(0).optional(),
    session: Session,
  }),
  z.object({
    mode: z.literal('prd'),
    locale: z.enum(LOCALES),
    brief: z.string().trim().min(1).max(1500),
    understanding: text(400).optional().default(''),
    answers: Answers.default([]),
    // A revision sends the version the visitor read and what they want changed.
    previous: PrdSchema.nullable().optional(),
    feedback: text(PRD_FEEDBACK_MAX).optional().default(''),
    website: z.string().max(0).optional(),
    session: Session,
  }),
  z.object({
    mode: z.literal('scope'),
    locale: z.enum(LOCALES),
    brief: z.string().trim().min(1).max(1500),
    understanding: text(400).optional().default(''),
    answers: Answers.default([]),
    extra: text(800).optional().default(''),
    // The PRD the visitor approved; when present it decides what gets built.
    prd: PrdSchema.nullable().optional(),
    website: z.string().max(0).optional(),
    session: Session,
  }),
]);

export const MockupRequestSchema = z.object({
  locale: z.enum(LOCALES),
  // The chat sends its scope; a concept page hand-off still carries a catalog plan.
  plan: PlanSchema.optional(),
  scope: ScopeSchema.optional(),
  theme: z.enum(THEME_IDS).optional(), // ignored: the copy is style-independent
  description: text(1500),
  website: z.string().max(0).optional(), // honeypot
  session: Session,
});

export const ContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  whatsapp: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{8,20}$/),
  company: text(100).optional().default(''),
  notes: text(1000).optional().default(''),
  consent: z.literal(true),
});
export type Contact = z.infer<typeof ContactSchema>;

const Reviewed = z.object({ total: z.number().nonnegative(), totalHigh: z.number().nonnegative().optional(), status: z.enum(['fixed', 'range', 'discuss']), currency: z.enum(CURRENCIES) });

/** An order from a catalog plan: the concept pages and the template price list, priced by `quote()`. */
export const OrderRequestSchema = z.object({
  kind: z.literal('plan'),
  locale: z.enum(LOCALES),
  choices: ChoicesSchema,
  description: text(1500),
  revision: text(800).optional().default(''),
  answers: z.array(z.object({ prompt: text(240), answer: text(300) })).max(3).optional(),
  // Detect a stale screen. The server still computes the price independently.
  reviewed: Reviewed.optional(),
  plan: PlanSchema,
  theme: z.enum(THEME_IDS),
  mockup: MockupSchema,
  contact: ContactSchema,
  website: z.string().max(0).optional(),
});
export type OrderRequest = z.infer<typeof OrderRequestSchema>;

/** An order from the chat: a signed scope, the items the visitor left on, priced by `scopeQuote()`. */
export const ScopeOrderSchema = z.object({
  kind: z.literal('scope'),
  locale: z.enum(LOCALES),
  region: z.enum(REGIONS),
  promoCode: z.string().trim().max(32).optional().default(''),
  brief: text(1500),
  answers: Answers.default([]),
  extra: text(800).optional().default(''),
  prd: PrdSchema.nullable().optional(),
  scope: ScopeSchema,
  sig: z.string().regex(/^[a-f0-9]{64}$/),
  selected: z.array(z.string().max(60)).max(pricing.rubric.max_items + pricing.rubric.services.length),
  theme: z.enum(THEME_IDS),
  mockup: MockupSchema.nullable().optional(),
  reviewed: Reviewed,
  contact: ContactSchema,
  website: z.string().max(0).optional(),
});
export type ScopeOrder = z.infer<typeof ScopeOrderSchema>;

/** The fallback when no breakdown could be made: the brief and answers reach the owner without a price. */
export const BriefOrderSchema = z.object({
  kind: z.literal('brief'),
  locale: z.enum(LOCALES),
  region: z.enum(REGIONS),
  brief: text(1500),
  answers: Answers.default([]),
  extra: text(800).optional().default(''),
  prd: PrdSchema.nullable().optional(),
  theme: z.enum(THEME_IDS),
  contact: ContactSchema,
  website: z.string().max(0).optional(),
});
export type BriefOrder = z.infer<typeof BriefOrderSchema>;

export const AnyOrderSchema = z.discriminatedUnion('kind', [OrderRequestSchema, ScopeOrderSchema, BriefOrderSchema]);
