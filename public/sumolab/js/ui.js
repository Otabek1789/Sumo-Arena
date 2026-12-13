/* js/ui.js */
/* Общие UI-компоненты и список уроков */
const UI = (() => {
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function slider({ label, min, max, step = 1, value, unit = '', fmt, onInput }) {
    const out = h('b');
    const inp = h('input', { type: 'range', min, max, step, value, 'aria-label': typeof label === 'string' ? label : null });
    const show = () => { const v = +inp.value; out.textContent = (fmt ? fmt(v) : v) + (unit ? ' ' + unit : ''); };
    inp.addEventListener('input', () => { show(); onInput && onInput(+inp.value); });
    show();
    const el = h('div', { class: 'ctl' }, h('label', null, h('span', null, label), out), inp);
    return { el, get value() { return +inp.value; }, set(v) { inp.value = v; show(); onInput && onInput(+inp.value); }, input: inp };
  }

  function select({ label, options, value, onChange }) {
    const s = h('select', { 'aria-label': typeof label === 'string' ? label : null }, options.map(([v, t]) => h('option', { value: v }, t)));
    if (value != null) s.value = value;
    s.addEventListener('change', () => onChange && onChange(s.value));
    const el = h('div', { class: 'ctl' }, label ? h('label', null, h('span', null, label)) : null, s);
    return { el, get value() { return s.value; }, set(v) { s.value = v; onChange && onChange(v); }, input: s };
  }

  function seg({ options, value, onChange }) {
    const el = h('div', { class: 'seg' });
    let cur = value;
    const btns = options.map(([v, t]) => {
      const b = h('button', { type: 'button', class: v === cur ? 'on' : '' }, t);
      b.addEventListener('click', () => { set(v); });
      el.append(b); return [v, b];
    });
    function set(v, silent) { cur = v; btns.forEach(([bv, b]) => b.classList.toggle('on', bv === v)); if (!silent) onChange && onChange(v); }
    return { el, get value() { return cur; }, set };
  }

  function check({ label, value, onChange }) {
    const inp = h('input', { type: 'checkbox' });
    inp.checked = !!value;
    inp.addEventListener('change', () => onChange && onChange(inp.checked));
    return { el: h('label', { class: 'chk' }, inp, label), get value() { return inp.checked; }, input: inp };
  }

  function btn(text, onClick, cls = '') { return h('button', { type: 'button', class: 'btn ' + cls, onclick: onClick }, text); }

  function card(title, ...kids) { return h('div', { class: 'card' }, title ? h('h3', null, title) : null, ...kids); }

  function bar(label, color) {
    const fill = h('div', { class: 'fill', style: `background:${color};width:0%` });
    const val = h('b');
    const el = h('div', { class: 'bar' }, h('div', { class: 't' }, h('span', null, label), val), h('div', { class: 'track' }, fill));
    return { el, set(frac, text) { fill.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%'; val.textContent = text ?? ''; }, setColor(c) { fill.style.background = c; } };
  }

  function stat(k, cls = '') {
    const v = h('div', { class: 'v' }, '–');
    const el = h('div', { class: 'stat ' + cls }, h('div', { class: 'k' }, k), v);
    return { el, set(t, color) { v.textContent = t; v.style.color = color || ''; } };
  }

  /* Canvas: отслеживает размеры и учитывает плотность пикселей */
  function canvas(parent) {
    const c = h('canvas');
    parent.append(c);
    const ctx = c.getContext('2d');
    const st = { canvas: c, ctx, w: 1, h: 1, onResize: null };
    const ro = new ResizeObserver(() => {
      const r = c.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      st.w = Math.max(1, r.width); st.h = Math.max(1, r.height);
      c.width = Math.round(st.w * d); c.height = Math.round(st.h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      st.onResize && st.onResize();
    });
    ro.observe(c);
    st.dispose = () => ro.disconnect();
    return st;
  }

  /* Цикл анимации: fn(dt, t). Возвращает функцию остановки. */
  function loop(fn) {
    let raf, last = performance.now(), t = 0, alive = true;
    function f(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      raf = requestAnimationFrame(f);
      try { fn(dt, t); } catch (e) { if (!f.warned) { console.error(e); f.warned = true; } }
    }
    raf = requestAnimationFrame(f);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }

  /* Стандартная структура урока: визуализация слева, панель справа */
  function layout(body, { short = false, hint } = {}) {
    const viz = h('div', { class: 'viz' + (short ? ' short' : '') });
    if (hint) viz.append(h('div', { class: 'hint' }, hint));
    const side = h('div', { class: 'side' });
    const below = h('div', { class: 'below' });
    body.append(h('div', { class: 'lgrid' }, viz, side), below);
    return { viz, side, below };
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  /* Sonlar tanlangan til qoidasi bo'yicha: uz/ru — 352,5 · en — 352.5 */
  const LOCALE = { uz: 'ru-RU', ru: 'ru-RU', en: 'en-US' }[(window.SumoI18n && window.SumoI18n.lang) || 'uz'] || 'ru-RU';
  const fmt = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });

  function roundRect(ctx, x, y, w, hh, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function arrow(ctx, x1, y1, x2, y2, color, both = false, head = 7) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const tip = (ax, ay, bx, by) => {
      const a = Math.atan2(by - ay, bx - ax);
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.lineTo(bx - head * Math.cos(a - 0.4), by - head * Math.sin(a - 0.4));
      ctx.lineTo(bx - head * Math.cos(a + 0.4), by - head * Math.sin(a + 0.4)); ctx.closePath(); ctx.fill();
    };
    tip(x1, y1, x2, y2); if (both) tip(x2, y2, x1, y1);
  }

  /* ---------- 2D chizmalar uchun umumiy to'plam (SumoArena uslubi): palitra, yozuvlar, robot silueti, sensor nuri ----------
     Barcha 2D darslar (sim.js, strategy.js, ultrasonic.js, lab.js, tournament.js) shu yerdan foydalanadi. */
  const viz = (() => {
    const P = {
      bg: '#090B11', bg2: '#0D1017', panel: '#10131B', panel2: '#161A24', carbon: '#171B24', tyre: '#07080B',
      line: 'rgba(255,255,255,0.08)', line2: 'rgba(255,255,255,0.16)',
      text: '#E8EEF7', muted: '#9AA8BD', dim: '#5E6B80',
      accent: '#FF6A3D', accent2: '#FF8A4A', ice: '#E8EEF7', steel: '#9AA8BD', iron: '#6F7D93',
      ok: '#3DDC97', bad: '#FF4D4D', warn: '#F5B942',
    };
    const sans = (px, w = 500) => `${w} ${px}px Manrope, 'Segoe UI', system-ui, sans-serif`;
    const mono = (px, w = 500) => `${w} ${px}px 'JetBrains Mono', ui-monospace, Consolas, monospace`;
    /* '#RRGGBB' yoki '#RGB' → rgba(); boshqa ko'rinishdagi rang o'zgarishsiz qaytadi */
    function rgba(c, a) {
      if (typeof c !== 'string' || c[0] !== '#') return c;
      let s = c.slice(1); if (s.length === 3) s = s.replace(/./g, m => m + m);
      const n = parseInt(s.slice(0, 6), 16); if (!isFinite(n)) return c;
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }
    /* Rang yorqinligi 0…1 — och qobiq ustiga to'q belgi, to'q qobiq ustiga och belgi chizish uchun */
    function luma(c) {
      if (typeof c !== 'string' || c[0] !== '#') return 0.5;
      let s = c.slice(1); if (s.length === 3) s = s.replace(/./g, m => m + m);
      const n = parseInt(s.slice(0, 6), 16); return (((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255;
    }
    const ease = t => { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); };

    /* Yassi yozuv plashkasi: chapda rangli kvadrat belgi (ixtiyoriy), matn; align: 'center' | 'left' | 'right' */
    function chip(ctx, text, x, y, o = {}) {
      const px = o.size || 11, padX = o.pad == null ? 7 : o.pad, hh = px + 9, mk = o.marker ? px * 0.62 + 6 : 0;
      ctx.font = o.mono ? mono(px, o.weight || 500) : sans(px, o.weight || 600);
      const tw = ctx.measureText(text).width, w = tw + padX * 2 + mk;
      const x0 = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2, y0 = y - hh / 2;
      ctx.fillStyle = o.bg || 'rgba(9,11,17,0.86)'; roundRect(ctx, x0, y0, w, hh, 4); ctx.fill();
      if (o.border !== false) { ctx.strokeStyle = o.border || P.line2; ctx.lineWidth = 1; ctx.stroke(); }
      if (o.marker) { ctx.fillStyle = o.marker; ctx.fillRect(x0 + padX, y - px * 0.31, px * 0.62, px * 0.62); }
      ctx.fillStyle = o.color || P.text; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(text, x0 + padX + mk, y + 0.5); ctx.textBaseline = 'alphabetic';
      return w;
    }
    /* O'lcham chizig'i: ingichka chiziq, uchlarida ko'ndalang belgilar, o'rtada mono yozuv */
    function dim(ctx, x1, y1, x2, y2, text, o = {}) {
      const c = o.color || P.muted, a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a), t = o.tick || 5;
      ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      for (const [x, y] of [[x1, y1], [x2, y2]]) { ctx.moveTo(x - nx * t, y - ny * t); ctx.lineTo(x + nx * t, y + ny * t); }
      ctx.stroke();
      if (text) chip(ctx, text, (x1 + x2) / 2 + (o.dx || 0), (y1 + y2) / 2 + (o.dy || 0), { mono: true, color: o.textColor || P.text, border: rgba(c, 0.5), size: o.size || 11 });
    }
    /* Vektor (kuch, yo'nalish): ingichka chiziq va ochiq uchli strelka */
    function vector(ctx, x1, y1, x2, y2, color, head = 6) {
      const a = Math.atan2(y2 - y1, x2 - x1);
      ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.moveTo(x2 - head * Math.cos(a - 0.5), y2 - head * Math.sin(a - 0.5)); ctx.lineTo(x2, y2); ctx.lineTo(x2 - head * Math.cos(a + 0.5), y2 - head * Math.sin(a + 0.5));
      ctx.stroke(); ctx.lineCap = 'butt';
    }
    /* Yoy bo'ylab shkala belgilari (har "step" gradusda; har "major"-chisi uzunroq) */
    function ticks(ctx, cx, cy, r, a0, a1, step, o = {}) {
      const len = o.len || 4, major = o.major || 3, n = Math.round((a1 - a0) / step);
      ctx.strokeStyle = o.color || P.line2; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = a0 + i * step, l = i % major ? len : len * 2, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(cx + c * r, cy + s * r); ctx.lineTo(cx + c * (r + l), cy + s * (r + l)); }
      ctx.stroke();
    }
    /* Sensor nuri: yumshoq gradientli sektor, ingichka chekka chiziqlar va masofa yoylari. phase (0…1) — tashqariga yuguruvchi yoy */
    function beam(ctx, cx, cy, r, a0, a1, color, o = {}) {
      if (!(r > 0.5)) return;
      const f = o.fill == null ? 0.2 : o.fill, r0 = Math.max(0, Math.min(o.r0 || 0, r - 0.5));
      const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r); g.addColorStop(0, rgba(color, f)); g.addColorStop(1, rgba(color, f * 0.12));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0); ctx.arc(cx, cy, r, a0, a1); ctx.lineTo(cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0); if (r0) ctx.arc(cx, cy, r0, a1, a0, true); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = rgba(color, o.edge == null ? 0.5 : o.edge); if (o.dash) ctx.setLineDash(o.dash);
      ctx.beginPath(); for (const a of [a0, a1]) { ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke(); if (o.dash) ctx.setLineDash([]);
      ctx.strokeStyle = rgba(color, (o.edge == null ? 0.5 : o.edge) * 0.45);
      for (const k of o.arcs || [1 / 3, 2 / 3]) { if (r * k <= r0 || r * k <= 0) continue; ctx.beginPath(); ctx.arc(cx, cy, r * k, a0, a1); ctx.stroke(); }
      if (o.phase != null) { const k = ((o.phase % 1) + 1) % 1, rr = Math.max(0, r0 + (r - r0) * k); /* birinchi kadrda vaqt manfiy bo'lishi mumkin */ ctx.strokeStyle = rgba(color, (1 - k) * 0.85); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy, rr, a0, a1); ctx.stroke(); ctx.lineWidth = 1; }
    }
    /* Qiyshiq shtrixlash (devor, to'siq): joriy kesish maydoni ichida */
    function hatch(ctx, x, y, w, hh, color, gap = 6) {
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip(); ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = -hh; i < w + hh; i += gap) { ctx.moveTo(x + i, y + hh); ctx.lineTo(x + i + hh, y); } ctx.stroke(); ctx.restore();
    }
    /* Robotning yuqoridan ko'rinishi: karbon shassi, g'ildiraklar, rangli qobiq, old pichoq va yo'nalish belgisi.
       hs — yarim o'lcham (px), robot +X tomonga qaragan. o.wedge — pona, o.eyes — masofa sensorlari, o.leds — [chap, o'ng] chiziq sensorlari */
    function bot(ctx, x, y, ang, hs, color, o = {}) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; roundRect(ctx, -hs + hs * 0.1, -hs + hs * 0.16, hs * 2, hs * 2, hs * 0.3); ctx.fill(); }
      for (const s of [-1, 1]) {
        ctx.fillStyle = P.tyre; roundRect(ctx, -hs * 0.66, s * hs * 0.82 - hs * 0.17, hs * 0.92, hs * 0.34, hs * 0.1); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1; ctx.stroke();
        if (hs > 9) { ctx.beginPath(); for (let i = 1; i < 5; i++) { const tx = -hs * 0.66 + hs * 0.92 * i / 5; ctx.moveTo(tx, s * hs * 0.82 - hs * 0.12); ctx.lineTo(tx, s * hs * 0.82 + hs * 0.12); } ctx.stroke(); }
      }
      ctx.fillStyle = P.carbon; ctx.beginPath();
      ctx.moveTo(-hs, -hs * 0.5); ctx.lineTo(-hs * 0.78, -hs * 0.7); ctx.lineTo(hs * 0.62, -hs * 0.7); ctx.lineTo(hs * 0.86, -hs * 0.5); ctx.lineTo(hs * 0.86, hs * 0.5); ctx.lineTo(hs * 0.62, hs * 0.7); ctx.lineTo(-hs * 0.78, hs * 0.7); ctx.lineTo(-hs, hs * 0.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath();
      ctx.moveTo(-hs * 0.8, -hs * 0.42); ctx.lineTo(-hs * 0.64, -hs * 0.56); ctx.lineTo(hs * 0.28, -hs * 0.56); ctx.lineTo(hs * 0.54, -hs * 0.3); ctx.lineTo(hs * 0.54, hs * 0.3); ctx.lineTo(hs * 0.28, hs * 0.56); ctx.lineTo(-hs * 0.64, hs * 0.56); ctx.lineTo(-hs * 0.8, hs * 0.42); ctx.closePath(); ctx.fill();
      const ink = luma(color) > 0.55 ? 'rgba(9,11,17,0.78)' : 'rgba(255,255,255,0.85)';
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.2, hs * 0.09); ctx.lineJoin = 'round'; ctx.beginPath();
      ctx.moveTo(-hs * 0.42, -hs * 0.26); ctx.lineTo(-hs * 0.14, 0); ctx.lineTo(-hs * 0.42, hs * 0.26); ctx.stroke(); ctx.lineJoin = 'miter';
      if (o.eyes !== false && hs > 7) for (const s of [-1, 1]) { ctx.fillStyle = P.tyre; ctx.beginPath(); ctx.arc(hs * 0.3, s * hs * 0.3, hs * 0.12, 0, 7); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); }
      const sg = ctx.createLinearGradient(hs * 0.5, 0, hs * 1.02, 0); sg.addColorStop(0, '#5B667A'); sg.addColorStop(0.55, '#C9D2E0'); sg.addColorStop(1, '#F4F6FA');
      ctx.fillStyle = sg; ctx.beginPath();
      if (o.wedge) { ctx.moveTo(hs * 0.58, -hs * 0.74); ctx.lineTo(hs, -hs); ctx.lineTo(hs, hs); ctx.lineTo(hs * 0.58, hs * 0.74); }
      else { ctx.moveTo(hs * 0.86, -hs * 0.96); ctx.lineTo(hs, -hs * 0.96); ctx.lineTo(hs, hs * 0.96); ctx.lineTo(hs * 0.86, hs * 0.96); }
      ctx.closePath(); ctx.fill();
      if (o.leds) for (const [s, on] of [[1, o.leds[0]], [-1, o.leds[1]]]) { ctx.fillStyle = on ? P.bad : P.ok; ctx.beginPath(); ctx.arc(hs * 0.9, s * hs * 0.8, Math.max(1.8, hs * 0.1), 0, 7); ctx.fill(); ctx.strokeStyle = P.bg; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.restore();
    }
    /* HC-SR04 moduli (yuqoridan): to'q plata va ikkita to'rli "ko'z"; +X tomonga qaragan */
    function sonar(ctx, x, y, ang, s = 1) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
      ctx.fillStyle = P.carbon; roundRect(ctx, -5, -25, 7, 50, 2); ctx.fill(); ctx.strokeStyle = P.line2; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = P.accent; ctx.fillRect(-5, -3, 2, 6);
      for (const dy of [-12, 12]) {
        const g = ctx.createLinearGradient(0, dy - 8, 0, dy + 8); g.addColorStop(0, '#F4F6FA'); g.addColorStop(0.5, '#9AA8BD'); g.addColorStop(1, '#5B667A');
        ctx.fillStyle = g; roundRect(ctx, 2, dy - 8, 10, 16, 2.5); ctx.fill();
        ctx.fillStyle = P.tyre; ctx.fillRect(10, dy - 6.5, 2.5, 13);
        ctx.strokeStyle = 'rgba(9,11,17,0.45)'; ctx.beginPath(); for (const q of [5, 7.5]) { ctx.moveTo(q, dy - 7); ctx.lineTo(q, dy + 7); } ctx.stroke();
      }
      ctx.restore();
    }
    /* Afsona: [[rang, matn, 'line' | 'dash' | 'dot' | 'box'], …] — bir qatorda, chapdan o'ngga. Qaytaradi: egallangan kenglik */
    function legend(ctx, x, y, items, o = {}) {
      let cx = x; ctx.textBaseline = 'middle';
      for (const [c, text, kind] of items) {
        ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2;
        if (kind === 'dot') { ctx.beginPath(); ctx.arc(cx + 7, y, 3, 0, 7); ctx.fill(); }
        else if (kind === 'box') ctx.fillRect(cx + 2, y - 4, 10, 8);
        else { if (kind === 'dash') ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + 14, y); ctx.stroke(); ctx.setLineDash([]); }
        ctx.font = sans(o.size || 11, 500); ctx.fillStyle = o.color || P.muted; ctx.textAlign = 'left'; ctx.fillText(text, cx + 19, y + 0.5);
        cx += 19 + ctx.measureText(text).width + 14;
      }
      ctx.textBaseline = 'alphabetic'; return cx - x;
    }
    /* Kichik sarlavha (panel burchagida): bosh harflar, mono */
    function caption(ctx, text, x, y, o = {}) {
      ctx.font = mono(o.size || 10, 600); ctx.fillStyle = o.color || P.dim; ctx.textAlign = o.align || 'left';
      /* tarjima qilinib, keyin bosh harflarga o'tkaziladi; tayyor satr tekshiruv skriptiga 'tarjima qilingan' deb bildiriladi */
      const tr = window.SumoI18n && window.SumoI18n.tr, up = String(tr ? tr(String(text)) : text).toUpperCase(); if (window.__i18nDone) window.__i18nDone.add(up); ctx.fillText(up, x, y); ctx.textAlign = 'left';
    }
    return { P, sans, mono, rgba, luma, ease, chip, dim, vector, ticks, beam, hatch, bot, sonar, legend, caption };
  })();

  return { h, slider, select, seg, check, btn, card, bar, stat, canvas, loop, layout, clamp, lerp, fmt, roundRect, arrow, viz };
})();

const Lessons = {
  sections: [
    { id: 'home', title: 'Главная', hidden: true },
    { id: 'robots', title: '3D-роботы', svg: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="13" height="9" rx="2"/><path d="M17 10l3.5 7H17"/><circle cx="8" cy="19" r="1.6"/><circle cx="14" cy="19" r="1.6"/><path d="M8 8V5h5v3"/></svg>' },
    { id: 'battle', title: 'Бои роботов', svg: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l7-7M20 20l-7-7M5 4l6 6M19 4l-6 6"/><path d="M3 17l4 4M21 17l-4 4"/></svg>' },
    { id: 'sonar', title: 'Ультразвук', svg: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="2"/><path d="M10 7.5a6.5 6.5 0 0 1 0 9M14 4.5a11 11 0 0 1 0 15M18 2a14.5 14.5 0 0 1 0 20"/></svg>' },
    { id: 'strategy', title: 'Стратегия', svg: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>' },
    { id: 'build', title: 'Сборка робота', svg: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6.5a4 4 0 0 1 5 5l-2-2-2 .5-.5 2 2 2a4 4 0 0 1-5-5L4 17.5 6.5 20l8-8"/></svg>' },
  ],
  list: [],
  add(l) { this.list.push(l); },
};

