// Har bir sahifadan skrinshot va avtomatik joylashuv tekshiruvi (ekrandan chiqib ketgan elementlar, gorizontal aylantirish, konsol xatolari).
// node scripts/audit-shot.mjs <papka> <kenglik> <balandlik> [til] [yo'l...]   — `npm run dev` ishlab turganda
import { chromium } from '@playwright/test';
const [, , out = '.', W = '1536', H = '730', lang = 'uz', ...only] = process.argv;
const ROUTES = only.length ? only : ['', 'robots/sizes', 'robots/tracks', 'robots/awd', 'robots/blade', 'robots/heavy', 'battle/battle', 'battle/battle-arena', 'battle/battle-tactics',
  'lab/sensors', 'lab/editor', 'lab/replay', 'lab/library', 'sonar/radar', 'sonar/temp', 'sonar/blind', 'sonar/crosstalk', 'sonar/compare',
  'strategy/dohyo', 'strategy/tactics', 'strategy/mistakes', 'strategy/tournament', 'build/garage', 'build/workshop/new-ghost', 'build/arena'];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const mobile = Number(W) < 700;
for (const route of ROUTES) {
  const ctx = await browser.newContext({ viewport: { width: Number(W), height: Number(H) }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  await ctx.addInitScript((l) => { try { localStorage.setItem('sumolab-lang', l); } catch (e) { } }, lang);
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('JS: ' + e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().slice(-70)); });
  try {
    await page.goto('http://localhost:3000/' + route, { waitUntil: 'load', timeout: 120000 });
    await page.waitForTimeout(/arena|workshop|robots|battle|^$/.test(route) ? 4500 : 2500);
    const name = (route || 'home').replace(/\//g, '_');
    await page.screenshot({ path: `${out}/${name}.png` });
    await page.screenshot({ path: `${out}/${name}_full.png`, fullPage: true });
    const lg = page.locator('#lessonBody .lgrid').first(); if (await lg.count()) await lg.screenshot({ path: `${out}/${name}_viz.png`, timeout: 30000 }).catch(() => { });
    const rep = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth, bad = [], clip = [];
      const scrollX = document.documentElement.scrollWidth > vw + 1;
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const cs = getComputedStyle(el); if (cs.position === 'fixed' && cs.visibility === 'hidden') continue;
        let p = el.parentElement, scroller = false; while (p && p !== document.body) { const o = getComputedStyle(p); if (/auto|scroll|hidden/.test(o.overflowX)) { scroller = true; break; } p = p.parentElement; }
        if (!scroller && (r.right > vw + 2 || r.left < -2)) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} [${Math.round(r.left)}..${Math.round(r.right)}]`);
        if (/^(BUTTON|A|B|SPAN|LABEL|H1|H2|H3|TH|TD|OPTION)$/.test(el.tagName) && el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') clip.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${el.textContent.trim().slice(0, 30)}"`);
      }
      return { scrollX, bad: [...new Set(bad)].slice(0, 6), clip: [...new Set(clip)].slice(0, 6) };
    });
    const flags = [rep.scrollX ? 'GORIZONTAL-AYLANTIRISH' : '', rep.bad.length ? 'chiqib ketgan: ' + rep.bad.join(' | ') : '', rep.clip.length ? 'kesilgan matn: ' + rep.clip.join(' | ') : '', errors.length ? [...new Set(errors)].slice(0, 4).join(' || ') : ''].filter(Boolean);
    console.log((route || 'home').padEnd(26), flags.length ? flags.join('  ##  ') : 'ok');
  } catch (e) { console.log((route || 'home').padEnd(26), 'XATO', e.message.split('\n')[0], errors.slice(0, 3).join(' || ')); }
  await ctx.close();
}
await browser.close();
