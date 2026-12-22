// Experimental mode ("Skyland After Dark"): the second look of the site, offered beside Light instead of a
// dark mode. Pure helpers shared by the header script and tests; no DOM access here.
//
// The choice lives in localStorage so prerendered, CDN-cached pages can honour it. Base.astro applies it in
// an inline <head> script before first paint; that script repeats THEME_KEY and the 'xp' value by hand
// (it cannot import), so keep the two in step.

export type Theme = 'light' | 'xp';

/** The visitor's choice. Absent means they never chose, which is different from choosing Light. */
export const THEME_KEY = 'skyland-theme';
/** Set once the invitation has been shown, accepted or dismissed; it never shows again on this device. */
export const INVITE_KEY = 'skyland-xp-invite';
/** Set once the "you can switch back here" hint has been shown after the first switch to Experimental. */
export const HINT_KEY = 'skyland-xp-hint';

export const THEME_COLOR: Record<Theme, string> = { light: '#2459e0', xp: '#05070d' };

export function parseTheme(stored: string | null | undefined): Theme {
  return stored === 'xp' ? 'xp' : 'light';
}

// Automated visitors (crawlers, link previews, Lighthouse, Playwright's headless Chrome) never see the
// invitation: it would cover part of every screenshot the repo's audit scripts take.
const AUTOMATED = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;

export interface InviteContext {
  /** Only the home pages invite: deeper pages are reached with a task in mind. */
  isHome: boolean;
  /** Raw THEME_KEY value. Any value means the visitor already chose, so there is nothing to invite to. */
  theme: string | null;
  /** Raw INVITE_KEY value. */
  invite: string | null;
  userAgent: string;
}

export function shouldInvite(c: InviteContext): boolean {
  if (!c.isHome) return false;
  if (c.theme !== null || c.invite !== null) return false;
  return !AUTOMATED.test(c.userAgent);
}

export interface FxContext {
  reducedMotion: boolean;
  saveData: boolean;
  coarsePointer: boolean;
  cores: number;
}

/** Whether the ambient WebGL horizon runs. The CSS 3D stage is cheap and always runs; this is the costly part. */
export function ambientAllowed(c: FxContext): boolean {
  if (c.saveData) return false;
  if (c.coarsePointer && c.cores > 0 && c.cores <= 4) return false;
  return true;
}

/**
 * How far the exploded hero layers have merged, 0 (apart) to 1 (one flat website), from the stage's
 * position in the viewport. Stays 0 until the stage's top passes `start` (just under the sticky header),
 * then merges over `range` pixels of scrolling. Measured from the stage, not from scrollY, so on phones —
 * where the stage sits below the copy — the visitor sees it apart before it merges.
 */
export function mergeProgress(stageTop: number, start: number, range: number): number {
  if (range <= 0) return stageTop < start ? 1 : 0;
  return Math.min(1, Math.max(0, (start - stageTop) / range));
}
