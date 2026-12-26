import type { APIRoute } from 'astro';
import { clientIp, errorResponse, json, rateLimit, readJson, verifyTurnstile, HttpError } from '../../lib/guard';
import { LIMITS } from '../../lib/limits';
import { followup, interview, prdFor, scopeFor } from '../../lib/openai';
import { DEVICE_COOKIE, Quota, quotaStore, signDevice, verifyDevice, verifySession } from '../../lib/quota';
import { signScope } from '../../lib/quote-id';
import { ChatRequestSchema } from '../../lib/schemas';

export const prerender = false;

/**
 * The chat consultation's AI steps. `interview` turns the brief into key questions;
 * `followup` (once, optional) asks up to three more about what the answers left open;
 * `prd` writes the compact PRD the visitor confirms (or revises once);
 * `scope` turns the approved PRD and the answers into features. The scope comes back signed, so the
 * order can trust its sizes without trusting the browser.
 *
 * Cost control (src/lib/quota.ts): the interview starts a consultation (Turnstile, per-device and per-IP caps)
 * and hands out a `session` token; every later step needs it and has its own cap. All steps pass the burst
 * guard and the daily budget breaker.
 */
export const POST: APIRoute = async ({ request, locals, cookies }) => {
  try {
    const ip = clientIp(request);
    const body = ChatRequestSchema.parse(await readJson(request, undefined, { requireOrigin: true }));
    if (body.website) throw new HttpError(400, 'bad_request');
    rateLimit(`ai:${ip}`, 16);
    const quota = new Quota(quotaStore(locals));
    await quota.burst(ip);
    let response: Response;
    if (body.mode === 'interview') {
      await verifyTurnstile(body.turnstileToken, ip);
      let device = verifyDevice(cookies.get(DEVICE_COOKIE)?.value);
      if (!device) {
        const value = signDevice();
        device = verifyDevice(value)!;
        cookies.set(DEVICE_COOKIE, value, {
          path: '/api/',
          httpOnly: true,
          secure: !import.meta.env.DEV,
          sameSite: 'lax',
          maxAge: Math.round((LIMITS.deviceWindowMs * 10) / 1000),
        });
      }
      await quota.checkBudget();
      const session = await quota.start(ip, device);
      const sid = verifySession(session);
      try {
        response = json({ ...(await interview(body.locale, body.brief, { meter: quota.meter, user: Quota.user(sid) })), session });
      } catch (err) {
        // The consultation is counted already: the token lets the general fallback questions go on to the PRD.
        if (err instanceof HttpError) err.extra = { ...err.extra, session };
        throw err;
      }
    } else {
      const sid = quota.session(body.session);
      const ai = { meter: quota.meter, user: Quota.user(sid) };
      if (body.mode === 'prd' && body.previous) await quota.spend(sid, 'prdRevise');
      await quota.spend(sid, body.mode);
      await quota.checkBudget();
      if (body.mode === 'followup') {
        response = json(await followup(body.locale, body, ai));
      } else if (body.mode === 'prd') {
        response = json({ prd: await prdFor(body.locale, body, ai) });
      } else {
        const scope = await scopeFor(body.locale, body, ai);
        response = json({ scope, sig: signScope(scope) });
      }
    }
    if (import.meta.env.DEV && process.env.SKYLAND_FIXTURES === '1') response.headers.set('X-Skyland-Fixture', '1');
    return response;
  } catch (err) {
    return errorResponse(err);
  }
};
