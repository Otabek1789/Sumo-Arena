// Sumo Lab sahifasidan skrinshot: node scripts/sl-shot.mjs <bo'lim/dars> <fayl> [til] [til menyusini ochish: 1]
import { chromium } from '@playwright/test';
const [, , hash = 'home/start', out = 'sl.png', lang = 'uz', openMenu = '0'] = process.argv;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
await ctx.addInitScript((l) => { try { localStorage.setItem('sumolab-lang', l); } catch (e) {} }, lang);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await page.goto('http://localhost:3000/' + hash, { waitUntil: 'load' });
await page.waitForTimeout(4000);
if (openMenu === '1') { await page.locator('.lang-btn').click(); await page.waitForTimeout(500); }
await page.screenshot({ path: out, timeout: 120000 }).catch((e) => console.log('shot failed', e.message.split('\n')[0]));
const cyr = await page.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const a = []; for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.nodeValue.trim(); if (/[А-Яа-яЁё]/.test(t) && !n.parentNode.closest('[data-no-i18n],script,style')) a.push(t.slice(0, 60)); } return a; });
console.log('nav:', await page.locator('#sections').innerText().then((t) => t.replace(/\n/g, ' | ')));
console.log('cyrillic text nodes left:', cyr.length, cyr.slice(0, 6));
console.log(errors.length ? 'ERRORS ' + errors.slice(0, 5).join(' || ') : 'no errors');
await browser.close();
