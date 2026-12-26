// Experimental mode checks: runs against a dev or preview server and sends nothing anywhere.
// Usage: node scripts/check-xp.mjs http://localhost:4321 [--shots]
//
// Asserts: the mode is applied before first paint (no flash of Light), survives navigation and switching
// back, the invitation shows once per device and never to headless browsers, reduced motion keeps the stage
// still, a browser without WebGL keeps the studio poster, no page overflows sideways in either mode, and key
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

async function checkPoster(page) {
  assert.ok(await page.isVisible('.xp-still'));
  await page.locator('.xp-still').evaluate(async el => {
    const style = getComputedStyle(el);
    const img = new Image();
    img.src = style.backgroundImage.slice(5, -2);
    await img.decode();
    if (style.opacity !== '1' || img.naturalWidth < 600) throw Error('Missing or hidden poster');
  });
}

const browser = await chromium.launch({ executablePath });
if (shots) mkdirSync('.shots/xp', { recursive: true });

try {
  await check('Experimental is applied before first paint (no flash of Light)', async () => {
    for (const path of ['/', '/consult/', '/privacy/']) {
      const page = await newPage(browser, { theme: 'xp' });
      await page.goto(base + path, { waitUntil: 'domcontentloaded' });
      assert.equal(await page.evaluate(() => window.__xpAtDcl), 'xp', `${path}: data-theme missing at DOMContentLoaded`);
      assert.equal(await page.getAttribute('meta[name="theme-color"]', 'content'), '#0b0c0e', `${path}: theme-color`);
      await page.context().close();
    }
  });

  await check('Light stays the default, even for a dark-mode device', async () => {
    const page = await newPage(browser);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    assert.equal(await page.getAttribute('html', 'data-theme'), null);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').some(e => /xp-studio|[/]studio[/]|three\.js/.test(e.name))), false);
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

  await check('Reduced motion: the desk stays still while scrolling', async () => {
    const page = await newPage(browser, { theme: 'xp', reducedMotion: 'reduce' });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await checkPoster(page);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').some(e => /xp-studio|studio-textures/.test(e.name))), false);
    await page.evaluate(() => scrollTo(0, 500));
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => document.querySelector('[data-xp-stage]').style.getPropertyValue('--p')), '0');
    await page.context().close();
  });

  await check('Desk stays in view through zoom on desktop and mobile', async () => {
    for (const width of [390, 844, 1440]) {
      const page = await newPage(browser, { theme: 'xp', width });
      if (width === 844) await page.setViewportSize({ width, height: 390 });
      await page.goto(base + '/id/', { waitUntil: 'networkidle' });
      if (await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
        await page.waitForSelector('.xp-stage.has-gl', { timeout: 5000 });
      }
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => {
        const stage = document.querySelector('[data-xp-stage]');
        const track = stage.parentElement;
        const start = track.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top);
        return {
          cta: document.querySelector('#top .btn-primary').getBoundingClientRect().bottom,
          initial: (innerHeight - stage.getBoundingClientRect().top) / stage.clientHeight,
          height: innerHeight, start, travel: track.clientHeight - stage.clientHeight,
        };
      });
      assert.ok(layout.cta <= layout.height && layout.initial > (width < 700 ? .65 : .35), JSON.stringify(layout));
      for (const f of [0, .195, .39, .585, .82]) {
        await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), layout.start + layout.travel * f);
        const t = Math.min(1, f / .78);
        // Shown progress eases toward the scroll position, so wait for it to settle.
        await page.waitForFunction(
          (want) => Math.abs(Number(document.querySelector('[data-xp-stage]').style.getPropertyValue('--p')) - want) < .03,
          t*t*(3-2*t), { timeout: 2000 },
        ).catch(() => {});
        const { progress, visible } = await page.evaluate(() => {
          const stage = document.querySelector('[data-xp-stage]');
          const rect = stage.getBoundingClientRect();
          const top = document.querySelector('header').getBoundingClientRect().bottom;
          return { progress: Number(stage.style.getPropertyValue('--p')),
            visible: (Math.min(innerHeight, rect.bottom) - Math.max(top, rect.top)) / rect.height };
        });
        assert.ok(Math.abs(progress - t*t*(3-2*t)) < .03 && visible >= .8, JSON.stringify({ width, f, progress, visible }));
      }
      if (await page.locator('.xp-stage.has-gl').count()) {
        await page.evaluate(() => document.querySelector('#services').scrollIntoView({ behavior: 'instant' }));
        await page.waitForTimeout(180);
        await page.evaluate(() => {
          const target = document.querySelector('#work .case .visual');
          scrollBy({ top: target.getBoundingClientRect().top - innerHeight * .8, behavior: 'instant' });
        });
        await page.waitForSelector('#work .case .visual.present', { timeout: 2000 });
        assert.equal(await page.locator('.xp-object canvas[data-xp-studio]').count(), 1);
      }
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  await check('A fast flick glides through the merge; slow scrolling still scrubs', async () => {
    for (const width of [390, 1440]) {
      const page = await newPage(browser, { theme: 'xp', width });
      await page.goto(base + '/', { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      // Where the glide lands: GATE_LAND (89%) of the travel past the point the stage sticks.
      const land = () => page.evaluate(() => {
        const stage = document.querySelector('[data-xp-stage]');
        const track = stage.parentElement;
        const start = scrollY + track.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top);
        return start + .89 * (track.clientHeight - stage.clientHeight);
      });
      const target = await land();
      await page.evaluate(() => {
        window.__ps = [];
        window.__gate = false;
        const s = document.querySelector('[data-xp-stage]');
        const tick = () => {
          window.__ps.push(Number(s.style.getPropertyValue('--p')));
          window.__gate ||= document.documentElement.classList.contains('xp-gate');
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await page.mouse.move(width / 2, 400);
      // (b) Slow steps stay a scrub: no glide, the page moves by the wheel alone.
      for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 40); await page.waitForTimeout(180); }
      const slow = await page.evaluate(() => ({ y: scrollY, gate: window.__gate }));
      assert.ok(!slow.gate && slow.y > 100 && slow.y < 200, JSON.stringify({ width, slow }));
      // (a) One big flick glides to the finished website and plays the merge on the way.
      await page.evaluate(() => { window.__ps = []; });
      await page.mouse.wheel(0, 3000);
      await page.waitForTimeout(1300);
      // The merge catches up after landing; headless software GL renders slow frames, so wait for it.
      await page.waitForFunction(() => window.__ps.at(-1) === 1, null, { timeout: 5000 }).catch(() => {});
      const fast = await page.evaluate(() => ({ y: scrollY, ps: window.__ps, gate: window.__gate,
        held: document.documentElement.classList.contains('xp-gate') }));
      const between = fast.ps.filter((v) => v > .05 && v < .95).length;
      assert.ok(fast.gate && !fast.held && Math.abs(fast.y - target) <= 6, JSON.stringify({ width, target, y: fast.y }));
      assert.ok(between >= 10 && fast.ps.at(-1) === 1, JSON.stringify({ width, between, last: fast.ps.at(-1) }));
      // Once there, scrolling carries on past the hero.
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(800);
      assert.ok(await page.evaluate((y) => scrollY > y + 200, target), 'scroll continues after the glide');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  await check('Switching preserves the service selection, position and keyboard controls', async () => {
    const page = await newPage(browser, { theme: 'xp', extra: { 'skyland-xp-hint': '1' } });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.querySelector('#services').scrollIntoView({ behavior: 'instant' }));
    const tab = page.locator('[data-svc-tab="2"]');
    await tab.click();
    await tab.press('ArrowDown');
    const selected = page.locator('[data-svc-tab="3"]');
    await page.waitForTimeout(4100);
    // Include the case where the section's top edge has already passed the sticky header.
    for (const [i, theme] of ['light','xp','light','xp'].entries()) {
      if (i === 2) await page.evaluate(() => scrollBy({
        top: document.querySelector('#services').getBoundingClientRect().top + 69, behavior: 'instant',
      }));
      assert.equal(await selected.getAttribute('aria-selected'), 'true');
      const before = await page.locator('#services').boundingBox();
      // locator.click() first scrolls the sticky control into view, changing the test's reading position.
      const toggle = await page.locator('.site-header .xp-tg').boundingBox();
      await page.mouse.click(toggle.x + toggle.width / 2, toggle.y + toggle.height / 2);
      await page.waitForFunction(t => (document.documentElement.dataset.theme || 'light') === t && !document.documentElement.classList.contains('xp-vt'), theme);
      assert.ok(Math.abs((await page.locator('#services').boundingBox()).y - before.y) < 5);
      assert.equal(await selected.getAttribute('aria-selected'), 'true');
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  await check('Without WebGL the studio poster remains and nothing throws', async () => {
    const noGl = await chromium.launch({ executablePath, args: ['--disable-3d-apis', '--disable-webgl'] });
    try {
      const page = await newPage(noGl, { theme: 'xp' });
      await page.goto(base + '/', { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      assert.equal(await page.locator('.xp-stage.has-gl').count(), 0);
      await checkPoster(page);
      assert.deepEqual(page.errors, []);
    } finally {
      await noGl.close();
    }
  });

  await check('Interrupted renderer request keeps the mobile poster and interactive content', async () => {
    const page = await newPage(browser, { theme: 'xp', width: 375 });
    let requested = false;
    await page.route('**/xp-studio*', route => { requested = true; return route.abort(); });
    await page.goto(base + '/id/', { waitUntil: 'networkidle' });
    if (await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) assert.ok(requested);
    await checkPoster(page);
    assert.ok(await page.isVisible('#top .btn-primary'));
    await page.selectOption('.xp-service-picker', '2');
    assert.ok(await page.isVisible('#svc-panel-2'));
    await page.click('[data-how-step="2"]');
    assert.ok(await page.isVisible('[data-how-view="2"]'));
    await page.click('[data-arrow="1"]');
    await page.waitForSelector('[data-dot="1"][aria-current="true"]', { timeout: 2500 });
    await page.click('[data-dot="0"]');
    await page.waitForSelector('[data-dot="0"][aria-current="true"]', { timeout: 2500 });
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  await check('Automatic previews, typing, pause, compact portrait and exclusive FAQ', async () => {
    await Promise.all([390, 1440].map(async width => {
      const page = await newPage(browser, {theme:'xp', width});
      try {
        await page.goto(base + '/id/', {waitUntil: 'networkidle'});
        const center = selector => page.locator(selector).evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
        await center('#services .viewport');
        await page.waitForSelector('#svc-panel-1:not([hidden])', {timeout:6000});
        assert.equal(await page.inputValue('.xp-service-picker'), '1');
        assert.equal(await page.locator('[data-svc-tab="1"]').getAttribute('aria-selected'), 'true');
        await page.locator('#services [data-playback]').click();
        await center('#how .panel-wrap');
        await page.waitForFunction(() => {
          const n = document.querySelector('[data-typed]').textContent.length;
          return n > 0 && n < 30 && n === Number(document.querySelector('[data-length]').textContent);
        }, null, {timeout:3500});
        await page.waitForFunction(() => document.querySelector('[data-typed]').textContent === 'Saya ingin website untuk kedai kopi.');
        for (const step of [1, 2, 3, 0]) {
          await page.waitForSelector('[data-how-step="' + step + '"][aria-pressed="true"]', {timeout:6200});
          assert.ok(await page.isVisible('[data-how-view="' + step + '"]'));
        }
        await page.locator('#how [data-playback]').click();
        await page.waitForTimeout(5000);
        assert.ok(await page.isVisible('[data-how-view="0"]'));
        await page.locator('#how [data-playback]').click();
        await page.waitForSelector('[data-how-view="1"]:not([hidden])', {timeout:6200});
        const photo = await page.locator('#why .photo').boundingBox();
        assert.ok(photo.width <= (width < 500 ? 80 : 128));
        assert.equal(await page.locator('#faq details[open]').count(), 1);
        await page.locator('#faq summary').nth(1).click();
        assert.equal(await page.locator('#faq details[open]').count(), 1);
        // The native open attribute changes immediately. The outgoing and incoming
        // details-content boxes finish their transitions on subsequent frames.
        await page.waitForSelector('#faq details:nth-child(2)[open] p', { state: 'visible', timeout: 2000 });
        await page.waitForSelector('#faq details:first-child p', { state: 'hidden', timeout: 2000 });
        await page.locator('#faq summary').nth(1).press('Enter');
        assert.equal(await page.locator('#faq details[open]').count(), 0);
        assert.deepEqual(page.errors, []);
      } finally { await page.context().close(); }
    }));
  });

  await check('Concepts rail never takes the page wheel; preview pans and pauses; xp gallery stage', async () => {
    for (const theme of [null, 'xp']) {
      for (const width of WIDTHS) {
        const page = await newPage(browser, { theme, width });
        const tag = `${theme || 'light'} ${width}px`;
        try {
          await page.goto(base + '/', { waitUntil: 'networkidle' });
          const rail = page.locator('.concepts [data-rail]');
          assert.equal(await rail.evaluate(el => getComputedStyle(el).overflowY), 'hidden', `${tag}: rail overflow-y`);
          await rail.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const box = await page.locator('.concepts .concept.current .visual').boundingBox();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          const y0 = await page.evaluate(() => scrollY);
          await page.mouse.wheel(0, 400);
          await page.waitForFunction(y => scrollY > y, y0, { timeout: 2000 }).catch(() => assert.fail(`${tag}: page did not scroll over the preview`));
          assert.equal(await rail.evaluate(el => el.scrollTop), 0, `${tag}: rail scrolled vertically`);
          await rail.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const pan = () => page.locator('.concepts .concept.current .screen img').evaluate(img => img.getAnimations()[0]?.playState ?? 'none');
          await page.waitForFunction(() => document.querySelector('.concepts .concept.current .screen img').getAnimations()[0]?.playState === 'running', null, { timeout: 3000 })
            .catch(async () => assert.fail(`${tag}: preview is not panning (${await pan()})`));
          await page.locator('.concepts [data-playback]').click();
          assert.equal(await pan(), 'paused', `${tag}: pause button`);
          const stage = await page.evaluate(() => {
            const cards = [...document.querySelectorAll('.concepts .concept')];
            const cur = cards.findIndex(c => c.classList.contains('current'));
            return {
              timelines: CSS.supports('animation-timeline: view()'),
              cur,
              sideTransform: getComputedStyle(cards[cur + 1].querySelector('.visual')).transform,
              caption: Number(getComputedStyle(cards[cur].querySelector('.body')).opacity),
              href: cards[cur + 1].querySelector('.visual').getAttribute('href'),
            };
          });
          if (theme === 'xp') {
            // The gallery stage: side screens turn away, the centred caption is shown, a side screen is a step.
            if (stage.timelines) assert.notEqual(stage.sideTransform, 'none', `${tag}: side screen is not on the arc`);
            assert.ok(stage.caption > 0.9, `${tag}: current caption opacity ${stage.caption}`);
            const popups = [];
            page.context().on('page', p => popups.push(p));
            const url = page.url();
            // Clicking the pause button may have scrolled the page; bring the stage back before aiming at it.
            await rail.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            const side = await page.locator('.concepts .concept').nth(stage.cur + 1).locator('.visual').boundingBox();
            const at = [Math.min(side.x + 24, width - 8), side.y + side.height / 2];
            const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return `${e?.tagName}.${e?.className} in ${e?.closest('article')?.querySelector('h3')?.textContent}`; }, at);
            await page.mouse.click(...at);
            await page.waitForFunction(i => document.querySelectorAll('.concepts .concept')[i].classList.contains('current'), stage.cur + 1, { timeout: 3000 })
              .catch(() => assert.fail(`${tag}: clicking the side screen did not centre it (hit ${hit})`));
            assert.equal(popups.length, 0, `${tag}: side screen opened the demo`);
            assert.equal(page.url(), url, `${tag}: side screen navigated`);
            // The stage loops: two steps back from the second concept land on the last one, and once the scroll
            // rests the rail is back on the real (middle) copy, not a clone.
            await page.evaluate(async () => {
              const prev = document.querySelector('.concepts [data-arrow="-1"]');
              prev.click();
              await new Promise(r => setTimeout(r, 900));
              prev.click();
            });
            await page.waitForFunction(() => {
              const real = [...document.querySelectorAll('.concepts .concept:not([data-clone])')];
              const cur = document.querySelector('.concepts .concept.current');
              return cur === real.at(-1);
            }, null, { timeout: 4000 }).catch(async () => assert.fail(`${tag}: loop did not settle on the last concept (${await page.evaluate(() => {
              const cur = document.querySelector('.concepts .concept.current');
              return `${cur?.querySelector('h3')?.textContent}${cur?.hasAttribute('data-clone') ? ' (clone)' : ''}`;
            })})`));
          } else {
            assert.equal(stage.sideTransform, 'none', `${tag}: Light card transformed`);
            assert.ok(stage.href, `${tag}: Light screen is not a link`);
          }
          assert.deepEqual(page.errors, []);
        } finally { await page.context().close(); }
      }
    }
    const still = await newPage(browser, { theme: 'xp', reducedMotion: 'reduce' });
    try {
      await still.goto(base + '/', { waitUntil: 'networkidle' });
      await still.locator('.concepts [data-rail]').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await still.waitForTimeout(1200);
      assert.equal(await still.locator('.concepts .screen img').first().evaluate(img => img.getAnimations().length), 0, 'reduced motion: preview pans');
      assert.ok(await still.locator('.concepts [data-playback]').isHidden(), 'reduced motion: playback button shown');
    } finally { await still.context().close(); }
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
          await page.goto(base + path, { waitUntil: 'load' });
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          });
          if (theme === 'xp') {
            const edges = await page.evaluate(() => {
              const result = [];
              const min = parseFloat(getComputedStyle(document.querySelector('.nav')).paddingLeft) - 1;
              const controls = '.site-header .logo, .site-header .burger, .site-header .desktop-cta, #top h1, #top .ctas .btn, .xp-service-picker, .concepts .arrows, #faq summary';
              for (const el of document.querySelectorAll(controls)) {
                const r = el.getBoundingClientRect();
                if (r.width && (r.left < min || r.right > innerWidth - min)) result.push(el.className || el.tagName);
              }
              return result;
            });
            if (edges.length) over.push(path + ' @' + width + ' gutter: ' + edges.join(', '));
          }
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
