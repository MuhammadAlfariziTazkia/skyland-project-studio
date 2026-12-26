// Local-only. SKYLAND_FIXTURES=1 npm run dev -- --host 127.0.0.1 --port 4532
// Walks the chat consultation with the dev fixtures (no OpenAI, no SMTP) and SENDS a local order.
// Usage: node scripts/e2e-consult.mjs [base] [locale] [width]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const [base = 'http://127.0.0.1:4532', locale = 'id', width = '375'] = process.argv.slice(2);
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const route = { en: '/consult/', id: '/id/konsultasi/', ja: '/ja/sodan/' }[locale];
// Indonesia is the market under test: its prices are fixed in the assertions below.
const expected = { full: 2200000, noAdmin: 1000000 };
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
  if (process.argv.includes('--xp')) {
    await page.addInitScript(() => {
      if (window === window.top) localStorage.setItem('skyland-theme', 'xp');
    });
  }
  await page.addInitScript((loc) => window.top === window && localStorage.setItem('skyland-lang', loc), locale);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = async (name) => {
    await page.screenshot({ path: `${out}/chat-${locale}-${width}-${name}.png`, fullPage: true });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow');
  };
  const total = async () => Number((await page.innerText('.inv-tot .big b')).replace(/\D/g, ''));
  const composer = '.composer-bar textarea';

  await page.goto(base + route, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  assert.equal(await page.locator('main.consult').getAttribute('data-fixture'), '1');
  if (process.argv.includes('--xp')) assert.equal(await page.getAttribute('html', 'data-theme'), 'xp');
  await shot('start');

  // 1. A one-line brief.
  await page.fill(composer, { en: 'Travel website', id: 'Website travel', ja: '旅行サイト' }[locale]);
  const interview = page.waitForResponse((r) => r.url() === base + '/api/chat');
  await page.keyboard.press('Enter');
  assert.equal((await interview).headers()['x-skyland-fixture'], '1', 'Refusing to continue without local fixture');

  // 2. Key questions, one at a time: an option, "choose for me", and an answer in the visitor's own words,
  //    typed in the field that sits right under the options (the bottom composer is gone while a question is open).
  await page.waitForSelector('.q');
  assert.ok(await page.isVisible('.q .own textarea'), 'own-answer field visible without a click');
  assert.equal(await page.locator(composer).count(), 0, 'no bottom composer during a question');
  await shot('question');
  const nth = (n) => page.waitForSelector(`.q-meta:text-matches("${n}")`);
  await page.locator('.q .opt').nth(1).click(); // booking requests
  await nth('2');
  await page.locator('.q .q-alt .chip-btn').first().click(); // choose for me
  await nth('3'); // the question that only appears for booking
  await page.fill('.q .own textarea', { en: 'Bank transfer later', id: 'Transfer bank nanti saja', ja: 'あとで振込' }[locale]);
  await page.click('.q .own .send');
  await nth('4');
  await page.locator('.q .opt').first().click(); // materials: all ready, so no content services
  // The own-words answer makes the fixture follow-up ask one more question.
  await page.waitForSelector('.q .q-text');
  assert.match(await page.innerText('.chat-log'), { en: /one more thing/i, id: /satu hal lagi/i, ja: /もう1点/ }[locale]);
  await page.locator('.q .opt').first().click();

  // 3. A style while the PRD is written; then the PRD: folded with a "read more" pill, opened and folded again,
  //    revised once, approved.
  await page.waitForSelector('.tcard');
  await page.locator('.tcard').first().click();
  await page.waitForSelector('.prd [data-prd-approve]');
  const prd = page.locator('.prd').first();
  assert.equal(await prd.locator('.clp-btn').getAttribute('aria-expanded'), 'false');
  assert.ok(await prd.locator('.clp-fade').isVisible(), 'a folded PRD shows its fade');
  await shot('prd');
  await prd.locator('.clp-btn').click();
  assert.equal(await prd.locator('.clp-btn').getAttribute('aria-expanded'), 'true');
  assert.ok((await prd.locator('.prd-tag').count()) > 0, 'assumed points are marked');
  await page.waitForTimeout(500);
  await shot('prd-open');
  await prd.locator('.clp-btn').click();
  await prd.locator('[data-prd-revise]').click();
  await page.fill('.composer-bar textarea', { en: 'Please add an FAQ page', id: 'Tolong tambah halaman FAQ', ja: 'FAQページを追加してください' }[locale]);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.prd-ver:not(.old)');
  assert.equal(await page.locator('.prd').count(), 2);
  assert.equal(await page.locator('[data-prd-revise]').count(), 0, 'one revision only');
  assert.match(await page.locator('.prd').nth(1).innerText(), /FAQ/);
  await shot('prd-revised');
  await page.locator('.prd').nth(1).locator('[data-prd-approve]').click();

  // 4. The invoice: toggles move the total and pull dependents along. Promo codes are offered in every market.
  await page.waitForSelector('.inv');
  assert.ok(await page.isVisible('.inv .promo input'), 'promo code field visible');
  if (locale === 'id') assert.equal(await total(), expected.full);
  await shot('invoice');
  const row = (name) => page.locator('.inv-row').filter({ has: page.locator('.inv-name', { hasText: name }) });
  const adminRow = row({ en: 'Admin panel', id: 'Panel admin', ja: '管理画面' }[locale]);
  await adminRow.locator('.switch').click();
  await page.waitForSelector('.inv-note');
  await page.waitForTimeout(500);
  if (locale === 'id') assert.equal(await total(), expected.noAdmin);
  await shot('toggled');
  const bookingRow = row({ en: 'Booking request', id: 'permintaan booking', ja: '予約リクエスト' }[locale]);
  await bookingRow.locator('.switch').click(); // switching booking back on brings the admin panel back
  await page.waitForTimeout(500);
  assert.equal(await adminRow.locator('.switch').getAttribute('aria-checked'), 'true');
  if (locale === 'id') assert.equal(await total(), expected.full);

  // 5. Optional sample design.
  await page.click('.inv-actions .row .link:first-child');
  await page.waitForSelector('.mock-wrap iframe');
  await shot('mockup');

  // 6. Contact, validation, consent never restored, order.
  await page.click('.inv-actions .btn-primary');
  await page.waitForSelector('.contact');
  // Name, email, WhatsApp and consent carry a red star, and the legend explains it once.
  assert.equal(await page.locator('.contact .req').count(), 5);
  await page.click('.contact button[type=submit]');
  await page.waitForSelector('.contact [aria-invalid=true]');
  await page.fill('.contact input[autocomplete=name]', 'Test Client');
  await page.fill('.contact input[type=email]', 'client@example.com');
  await page.fill('.contact input[type=tel]', '+62 812 3456 7890');
  await page.check('.contact .consent input');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('skyland-chat-v1')).contact.whatsapp.length > 0);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.contact');
  assert.equal(await page.isChecked('.contact .consent input'), false);
  await page.check('.contact .consent input');
  await page.setExtraHTTPHeaders({ 'X-Require-Fixture': '1' });
  const response = page.waitForResponse((r) => r.url() === base + '/api/order');
  await page.click('.contact button[type=submit]');
  const order = await (await response).json();
  assert.ok(order.ok, JSON.stringify(order));
  if (locale === 'id') assert.equal(order.total, expected.full, JSON.stringify(order));
  await page.waitForSelector('.done-card');
  await shot('done');
  assert.deepEqual(errors, []);
  console.log(locale, width, order.status, order.total, 'OK');
} finally {
  await browser.close();
}
