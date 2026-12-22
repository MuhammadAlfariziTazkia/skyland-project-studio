import type { APIRoute } from 'astro';
import { clientIp, errorResponse, json, rateLimit, readJson, verifyTurnstile, HttpError } from '../../lib/guard';
import { followup, interview, scopeFor } from '../../lib/openai';
import { signScope } from '../../lib/quote-id';
import { ChatRequestSchema } from '../../lib/schemas';

export const prerender = false;

/**
 * The chat consultation's AI steps. `interview` turns the brief into key questions;
 * `followup` (once, optional) asks up to three more about what the answers left open;
 * `scope` turns the answered brief into features. The scope comes back signed, so the
 * order can trust its sizes without trusting the browser.
 */
export const POST: APIRoute = async ({ request }) => {
  try {
    const ip = clientIp(request);
    const body = ChatRequestSchema.parse(await readJson(request));
    if (body.website) throw new HttpError(400, 'bad_request');
    rateLimit(`ai:${ip}`, 16);
    let response: Response;
    if (body.mode === 'interview') {
      await verifyTurnstile(body.turnstileToken, ip);
      response = json(await interview(body.locale, body.brief));
    } else if (body.mode === 'followup') {
      response = json(await followup(body.locale, body));
    } else {
      const scope = await scopeFor(body.locale, body);
      response = json({ scope, sig: signScope(scope) });
    }
    if (import.meta.env.DEV && process.env.SKYLAND_FIXTURES === '1') response.headers.set('X-Skyland-Fixture', '1');
    return response;
  } catch (err) {
    return errorResponse(err);
  }
};
