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
    const inp = h('input', { type: 'range', min, max, step, value });
    const show = () => { const v = +inp.value; out.textContent = (fmt ? fmt(v) : v) + (unit ? ' ' + unit : ''); };
    inp.addEventListener('input', () => { show(); onInput && onInput(+inp.value); });
    show();
    const el = h('div', { class: 'ctl' }, h('label', null, h('span', null, label), out), inp);
    return { el, get value() { return +inp.value; }, set(v) { inp.value = v; show(); onInput && onInput(+inp.value); }, input: inp };
  }

  function select({ label, options, value, onChange }) {
    const s = h('select', null, options.map(([v, t]) => h('option', { value: v }, t)));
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

  return { h, slider, select, seg, check, btn, card, bar, stat, canvas, loop, layout, clamp, lerp, fmt, roundRect, arrow };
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

