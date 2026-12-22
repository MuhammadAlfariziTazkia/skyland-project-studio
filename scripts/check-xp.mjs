// Experimental mode checks: runs against a dev or preview server and sends nothing anywhere.
// Usage: node scripts/check-xp.mjs http://localhost:4321 [--shots]
//
// Asserts: the mode is applied before first paint (no flash of Light), survives navigation and switching
// back, the invitation shows once per device and never to headless browsers, reduced motion keeps the stage
// still, a browser without WebGL keeps the CSS horizon, no page overflows sideways in either mode, and key
// text keeps AA contrast on the dark surfaces. --shots also saves every page × width × mode to .shots/xp/.
// Screenshots are for eyes, not assertions: what they show is not checked beyond the list above.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const base = (process.argv[2] || 'http://localhost:4321').replace(/\/$/, '');
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'local servers only');
const shots = process.argv.includes('--shots');
const executablePath =
  process.env.CHROME_PATH ||
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/google-chrome');
// A desktop Chrome UA without "Headless": the invitation is deliberately hidden from automated browsers.
const HUMAN_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const PAGES = (process.env.PAGES || [
  '/', '/id/', '/ja/', '/consult/', '/id/konsultasi/',
  '/services/company-profile-website/', '/concepts/barbershop-booking-website/', '/privacy/',
].join(',')).split(',').filter(Boolean);
const WIDTHS = (process.env.WIDTHS || '375,768,1440').split(',').map(Number);

let failures = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    failures++;
    console.log(`✗ ${name}\n    ${String(err.message || err).split('\n').join('\n    ')}`);
  }
};

/** Seeds storage before any page script. `lang` stops the automatic language redirect; frames are skipped. */
const seed = (theme, extra = {}) => ({
  script: ({ theme, extra }) => {
    if (window.top !== window) return;
    try {
      localStorage.setItem('skyland-lang', 'en');
      if (theme) localStorage.setItem('skyland-theme', theme);
      for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
    } catch {}
    // Record what the document looked like at DOMContentLoaded, before any deferred module ran.
    document.addEventListener('DOMContentLoaded', () => {
      window.__xpAtDcl = document.documentElement.getAttribute('data-theme');
    });
  },
  arg: { theme, extra },
});

const newPage = async (browser, { theme = null, extra = {}, width = 1440, ua, reducedMotion } = {}) => {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 700 ? 800 : 900 },
    locale: 'en-US',
    timezoneId: 'UTC',
    ...(ua ? { userAgent: ua } : {}),
    ...(reducedMotion ? { reducedMotion } : {}),
  });
  const page = await ctx.newPage();
  const s = seed(theme, extra);
  await page.addInitScript(s.script, s.arg);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  return page;
};

const browser = await chromium.launch({ executablePath });
if (shots) mkdirSync('.shots/xp', { recursive: true });

try {
  await check('Experimental is applied before first paint (no flash of Light)', async () => {
    for (const path of ['/', '/consult/', '/privacy/']) {
      const page = await newPage(browser, { theme: 'xp' });
      await page.goto(base + path, { waitUntil: 'domcontentloaded' });
      assert.equal(await page.evaluate(() => window.__xpAtDcl), 'xp', `${path}: data-theme missing at DOMContentLoaded`);
      assert.equal(await page.getAttribute('meta[name="theme-color"]', 'content'), '#05070d', `${path}: theme-color`);
      await page.context().close();
    }
  });

  await check('Light stays the default, even for a dark-mode device', async () => {
    const page = await newPage(browser);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    assert.equal(await page.getAttribute('html', 'data-theme'), null);
    assert.equal(await page.getAttribute('.xp-tg', 'aria-checked'), 'false');
    await page.context().close();
  });

  await check('The switch is named for assistive tech on phones and desktops', async () => {
    for (const width of [375, 1440]) {
      const page = await newPage(browser, { width });
      await page.goto(base + '/', { waitUntil: 'networkidle' });
      const sw = page.getByRole('switch', { name: 'Experimental', exact: true });
      assert.ok(await sw.isVisible(), `no visible switch named "Experimental" at ${width}px`);
      await page.context().close();
    }
  });

  await check('The switch persists across pages and switches back', async () => {
    const page = await newPage(browser);
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.click('.site-header .xp-tg');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'xp');
    assert.equal(await page.evaluate(() => localStorage.getItem('skyland-theme')), 'xp');
    assert.equal(await page.getAttribute('.xp-tg', 'aria-checked'), 'true');
    // The 3D module is fetched lazily and drives the stage once loaded.
    await page.waitForFunction(() => document.querySelector('[data-xp-stage]')?.style.getPropertyValue('--p') !== '', null, { timeout: 5000 });
    await page.goto(base + '/consult/', { waitUntil: 'networkidle' });
    assert.equal(await page.getAttribute('html', 'data-theme'), 'xp', 'mode lost on navigation');
    await page.click('.site-header .xp-tg');
    await page.waitForFunction(() => !document.documentElement.dataset.theme);
    assert.equal(await page.evaluate(() => localStorage.getItem('skyland-theme')), 'light');
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  await check('The invitation shows once, then never again', async () => {
    const page = await newPage(browser, { ua: HUMAN_UA });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-xp-invite]:not([hidden])', { timeout: 6000 });
    assert.ok(await page.isVisible('[data-xp-invite] [data-xp-accept]'));
    const box = await page.locator('[data-xp-invite]').boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 1440, 'invitation off screen');
    await page.click('[data-xp-later]');
    await page.waitForSelector('[data-xp-invite]', { state: 'hidden' });
    assert.equal(await page.evaluate(() => localStorage.getItem('skyland-xp-invite')), 'dismissed');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(3600);
    assert.ok(await page.isHidden('[data-xp-invite]'), 'invitation came back after dismissal');
    await page.context().close();
  });

  await check('Accepting the invitation switches the mode; inner pages never invite', async () => {
    const page = await newPage(browser, { ua: HUMAN_UA, width: 375 });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-xp-invite]:not([hidden])', { timeout: 6000 });
    const box = await page.locator('[data-xp-invite]').boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 375, `invitation off screen on a phone: ${JSON.stringify(box)}`);
    await page.click('[data-xp-accept]');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'xp');
    await page.context().close();

    const inner = await newPage(browser, { ua: HUMAN_UA });
    await inner.goto(base + '/consult/', { waitUntil: 'networkidle' });
    await inner.waitForTimeout(3600);
    assert.equal(await inner.locator('[data-xp-invite]').count(), 0);
    await inner.context().close();
  });

  await check('Headless browsers are never invited', async () => {
    const page = await newPage(browser);
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(3600);
    assert.ok(await page.isHidden('[data-xp-invite]'));
    await page.context().close();
  });

  await check('Reduced motion: the stage stays apart and still while scrolling', async () => {
    const page = await newPage(browser, { theme: 'xp', reducedMotion: 'reduce' });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.evaluate(() => scrollTo(0, 500));
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => document.querySelector('[data-xp-stage]').style.getPropertyValue('--p')), '0');
    await page.context().close();
  });

  await check('Scrolling merges the stage on a normal device', async () => {
    const page = await newPage(browser, { theme: 'xp' });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await page.evaluate(() => scrollTo(0, 700));
    await page.waitForTimeout(400);
    const p = Number(await page.evaluate(() => document.querySelector('[data-xp-stage]').style.getPropertyValue('--p')));
    assert.ok(p > 0.5, `--p after scrolling is ${p}`);
    await page.context().close();
  });

  await check('Without WebGL the CSS horizon remains and nothing throws', async () => {
    const noGl = await chromium.launch({ executablePath, args: ['--disable-3d-apis', '--disable-webgl'] });
    try {
      const page = await newPage(noGl, { theme: 'xp' });
      await page.goto(base + '/', { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      assert.equal(await page.locator('.xp-sky-gl.gl-on').count(), 0);
      assert.ok(await page.isVisible('.xp-sky-arc'));
      assert.deepEqual(page.errors, []);
    } finally {
      await noGl.close();
    }
  });

  await check('Key text keeps AA contrast in Experimental', async () => {
    const page = await newPage(browser, { theme: 'xp' });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    const bad = await page.evaluate(() => {
      const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
      const lum = ([r, g, b]) => {
        const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const bgOf = (el) => {
        for (let n = el; n; n = n.parentElement) {
          const c = rgb(getComputedStyle(n).backgroundColor);
          if (c.length >= 3 && (c[3] ?? 1) > 0.9) return c;
        }
        return [5, 7, 13];
      };
      const out = [];
      const SEL = ['#top .lead', '#top .check', '#services .lead', '#services .info p', '#how .txt span', '#work .block p', '#why .promise > span:last-child', '#faq details p', '#faq summary', '.footer .col a', '.footer .bottom'];
      for (const sel of SEL) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const fg = lum(rgb(getComputedStyle(el).color));
        const bg = lum(bgOf(el));
        const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
        if (ratio < 4.5) out.push(`${sel} ${ratio.toFixed(2)}`);
      }
      return out;
    });
    assert.deepEqual(bad, []);
    await page.context().close();
  });

  await check(`No sideways overflow (${PAGES.length} pages × ${WIDTHS.join('/')} × light/xp)`, async () => {
    const over = [];
    for (const theme of [null, 'xp']) {
      for (const width of WIDTHS) {
        const page = await newPage(browser, { theme, width });
        for (const path of PAGES) {
          await page.goto(base + path, { waitUntil: 'networkidle' });
          const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (o > 0) over.push(`${path} @${width} ${theme ?? 'light'}: ${o}px`);
          if (page.errors.length) over.push(`${path} @${width} ${theme ?? 'light'}: ${page.errors.join('; ')}`);
          page.errors.length = 0;
          if (shots) {
            const name = `${theme ?? 'light'}-${width}-${path.replace(/\W+/g, '_') || 'home'}.png`;
            await page.waitForTimeout(1200);
            await page.screenshot({ path: `.shots/xp/${name}` });
          }
        }
        await page.context().close();
      }
    }
    assert.deepEqual(over, []);
  });
} finally {
  await browser.close();
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll Experimental mode checks passed');
process.exit(failures ? 1 : 0);
