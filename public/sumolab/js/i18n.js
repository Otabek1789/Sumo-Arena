/* js/i18n.js */
/* Til qatlami: sahifadagi matnlarni tanlangan tilga o'giradi va til almashtirgichni chizadi.
   Ilova modullari (ui.js, workshop.js ...) o'zgartirilmagan — ular chiqargan har bir matn shu yerda
   lug'at (i18n/dict.js) bo'yicha almashtiriladi. Lug'atda yo'q matn asl holicha qoladi. */
(function () {
  const KEY = 'sumolab-lang';
  const LANGS = [
    { id: 'uz', code: 'UZ', name: "O'zbekcha", hint: 'Lotin' },
    { id: 'ru', code: 'RU', name: 'Русский', hint: 'Кириллица' },
    { id: 'en', code: 'EN', name: 'English', hint: 'Latin' },
  ];
  let lang = 'uz';
  try {
    const saved = localStorage.getItem(KEY);
    if (LANGS.some((l) => l.id === saved)) lang = saved;
  } catch (e) { /* localStorage yopiq — standart til */ }
  /* manzildagi ?lang=ru ustun turadi: brauzer xotirasi bloklangan bo'lsa ham til almashadi, havolani kerakli tilda ulashish mumkin */
  try { const q = new URLSearchParams(location.search).get('lang'); if (LANGS.some((l) => l.id === q)) { lang = q; try { localStorage.setItem(KEY, q); } catch (e) { /* e'tiborsiz */ } } } catch (e) { /* e'tiborsiz */ }
  document.documentElement.lang = lang;

  const core = window.SumoI18nCore.compile(window.SUMO_DICT || [], lang);
  const tr = core.translate;

  /* ---------- DOM: matn tugunlari va atributlar ---------- */
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1 };
  /* Kod va formula bloklari (<pre>, <code>) satrma-satr tarjima qilinadi — qator uzilishlari saqlanadi */
  const inPre = (el) => !!(el && el.closest && el.closest('pre,code'));
  const trLines = (v) => v.split('\n').map((ln) => tr(ln)).join('\n');
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  const done = new WeakMap();
  const doneAttr = new WeakMap();
  const skipped = (el) => !el || SKIP[el.nodeName] || (el.closest && el.closest('[data-no-i18n]'));

  function textNode(n) {
    const v = n.nodeValue;
    if (!v || done.get(n) === v || skipped(n.parentNode)) return;
    const t = inPre(n.parentNode) ? trLines(v) : tr(v);
    if (t !== v) n.nodeValue = t;
    done.set(n, t);
  }
  function attrs(el) {
    /* Standart nomlar (masalan, "Мой робот") matn maydonida ham tanlangan tilda chiqadi */
    if (el.nodeName === 'INPUT' && el.type === 'text' && el.value && core.has(el.value)) { const tv = tr(el.value); if (tv !== el.value) el.value = tv; }
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (!v) continue;
      let seen = doneAttr.get(el);
      if (seen && seen[a] === v) continue; /* o'zimiz qo'ygan tarjima — qayta ishlanmaydi */
      const t = tr(v);
      if (!seen) { seen = {}; doneAttr.set(el, seen); }
      seen[a] = t;
      if (t !== v) el.setAttribute(a, t);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { textNode(root); return; }
    if (root.nodeType !== 1 || skipped(root)) return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) textNode(n);
      else attrs(n);
    }
  }
  walk(document.documentElement);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') textNode(m.target);
      else if (m.type === 'attributes') { if (!skipped(m.target)) attrs(m.target); }
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  /* ---------- Canvas: 2D chizmalardagi yozuvlar ---------- */
  const C2D = window.CanvasRenderingContext2D && window.CanvasRenderingContext2D.prototype;
  if (C2D) {
    for (const fn of ['fillText', 'strokeText', 'measureText']) {
      const orig = C2D[fn];
      C2D[fn] = function (text, ...rest) { return orig.call(this, typeof text === 'string' ? tr(text) : text, ...rest); };
    }
  }

  /* ---------- Muloqot oynalari ---------- */
  for (const fn of ['alert', 'confirm', 'prompt']) {
    const orig = window[fn];
    window[fn] = function (msg, ...rest) { return orig.call(window, typeof msg === 'string' ? tr(msg) : msg, ...rest); };
  }

  /* ---------- Til almashtirgich ---------- */
  function setLang(id) {
    let stored = false;
    try { localStorage.setItem(KEY, id); stored = localStorage.getItem(KEY) === id; } catch (e) { /* e'tiborsiz */ }
    const u = new URL(location.href);
    /* xotiraga yozilgan bo'lsa manzil toza qoladi; yozib bo'lmasa — til manzil orqali uzatiladi */
    if (stored) u.searchParams.delete('lang'); else u.searchParams.set('lang', id);
    if (u.href !== location.href) location.replace(u.href); else location.reload();
  }

  function buildSwitcher() {
    const top = document.querySelector('header.top');
    if (!top) return;
    const cur = LANGS.find((l) => l.id === lang);
    const wrap = document.createElement('div');
    wrap.className = 'lang';
    wrap.setAttribute('data-no-i18n', '');
    wrap.innerHTML =
      '<button type="button" class="lang-btn" aria-haspopup="true" aria-expanded="false" aria-label="Til / Язык / Language">' +
      '<svg class="lang-globe" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2.8 12h18.4M12 2.8c2.9 3 2.9 15.4 0 18.4M12 2.8c-2.9 3-2.9 15.4 0 18.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
      '<span class="lang-code">' + cur.code + '</span>' +
      '<svg class="lang-chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '</button>' +
      '<div class="lang-menu glass" role="menu" hidden>' +
      '<div class="lang-head">Til · Язык · Language</div>' +
      LANGS.map((l) =>
        '<button type="button" role="menuitemradio" class="lang-item' + (l.id === lang ? ' on' : '') + '" aria-checked="' + (l.id === lang) + '" data-lang="' + l.id + '">' +
        '<span class="lang-badge">' + l.code + '</span>' +
        '<span class="lang-name">' + l.name + '<small>' + l.hint + '</small></span>' +
        '<svg class="lang-check" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>').join('') +
      '</div>';
    const btn = wrap.querySelector('.lang-btn');
    const menu = wrap.querySelector('.lang-menu');
    const items = [...wrap.querySelectorAll('.lang-item')];
    const open = (v) => {
      menu.hidden = !v;
      btn.setAttribute('aria-expanded', String(v));
      wrap.classList.toggle('open', v);
      if (v) (items.find((i) => i.classList.contains('on')) || items[0]).focus();
    };
    btn.addEventListener('click', () => open(menu.hidden));
    items.forEach((it, i) => {
      it.addEventListener('click', () => (it.dataset.lang === lang ? open(false) : setLang(it.dataset.lang)));
      it.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); items[(i + items.length - 1) % items.length].focus(); }
      });
    });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) open(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); } });
    top.insertBefore(wrap, document.getElementById('menuBtn'));
  }
  buildSwitcher();

  window.SumoI18n = { lang, tr, setLang, langs: LANGS.map((l) => l.id) };
})();
