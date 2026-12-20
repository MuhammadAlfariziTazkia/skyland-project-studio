import type { APIRoute } from 'astro';
import { clientIp, errorResponse, json, rateLimit, readJson, HttpError } from '../../lib/guard';
import { consultStrings } from '../../i18n/consult';
import { sendOrderEmails } from '../../lib/mail';
import { renderMockup } from '../../lib/mockup/render';
import { validStarter } from '../../lib/starter';
import { PRICING, quote, blockingDomains } from '../../lib/pricing';
import { validatePromo } from '../../lib/promo';
import { quoteId } from '../../lib/quote-id';
import { OrderRequestSchema } from '../../lib/schemas';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    if (request.headers.has('X-Require-Fixture') && !(import.meta.env.DEV && process.env.SKYLAND_FIXTURES === '1'))
      throw new HttpError(403, 'forbidden');
    const raw = (await readJson(request)) as { contact?: { consent?: unknown } };
    if (raw?.contact && raw.contact.consent !== true) throw new HttpError(400, 'consent_required');
    const body = OrderRequestSchema.parse(raw);
    if (body.website) throw new HttpError(400, 'bad_request');
    rateLimit(`order:${clientIp(request)}`, 5);
    // Never trust a client-side total: the price is recomputed from the plan and pricing.json,
    // and the promo code is re-validated here so a forged percentage can never reach the quote.
    if (
      body.plan.starter &&
      (!validStarter(body.plan, body.choices, body.locale, PRICING) ||
        blockingDomains({ ...body.plan, business: [body.description, ...(body.answers ?? []).map((a) => a.answer)].join('\n') }, body.locale)
          .length)
    ) {
      throw new HttpError(409, 'quote_changed');
    }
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
