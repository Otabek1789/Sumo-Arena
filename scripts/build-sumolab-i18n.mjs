// Tarjima lug'atlarini (public/sumolab/i18n/src/*.json) bitta faylga yig'adi: public/sumolab/i18n/dict.js
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = 'public/sumolab/i18n/src';
const seen = new Map();
let total = 0;
let dropped = 0;
for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.json')).sort() : []) {
  let list;
  try {
    list = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  } catch (e) {
    // Buzilgan lug'at fayli jimgina tashlab ketilsa, sayt yuzlab tarjimasiz matn bilan chiqib ketardi — build to'xtaydi
    console.error(`XATO: ${f} — JSON buzilgan (${e.message})`);
    process.exit(1);
  }
  if (!Array.isArray(list)) continue;
  const ph = (s) => (String(s).match(/\{\d+\}/g) || []).sort().join();
  for (const e of list) {
    total++;
    if (!e || typeof e.src !== 'string' || !e.src.trim()) { dropped++; continue; }
    const key = e.src.replace(/\s+/g, ' ').trim();
    const item = { src: key };
    if (e.num) item.num = 1;
    if (e.dec) item.dec = 1;
    for (const l of ['ru', 'uz', 'en']) {
      // O'rinbosarlari mos kelmaydigan tarjima ishlatilmaydi (asl matn qoladi)
      if (typeof e[l] === 'string' && e[l].trim() && ph(e[l]) === ph(key)) item[l] = e[l].replace(/\s+/g, ' ').trim();
    }
    if (!seen.has(key)) seen.set(key, item);
  }
  console.log(`${f}: ${list.length}`);
}
const all = [...seen.values()];
writeFileSync('public/sumolab/i18n/dict.js', `/* AVTOMATIK YARATILGAN — tahrirlash uchun i18n/src/*.json fayllarini o'zgartiring (npm run sumolab:i18n) */\nwindow.SUMO_DICT = ${JSON.stringify(all)};\n`);
console.log(`entries: ${all.length} (from ${total}, dropped ${dropped})`);
