// Run against Astro dev after changing the procedural desk, lighting, or display.
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const base = new URL(process.argv[2] || 'http://localhost:4321');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : '/usr/bin/google-chrome'),
});
const files = new Map();
try {
  for (const [name, width, size] of [
    ['studio', 1440, 1050],
    ['field', 390, 640],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      localStorage.setItem('skyland-lang', 'en');
      localStorage.setItem('skyland-theme', 'xp');
    });
    await page.goto(base.origin);
    const pixels = await page.evaluate(async (size) => {
      const { createStudio } = await import('/src/scripts/xp-studio.ts');
      const stage = document.querySelector('.xp-stage');
      stage.querySelector('.xp-object').style.width = size + 'px';
      const canvas = stage.querySelector('canvas');
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true });
      const ac = new AbortController();
      const studio = await createStudio(stage, gl, ac.signal);
      studio.draw(0, 0, 0, 1);
      const result = canvas.toDataURL().split(',')[1];
      ac.abort();
      return result;
    }, size);
    const png = sharp(Buffer.from(pixels, 'base64'));
    assert.equal((await png.metadata()).width, size);
    assert.ok((await png.stats()).channels[3].max > 240);
    files.set(name, await png.webp({ quality: 90 }).toBuffer());
    await page.close();
  }
} finally {
  await browser.close();
}
for (const [name, bytes] of files) writeFileSync('public/studio/' + name + '.webp', bytes);
