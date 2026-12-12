/* js/lab.js — Лаборатория: датчики, редактор арен, повтор боёв, библиотека деталей */
(() => {
  const { h, slider, seg, card, layout, clamp } = UI;
  const RBK = Object.keys(window).find(k => { try { return window[k] && window[k].Viewer && window[k].buildРобот; } catch (e) { return false; } });
  const Viewer = RBK && window[RBK].Viewer;
  const has3D = () => !!(window.THREE && Viewer);
  const btn = (txt, fn, cls) => h('button', { type: 'button', class: 'btn ' + (cls || 'sm'), onclick: fn }, txt);
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };

  /* ---------- Свои арены (используются в «Бое роботов») ---------- */
  const MK = 'sumolab.maps';
  window.SumoMaps = {
    list() { return lsGet(MK, []); }, get(id) { return this.list().find(m => m.id === id) || null; },
    save(m) { const l = this.list().filter(x => x.id !== m.id); l.push(m); try { localStorage.setItem(MK, JSON.stringify(l.slice(-12))); } catch (e) { } },
    remove(id) { try { localStorage.setItem(MK, JSON.stringify(this.list().filter(m => m.id !== id))); } catch (e) { } },
  };

  const i0 = Lessons.sections.findIndex(s => s.id === 'battle');
  Lessons.sections.splice(i0 + 1, 0, { id: 'lab', title: 'Лаборатория', svg: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/></svg>' });

  /* =====================================================================
     1. Лаборатория датчиков
     ===================================================================== */
  Lessons.add({
    section: 'lab', id: 'sensors', title: '1. Лаборатория датчиков', short: 'Что «видит» датчик и когда ошибается',
    intro: 'Перетащите цель мышью, меняйте материал и наклон поверхности и смотрите, как реагируют ультразвук, лазер, ИК-датчик и камера. Так проще понять, почему робот «не видит» соперника.',
    mount(body) {
      const { viz, side, below } = layout(body, { hint: 'Перетащите цель мышью' });
      const SENS = {
        hcsr04: { name: 'HC-SR04 (ультразвук)', min: 2, max: 60, half: 12, sd: 0.3, price: '≈ 1,5 $', note: 'Измеряет время эха. Не видит мягкие и сильно наклонённые поверхности.' },
        vl53: { name: 'VL53L0X (лазер ToF)', min: 0.5, max: 70, half: 12.5, sd: 0.5, price: '≈ 5 $', note: 'Лазерный дальномер. Тёмные поверхности и яркое солнце сокращают дальность.' },
        vl53l1: { name: 'VL53L1X (лазер, узкий)', min: 0.5, max: 85, half: 8, sd: 0.4, price: '≈ 8 $', note: 'Узкий конус и большая дальность. Хорош для точного прицеливания.' },
        sharp: { name: 'Sharp GP2Y (ИК)', min: 10, max: 70, half: 3, sd: 0.8, price: '≈ 6 $', note: 'Очень узкий луч. Ближе 10 см показывает неверные значения.' },
        camera: { name: 'Камера (направление)', min: 0, max: 80, half: 20, sd: 1.5, price: '≈ 25 $', note: 'Определяет направление на цель, а не расстояние. Нужна хорошая контрастность.' },
      };
      const MAT = { metal: ['Металл / пластик', 1, 1], wood: ['Дерево / картон', 0.95, 0.9], foam: ['Поролон / ткань', 0.15, 0.95], black: ['Чёрная матовая', 0.9, 0.45], white: ['Белая', 1, 1] };
      const st = { s: 'hcsr04', mat: 'metal', tilt: 0, aim: 0, sun: false, tx: 38, ty: 6, hist: [], val: null, why: '' };
      const Q = Math.min(3, Math.ceil((window.devicePixelRatio || 1) * 1.25)); const cv = document.createElement('canvas'); cv.width = 640 * Q; cv.height = 420 * Q; cv.style.cssText = 'width:100%;max-width:760px;display:block;margin:auto;touch-action:none;background:#10131B;border-radius:12px'; viz.append(cv);
      const K = 6, OX = 50, OY = 190;
      const seg2 = (a, b, c, d, e, f, g, hh) => { /* пересечение луча (0,0)->(cos,sin) с отрезком */ };
      function measure() {
        const S = SENS[st.s], m = MAT[st.mat], a0 = st.aim * Math.PI / 180, half = S.half * Math.PI / 180;
        const nrm = Math.PI + st.tilt * Math.PI / 180, dx = -Math.sin(nrm), dy = Math.cos(nrm), w = 7;
        const ax = st.tx - dx * w, ay = st.ty - dy * w, bx = st.tx + dx * w, by = st.ty + dy * w;
        let best = null;
        for (let i = 0; i <= 24; i++) {
          const an = a0 - half + (2 * half) * i / 24, rx = Math.cos(an), ry = Math.sin(an), ex = bx - ax, ey = by - ay, den = rx * ey - ry * ex;
          if (Math.abs(den) < 1e-6) continue; const tt = (ax * ey - ay * ex) / den, uu = (ax * ry - ay * rx) / den;
          if (tt > 0 && uu >= 0 && uu <= 1 && (best === null || tt < best)) best = tt;
        }
        st.why = ''; if (best === null) { st.why = 'цель вне конуса'; return null; }
        let d = best, max = S.max;
        if (st.s === 'hcsr04') { max *= m[1] < 0.5 ? 0.25 : 1; if (Math.abs(st.tilt) > 25 && d > 15) { st.why = 'эхо уходит в сторону (скошенная поверхность)'; return null; } if (m[1] < 0.5) st.why = 'мягкий материал гасит эхо'; }
        else { max *= m[2] < 0.6 ? 0.5 : 1; if (st.sun && st.s !== 'camera') max *= st.s === 'sharp' ? 0.8 : 0.55; if (m[2] < 0.6) st.why = 'чёрная поверхность плохо отражает свет'; if (st.sun) st.why += (st.why ? '; ' : '') + 'солнце засвечивает приёмник'; }
        if (d > max) { st.why = st.why || 'за пределами дальности'; return null; } if (d < S.min) { st.why = 'слишком близко'; return null; }
        if (st.s === 'sharp' && d < 10) { st.why = 'ближе 10 см показания неверные'; d = 12 + (10 - d) * 1.6; }
        if (st.s === 'camera') return { ang: Math.atan2(st.ty, st.tx) * 180 / Math.PI + (Math.random() - 0.5) * S.sd, d };
        const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
        return { d: Math.max(0, d + g() * S.sd * (st.sun ? 2 : 1)) };
      }
      const out = h('div', { class: 'mono', style: 'font-size:26px;margin:6px 0' }, '—'), why = h('div', { style: 'color:var(--muted);min-height:20px' }, ''), note = h('p', null, SENS.hcsr04.note);
      function draw() {
        const x = cv.getContext('2d'), S = SENS[st.s]; x.setTransform(Q, 0, 0, Q, 0, 0); x.clearRect(0, 0, 640, 420);
        x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 1; for (let i = 0; i < 640; i += K * 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 380); x.stroke(); } for (let j = 0; j < 380; j += K * 10) { x.beginPath(); x.moveTo(0, j); x.lineTo(640, j); x.stroke(); }
        const half = S.half * Math.PI / 180, a0 = st.aim * Math.PI / 180, r = out.dataset.on ? 1 : 0;
        x.fillStyle = out.dataset.on ? 'rgba(34,197,94,0.18)' : 'rgba(148,163,184,0.12)'; x.beginPath(); x.moveTo(OX, OY); x.arc(OX, OY, S.max * K, -(a0 + half), -(a0 - half)); x.closePath(); x.fill();
        x.strokeStyle = out.dataset.on ? '#22c55e' : '#64748b'; x.lineWidth = 1.5; x.stroke();
        x.fillStyle = '#60a5fa'; x.fillRect(OX - 24, OY - 14, 28, 28); x.fillStyle = '#e5e7eb'; x.fillRect(OX + 2, OY - 6, 6, 12);
        const nrm = Math.PI + st.tilt * Math.PI / 180, dx = -Math.sin(nrm), dy = Math.cos(nrm), w = 7;
        x.strokeStyle = { metal: '#cbd5e1', wood: '#b45309', foam: '#f9a8d4', black: '#111827', white: '#ffffff' }[st.mat]; x.lineWidth = 7; x.lineCap = 'round';
        x.beginPath(); x.moveTo(OX + (st.tx - dx * w) * K, OY - (st.ty - dy * w) * K); x.lineTo(OX + (st.tx + dx * w) * K, OY - (st.ty + dy * w) * K); x.stroke();
        x.strokeStyle = '#475569'; x.lineWidth = 1; x.stroke();
        x.fillStyle = '#94a3b8'; x.font = '11px sans-serif'; for (let d = 10; d <= 90; d += 10) x.fillText(d + ' см', OX + d * K - 12, 405);
        x.strokeStyle = '#22c55e'; x.lineWidth = 1.5; x.beginPath(); const hs = st.hist.slice(-120); hs.forEach((v, i) => { const px = 20 + i * 5, py = 380 - clamp(v == null ? 0 : v, 0, 100) * 0.55; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
      }
      function tick() {
        const m = measure();
        if (m) { out.dataset.on = '1'; out.textContent = st.s === 'camera' ? 'Направление: ' + m.ang.toFixed(1) + '°' : 'Расстояние: ' + m.d.toFixed(1) + ' см'; st.hist.push(st.s === 'camera' ? Math.abs(m.ang) : m.d); }
        else { delete out.dataset.on; out.textContent = 'Цель не обнаружена'; st.hist.push(null); }
        if (st.hist.length > 240) st.hist.shift(); why.textContent = st.why ? 'Почему: ' + st.why : ''; draw();
      }
      let drag = false; const toWorld = e => { const b = cv.getBoundingClientRect(), px = (e.clientX - b.left) * 640 / b.width, py = (e.clientY - b.top) * 420 / b.height; st.tx = clamp((px - OX) / K, 3, 95); st.ty = clamp((OY - py) / K, -30, 30); };
      cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); toWorld(e); }); cv.addEventListener('pointermove', e => { if (drag) toWorld(e); }); cv.addEventListener('pointerup', () => drag = false);
      const iv = setInterval(() => { if (!cv.isConnected) { clearInterval(iv); return; } tick(); }, 90);
      const sun = h('input', { type: 'checkbox', onchange: e => { st.sun = e.target.checked; } });
      side.append(card('Датчик', seg({ options: Object.keys(SENS).map(k => [k, SENS[k].name.split(' (')[0]]), value: st.s, onChange: v => { st.s = v; st.hist = []; note.textContent = SENS[v].note; } }).el, note,
        out, why,
        h('div', { style: 'margin-top:8px' }, h('b', null, 'Материал цели')), seg({ options: Object.keys(MAT).map(k => [k, MAT[k][0]]), value: st.mat, onChange: v => { st.mat = v; } }).el,
        slider({ label: 'Наклон поверхности', min: -60, max: 60, step: 1, value: 0, unit: '°', onInput: v => { st.tilt = v; } }).el,
        slider({ label: 'Направление датчика', min: -45, max: 45, step: 1, value: 0, unit: '°', onInput: v => { st.aim = v; } }).el,
        h('label', { style: 'display:flex;gap:8px;align-items:center;margin-top:6px' }, sun, 'Яркое солнце (для лазерных и ИК-датчиков)')));
      const rows = Object.keys(SENS).map(k => { const s = SENS[k]; return h('tr', null, h('td', null, s.name), h('td', null, s.min + '–' + s.max + ' см'), h('td', null, '±' + s.half + '°'), h('td', null, '±' + s.sd + ' см'), h('td', null, s.price)); });
      below.append(card('Сравнение датчиков', h('div', { style: 'overflow-x:auto' }, h('table', { class: 'tbl', style: 'width:100%;border-collapse:collapse' }, h('thead', null, h('tr', null, h('th', null, 'Датчик'), h('th', null, 'Дальность'), h('th', null, 'Конус'), h('th', null, 'Шум'), h('th', null, 'Цена'))), h('tbody', null, ...rows)))),
        card('Эксперименты', h('ul', null, h('li', null, 'Поставьте HC-SR04 и наклоните цель на 40°: эхо уходит в сторону, и датчик «слепнет».'), h('li', null, 'Выберите чёрную цель и включите солнце: у VL53L0X дальность падает вдвое с лишним.'), h('li', null, 'Поднесите цель ближе 10 см к Sharp: показания становятся ложными.'), h('li', null, 'Сравните ширину конуса HC-SR04 и VL53L1X: какой лучше находит узкого соперника?'))));
      return () => clearInterval(iv);
    },
  });

  /* =====================================================================
     2. Редактор арен
     ===================================================================== */
  Lessons.add({
    section: 'lab', id: 'editor', title: '2. Редактор арен', short: 'Создайте собственный ринг для боя роботов',
    intro: 'Расставьте колонны, рампы и огненные форсунки, задайте размер арены, сохраните карту и выберите её в 3D-арене в режиме «Бой роботов».',
    mount(body) {
      const { viz, side, below } = layout(body, { hint: 'Нажмите, чтобы поставить. Перетащите объект, чтобы сдвинуть' });
      const M = { id: 'm' + Date.now().toString(36), name: 'Моя арена', R: 140, obst: [{ x: -53, y: -53, r: 7 }, { x: 53, y: 53, r: 7 }, { x: 0, y: 0, r: 9 }], ramps: [{ x: -95, y: 0, dx: 1, dy: 0, len: 25, wid: 22 }, { x: 95, y: 0, dx: -1, dy: 0, len: 25, wid: 22 }], vents: [{ x: -63, y: 0, r: 11 }, { x: 63, y: 0, r: 11 }] };
      /* Saqlanmagan xarita shu varaq ichida eslab qolinadi: til almashtirilsa yoki sahifa yangilansa, ish yo'qolmaydi */
      const DK = 'sumolab.mapDraft';
      try { const d = JSON.parse(sessionStorage.getItem(DK)); if (d && isFinite(d.R) && [d.obst, d.ramps, d.vents].every(Array.isArray)) Object.assign(M, { id: d.id || M.id, name: String(d.name || M.name).slice(0, 24), R: Math.max(70, Math.min(160, +d.R)), obst: d.obst, ramps: d.ramps, vents: d.vents }); } catch (e) { /* qoralama yo'q yoki buzilgan */ }
      const keep = () => { try { sessionStorage.setItem(DK, JSON.stringify(M)); } catch (e) { /* e'tiborsiz */ } };
      const ed = { tool: 'pillar', dir: 0, sel: null };
      const Q = Math.min(3, Math.ceil((window.devicePixelRatio || 1) * 1.25)); const cv = document.createElement('canvas'); cv.width = cv.height = 560 * Q; cv.style.cssText = 'width:100%;max-width:560px;display:block;margin:auto;touch-action:none;background:#10131B;border-radius:12px'; viz.append(cv);
      const k = () => 270 / M.R, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      const items = () => [...M.obst.map(o => ({ t: 'pillar', o, r: o.r })), ...M.ramps.map(o => ({ t: 'ramp', o, r: Math.max(o.len, o.wid) / 2 })), ...M.vents.map(o => ({ t: 'vent', o, r: o.r }))];
      function draw() {
        keep();
        const x = cv.getContext('2d'), c = 280, K = k(); x.setTransform(Q, 0, 0, Q, 0, 0); x.clearRect(0, 0, 560, 560);
        x.fillStyle = '#1B202C'; x.beginPath(); x.arc(c, c, M.R * K, 0, 7); x.fill(); x.strokeStyle = '#eab308'; x.lineWidth = 5; x.setLineDash([10, 8]); x.stroke(); x.setLineDash([]);
        x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 1; for (const f of [0.25, 0.5, 0.75]) { x.beginPath(); x.arc(c, c, M.R * K * f, 0, 7); x.stroke(); }
        for (const o of M.obst) { x.fillStyle = '#374151'; x.strokeStyle = o === ed.sel ? '#fff' : '#facc15'; x.lineWidth = 3; x.beginPath(); x.arc(c + o.x * K, c + o.y * K, o.r * K, 0, 7); x.fill(); x.stroke(); }
        for (const o of M.ramps) { x.save(); x.translate(c + o.x * K, c + o.y * K); x.rotate(Math.atan2(o.dy, o.dx)); x.fillStyle = '#f59e0b'; x.fillRect(-o.len / 2 * K, -o.wid / 2 * K, o.len * K, o.wid * K); if (o === ed.sel) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(-o.len / 2 * K, -o.wid / 2 * K, o.len * K, o.wid * K); } x.strokeStyle = '#7c2d12'; x.lineWidth = 3; x.beginPath(); x.moveTo(-5 * K, 0); x.lineTo(6 * K, 0); x.lineTo(1 * K, -5 * K); x.moveTo(6 * K, 0); x.lineTo(1 * K, 5 * K); x.stroke(); x.restore(); }
        for (const o of M.vents) { x.fillStyle = '#7c2d12'; x.strokeStyle = o === ed.sel ? '#fff' : '#ef4444'; x.lineWidth = 4; x.beginPath(); x.arc(c + o.x * K, c + o.y * K, o.r * K, 0, 7); x.fill(); x.stroke(); }
        x.fillStyle = '#60a5fa'; x.beginPath(); x.arc(c - 34 * K, c - 14 * K, 6, 0, 7); x.arc(c - 34 * K, c + 14 * K, 6, 0, 7); x.fill(); x.fillStyle = '#fb923c'; x.beginPath(); x.arc(c + 34 * K, c - 14 * K, 6, 0, 7); x.arc(c + 34 * K, c + 14 * K, 6, 0, 7); x.fill();
      }
      const pos = e => { const b = cv.getBoundingClientRect(), K = k(); return { x: ((e.clientX - b.left) * 560 / b.width - 280) / K, y: ((e.clientY - b.top) * 560 / b.height - 280) / K }; };
      const hit = p => { const its = items(); for (let i = its.length - 1; i >= 0; i--) if (Math.hypot(its[i].o.x - p.x, its[i].o.y - p.y) < its[i].r) return its[i]; return null; };
      let drag = null; const total = () => M.obst.length + M.ramps.length + M.vents.length;
      cv.addEventListener('pointerdown', e => {
        const p = pos(e), it = hit(p);
        if (ed.tool === 'erase') { if (it) { const arr = it.t === 'pillar' ? M.obst : it.t === 'ramp' ? M.ramps : M.vents; arr.splice(arr.indexOf(it.o), 1); } draw(); return; }
        if (it) { ed.sel = it.o; drag = it.o; cv.setPointerCapture(e.pointerId); syncSel(); draw(); return; }
        if (Math.hypot(p.x, p.y) > M.R - 8 || total() >= 30) return;
        const [dx, dy] = DIR[ed.dir];
        if (ed.tool === 'pillar') M.obst.push(ed.sel = { x: p.x, y: p.y, r: 7 }); else if (ed.tool === 'ramp') M.ramps.push(ed.sel = { x: p.x, y: p.y, dx, dy, len: 25, wid: 22 }); else M.vents.push(ed.sel = { x: p.x, y: p.y, r: 11 });
        syncSel(); draw();
      });
      cv.addEventListener('pointermove', e => { if (!drag) return; const p = pos(e); drag.x = clamp(p.x, -M.R + 6, M.R - 6); drag.y = clamp(p.y, -M.R + 6, M.R - 6); draw(); });
      cv.addEventListener('pointerup', () => drag = null);
      const sizeBox = h('div', null);
      function syncSel() {
        sizeBox.innerHTML = ''; const o = ed.sel; if (!o) return;
        if (o.r != null) sizeBox.append(slider({ label: 'Размер (радиус)', min: 3, max: 20, step: 1, value: o.r, unit: ' см', onInput: v => { o.r = v; draw(); } }).el);
        else sizeBox.append(slider({ label: 'Длина рампы', min: 12, max: 40, step: 1, value: o.len, unit: ' см', onInput: v => { o.len = v; draw(); } }).el, slider({ label: 'Ширина рампы', min: 10, max: 34, step: 1, value: o.wid, unit: ' см', onInput: v => { o.wid = v; draw(); } }).el);
      }
      const nameIn = h('input', { type: 'text', value: M.name, maxlength: 24, style: 'width:100%;padding:6px 8px;border-radius:8px;border:1px solid var(--line,#444);background:transparent;color:inherit', oninput: e => { M.name = e.target.value || 'Моя арена'; } });
      const saved = h('div', null), msg = h('div', { style: 'color:var(--muted);min-height:18px' }, '');
      function renderSaved() {
        saved.innerHTML = ''; const l = SumoMaps.list(); if (!l.length) { saved.append(h('p', { style: 'color:var(--muted)' }, 'Сохранённых карт пока нет.')); return; }
        l.forEach(m => saved.append(h('div', { style: 'display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap' }, h('b', { style: 'flex:1;min-width:110px' }, m.name + ' · R ' + m.R), btn('Открыть', () => { Object.assign(M, JSON.parse(JSON.stringify(m))); nameIn.value = M.name; rS.value = M.R; ed.sel = null; syncSel(); draw(); }), btn('Играть', () => play(m.id)), btn('Удалить', () => { SumoMaps.remove(m.id); renderSaved(); }))));
      }
      function save() { const copy = JSON.parse(JSON.stringify(M)); if (!copy.obst.length && !copy.ramps.length && !copy.vents.length) { msg.textContent = 'Добавьте хотя бы один объект.'; return null; } SumoMaps.save(copy); msg.textContent = 'Карта сохранена: «' + copy.name + '».'; renderSaved(); return copy; }
      function play(id) { try { localStorage.setItem('sumolab.pickMap', id); } catch (e) { } location.hash = '#/build/arena'; }
      const rS = slider({ label: 'Радиус арены', min: 70, max: 160, step: 5, value: M.R, unit: ' см', onInput: v => { M.R = v; for (const l of [M.obst, M.ramps, M.vents]) for (const o of l) { const m = Math.hypot(o.x, o.y); if (m > M.R - 8) { o.x *= (M.R - 8) / m; o.y *= (M.R - 8) / m; } } draw(); } });
      side.append(card('Инструменты', seg({ options: [['pillar', 'Колонна'], ['ramp', 'Рампа'], ['vent', 'Огонь'], ['erase', 'Ластик']], value: ed.tool, onChange: v => { ed.tool = v; } }).el,
        h('div', { style: 'margin-top:8px' }, h('b', null, 'Направление новой рампы')), seg({ options: [['0', '→'], ['1', '↓'], ['2', '←'], ['3', '↑']], value: '0', onChange: v => { ed.dir = +v; } }).el, rS.el, sizeBox,
        h('div', { style: 'margin-top:10px' }, h('b', null, 'Название')), nameIn,
        h('div', { style: 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap' }, btn('Сохранить', save, 'sm'), btn('Сохранить и играть', () => { const m = save(); if (m) play(m.id); }, 'sm'), btn('Очистить', () => { M.obst = []; M.ramps = []; M.vents = []; ed.sel = null; syncSel(); draw(); }, 'sm')), msg));
      below.append(card('Мои арены', saved), card('Подсказки', h('ul', null, h('li', null, 'Старт: синие точки слева, оранжевые справа. Не загораживайте их.'), h('li', null, 'Колонны закрывают обзор датчикам и заставляют роботов объезжать препятствия.'), h('li', null, 'Рампа подбрасывает робота, если он въедет на неё быстрее 12 см/с.'), h('li', null, 'Форсунки горят 2,2 с каждые 5 с и наносят 8 урона/с.'), h('li', null, 'Максимум 30 объектов на арену.'))));
      renderSaved(); draw();
    },
  });

  /* =====================================================================
     3. Повтор боёв (Replay) с управлением камерой
     ===================================================================== */
  Lessons.add({
    section: 'lab', id: 'replay', title: '3. Повтор боёв', short: 'Смотрите записи боёв с разных камер',
    intro: 'Последние бои из 3D-арены записываются автоматически. Здесь их можно пересматривать: перематывать, замедлять и смотреть с разных камер, а также сделать фото кадра.',
    mount(body) {
      if (!has3D()) { body.append(h('div', { class: 'warn' }, 'Для повтора нужен WebGL и библиотека three.js.')); return; }
      const { viz, side, below } = layout(body, { hint: 'Мышь: вращать, колесо: масштаб' });
      const T = THREE; let list = lsGet('sumolab.replays', []), rp = null, root = null, bots = [], fx = [], idx = 0;
      const P = { t: 0, play: true, speed: 1, cam: 'free', theta: 0.9 };
      const v = Viewer(viz, { view: [0.9, 0.95, 150], target: [0, 0, 0], grid: 0, onFrame: onFrame });
      function lab(text, color) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = 'rgba(15,23,42,0.8)'; x.fillRect(0, 0, 256, 64); x.fillStyle = color; x.fillRect(0, 0, 8, 64); x.fillStyle = '#fff'; x.font = 'bold 28px sans-serif'; x.fillText(text.slice(0, 14), 18, 42); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false })); s.scale.set(16, 4, 1); return s; }
      function load(i) {
        if (root) { v.scene.remove(root); root = null; } bots = []; fx = []; idx = 0; P.t = 0; rp = list[i] || null; if (!rp) return;
        root = new T.Group(); v.scene.add(root); const R = rp.R;
        const floor = new T.Mesh(new T.CylinderGeometry(R, R, 2, 96), new T.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.7 })); floor.position.y = -1; root.add(floor);
        const wall = new T.Mesh(new T.CylinderGeometry(R + 1, R + 1, 6, 96, 1, true), new T.MeshStandardMaterial({ color: 0x3a404b, side: T.DoubleSide })); wall.position.y = 3; root.add(wall);
        const rim = new T.Mesh(new T.TorusGeometry(R + 1, 0.8, 8, 120), new T.MeshStandardMaterial({ color: 0xeab308 })); rim.rotation.x = Math.PI / 2; rim.position.y = 6; root.add(rim);
        for (const o of rp.obst) { const m = new T.Mesh(new T.CylinderGeometry(o.r, o.r, o.r * 1.6, 24), new T.MeshStandardMaterial({ color: 0x1f2937 })); m.position.set(o.x, o.r * 0.8, o.y); root.add(m); const c = new T.Mesh(new T.CylinderGeometry(o.r * 1.02, o.r * 1.02, 0.6, 24), new T.MeshStandardMaterial({ color: 0xfacc15 })); c.position.set(o.x, o.r * 1.0, o.y); root.add(c); }
        for (const o of rp.ramps) { const sh = new T.Shape(); sh.moveTo(-o.len / 2, 0); sh.lineTo(o.len / 2, 0); sh.lineTo(o.len / 2, 3.4); sh.lineTo(-o.len / 2, 0); const g = new T.ExtrudeGeometry(sh, { depth: o.wid, bevelEnabled: false }); g.translate(0, 0, -o.wid / 2); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xf59e0b })); m.position.set(o.x, 0, o.y); m.rotation.y = -Math.atan2(o.dy, o.dx); root.add(m); }
        for (const o of rp.vents) { const m = new T.Mesh(new T.CylinderGeometry(o.r, o.r, 0.4, 32), new T.MeshStandardMaterial({ color: 0x7c2d12, emissive: 0xef4444, emissiveIntensity: 0.4 })); m.position.set(o.x, 0.2, o.y); root.add(m); }
        rp.robots.forEach((r, n) => {
          const g = new T.Group(), col = new T.Color(r.color || '#888'); g.add(new T.Mesh(new T.BoxGeometry(10, 3.4, 10), new T.MeshStandardMaterial({ color: col, roughness: 0.5 })));
          const wd = new T.Mesh(new T.BoxGeometry(2.4, 0.5, 9.6), new T.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.7, roughness: 0.3 })); wd.position.set(5.6, -0.8, 0); wd.rotation.z = -0.5; g.add(wd);
          g.children[0].position.y = 2.2; wd.position.y = 1.3; const tcol = r.team === 1 ? '#fb923c' : '#60a5fa'; const nm = lab(r.name, tcol); nm.position.y = 11; g.add(nm);
          const hp = new T.Sprite(new T.SpriteMaterial({ color: 0x22c55e, depthTest: false })); hp.center.set(0, 0.5); hp.scale.set(10, 0.9, 1); hp.position.set(-5, 8.4, 0); g.add(hp); root.add(g); bots.push({ g, hp, dead: false, mat: g.children[0].material });
        });
        scrub.max = rp.frames[rp.frames.length - 1][0]; scrub.value = 0; info();
      }
      function pose(t) {
        const F = rp.frames; while (idx < F.length - 2 && F[idx + 1][0] <= t) idx++; while (idx > 0 && F[idx][0] > t) idx--;
        const a = F[idx], b = F[Math.min(idx + 1, F.length - 1)], u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 0;
        return a[1].map((s, i) => { const q = b[1][i]; let da = q[2] - s[2]; da = Math.atan2(Math.sin(da), Math.cos(da)); return { x: s[0] + (q[0] - s[0]) * u, y: s[1] + (q[1] - s[1]) * u, a: s[2] + da * u, hp: s[3] + (q[3] - s[3]) * u, out: s[4], flip: s[5] }; });
      }
      function onFrame(dt) {
        if (!rp) return; const end = rp.frames[rp.frames.length - 1][0]; if (P.play) { P.t += dt * P.speed; if (P.t >= end) { P.t = end; P.play = false; playBtn.textContent = '▶ Играть'; } scrub.value = P.t; }
        const ps = pose(P.t); let mx = 0, mz = 0;
        ps.forEach((p, i) => {
          const b = bots[i], r = rp.robots[i], ko = p.hp <= 0.5 && r.maxHp > 0;
          b.g.position.set(p.x, 0, p.y); b.g.rotation.set(0, -p.a, 0); if (p.flip) { b.g.position.y = 6; b.g.rotateZ(-0.6); } if (ko) { b.g.rotation.z = 0.5; b.mat.color.setHex(0x1f2937); b.hp.visible = false; if (!b.dead) { b.dead = true; const e = new T.Mesh(new T.SphereGeometry(3, 14, 10), new T.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9, depthWrite: false })); e.position.set(p.x, 4, p.y); root.add(e); fx.push({ m: e, t: 0 }); } } else { b.dead = false; b.hp.visible = true; b.mat.color.set(r.color || '#888'); }
          const f = r.maxHp ? clamp(p.hp / r.maxHp, 0, 1) : 1; b.hp.scale.x = 10 * f; b.hp.material.color.setHex(f > 0.5 ? 0x22c55e : f > 0.25 ? 0xf59e0b : 0xef4444); mx += p.x; mz += p.y;
        });
        for (const e of fx) { e.t += dt * Math.max(P.speed, 0.3); e.m.scale.setScalar(1 + e.t * 12); e.m.material.opacity = Math.max(0, 0.9 - e.t * 1.6); e.m.visible = e.t < 0.6; }
        mx /= Math.max(1, ps.length); mz /= Math.max(1, ps.length);
        if (P.cam === 'cinema') { P.theta += dt * 0.18; v.focus([mx, 2, mz], clamp(60 + rp.R * 0.45, 80, 220), P.theta, 0.85); }
        else if (P.cam.startsWith('f')) { const p = ps[+P.cam.slice(1)]; if (p) v.focus([p.x, 3, p.y], 34, -p.a + Math.PI / 2 + 0.4, 0.95); }
        timeTxt.textContent = P.t.toFixed(1) + ' / ' + end.toFixed(1) + ' с';
      }
      const scrub = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: 0, style: 'width:100%', oninput: e => { P.t = +e.target.value; idx = 0; } });
      const timeTxt = h('div', { class: 'mono' }, '0.0 / 0.0 с'), playBtn = btn('⏸ Пауза', () => { P.play = !P.play; if (P.play && rp && P.t >= rp.frames[rp.frames.length - 1][0] - 0.05) P.t = 0; playBtn.textContent = P.play ? '⏸ Пауза' : '▶ Играть'; }, 'sm');
      const sel = h('select', { style: 'width:100%;padding:6px 8px;border-radius:8px;background:transparent;color:inherit', onchange: e => { load(+e.target.value); camBox(); } });
      const infoEl = h('div', { style: 'color:var(--muted);margin:6px 0' }, ''), camHost = h('div', null);
      function info() { if (!rp) return; infoEl.textContent = (rp.battle ? 'Бой роботов' : 'Сумо') + ' · ' + (rp.winner ? 'победил ' + rp.winner : 'ничья') + ' · ' + rp.reason; }
      function camBox() {
        camHost.innerHTML = ''; if (!rp) return; const opts = [['free', 'Свободная'], ['top', 'Сверху'], ['side', 'Сбоку'], ['cinema', 'Кино']].concat(rp.robots.map((r, i) => ['f' + i, '→ ' + r.name.slice(0, 10)]));
        camHost.append(seg({ options: opts, value: P.cam, onChange: m => { P.cam = m; if (m === 'top') v.focus([0, 0, 0], rp.R * 1.8, 0.01, 0.13); else if (m === 'side') v.focus([0, 3, 0], rp.R * 1.3, 0.9, 1.35); else if (m === 'free') v.focus([0, 0, 0], rp.R * 1.2, P.theta, 0.95); } }).el);
      }
      function refresh() {
        list = lsGet('sumolab.replays', []); sel.innerHTML = ''; list.forEach((r, i) => sel.append(h('option', { value: String(i) }, new Date(r.date).toLocaleString({ uz: 'uz-UZ', ru: 'ru-RU', en: 'en-GB' }[(window.SumoI18n && SumoI18n.lang) || 'uz'], { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · ' + r.robots.map(x => x.name).join(' vs ').slice(0, 40))));
        if (list.length) { load(0); camBox(); v.focus([0, 0, 0], list[0].R * 1.2, 0.9, 0.95); } else { rp = null; infoEl.textContent = 'Записей пока нет: проведите бой в 3D-арене, и он появится здесь.'; }
      }
      const speeds = seg({ options: [['0.25', '0,25×'], ['0.5', '0,5×'], ['1', '1×'], ['2', '2×'], ['4', '4×']], value: '1', onChange: s => { P.speed = +s; } }).el;
      const photo = btn('📷 Фото кадра', () => { const a = document.createElement('a'); a.href = v.snapshot(); a.download = 'sumolab-replay.png'; a.click(); }, 'sm');
      const del = btn('Удалить запись', () => { if (!list.length) return; list.splice(+sel.value, 1); try { localStorage.setItem('sumolab.replays', JSON.stringify(list)); } catch (e) { } refresh(); }, 'sm');
      side.append(card('Запись', sel, infoEl, h('div', { style: 'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap' }, playBtn, photo, del)), card('Камера', camHost), card('Скорость', speeds));
      below.append(card('Время', scrub, timeTxt), card('Как пользоваться', h('ul', null, h('li', null, 'Потяните ползунок, чтобы перемотать бой.'), h('li', null, 'Камера «Кино» облетает арену, а «→ имя робота» следует за ним.'), h('li', null, 'В свободной камере вращайте мышью и масштабируйте колесом.'), h('li', null, 'Хранятся последние 4 боя. Записываются бои из 3D-арены (сумо и бой роботов).'))));
      refresh();
      return () => v.dispose();
    },
  });

  /* =====================================================================
     4. Библиотека деталей + фото-режим
     ===================================================================== */
  Lessons.add({
    section: 'lab', id: 'library', title: '4. Библиотека деталей', short: 'Характеристики всех компонентов и фото-режим',
    intro: 'Все детали конструктора с массой, размерами, прочностью, питанием и 3D-моделью. Любую модель можно сфотографировать.',
    mount(body) {
      if (!has3D()) { body.append(h('div', { class: 'warn' }, 'Для библиотеки нужен WebGL и библиотека three.js.')); return; }
      Parts3D.init(); const T = THREE, ALL = Parts3D.PARTS.slice();
      const CAT = { asos: 'Корпуса, клинья, оружие', harakat: 'Моторы, колёса, привод', quvvat: 'Питание', miya: 'Мозг и драйверы', sensor: 'Датчики', boshqa: 'Прочее' };
      const { viz, side, below } = layout(body, { hint: 'Вращайте деталь мышью' });
      let cur = null, spin = true;
      const v = Viewer(viz, { view: [0.8, 1.0, 24], target: [0, 1.5, 0], grid: 30, onFrame(dt) { if (cur && spin) cur.rotation.y += dt * 0.6; } });
      const nm = h('h3', null, ''), box = h('div', null), lst = h('div', { style: 'max-height:340px;overflow:auto' });
      function show(p) {
        if (cur) v.scene.remove(cur); cur = p.build(); cur.scale.setScalar(2.2); cur.position.set(-2, 0, 0); v.scene.add(cur); nm.textContent = p.name; box.innerHTML = '';
        const rows = [['Масса', p.mass + ' г'], ['Размер', p.size || '—'], ['Прочность', (p.hp || '—') + ' ед.'], ['Питание', p.volt || '—'], ['Цена', p.price || '—'], ['Категория', CAT[p.cat] || p.cat]]; if (p.dmgTxt) rows.push(['Оружие', p.dmgTxt]);
        box.append(h('table', { style: 'width:100%;border-collapse:collapse' }, h('tbody', null, ...rows.map(r => h('tr', null, h('td', { style: 'color:var(--muted);padding:2px 8px 2px 0;vertical-align:top' }, r[0]), h('td', null, r[1]))))), h('p', null, p.desc || ''), h('p', { style: 'color:var(--muted)' }, p.why || ''), p.pins && p.pins.length ? h('p', { style: 'font-size:12px' }, 'Выводы: ' + p.pins.join('; ')) : null);
      }
      let q = '', cat = 'all';
      function renderList() {
        /* qidiruv matni: asl nom + tanlangan tildagi nom va tavsif (o'zbek yoki ingliz tilida yozilsa ham topiladi) */
        const trx = (x) => (window.SumoI18n ? SumoI18n.tr(x) : x), hay = (p) => p._hay || (p._hay = [p.name, p.desc || '', trx(p.name), trx(p.desc || ''), p.id].join(' ').toLowerCase());
        lst.innerHTML = ''; const f = ALL.filter(p => (cat === 'all' || p.cat === cat) && (!q || hay(p).includes(q)));
        f.forEach(p => lst.append(h('button', { type: 'button', class: 'btn sm', style: 'display:flex;justify-content:space-between;width:100%;margin:2px 0;text-align:left', onclick: () => show(p) }, h('span', null, p.name), h('span', { style: 'color:var(--muted)' }, p.mass + ' г · ' + (p.hp || '—') + ' ед.'))));
        if (!f.length) lst.append(h('p', { style: 'color:var(--muted)' }, 'Ничего не найдено.'));
      }
      const cats = [...new Set(ALL.map(p => p.cat))];
      const search = h('input', { type: 'search', placeholder: 'Поиск детали…', style: 'width:100%;padding:6px 8px;border-radius:8px;border:1px solid var(--line,#444);background:transparent;color:inherit;margin-bottom:6px', oninput: e => { q = e.target.value.toLowerCase(); renderList(); } });
      side.append(card('Каталог (' + ALL.length + ')', search, seg({ options: [['all', 'Все']].concat(cats.map(c => [c, (CAT[c] || c).split(',')[0]])), value: 'all', onChange: c => { cat = c; renderList(); } }).el, lst));
      below.append(card('Деталь', nm, box, h('div', { style: 'display:flex;gap:8px;margin-top:8px' }, btn('📷 Фото', () => { const a = document.createElement('a'); a.href = v.snapshot(); a.download = 'sumolab-' + nm.textContent.replace(/\s+/g, '_') + '.png'; a.click(); }, 'sm'), btn('Вращение', () => { spin = !spin; }, 'sm'))));
      renderList(); show(ALL[0]);
      return () => v.dispose();
    },
  });
})();
