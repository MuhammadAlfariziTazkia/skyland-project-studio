// Local-only, never submits an order. SKYLAND_FIXTURES=1 npm run dev -- --host 127.0.0.1 --port 4532
// Checks the three price markets on the landing, service and chat pages, the chat's no-AI fallback
// questions, and that a brief we do not build automatically ends in "let's discuss" instead of a number.
// Usage: node scripts/check-chat.mjs [base]
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] || 'http://127.0.0.1:4532';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/google-chrome'),
});
mkdirSync('.shots', { recursive: true });
try {
  // PUBLIC_TEST_MARKET pins every device to one market in dev, which would fail the JP/GLOBAL checks below.
  const probe = await browser.newPage({ locale: 'ja', timezoneId: 'Asia/Tokyo' });
  await probe.goto(base + '/ja/', { waitUntil: 'networkidle' });
  const tokyo = await probe.locator('#how [data-market-label]').textContent();
  await probe.close();
  if (!/[¥￥]/.test(tokyo)) throw new Error(`Tokyo sees "${tokyo}": empty PUBLIC_TEST_MARKET in .env.local and restart the dev server.`);

  for (const [timezoneId, lang, home, service, consult, price, view] of [
    ['Asia/Jakarta', 'en', '/', '/services/booking-reservation-website/', '/consult/', /Rp/, 360],
    ['Asia/Tokyo', 'id', '/id/', '/id/layanan/jasa-pembuatan-website-booking-reservasi/', '/id/konsultasi/', /[¥￥]/, 1280],
    ['America/New_York', 'en', '/', '/services/booking-reservation-website/', '/consult/', /\$/, 390],
  ]) {
    const page = await browser.newPage({ locale: lang, timezoneId, viewport: { width: view, height: 840 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => assert.ok(!r.url().endsWith('/api/order'), 'this script must not send orders'));
    await page.addInitScript((l) => window.top === window && localStorage.setItem('skyland-lang', l), lang);
    if (process.argv.includes('--xp')) {
      await page.addInitScript(() => {
        if (window.top === window) localStorage.setItem('skyland-theme', 'xp');
      });
    }
    page.setDefaultTimeout(9000);
    const check = async (name) => {
      if (process.argv.includes('--xp')) assert.equal(await page.getAttribute('html', 'data-theme'), 'xp');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow');
      await page.screenshot({ path: `.shots/check-chat-${view}-${name}.png` });
      assert.deepEqual(errors, []);
    };
    const total = () => page.innerText('.inv-tot .big b');

    await page.goto(base + home, { waitUntil: 'networkidle' });
    assert.match(await page.locator('#how [data-market-label]').textContent(), price);
    assert.equal(await page.locator('.hero [data-market-promo]').isVisible(), timezoneId !== 'Asia/Jakarta');
    await check('home');
    await page.goto(base + service, { waitUntil: 'networkidle' });
    const displayed = await page.locator('.facts [data-market-label]').first().textContent();
    assert.match(displayed, price);
    // Indonesia's "from" price is the rubric's entry scope (foundation + admin panel + booking requests).
    if (view === 360) assert.equal(displayed.replace(/\D/g, ''), '2000000');
    await check('service');

    // Brief → every question answered with "choose for me" → a style → the PRD approved → the invoice.
    const run = async (brief) => {
      await page.goto(base + consult, { waitUntil: 'networkidle' });
      await page.evaluate(() => localStorage.removeItem('skyland-chat-v1'));
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.locator('main.consult').getAttribute('data-fixture'), '1');
      await page.fill('.composer-bar textarea', brief);
      await page.keyboard.press('Enter');
      await page.waitForSelector('.q');
      for (let i = 0; i < 9 && (await page.locator('.q').count()); i++) {
        await page.locator('.q .q-alt .chip-btn').first().click();
        await page.waitForTimeout(150);
      }
      // The follow-up round may still be on its way: wait for the style cards rather than racing it. The PRD is
      // written while a style is picked.
      await page.waitForSelector('.tcard');
      assert.equal(await page.locator('.q').count(), 0, 'questions never ended');
      await page.locator('.tcard').first().click();
      await page.click('[data-prd-approve]');
      await page.waitForSelector('.inv');
    };
    await run({ en: 'Travel website', id: 'Website travel' }[lang]);
    assert.match(await total(), price);
    // Promo codes apply in every market now; only the automatic founding offer stays out of Indonesia.
    assert.ok(await page.locator('.inv .promo input').isVisible(), 'promo field');
    await check('invoice');

    if (view === 360) {
      // The AI is down: fixed questions in the visitor's language still lead to a priced invoice.
      await page.route('**/api/chat', (r) =>
        r.request().postDataJSON()?.mode === 'interview' ? r.fulfill({ status: 502, json: { error: 'ai_busy' } }) : r.fallback(),
      );
      await run('Website travel');
      assert.match(await total(), price);
      await check('fallback');
      await page.unroute('**/api/chat');
      // A blocked domain is never given a number.
      await run('Multi-vendor marketplace website');
      assert.doesNotMatch(await total(), /\d/);
      await check('discuss');
    }
    console.log(timezoneId, lang, displayed.trim(), (await total()).trim(), 'OK');
    await page.close();
  }
} finally {
  await browser.close();
}
