import { advisor } from '../i18n/advisor';
import { PlanSchema, type Choices, type Locale, type Plan, type Region, type Starter } from './schemas';
import type { PricingData, Quote } from './pricing';

export function starterPrice(id: Starter, region: Region, data: PricingData) {
  const p = data.pilot;
  const item = p.packages[id];
  const price = Math.ceil((item.benchmark * p.target_percent) / (100 * p.round_to)) * p.round_to;
  const floor = (item.est_hours * p.cost_per_hour * (100 + p.reserve_percent)) / 100;
  return region === 'ID' && p.enabled && price >= floor ? price : null;
}

export const HOURS_PER_DAY = 6;

export function starterDays(id: Starter, data: PricingData): [number, number] {
  const days = Math.ceil(data.pilot.packages[id].est_hours / HOURS_PER_DAY);
  return [days, days + 2];
}

// No AI-authored scope fields are retained on a starter. The same builder is used at checkout.
export function starterPlan(id: Starter, items: number, locale: Locale, data: PricingData): Plan {
  const c = advisor(locale);
  const lines = id === 'profile' ? [c.show, c.contact] : id === 'wa' ? [c.list, c.message] : [c.list, c.request, c.inbox];
  const page = (type: string, name: string, covers: number[]) => ({
    type,
    name,
    covers,
    sections: covers.map((i) => lines[i]),
    purpose: lines[covers[0]],
  });
  return PlanSchema.parse({
    starter: { id, version: data.pilot.version, items },
    serviceId: 'landing_page',
    projectName: c[id],
    business: '',
    audience: '',
    summary: c[id],
    flows: lines.map((does, i) => ({ who: i === 2 ? 'owner' : 'visitor', does })),
    pages: [page('home', c[id], [0, 1]), ...(id === 'manual' ? [page('orders', c.manual, [2])] : [])],
    features: data.pilot.packages[id].includes.map((feature) => ({ id: feature, reason: '' })),
    assumptions: [c.ready, id === 'manual' ? c.manualLimit : c.static, c.outside],
    styles: [],
    suggestions: [],
    questions: [],
    customRequests: [],
  });
}

export function validStarter(plan: Plan, choices: Choices, locale: Locale, data: PricingData) {
  const s = plan.starter;
  if (!s || plan.template || choices.design !== 'template' || choices.content !== 'ready' || choices.timeline !== 'normal') return false;
  if (starterPrice(s.id, choices.region, data) === null || s.items > data.pilot.packages[s.id].max_items) return false;
  return JSON.stringify(plan) === JSON.stringify(starterPlan(s.id, s.items, locale, data));
}

export function starterQuote(plan: Plan, choices: Choices, locale: Locale, data: PricingData): Quote {
  const id = plan.starter!.id;
  const valid = validStarter(plan, choices, locale, data);
  const price = valid ? starterPrice(id, choices.region, data)! : 0;
  return {
    region: choices.region,
    currency: data.regions[choices.region].currency as Quote['currency'],
    status: valid ? 'fixed' : 'discuss',
    lines: valid ? [{ kind: 'base', label: advisor(locale)[id], quantity: 1, unitPrice: price, amount: price }] : [],
    subtotal: price,
    price,
    priceHigh: price,
    total: price,
    totalHigh: price,
    discounts: [],
    savings: 0,
    savingsPercent: 0,
    workdays: starterDays(id, data),
    pagesCount: 1,
    featuresCount: plan.features.length,
    validDays: data.quote_valid_days,
    risk: { blocking: [], elevated: [], truncated: plan.scopeTruncated },
  };
}
