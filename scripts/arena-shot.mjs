// Arenadagi jangdan skrinshotlar ketma-ketligi:
// node scripts/arena-shot.mjs <papka> <prefiks> [sumo|battle|kegel] [1v1|2v2] [raqib raqami] [kadrlar soni] [oraliq ms] [til] [haqiqiy start: 1] [raundlar] [kenglik]
import { chromium } from '@playwright/test';
const [, , out = '.', prefix = 'arena', rules = 'sumo', mode = '1v1', foe = '0', shots = '6', gap = '900', lang = 'uz', real = '0', rounds = '', width = '1400'] = process.argv;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: Number(width), height: 900 }, deviceScaleFactor: 1 });
await ctx.addInitScript((l) => { try { localStorage.setItem('sumolab-lang', l); } catch (e) { /* e'tiborsiz */ } }, lang);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.goto((process.env.E2E_BASE_URL ?? 'http://localhost:3000') + '/build/arena', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(5000);
const opt = (i, j) => page.locator('.prematch .pm-opts .seg').nth(i).locator('button').nth(j);
if (rules === 'battle') { await opt(0, 1).click(); await page.waitForTimeout(500); }
if (rules === 'kegel') { await opt(0, 2).click(); await page.waitForTimeout(800); }
if (mode === '2v2') { await opt(rules === 'battle' ? 2 : 1, 1).click(); await page.waitForTimeout(1500); }
if (foe !== '0') { await page.locator('#pickb').selectOption({ index: Number(foe) }); await page.waitForTimeout(1500); }
if (rounds) await page.locator('.prematch .pm-opts .seg button').filter({ hasText: new RegExp('^' + rounds + '$') }).first().click();
if (real !== '1') await page.locator('.prematch input[type=checkbox]').last().uncheck().catch(() => {});
await page.screenshot({ path: `${out}/${prefix}_pre.png` });
await page.locator('.prematch .btn.primary').last().click();
for (let i = 0; i < Number(shots); i++) { await page.waitForTimeout(Number(gap)); await page.screenshot({ path: `${out}/${prefix}_${i}.png` }); }
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 2000) res(Math.round(n / 2)); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
console.log('fps ≈', fps, '|', errors.length ? 'ERRORS ' + errors.slice(0, 6).join(' || ') : 'no errors');
await browser.close();
