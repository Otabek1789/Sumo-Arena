/* js/i18n-core.js */
/* Tarjima yadrosi: asl matn (yoki {0}, {1} o'rinbosarli qolip) → tanlangan tildagi matn.
   Brauzerda ham, tekshiruv skriptida (Node) ham ishlatiladi. Ilova mantig'iga tegmaydi. */
(function (root) {
  const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hasLetters = (s) => /[A-Za-zА-Яа-яЁёʻ']/.test(s);

  /** entries: [{ src, ru, uz, en }], lang: 'ru' | 'uz' | 'en' */
  function compile(entries, lang) {
    const exact = new Map();
    const patterns = [];
    for (const e of entries) {
      if (!e || typeof e.src !== 'string') continue;
      const src = norm(e.src);
      const target = typeof e[lang] === 'string' && e[lang] ? e[lang] : e.src;
      if (!src) continue;
      if (/\{\d+\}/.test(src)) {
        if (/^\{\d+\}$/.test(src)) continue;
        const order = [];
        /* e.num — o'rinbosar faqat songa mos keladi (masalan, "{0} sm" butun jumlani ushlab qolmasin) */
        const slot = e.num ? '([-−+±≈~<>≤≥]?\\s?\\d[\\d\\s.,–-]*)' : '(.+?)';
        const re = new RegExp('^' + esc(src).replace(/\\\{(\d+)\\\}/g, (_, n) => { order.push(Number(n)); return slot; }) + '$');
        const lit = src.replace(/\{\d+\}/g, '');
        const needle = src.split(/\{\d+\}/).reduce((a, b) => (b.length > a.length ? b : a), '');
        patterns.push({ re, target, order, needle, dec: !!e.dec && lang === 'en', weight: lit.length, generic: !e.num && !/[A-Za-zА-Яа-яЁё]{2,}/.test(lit) });
      } else if (!exact.has(src)) {
        exact.set(src, target);
      }
    }
    /* Teskari indeks: saqlangan matn boshqa tilda yozilgan bo'lsa ham topiladi. Masalan, o'zbek tilida saqlangan
       "Burgut" rus tilida "Орёл", ingliz tilida "Eagle" bo'lib chiqadi. Asl (src) kalitlar ustun turadi. */
    for (const e of entries) {
      if (!e || typeof e.src !== 'string' || /\{\d+\}/.test(e.src)) continue;
      const target = typeof e[lang] === 'string' && e[lang] ? e[lang] : e.src;
      for (const l of ['ru', 'uz', 'en']) { const k = typeof e[l] === 'string' ? norm(e[l]) : ''; if (k && !exact.has(k)) exact.set(k, target); }
    }
    patterns.sort((a, b) => b.weight - a.weight);
    const cache = new Map();

    function translate(text, depth) {
      if (typeof text !== 'string' || !text || !hasLetters(text)) return text;
      const hit = cache.get(text);
      if (hit !== undefined) return hit;
      const lead = text.match(/^\s*/)[0];
      const trail = text.match(/\s*$/)[0];
      const key = norm(text);
      let out = exact.get(key);
      if (out === undefined && key.length < 400 && (depth || 0) < 3) {
        for (const p of patterns) {
          if (p.needle && key.indexOf(p.needle) < 0) continue;
          const m = p.re.exec(key);
          if (!m) continue;
          out = p.target.replace(/\{(\d+)\}/g, (_, n) => {
            const i = p.order.indexOf(Number(n));
            if (i < 0) return '';
            const part = translate(m[i + 1], (depth || 0) + 1);
            return p.dec ? part.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2') : part; /* 4,5 → 4.5 (inglizcha yozuv) */
          });
          break;
        }
      }
      const result = out === undefined ? text : lead + out + trail;
      /* Kesh to'lsa — tozalanadi (aks holda yangi matnlar umuman keshlanmay, har safar qayta hisoblanardi) */
      if (cache.size >= 20000) cache.clear();
      cache.set(text, result);
      return result;
    }

    /* strict: faqat aniq mos yozuv yoki harfli (umumiy bo'lmagan) qolip — tekshiruv skriptlari uchun */
    const strict = (s, depth) => { const k = norm(s); if (!hasLetters(k) || exact.has(k)) return true; if ((depth || 0) > 3) return false;
      for (const p of patterns) { const m = p.re.exec(k); if (!m) continue; if (!p.generic) return true; return m.slice(1).every((part) => strict(part, (depth || 0) + 1)); }
      return false; };
    return { translate, size: exact.size + patterns.length, has: (s) => exact.has(norm(s)) || patterns.some((p) => p.re.test(norm(s))), strict };
  }

  root.SumoI18nCore = { compile, norm };
})(typeof window !== 'undefined' ? window : globalThis);
