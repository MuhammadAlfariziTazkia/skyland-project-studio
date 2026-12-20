// Server-only secrets: read at runtime from process.env (Vercel), falling back to Vite's
// import.meta.env so `.env` files work in `astro dev`.
export function env(name: string): string {
  // Local browser tests must not inherit live credentials from .env.local.
  if (import.meta.env.DEV && process.env.SKYLAND_FIXTURES === '1' &&
      ['OPENAI_API_KEY', 'GMAIL_APP_PASSWORD', 'TURNSTILE_SECRET_KEY'].includes(name)) return '';
  return process.env[name] || (import.meta.env as Record<string, string | undefined>)[name] || '';
}
