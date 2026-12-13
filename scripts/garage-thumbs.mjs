// Garajdagi tayyor shablonlar rasmini oldindan chizib, public/sumolab/img/tpl/<kalit>.webp ga yozadi.
// Shablon yoki korpus ko'rinishi o'zgarsa: `npm run dev` ishlab turganda `node scripts/garage-thumbs.mjs`,
// so'ng js/garage.js dagi THUMB_VER ni bittaga oshiring (brauzer keshi yangilanadi).
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = new URL('../public/sumolab/img/tpl/', import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('XATO', e.message.slice(0, 200)));
await page.goto((process.env.E2E_BASE_URL ?? 'http://localhost:3000') + '/strategy/tournament', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.Garage && window.Parts3D && document.fonts.ready.then(() => true), null, { timeout: 60000 });
const shots = await page.evaluate(() => { try { localStorage.removeItem('x'); } catch (e) { } return Garage.TEMPLATES.filter(t => t.key !== 'empty').map(t => [t.key, Garage.thumb(Object.assign(t.make(), { bot: true }))]); });
for (const [key, url] of shots) { const m = /^data:image\/(\w+);base64,(.*)$/.exec(url || ''); if (!m) { console.log('rasm yo\'q:', key); continue; } writeFileSync(new URL(key + '.webp', out), Buffer.from(m[2], 'base64')); console.log(key, m[1], Math.round(m[2].length * 0.75 / 1024) + ' KB'); }
await browser.close();
