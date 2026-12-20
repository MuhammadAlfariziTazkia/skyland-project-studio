// Server-only secrets: read at runtime from process.env (Cloudflare vars/secrets via nodejs_compat).
// `astro dev` gets .env* values into process.env from the dev-env integration in astro.config.mjs.
// Never index import.meta.env by a dynamic name here: Astro then inlines every variable from .env*
// (API keys, SMTP password) into the server bundle.
export function env(name: string): string {
  // Local browser tests must not inherit live credentials from .env.local.
  if (import.meta.env.DEV && process.env.SKYLAND_FIXTURES === '1' &&
      ['OPENAI_API_KEY', 'GMAIL_APP_PASSWORD', 'TURNSTILE_SECRET_KEY'].includes(name)) return '';
  return process.env[name] || '';
}
