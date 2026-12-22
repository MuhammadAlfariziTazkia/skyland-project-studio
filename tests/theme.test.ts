import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { xpStrings } from '../src/i18n/xp';
import { LOCALES } from '../src/lib/schemas';
import { THEME_COLOR, THEME_KEY, ambientAllowed, mergeProgress, parseTheme, shouldInvite } from '../src/lib/theme';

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
    expect(ambientAllowed({ ...base, saveData: true })).toBe(false);
    expect(ambientAllowed({ ...base, coarsePointer: true, cores: 4 })).toBe(false);
    expect(ambientAllowed({ ...base, coarsePointer: true, cores: 8 })).toBe(true);
    // Unknown core count (0) is not treated as low-end.
    expect(ambientAllowed({ ...base, coarsePointer: true, cores: 0 })).toBe(true);
  });
});

describe('mergeProgress', () => {
  it('stays apart until the stage passes the header, then merges over the range and clamps', () => {
    expect(mergeProgress(400, 72, 300)).toBe(0);
    expect(mergeProgress(72, 72, 300)).toBe(0);
    expect(mergeProgress(-78, 72, 300)).toBeCloseTo(0.5);
    expect(mergeProgress(-1000, 72, 300)).toBe(1);
    expect(mergeProgress(10, 72, 0)).toBe(1);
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
      for (const v of [s.label, s.row, s.toXp, s.toLight, s.hint, ...Object.values(s.invite), ...s.layers]) {
        expect(v.trim().length, `${l}`).toBeGreaterThan(0);
      }
      expect(s.layers).toHaveLength(3);
    }
  });
});
