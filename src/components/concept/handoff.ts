import type { ConceptKey } from '../../i18n/routes';
import { CONCEPT_MOCKUPS } from '../../lib/samples/mockups';
import { conceptBrief } from '../../lib/samples/plan';
import { SAMPLE_SPECS } from '../../lib/samples/specs';
import type { Locale, Plan, Region } from '../../lib/schemas';
import { CHAT_STORE } from '../chat/store';

/**
 * Seeds the chat consultation with this concept and sends the visitor there. The chat shows the concept's
 * catalog quote as a read-only invoice with its hand-written mockup, so no AI call is made. Features are
 * changed on the concept page, which is where `back` points.
 *
 * Shared by the catalog panel and the template panel, so both hand over exactly the same state shape.
 */
export function handOffToConsultant(opts: { concept: ConceptKey; locale: Locale; region: Region; plan: Plan; consultHref: string; overwrite: string }) {
  const { concept, locale, plan, consultHref, overwrite } = opts;
  const spec = SAMPLE_SPECS[concept];
  try {
    const raw = localStorage.getItem(CHAT_STORE);
    const saved = raw ? (JSON.parse(raw) as { brief?: string; catalog?: unknown; quoteId?: string }) : null;
    if (saved && !saved.quoteId && (saved.brief || saved.catalog) && !confirm(overwrite)) return;
  } catch {
    /* unreadable state is nothing worth protecting */
  }
  const mockup = CONCEPT_MOCKUPS[concept][locale];
  const state = {
    catalog: {
      name: mockup.brandName,
      back: location.pathname,
      description: conceptBrief(spec, locale),
      plan,
      mockup,
      theme: spec.theme,
      // The market is not stored: the chat always takes it from the device.
      choices: { design: spec.design, content: 'ready', timeline: 'normal' },
    },
  };
  try {
    localStorage.setItem(CHAT_STORE, JSON.stringify(state));
  } catch {
    /* private mode: the chat starts from the beginning instead */
  }
  location.href = consultHref;
}
