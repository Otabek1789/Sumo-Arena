// Sumo Lab'ning yagona HTML faylini saytga joylaydi: kodni modullarga (js/*.js, css/style.css) ajratadi,
// mazmunini o'zgartirmaydi. Ishlatish: node scripts/import-sumolab.mjs <SumoLab.html>
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2];
let html = readFileSync(src, 'utf8');
const out = 'public/sumolab';
const names = [];

// 1) CSS
html = html.replace(/<style[^>]*>([\s\S]*?)<\/style>/, (_, css) => {
  writeFileSync(`${out}/css/style.css`, css.replace(/^\n/, ''));
  return '<link rel="stylesheet" href="/sumolab/css/style.css">';
});

// 2) Skriptlar: har birining boshida asl fayl nomi yozilgan (/* js/ui.js */)
html = html.replace(/<script([^>]*)>([\s\S]*?)<\/script>/g, (all, attrs, code) => {
  if (/src=/.test(attrs)) {
    if (/three/.test(attrs)) return '<script src="/sumolab/vendor/three.min.js"></script>';
    return all;
  }
  const m = code.match(/\/\*\s*js\/([a-z0-9]+)\.js/i);
  const name = m ? m[1] : `inline${names.length}`;
  names.push(name);
  writeFileSync(`${out}/js/${name}.js`, code.replace(/^\n/, ''));
  return `<script src="/sumolab/js/${name}.js"></script>`;
});

// Qo'shimchalar: til qatlami, til almashtirgich uslublari va "Qo'shimcha" bo'limi
html = html
  .replace('<link rel="stylesheet" href="/sumolab/css/style.css">', '<link rel="stylesheet" href="/sumolab/css/style.css">\n<link rel="stylesheet" href="/sumolab/css/extras.css">')
  .replace('<script src="/sumolab/js/ui.js"></script>', '<script src="/sumolab/i18n/dict.js"></script>\n<script src="/sumolab/js/i18n-core.js"></script>\n<script src="/sumolab/js/i18n.js"></script>\n<script src="/sumolab/js/ui.js"></script>')
;
writeFileSync(`${out}/index.html`, html);
console.log('modules:', names.join(', '));
console.log('index.html bytes:', html.length);
