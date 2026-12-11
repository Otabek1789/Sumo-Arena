// Tarjima lug'atining qamrovini tekshiradi.
//   node scripts/i18n-coverage.mjs <modul.js> <lugat.json> [--all]
// Modul ichidagi kirillcha matnli satrlarni topadi ({0} o'rinbosarlari bilan, HTML teglari bo'yicha bo'laklab)
// va lug'atda mos yozuvi bo'lmaganlarini chiqaradi.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../public/sumolab/js/i18n-core.js');
const { compile } = globalThis.SumoI18nCore;

const [, , jsFile, dictFile, flag] = process.argv;
const code = readFileSync(jsFile, 'utf8');
const entries = JSON.parse(readFileSync(dictFile, 'utf8'));
if (!Array.isArray(entries)) throw new Error('Dictionary must be a JSON array');
const bad = entries.filter((e) => !e || typeof e.src !== 'string' || ['ru', 'uz', 'en'].some((l) => typeof e[l] !== 'string' || !e[l]));
const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
const badPh = entries.filter((e) => e && typeof e.src === 'string' && ['ru', 'uz', 'en'].some((l) => typeof e[l] === 'string' && ph(e[l]) !== ph(e.src)));
const core = compile(entries, 'en');

/** Satr literallarini ajratib oladi; shablon satrlarda ${...} → {n} */
function literals(src) {
  const out = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? n : i + 2; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1, s = '';
      while (j < n && src[j] !== c) { if (src[j] === '\\') { s += src[j + 1] === 'n' ? '\n' : src[j + 1]; j += 2; } else s += src[j++]; }
      out.push(s); i = j + 1; continue;
    }
    if (c === '`') {
      let j = i + 1, s = '', k = 0;
      while (j < n && src[j] !== '`') {
        if (src[j] === '\\') { s += src[j + 1] === 'n' ? '\n' : src[j + 1]; j += 2; continue; }
        if (src[j] === '$' && src[j + 1] === '{') {
          let depth = 1; j += 2;
          while (j < n && depth > 0) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
          s += `{${k++}}`; continue;
        }
        s += src[j++];
      }
      out.push(s); i = j + 1; continue;
    }
    i++;
  }
  return out;
}

const segments = new Set();
for (const lit of literals(code)) {
  if (!/[А-Яа-яЁё]/.test(lit)) continue;
  for (const seg of lit.split(/<[^>]+>|\n/)) {
    const t = seg.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    if (/[А-Яа-яЁё]/.test(t)) segments.add(t);
  }
}
const missing = [...segments].filter((s) => !core.has(s));
console.log(`entries: ${entries.length}; cyrillic segments in module: ${segments.size}; not covered: ${missing.length}`);
if (bad.length) console.log(`INVALID entries (need src, ru, uz, en strings): ${bad.length}`, JSON.stringify(bad.slice(0, 3)));
if (badPh.length) console.log(`PLACEHOLDER MISMATCH in ${badPh.length} entries, e.g.`, JSON.stringify(badPh.slice(0, 3)));
for (const m of missing.slice(0, flag === '--all' ? 9999 : 40)) console.log('  MISSING:', JSON.stringify(m));
