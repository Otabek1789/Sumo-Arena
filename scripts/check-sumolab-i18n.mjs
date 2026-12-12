// Tarjima tekshiruvi: saytni tanlangan tilda aylanib chiqadi va
//   1) lug'atda (public/sumolab/i18n/dict.js) yo'q matnlarni,
//   2) noto'g'ri tilda qolgan (uz/en da kirillcha) matnlarni ro'yxat qiladi.
// Ishlatish: avval `npm run dev`, keyin `npm run sumolab:check` (yoki `node scripts/check-sumolab-i18n.mjs uz ru en`).
// Yangi matn topilsa — uni public/sumolab/i18n/src/*.json ga qo'shing va `npm run sumolab:i18n` bilan lug'atni qayta yig'ing.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const base = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const langs = process.argv.slice(2).filter((a) => ['uz', 'ru', 'en'].includes(a));
if (!langs.length) langs.push('uz', 'ru', 'en');

const dictWin = {};
new Function('window', readFileSync('public/sumolab/i18n/dict.js', 'utf8'))(dictWin);
const norm = (s) => s.replace(/\s+/g, ' ').trim();

let failed = false;
for (const lang of langs) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((l) => {
    try { localStorage.setItem('sumolab-lang', l); } catch (e) { /* xotira yopiq */ }
    window.__miss = new Set(); window.__i18nDone = new Set();
    let stored;
    Object.defineProperty(window, 'SumoI18nCore', {
      configurable: true,
      get() { return stored; },
      set(v) {
        const compile = v.compile;
        v.compile = (entries, l2) => {
          const r = compile(entries, l2);
          const translate = r.translate;
          r.translate = (t, d) => {
            if (typeof t === 'string' && /[A-Za-zА-Яа-яЁё]/.test(t) && !r.strict(t) && !window.__i18nDone.has(t)) window.__miss.add(t.replace(/\s+/g, ' ').trim());
            return translate(t, d);
          };
          return r;
        };
        stored = v;
      },
    });
  }, lang);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const routes = await page.evaluate(() => Lessons.list.map((l) => l.section + '/' + l.id));
  const leaks = new Map();
  const grab = async (route) => {
    const texts = await page.evaluate(() => {
      const out = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest('script,style,.lang,textarea')) continue;
        const v = n.nodeValue.replace(/\s+/g, ' ').trim();
        if (v) out.push(v);
      }
      document.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach((e) => {
        if (e.closest('.lang')) return;
        for (const a of ['placeholder', 'title', 'aria-label', 'alt']) { const v = e.getAttribute(a); if (v) out.push(v); }
      });
      return out;
    });
    if (lang !== 'ru') for (const t of texts) if (/[А-Яа-яЁё]/.test(t) && !leaks.has(t)) leaks.set(t, route);
  };
  const clickAll = async (sel, max = 40) => {
    const n = Math.min(max, await page.locator(sel).count());
    for (let i = 0; i < n; i++) {
      try { const el = page.locator(sel).nth(i); if (await el.isVisible()) { await el.click({ timeout: 800, force: true }); await page.waitForTimeout(90); } } catch (e) { /* element yo'qoldi */ }
    }
  };
  for (const r of routes) {
    await page.evaluate((x) => { SumoNav.go('/' + x); }, r);
    await page.waitForTimeout(900);
    await grab(r);
    await clickAll('#lessonBody .seg button');
    await clickAll('#lessonBody input[type=checkbox]', 12);
    await clickAll('#lessonBody details > summary', 10);
    if (r === 'home/start') await clickAll('.h-tab');
    if (r === 'build/workshop') await clickAll('.slot', 30);
    await grab(r);
  }
  const values = new Set(dictWin.SUMO_DICT.map((e) => norm(e[lang] || e.src)));
  const miss = (await page.evaluate(() => [...window.__miss])).filter((s) => !values.has(norm(s)));
  await browser.close();

  console.log(`\n[${lang}] sahifalar: ${routes.length} · lug'atda yo'q: ${miss.length} · boshqa tilda qolgan: ${leaks.size} · JS xatolari: ${errors.length}`);
  for (const s of miss.slice(0, 60)) console.log('  yo\'q: ' + s.slice(0, 140));
  for (const [t, r] of [...leaks].slice(0, 60)) console.log(`  qolgan (${r}): ` + t.slice(0, 140));
  for (const e of errors.slice(0, 20)) console.log('  xato: ' + e.slice(0, 200));
  if (miss.length || leaks.size || errors.length) failed = true;
}
process.exit(failed ? 1 : 0);
