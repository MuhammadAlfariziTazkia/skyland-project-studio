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
export const STARTERS = ['profile', 'wa', 'manual'] as const;
export type Starter = (typeof STARTERS)[number];
export const INTENTS = [...STARTERS, 'unknown', 'travel', 'booking', 'shop', 'auto', 'external', 'checkout', 'other'] as const;
export const NeedsSchema = z.object({
  intent: z.enum(INTENTS),
  payment: z.enum(['unknown','later','online']),
  items: z.number().int().min(0).max(1000000),
  content: z.enum(['ready','partial','none']),
  timeline: z.enum(['normal','priority','rush']),
  design: z.enum(['template','semi_custom','full_custom']),
  extra: z.boolean(),
  theme: z.enum(THEME_IDS).optional(),
});
export type Needs = z.infer<typeof NeedsSchema>;
const PlanObject = z.object({
  starter: z.object({
    id: z.enum(STARTERS), version: z.number().int().positive(), items: NeedsSchema.shape.items,
  }).strict().optional(),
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

const AnswersSchema = z.array(z.object({prompt:text(240),answer:text(300)})).max(3);
export const PlanRequestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('consult'),
    answers: AnswersSchema.default([]),
    locale: z.enum(LOCALES),
    description: z.string().trim().min(1).max(1500),
    reference: text(200).optional().default(''),
    website: z.string().max(0).optional(),
    turnstileToken: z.string().max(2048).optional(),
  }),
  z.object({
    mode: z.literal('create'),
    locale: z.enum(LOCALES),
    description: z.string().trim().min(1).max(1500),
    reference: text(200).optional().default(''),
    website: z.string().max(0).optional(), // honeypot
    turnstileToken: z.string().max(2048).optional(),
  }),
  z.object({
    mode: z.literal('revise'),
    locale: z.enum(LOCALES),
    description: text(1500),
    plan: PlanSchema,
    instruction: z.string().trim().min(3).max(800),
    website: z.string().max(0).optional(),
    turnstileToken: z.string().max(2048).optional(),
  }),
]);

export const MockupRequestSchema = z.object({
  locale: z.enum(LOCALES),
  plan: PlanSchema,
  theme: z.enum(THEME_IDS).optional(), // ignored: the copy is style-independent
  description: text(1500),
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

export const OrderRequestSchema = z.object({
  locale: z.enum(LOCALES),
  choices: ChoicesSchema,
  description: text(1500),
  revision: text(800).optional().default(''),
  answers: AnswersSchema.optional(),
  // Detect a stale screen. The server still computes the price independently.
  reviewed: z.object({total:z.number().nonnegative(), totalHigh:z.number().nonnegative().optional(), status:z.enum(['fixed','range','discuss']), currency:z.enum(CURRENCIES)}).optional(),
  plan: PlanSchema,
  theme: z.enum(THEME_IDS),
  mockup: MockupSchema,
  contact: ContactSchema,
  website: z.string().max(0).optional(),
});
export type OrderRequest = z.infer<typeof OrderRequestSchema>;
