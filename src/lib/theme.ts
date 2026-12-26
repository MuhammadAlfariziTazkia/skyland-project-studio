// Experimental mode ("Developer Studio"): the second look of the site, offered beside Light instead of a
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

export const THEME_COLOR: Record<Theme, string> = { light: '#2459e0', xp: '#0b0c0e' };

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

/** Avoid downloading the renderer if the static composition is preferable. */
export function ambientAllowed(c: FxContext): boolean {
  return !c.reducedMotion && !c.saveData && !(c.coarsePointer && c.cores > 0 && c.cores <= 4);
}

// The track scrolls past a sticky stage. Finish early to leave time to see the completed website.
export function mergeProgress(trackTop: number, stickyTop: number, travel: number): number {
  if (travel <= 0) return 0;
  const t = Math.min(1, Math.max(0, (stickyTop - trackTop) / (travel * 0.78)));
  return t * t * (3 - 2 * t);
}

/** A full desk → website merge never plays faster than this, however fast the page is scrolled. */
export const MERGE_MIN_MS = 900;

/** Shown progress eases toward the scroll target, capped at one full merge per MERGE_MIN_MS. */
export function chaseProgress(shown: number, target: number, dt: number): number {
  const diff = target - shown;
  if (Math.abs(diff) < 0.0005) return target;
  const step = Math.min(64, Math.max(0, dt));
  const eased = Math.abs(diff) * (1 - Math.exp(-step / 140));
  return shown + Math.sign(diff) * Math.min(eased, step / MERGE_MIN_MS);
}

// ── Flick gate: a fast scroll down through the merge glides to the finished website instead of skipping it.
/** Where the glide lands, as a share of the travel: the merge ends at 78%, the stage stays sticky to 100%. */
export const GATE_LAND = 0.89;
/** Finger speed (px/ms) at release that counts as a flick. */
export const TOUCH_FLICK = 0.7;
const FLICK_WINDOW_MS = 120;

/** Wheel delta in px, whatever unit the device reports. */
export function wheelPx(deltaY: number, deltaMode: number, pageHeight: number): number {
  return deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * pageHeight : deltaY;
}

/** Downward px within the recent window that make a scroll "fast". The phone zone is only ~270px. */
export function flickThreshold(span: number): number {
  return Math.min(220, span * 0.4);
}

/** True when recent downward wheel movement adds up to a flick; slow scrolling stays a scrub. */
export function isFlick(samples: { t: number; dy: number }[], now: number, threshold: number): boolean {
  let sum = 0;
  for (const s of samples) if (now - s.t <= FLICK_WINDOW_MS) sum += s.dy;
  return sum >= threshold;
}

/** A glide over the whole zone takes 1s; a shorter remainder is quicker, never abrupt. */
export function gateDuration(from: number, land: number, span: number): number {
  if (span <= 0) return 450;
  return Math.min(1000, Math.max(450, (1000 * (land - from)) / span));
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
