/* js/select.js */
/* O'ziga xos ochiladigan ro'yxat: sahifadagi har bir <select> o'rnida sayt uslubidagi tugma va ro'yxat ko'rinadi.
   Asl <select> DOMda qoladi (ko'rinmas holda) — qiymat, "change" hodisasi va ilova kodi o'zgarmaydi.
   Klaviatura: ↑ ↓ Home End — yurish, Enter/Bo'sh joy — tanlash, Esc — yopish, harf — nom bo'yicha qidirish. */
(function () {
  const done = new WeakMap();
  const CHEV = '<svg class="sx-chev" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TICK = '<svg class="sx-tick" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const P = HTMLSelectElement.prototype;
  let cur = null, uid = 0; /* cur — hozir ochiq ro'yxat */

  function enhance(sel) {
    if (done.has(sel) || sel.multiple || sel.size > 1 || !sel.parentNode) return;
    const wrap = document.createElement('div'); wrap.className = 'sx';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sx-btn'; btn.setAttribute('data-no-i18n', '');
    btn.setAttribute('role', 'combobox'); btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    sel.setAttribute('aria-hidden', 'true'); /* ekran o'quvchi bitta boshqaruvni ikki marta o'qimasin */
    const val = document.createElement('span'); val.className = 'sx-val'; btn.append(val); btn.insertAdjacentHTML('beforeend', CHEV);
    done.set(sel, { wrap, btn });
    if (sel.style.cssText) wrap.style.cssText = sel.style.cssText;
    sel.parentNode.insertBefore(wrap, sel); wrap.append(sel, btn); sel.tabIndex = -1;

    const sync = () => {
      const o = sel.options[sel.selectedIndex], text = o ? o.textContent.trim() : '';
      if (val.textContent !== text) val.textContent = text;
      btn.disabled = sel.disabled;
      const al = sel.getAttribute('aria-label'); if (al) { btn.setAttribute('aria-label', al + ': ' + text); /* tarjima qilingan ikki bo'lakdan yig'ilgan — tekshiruv skriptiga tayyor deb bildiriladi */ if (window.__i18nDone) window.__i18nDone.add(al + ': ' + text); } else btn.removeAttribute('aria-label');
    };
    /* dastur qiymatni to'g'ridan-to'g'ri o'zgartirsa ham (sel.value = ...) yozuv yangilanadi */
    for (const k of ['value', 'selectedIndex']) {
      const d = Object.getOwnPropertyDescriptor(P, k);
      Object.defineProperty(sel, k, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); sync(); } });
    }
    sel.addEventListener('change', sync);
    new MutationObserver(() => { sync(); if (cur && cur.sel === sel) cur.rebuild(); }).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'aria-label', 'label'] });
    sync();

    const openList = () => {
      if (sel.disabled) return; if (cur) cur.close(true);
      const pop = document.createElement('div'); pop.className = 'sx-pop'; pop.setAttribute('role', 'listbox'); pop.setAttribute('data-no-i18n', ''); pop.id = 'sx-pop-' + (++uid);
      let rows = [], act = -1, typed = '', typedT = 0;
      const rebuild = () => {
        pop.innerHTML = ''; rows = [];
        const addOpt = (o) => {
          const el = document.createElement('div'); el.className = 'sx-opt' + (o.selected ? ' sel' : '') + (o.disabled ? ' dis' : ''); el.setAttribute('role', 'option'); el.setAttribute('aria-selected', String(o.selected)); el.id = pop.id + '-' + o.index;
          const t = document.createElement('span'); t.textContent = o.textContent.trim(); el.append(t); el.insertAdjacentHTML('beforeend', TICK);
          el.addEventListener('pointermove', () => setAct(rows.indexOf(row)));
          el.addEventListener('click', () => { if (!o.disabled) pick(o.index); });
          const row = { el, o }; rows.push(row); pop.append(el);
        };
        for (const c of sel.children) {
          if (c.nodeName === 'OPTGROUP') { const g = document.createElement('div'); g.className = 'sx-grp'; g.textContent = window.SumoI18n && SumoI18n.tr ? SumoI18n.tr(c.label) : c.label; /* guruh nomi atributda — tarjima shu yerda */ pop.append(g); for (const o of c.children) addOpt(o); }
          else if (c.nodeName === 'OPTION') addOpt(c);
        }
        setAct(rows.findIndex(r => r.o.selected), true);
      };
      const setAct = (i, scroll) => {
        if (i < 0 || i >= rows.length || i === act && !scroll) return;
        if (rows[act]) rows[act].el.classList.remove('act'); act = i; rows[i].el.classList.add('act'); btn.setAttribute('aria-activedescendant', rows[i].el.id);
        if (scroll) rows[i].el.scrollIntoView({ block: 'nearest' });
      };
      const step = (d) => { let i = act; for (let n = 0; n < rows.length; n++) { i = (i + d + rows.length) % rows.length; if (!rows[i].o.disabled) break; } setAct(i, true); };
      const place = () => {
        const r = btn.getBoundingClientRect(), vh = window.innerHeight, w = Math.max(r.width, 190), below = vh - r.bottom - 14, above = r.top - 14;
        const up = below < Math.min(230, pop.scrollHeight) && above > below;
        pop.style.maxHeight = Math.max(120, Math.min(330, up ? above : below)) + 'px'; pop.style.width = w + 'px';
        pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
        if (up) { pop.style.top = 'auto'; pop.style.bottom = (vh - r.top + 6) + 'px'; } else { pop.style.bottom = 'auto'; pop.style.top = (r.bottom + 6) + 'px'; }
        pop.classList.toggle('up', up);
      };
      const pick = (i) => {
        const changed = sel.selectedIndex !== i; sel.selectedIndex = i; close();
        if (changed) { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
      };
      const close = (quiet) => {
        if (cur !== me) return; cur = null; pop.remove(); wrap.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant'); btn.removeAttribute('aria-controls');
        document.removeEventListener('pointerdown', outside, true); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', place); window.removeEventListener('blur', onBlur);
        if (!quiet && btn.isConnected) btn.focus({ preventScroll: true });
      };
      const outside = (e) => { if (!pop.contains(e.target) && !wrap.contains(e.target)) close(true); };
      const onScroll = (e) => { if (!pop.contains(e.target)) { if (btn.isConnected) place(); else close(true); } };
      const onBlur = () => close(true);
      const key = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
        else if (e.key === 'Home') { e.preventDefault(); act = -1; step(1); }
        else if (e.key === 'End') { e.preventDefault(); act = 0; step(-1); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (rows[act] && !rows[act].o.disabled) pick(rows[act].o.index); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
        else if (e.key === 'Tab') close(true);
        else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          clearTimeout(typedT); typed += e.key.toLowerCase(); typedT = setTimeout(() => { typed = ''; }, 700);
          const i = rows.findIndex(r => !r.o.disabled && r.el.textContent.trim().toLowerCase().startsWith(typed)); if (i >= 0) setAct(i, true);
        }
      };
      const me = { sel, close, rebuild, key };
      cur = me; document.body.append(pop); rebuild(); place();
      wrap.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-controls', pop.id);
      document.addEventListener('pointerdown', outside, true); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', place); window.addEventListener('blur', onBlur);
    };
    btn.addEventListener('click', () => { if (cur && cur.sel === sel) cur.close(); else openList(); });
    /* Firefox bo'sh joy tugmasi qo'yib yuborilganda "click" yuboradi — tanlangandan keyin ro'yxat qayta ochilib ketmasin */
    btn.addEventListener('keyup', (e) => { if (e.key === ' ') e.preventDefault(); });
    btn.addEventListener('keydown', (e) => {
      if (cur && cur.sel === sel) { cur.key(e); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); openList(); }
    });
  }

  const scan = (n) => { if (n.nodeType !== 1) return; if (n.nodeName === 'SELECT') enhance(n); else if (n.querySelectorAll) n.querySelectorAll('select').forEach(enhance); };
  function start() {
    scan(document.body);
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) scan(n);
      if (cur && !cur.sel.isConnected) cur.close(true); /* sahifa almashsa ochiq ro'yxat yopiladi */
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
