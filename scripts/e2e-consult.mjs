// Local-only. SKYLAND_FIXTURES=1 npm run dev -- --host 127.0.0.1 --port 4532
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const [base = 'http://127.0.0.1:4532', locale = 'id', width = '375'] = process.argv.slice(2);
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const route = { en: '/consult/', id: '/id/konsultasi/', ja: '/ja/sodan/' }[locale];
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/google-chrome'),
});
const out = '.shots';
mkdirSync(out, { recursive: true });
const errors = [];
try {
  const page = await browser.newPage({ locale, timezoneId: 'Asia/Jakarta', viewport: { width: Number(width), height: 870 } });
  page.setDefaultTimeout(12000);
  await page.addInitScript((loc) => window.top === window && localStorage.setItem('skyland-lang', loc), locale);
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => {
    await page.screenshot({ path: out + '/consult-' + locale + '-' + width + '-' + name + '.png' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow');
  };
  await page.goto(base + route, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await shot('start');
  const begin = async (text) => {
    assert.equal(await page.locator('main.consult').getAttribute('data-fixture'), '1');
    await page.fill('#cs-desc', text);
    const response = page.waitForResponse((r) => r.url() === base + '/api/plan');
    await page.click('.composer button');
    const result = await response;
    assert.equal(result.headers()['x-skyland-fixture'], '1', 'Refusing to continue without local fixture');
  };
  const answer = async (i) => page.locator('.guide-options button').nth(i).click();
  await begin({ en: 'Travel website', id: 'Website travel', ja: '旅行サイト' }[locale]);
  await page.waitForSelector('.guide-options');
  await shot('travel');
  await answer(2);
  await answer(1);
  const amount = async () => Number((await page.innerText('.offer-total strong')).replace(/\D/g, ''));
  assert.equal(await amount(), 1080000);
  await shot('offer');
  await page.click('.guide-actions button:last-child');
  await page.waitForSelector('.alternative');
  await page.click('.alternative button');
  assert.equal(await amount(), 450000);
  await page.click('.guide-actions .btn-primary');
  await page.waitForSelector('.price-card');
  assert.equal(Number((await page.innerText('.price-card .total')).replace(/\D/g, '')), 450000);
  await shot('preview');
  await page.click('.price-card .btn-primary');
  assert.ok(await page.isDisabled('.order button[type=submit]'));
  await page.check('.order .check-row input');
  await page.click('.cs .order button[type=submit]');
  await page.waitForSelector('[aria-invalid=true]');
  await page.fill('.order input[autocomplete=name]', 'Test Client');
  await page.fill('.order input[type=email]', 'client@example.com');
  await page.fill('.order input[type=tel]', '+62 812 3456 7890');
  await page.check('.order .check-row input');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('skyland-consult-v2')).contact.whatsapp.length > 0);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.isChecked('.order .check-row input'), false);
  await page.check('.order .check-row input');
  await page.setExtraHTTPHeaders({ 'X-Require-Fixture': '1' });
  const response = page.waitForResponse((r) => r.url() === base + '/api/order');
  await page.click('.order button[type=submit]');
  const order = await (await response).json();
  assert.equal(order.total, 450000, JSON.stringify(order));
  await page.waitForSelector('.cs .done-step');
  await shot('done');
  assert.deepEqual(errors, []);
  console.log(locale, width, order.status, order.total, 'OK');
} finally {
  await browser.close();
}
