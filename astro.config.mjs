// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';
import { alternatesFor } from './src/i18n/routes.ts';

const { PUBLIC_SITE_URL } = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');
const site = (PUBLIC_SITE_URL || 'http://localhost:4321').replace(/\/$/, '');

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  // Pages are prerendered and served as static assets; only src/pages/api/* runs in the Worker.
  // Images are optimised with sharp at build time (the Worker never resizes images).
  // The custom entry adds the Durable Object that keeps the AI quota counters (src/lib/quota-do.ts).
  adapter: cloudflare({ imageService: 'compile', workerEntryPoint: { path: 'src/worker.ts', namedExports: ['QuotaCounter'] } }),
  integrations: [
    {
      // Dev only: copy .env* into process.env so server code reads secrets the same way it does on
      // Cloudflare (src/lib/env.ts), without touching import.meta.env (which would inline them in builds).
      name: 'dev-env',
      hooks: {
        'astro:server:setup': () => {
          for (const [k, v] of Object.entries(loadEnv('development', process.cwd(), ''))) process.env[k] ??= v;
        },
      },
    },
    preact(),
    sitemap({
      filter: (page) => !page.includes('/api/'),
      serialize(item) {
        const links = alternatesFor(new URL(item.url).pathname, site);
        return links ? { ...item, links } : item;
      },
    }),
  ],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  vite: {
    plugins: [
      {
        // Cloudflare static assets serve public/samples/<name>/index.html at /samples/<name>/; mirror that in `astro dev`.
        name: 'samples-dir-index',
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            const m = req.url?.match(/^(\/samples\/[\w-]+)\/?(\?.*)?$/);
            if (m) req.url = `${m[1]}/index.html${m[2] ?? ''}`;
            next();
          });
        },
      },
    ],
  },
});
