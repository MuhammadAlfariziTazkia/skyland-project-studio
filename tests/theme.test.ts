import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { xpStrings } from '../src/i18n/xp';
import { LOCALES } from '../src/lib/schemas';
import {
  GATE_LAND, MERGE_MIN_MS, THEME_COLOR, THEME_KEY, TOUCH_FLICK, ambientAllowed, chaseProgress, easeInOutCubic,
  flickThreshold, gateDuration, isFlick, mergeProgress, parseTheme, shouldInvite, wheelPx,
} from '../src/lib/theme';

const HUMAN = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const invite = (over: Partial<Parameters<typeof shouldInvite>[0]> = {}) =>
  shouldInvite({ isHome: true, theme: null, invite: null, userAgent: HUMAN, ...over });

describe('parseTheme', () => {
  it('only an explicit xp turns Experimental on; anything else is Light', () => {
    expect(parseTheme('xp')).toBe('xp');
    for (const v of [null, undefined, '', 'light', 'dark', 'XP', 'true']) expect(parseTheme(v)).toBe('light');
  });
});

describe('shouldInvite', () => {
  it('invites a first-time human visitor on a home page', () => {
    expect(invite()).toBe(true);
  });

  it('never invites twice, nor someone who already chose a mode', () => {
    for (const v of ['shown', 'dismissed', 'accepted', 'timeout', 'toggled']) expect(invite({ invite: v })).toBe(false);
    // Choosing Light is a choice too: the invitation is for people who never touched the switch.
    expect(invite({ theme: 'light' })).toBe(false);
    expect(invite({ theme: 'xp' })).toBe(false);
  });

  it('stays on the home pages', () => {
    expect(invite({ isHome: false })).toBe(false);
  });

  it('skips crawlers, previews, Lighthouse and headless browsers so audits never capture the card', () => {
    for (const ua of [
      'Googlebot/2.1 (+http://www.google.com/bot.html)',
      'facebookexternalhit/1.1 Preview',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36',
      'Mozilla/5.0 Chrome-Lighthouse',
    ]) expect(invite({ userAgent: ua })).toBe(false);
  });
});

describe('ambientAllowed', () => {
  const base = { reducedMotion: false, saveData: false, coarsePointer: false, cores: 8 };
  it('runs on an ordinary device and spares data savers and low-end phones', () => {
    expect(ambientAllowed(base)).toBe(true);
    expect(ambientAllowed({ ...base, reducedMotion: true })).toBe(false);
    expect(ambientAllowed({ ...base, saveData: true })).toBe(false);
    expect(ambientAllowed({ ...base, coarsePointer: true, cores: 4 })).toBe(false);
    expect(ambientAllowed({ ...base, coarsePointer: true, cores: 8 })).toBe(true);
    // Unknown core count (0) is not treated as low-end.
    expect(ambientAllowed({ ...base, coarsePointer: true, cores: 0 })).toBe(true);
  });
});

describe('mergeProgress', () => {
  it('merges while sticky, then holds the final view for the last 22%', () => {
    expect(mergeProgress(400, 72, 300)).toBe(0);
    expect(mergeProgress(72, 72, 300)).toBe(0);
    expect(mergeProgress(-45, 72, 300)).toBeCloseTo(0.5);
    expect(mergeProgress(-162, 72, 300)).toBe(1);
    expect(mergeProgress(-1000, 72, 300)).toBe(1);
    expect(mergeProgress(10, 72, 0)).toBe(0);
  });
});

describe('chaseProgress', () => {
  const play = (from: number, to: number, dt = 16) => {
    let shown = from, ms = 0, overshoot = false;
    while (shown !== to && ms < 10_000) {
      shown = chaseProgress(shown, to, dt);
      ms += dt;
      if (from < to ? shown > to : shown < to) overshoot = true;
    }
    return { shown, ms, overshoot };
  };
  it('a full merge takes at least MERGE_MIN_MS, however far the page jumped', () => {
    const run = play(0, 1);
    expect(run.shown).toBe(1);
    expect(run.overshoot).toBe(false);
    expect(run.ms).toBeGreaterThanOrEqual(MERGE_MIN_MS);
    expect(run.ms).toBeLessThan(MERGE_MIN_MS * 2);
  });
  it('plays back the same way when scrolling up', () => {
    const down = play(0, 1), up = play(1, 0);
    expect(up).toEqual({ shown: 0, ms: down.ms, overshoot: false });
  });
  it('settles on the target and clamps long frames such as a tab switch', () => {
    expect(chaseProgress(0.4, 0.4, 16)).toBe(0.4);
    expect(chaseProgress(0.6, 0.6002, 16)).toBe(0.6002);
    expect(chaseProgress(0, 1, 5000)).toBeCloseTo(64 / MERGE_MIN_MS);
    expect(chaseProgress(0.5, 1, -20)).toBe(0.5);
  });
});

describe('flick gate', () => {
  it('normalises wheel units to px', () => {
    expect(wheelPx(100, 0, 900)).toBe(100);
    expect(wheelPx(3, 1, 900)).toBe(48);
    expect(wheelPx(1, 2, 900)).toBe(900);
  });
  it('the threshold fits the short phone zone', () => {
    expect(flickThreshold(600)).toBe(220);
    expect(flickThreshold(300)).toBe(120);
  });
  it('only recent downward movement adds up to a flick', () => {
    const fast = [{ t: 0, dy: 120 }, { t: 40, dy: 120 }];
    expect(isFlick(fast, 60, 220)).toBe(true);
    // One mouse-wheel notch, or slow trackpad steps, keep scrubbing.
    expect(isFlick([{ t: 0, dy: 100 }], 10, 220)).toBe(false);
    expect(isFlick([{ t: 0, dy: 150 }, { t: 200, dy: 150 }], 210, 220)).toBe(false);
    // Upward movement cancels downward movement.
    expect(isFlick([...fast, { t: 50, dy: -200 }], 60, 220)).toBe(false);
  });
  it('glides the whole zone in 1s and never abruptly', () => {
    expect(gateDuration(0, 600, 600)).toBe(1000);
    expect(gateDuration(300, 600, 600)).toBe(500);
    expect(gateDuration(590, 600, 600)).toBe(450);
    expect(gateDuration(0, 600, 0)).toBe(450);
  });
  it('eases in and out', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1);
  });
  it('lands inside the sticky hold, after the merge', () => {
    expect(GATE_LAND).toBeGreaterThan(0.78);
    expect(GATE_LAND).toBeLessThan(1);
    expect(TOUCH_FLICK).toBeGreaterThan(0);
  });
});

describe('pre-paint script', () => {
  // Base.astro repeats the storage key and colour by hand because an inline script cannot import.
  const base = readFileSync(new URL('../src/layouts/Base.astro', import.meta.url), 'utf8');
  it('uses the same key, value and theme colour as src/lib/theme.ts', () => {
    expect(base).toContain(`localStorage.getItem('${THEME_KEY}') === 'xp'`);
    expect(base).toContain(`'content', '${THEME_COLOR.xp}'`);
    expect(base).toContain(`name="theme-color" content="${THEME_COLOR.light}"`);
  });
});

describe('xp strings', () => {
  it('fills every string in every locale, with three layer labels', () => {
    for (const l of LOCALES) {
      const s = xpStrings[l];
      for (const v of [s.scene, s.label, s.row, s.toXp, s.toLight, s.hint, ...Object.values(s.invite), ...s.layers]) {
        expect(v.trim().length, `${l}`).toBeGreaterThan(0);
      }
      expect(s.layers).toHaveLength(3);
    }
  });
});
