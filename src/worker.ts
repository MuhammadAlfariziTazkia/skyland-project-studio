import type { SSRManifest } from 'astro';
import { App } from 'astro/app';
import { handle } from '@astrojs/cloudflare/handler';
import { QuotaCounter } from './lib/quota-do';

/**
 * The Worker entry (astro.config.mjs → workerEntryPoint): the adapter's own handler, plus the Durable Object
 * class that keeps the AI quota counters (binding QUOTA in wrangler.jsonc).
 */
export function createExports(manifest: SSRManifest) {
  const app = new App(manifest);
  return {
    default: {
      fetch: (request: Request, env: Record<string, unknown>, ctx: { waitUntil(p: Promise<unknown>): void }) =>
        handle(manifest, app, request as never, env as never, ctx as never),
    },
    QuotaCounter,
  };
}
