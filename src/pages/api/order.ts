import type { APIRoute } from 'astro';
import { clientIp, errorResponse, json, rateLimit, readJson, HttpError } from '../../lib/guard';
import { consultStrings } from '../../i18n/consult';
import { chatStrings } from '../../i18n/chat';
import { sendBriefEmails, sendOrderEmails, sendScopeEmails } from '../../lib/mail';
import { renderMockup } from '../../lib/mockup/render';
import { quote } from '../../lib/pricing';
import { validatePromo } from '../../lib/promo';
import { briefId, quoteId, scopeQuoteId, verifyScope } from '../../lib/quote-id';
import { AnyOrderSchema } from '../../lib/schemas';
import { resolveSelection, scopeQuote } from '../../lib/scope';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    if (request.headers.has('X-Require-Fixture') && !(import.meta.env.DEV && process.env.SKYLAND_FIXTURES === '1'))
      throw new HttpError(403, 'forbidden');
    const raw = (await readJson(request)) as { contact?: { consent?: unknown } };
    if (raw?.contact && raw.contact.consent !== true) throw new HttpError(400, 'consent_required');
    const body = AnyOrderSchema.parse(raw);
    if (body.website) throw new HttpError(400, 'bad_request');
    rateLimit(`order:${clientIp(request)}`, 5);

    if (body.kind === 'brief') {
      const id = briefId(body.brief, body.contact.email);
      await sendBriefEmails(body, id);
      return json({ ok: true, quoteId: id, status: 'discuss' });
    }

    if (body.kind === 'scope') {
      // The breakdown was signed when the AI wrote it. An edited size, driver or item fails here, and the price
      // is recomputed from the rubric, never read from the browser. The promo is re-validated server-side.
      if (!verifyScope(body.scope, body.sig)) throw new HttpError(409, 'quote_changed');
      const selected = resolveSelection(body.scope, body.selected).selected;
      const q = scopeQuote(body.scope, selected, body.region, body.locale, { promo: validatePromo(body.promoCode), brief: body.brief });
      const seen = body.reviewed;
      if (seen.status !== q.status || seen.total !== q.total || seen.currency !== q.currency) throw new HttpError(409, 'quote_changed');
      const id = scopeQuoteId(body.sig, selected, q);
      const html = body.mockup
        ? renderMockup(body.mockup, body.theme, { locale: body.locale, watermark: `${chatStrings[body.locale].mockup.ribbon} · ${id}` })
        : null;
      await sendScopeEmails(body, selected, q, id, html);
      return json({ ok: true, quoteId: id, total: q.total, currency: q.currency, status: q.status });
    }

    // A catalog plan from a concept page (or its template price list).
    const q = quote(body.plan, body.choices, body.locale, undefined, validatePromo(body.choices.promoCode));
    const seen = body.reviewed;
    if (
      seen &&
      (seen.status !== q.status ||
        seen.total !== q.total ||
        (seen.totalHigh !== undefined && seen.totalHigh !== q.totalHigh) ||
        seen.currency !== q.currency)
    ) {
      throw new HttpError(409, 'quote_changed');
    }
    const id = quoteId(body.plan, body.choices, q);
    const html = renderMockup(body.mockup, body.theme, {
      locale: body.locale,
      watermark: `${consultStrings[body.locale].result.draftRibbon} · ${id}`,
    });
    await sendOrderEmails(body, q, id, html);
    return json({ ok: true, quoteId: id, total: q.total, currency: q.currency, status: q.status });
  } catch (err) {
    return errorResponse(err);
  }
};
