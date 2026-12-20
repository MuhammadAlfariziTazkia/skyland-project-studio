// Exercise the three price markets, conditional questions, and the no-AI fallback without submitting orders.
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
  for (const [timezoneId, lang, home, service, consult, price, view] of [
    ['Asia/Jakarta', 'en', '/', '/services/booking-reservation-website/', '/consult/', /Rp/, 360],
    ['Asia/Tokyo', 'id', '/id/', '/id/layanan/jasa-pembuatan-website-booking-reservasi/', '/id/konsultasi/', /[¥￥]/, 1280],
    ['America/New_York', 'en', '/', '/services/booking-reservation-website/', '/consult/', /\$/, 390],
  ]) {
    const page = await browser.newPage({ locale: lang, timezoneId, viewport: { width: view, height: 840 } });
    const errors = [];
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().includes('/api')) console.log(r.url(), r.status());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((l) => window.top === window && localStorage.setItem('skyland-lang', l), lang);
    page.setDefaultTimeout(7000);
    const check = async (name) => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow');
      await page.screenshot({ path: '.shots/guide-' + view + '-' + name + '.png' });
      assert.deepEqual(errors, []);
    };
    await page.goto(base + home, { waitUntil: 'networkidle' });
    assert.match(await page.locator('#how [data-market-label]').textContent(), price);
    assert.equal(await page.locator('.hero [data-market-promo]').isVisible(), timezoneId !== 'Asia/Jakarta');
    await check('home');
    await page.goto(base + service, { waitUntil: 'networkidle' });
    const displayed = await page.locator('.facts [data-market-label]').first().textContent();
    assert.match(displayed, price);
    if (view === 360) assert.equal(displayed.replace(/\D/g, ''), '1080000');
    await check('service');
    const start = async (brief) => {
      await page.goto(base + consult, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('main.consult').getAttribute('data-fixture'), '1');
      await page.fill('#cs-desc', brief);
      await page.click('.composer button');
    };
    const reset = async () => {
      await page.evaluate(() => localStorage.removeItem('skyland-consult-v2'));
    };
    await start('Profil usaha');
    assert.match(await page.innerText('.offer-total strong'), price);
    await check('profile');
    if (view === 360) {
      await reset();
      await start('Website travel');
      await page.fill('.reply input', 'Booking via WhatsApp');
      await page.click('.reply button');
      assert.equal((await page.innerText('.offer-total strong')).replace(/\D/g, ''), '450000');
      await reset();
      await start('Website travel');
      for (const i of [2, 2, 1]) await page.locator('.guide-options button').nth(i).click();
      await page.waitForSelector('.offer-total');
      assert.ok(Number((await page.innerText('.offer-total strong')).replace(/\D/g, '')) > 1080000);
      await check('auto');
      await reset();
      await start('Website seperti Traveloka');
      await page.locator('.guide-options button').nth(1).click();
      assert.doesNotMatch(await page.innerText('.offer-total strong'), /\d/);
      await check('external');
      await reset();
      await page.route('**/api/plan', (r) => r.fulfill({ status: 502, json: { error: 'ai_busy' } }));
      await start('Website travel');
      await page.click('.unsure');
      assert.equal((await page.innerText('.offer-total strong')).replace(/\D/g, ''), '450000');
      await check('fallback');
    }
    console.log(timezoneId, lang, displayed, 'OK');
    await page.close();
  }
} finally {
  await browser.close();
}
