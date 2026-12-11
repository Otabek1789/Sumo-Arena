// Sumo Lab ilovasining barcha bo'lim va darslarini ochib, konsol xatolarini tekshiradi.
import { chromium } from '@playwright/test';
const base = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const shots = process.argv[2];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
let current = '';
page.on('console', (m) => { if (m.type() === 'error') errors.push(`${current}: ${m.text().slice(0, 200)}`); });
page.on('pageerror', (e) => errors.push(`${current}: PAGEERROR ${e.message.slice(0, 200)}`));
page.on('requestfailed', (r) => errors.push(`${current}: FAILED ${r.url().slice(0, 120)}`));
await page.goto(base + '/', { waitUntil: 'load' });
await page.waitForTimeout(3500);
const routes = await page.evaluate(() => Lessons.list.map((l) => `${l.section}/${l.id}`));
console.log('lessons:', routes.length);
let n = 0;
for (const r of routes) {
  current = r;
  await page.evaluate((h) => { location.hash = '#/' + h; }, r);
  await page.waitForTimeout(1400);
  const warn = await page.locator('.warn').first().innerText().catch(() => '');
  const title = await page.title();
  if (warn) errors.push(`${r}: WARN ${warn.slice(0, 160)}`);
  if (shots && ['home/start', 'build/workshop', 'build/arena', 'lab/library', 'strategy/tournament', 'robots/sizes'].includes(r)) {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${shots}/sl_${r.replace('/', '_')}.png`, timeout: 90000 }).catch((e) => console.log('  (skrinshot olinmadi: ' + e.message.split('\n')[0] + ')'));
  }
  n++;
  console.log(String(n).padStart(2), r, '—', title.slice(0, 50));
}
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].slice(0, 25).join('\n') : 'no errors on any page');
await browser.close();
