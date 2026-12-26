import type { APIRoute } from 'astro';
import { clientIp, errorResponse, json, rateLimit, readJson, HttpError } from '../../lib/guard';
import { createMockup } from '../../lib/openai';
import { Quota, quotaStore } from '../../lib/quota';
import { MockupRequestSchema } from '../../lib/schemas';

export const prerender = false;

/** The homepage mockup of a chat consultation: one of its AI steps, so it needs the consultation token too. */
export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const ip = clientIp(request);
    const body = MockupRequestSchema.parse(await readJson(request, undefined, { requireOrigin: true }));
    if (body.website) throw new HttpError(400, 'bad_request');
    if (!body.plan && !body.scope) throw new HttpError(400, 'bad_input');
    rateLimit(`ai:${ip}`, 12);
    const quota = new Quota(quotaStore(locals));
    await quota.burst(ip);
    const sid = quota.session(body.session);
    await quota.spend(sid, 'mockup');
    await quota.checkBudget();
    return json({ mockup: await createMockup(body.locale, body.description, { plan: body.plan, scope: body.scope }, { meter: quota.meter, user: Quota.user(sid) }) });
  } catch (err) {
    return errorResponse(err);
  }
};
