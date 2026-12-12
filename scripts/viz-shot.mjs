// Dars sahnalaridan (2D/3D) skrinshot: node scripts/viz-shot.mjs <papka> <til> <bo'lim/dars[@kutish_ms][@bosiladigan tugma matni]>...
// Har bir dars uchun .lgrid (sahna + yon panel) suratga olinadi; konsol xatolari chiqariladi.
import { chromium } from '@playwright/test';
const [, , out = '.', lang = 'uz', ...routes] = process.argv;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1 });
await ctx.addInitScript((l) => { try { localStorage.setItem('sumolab-lang', l); } catch (e) {} }, lang);
const page = await ctx.newPage();
const errors = [];
let cur = '';
page.on('pageerror', (e) => errors.push(cur + ': ' + e.message.slice(0, 240)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(cur + ': ' + m.text().slice(0, 240)); });
for (const spec of routes) {
  const [route, wait = '2500', click = ''] = spec.split('@');
  cur = route;
  await page.goto('http://localhost:3000/' + route, { waitUntil: 'load', timeout: 90000 }).catch((e) => errors.push(route + ': goto ' + e.message.split('\n')[0]));
  await page.waitForTimeout(1200);
  if (click) { await page.locator('#lessonBody button', { hasText: click }).first().click().catch((e) => errors.push(route + ': click ' + e.message.split('\n')[0])); }
  await page.waitForTimeout(+wait);
  const el = page.locator('#lessonBody .lgrid').first();
  await page.addStyleTag({ content: '#lessons,header.top{display:none!important}' }).catch(() => {});
  await el.screenshot({ path: `${out}/${route.replace(/\//g, '_')}${click ? '_' + click.replace(/[^\w]+/g, '').slice(0, 8) : ''}.png`, timeout: 60000 }).catch((e) => errors.push(route + ': shot ' + e.message.split('\n')[0]));
}
console.log(errors.length ? 'ERRORS\n' + errors.slice(0, 12).join('\n') : 'no errors');
await browser.close();
