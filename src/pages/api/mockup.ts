import type { APIRoute } from 'astro';
import { clientIp, errorResponse, json, rateLimit, readJson, HttpError } from '../../lib/guard';
import { createMockup } from '../../lib/openai';
import { MockupRequestSchema } from '../../lib/schemas';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = MockupRequestSchema.parse(await readJson(request));
    if (!body.plan && !body.scope) throw new HttpError(400, 'bad_input');
    rateLimit(`ai:${clientIp(request)}`, 12);
    return json({ mockup: await createMockup(body.locale, body.description, { plan: body.plan, scope: body.scope }) });
  } catch (err) {
    return errorResponse(err);
  }
};
