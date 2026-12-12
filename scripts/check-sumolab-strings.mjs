// Statik tarjima tekshiruvi: public/sumolab/js/*.js ichidagi foydalanuvchiga ko'rinadigan barcha matnlarni
// (shu jumladan satrlarni qo'shishdan hosil bo'ladigan qoliplarni) ajratib oladi va lug'atda bor-yo'qligini tekshiradi.
// Brauzer kerak emas, shuning uchun tez ishlaydi va hech qachon ekranga chiqmagan matnlarni ham topadi
// (xato xabarlari, kamdan-kam holatlar). Ishlatish: `npm run sumolab:strings`.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const acorn = createRequire(import.meta.url)('next/dist/compiled/acorn');
const dir = 'public/sumolab/js';
const g = {};
new Function('globalThis', readFileSync(`${dir}/i18n-core.js`, 'utf8').replace("typeof window !== 'undefined' ? window : globalThis", 'globalThis'))(g);
const w = {};
new Function('window', readFileSync('public/sumolab/i18n/dict.js', 'utf8'))(w);
const core = g.SumoI18nCore.compile(w.SUMO_DICT, 'ru');

// Matn bo'lmagan satrlar: uslub, klass, identifikator va h.k. shu kalitlar ostida keladi
const BAD_KEYS = new Set(['style', 'class', 'id', 'type', 'href', 'src', 'for', 'role', 'd', 'viewBox', 'key', 'section', 'mode', 'kind', 'cat', 'tag', 'slot', 'uz', 'ru', 'en', 'font', 'color', 'fill', 'stroke', 'svg', 'icon', 'shape', 'weapon', 'drive', 'strategy', 'tactic', 'ability', 'part', 'from', 'to', 'data-id', 'data-lang', 'rows', 'value', 'textAlign', 'textBaseline', 'lineCap', 'lineJoin', 'html']);
const BAD_CALL = /querySelector|getElementById|addEventListener|removeEventListener|classList|setAttribute|getAttribute|createElement|getContext|localStorage|setProperty|startsWith|endsWith|includes|indexOf|split|join|replace|match|test|console|toggle|closest|matches|getItem|setItem|removeItem|toDataURL|padStart|setLineDash|require|has|get|set|delete|find|filter|byId|build|exec|toLocale/;
const cssLike = (s) => /^[a-z-]+:\s*[^ ]|;\s*[a-z-]+:|\dpx|rgba?\(|var\(--|^#[0-9a-f]{3,8}$|^\.|^M-?\d|^[a-z]+(-[a-z]+)+$|^\d+px |Manrope|JetBrains|sans-serif|monospace|translate\(/i.test(s);
const cyr = (s) => /[А-Яа-яЁё]/.test(s);
const looksText = (s) => {
  const t = s.trim();
  if (t.length < 2 || !/[A-Za-zА-Яа-яЁё]{2,}/.test(t)) return false;
  if (cyr(t)) return true;
  if (cssLike(t) || /^[a-z0-9_.:\/-]+$/.test(t) || /^(sm|btn) [a-z ]+$/.test(t)) return false;
  return /\s|[’'ʻ]/.test(t) || /^[A-Z][a-z]{2,}/.test(t);
};

const found = new Map();
const add = (s, f) => {
  const t = s.replace(/\s+/g, ' ').trim();
  if (!t || !looksText(t.replace(/\{\d+\}/g, ''))) return;
  if (!found.has(t)) found.set(t, f);
};
const addText = (s, f) => {
  if (s.includes('\n')) { s.split('\n').forEach((x) => addText(x, f)); return; }
  if (/<[a-z/!][^>]*>/i.test(s)) s.split(/<[^>]+>/).forEach((x) => add(x.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&'), f));
  else add(s, f);
};
const isStr = (n) => n && n.type === 'Literal' && typeof n.value === 'string';
const isPlus = (n) => n && n.type === 'BinaryExpression' && n.operator === '+';
function parts(n, acc) {
  if (isPlus(n)) { parts(n.left, acc); parts(n.right, acc); return acc; }
  if (isStr(n)) { acc.push(n.value); return acc; }
  if (n.type === 'TemplateLiteral') { n.quasis.forEach((q, i) => { acc.push(q.value.cooked || ''); if (i < n.expressions.length) acc.push(null); }); return acc; }
  acc.push(null); return acc;
}
const calleeName = (c) => (c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' ? c.property.name || '' : '');
function badContext(chain) {
  let i = 0;
  while (chain[i] && (chain[i].type === 'ConditionalExpression' || chain[i].type === 'LogicalExpression' || isPlus(chain[i]))) i++;
  const p = chain[i];
  if (!p) return false;
  if (p.type === 'Property' && BAD_KEYS.has(String(p.key.name || p.key.value))) return true;
  if (p.type === 'CallExpression' && BAD_CALL.test(calleeName(p.callee))) return true;
  if (p.type === 'SwitchCase' || (p.type === 'MemberExpression' && p.computed)) return true;
  if (p.type === 'BinaryExpression' && /^[!=]==?$/.test(p.operator)) return true;
  return false;
}

for (const f of readdirSync(dir).filter((x) => x.endsWith('.js') && !x.startsWith('i18n') && x !== 'perf.js')) {
  const ast = acorn.parse(readFileSync(`${dir}/${f}`, 'utf8'), { ecmaVersion: 'latest' });
  const walk = (n, chain) => {
    if (!n || typeof n.type !== 'string') return;
    if (isPlus(n) || (n.type === 'TemplateLiteral' && n.expressions.length)) {
      const ps = parts(n, []);
      if (ps.some((x) => typeof x === 'string' && /[A-Za-zА-Яа-яЁё]{2,}/.test(x)) && !badContext(chain)) {
        let i = 0, s = '', prevNull = false;
        for (const x of ps) { if (x === null) { if (!prevNull) s += `{${i++}}`; prevNull = true; } else if (x !== '') { s += x; prevNull = false; } }
        if (i === 0) addText(s, f);
        else if (/<[a-z/]/i.test(s)) ps.filter((x) => typeof x === 'string').forEach((x) => addText(x, f));
        else if (i <= 5) add(s, f);
      }
      const dive = (x) => { if (isPlus(x)) { dive(x.left); dive(x.right); } else if (x.type === 'TemplateLiteral') x.expressions.forEach((e) => walk(e, [x, ...chain])); else if (!isStr(x)) walk(x, [n, ...chain]); };
      dive(n);
      return;
    }
    if (isStr(n) || (n.type === 'TemplateLiteral' && !n.expressions.length)) {
      const val = isStr(n) ? n.value : n.quasis[0].value.cooked || '';
      const p = chain[0];
      const tagArg = p && p.type === 'CallExpression' && calleeName(p.callee) === 'h' && p.arguments[0] === n;
      if (!tagArg && !badContext(chain)) addText(val, f);
      return;
    }
    for (const k in n) {
      if (k === 'type' || k === 'start' || k === 'end') continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach((x) => x && typeof x.type === 'string' && walk(x, [n, ...chain]));
      else if (v && typeof v.type === 'string') walk(v, [n, ...chain]);
    }
  };
  walk(ast, []);
}

// Qolipdagi {0} o'rniga namunaviy qiymat qo'yib tekshiramiz (son yoki so'z — ikkalasini sinaymiz)
const covered = (s) => core.strict(s) || core.strict(s.replace(/\{\d+\}/g, '7')) || core.strict(s.replace(/\{\d+\}/g, 'Robot'));
const missing = [...found.entries()].filter(([s]) => !covered(s));
console.log(`Manbadagi matnlar: ${found.size} · lug'atda yo'q: ${missing.length}`);
for (const [s, f] of missing.slice(0, 80)) console.log(`  [${f}] ${s.slice(0, 150)}`);
process.exit(missing.length ? 1 : 0);
