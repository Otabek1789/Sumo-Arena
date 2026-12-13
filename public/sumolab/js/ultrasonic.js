/* js/ultrasonic.js */
/* 2-bo'lim: ultratovush sensor darslari (2D canvas) */
(() => {
  const { h, slider, select, seg, check, card, bar, stat, layout, clamp, fmt, roundRect, arrow } = UI;
  const DEG = Math.PI / 180;

  const VZ = UI.viz, P = VZ.P;
  const drawSensor = (ctx, x, y, ang, s = 1) => VZ.sonar(ctx, x, y, ang, s);

  /* ===================== 1. Датчик на сервоприводе (радар) ===================== */
  Lessons.add({
    section: 'sonar', id: 'radar', title: 'Датчик на сервоприводе (радар)', short: "Поиск соперника на полукруговой карте",
    intro: "Ультразвуковой датчик установлен на сервоприводе и поворачивается от 0° до 180°. На каждом угле измеряется расстояние, после чего формируется условная карта окружающего пространства. Перемещайте объекты мышью и наблюдайте за изменением показаний.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: 'Слева: вид сверху (перетаскивайте объекты) · справа: экран радара' });
      const cv = UI.canvas(viz);
      const p = { speed: 90, range: 120, beam: 15 };
      const objs = [{ x: 30, y: 60, r: 6, name: 'Соперник' }];
      let ang = 0, dir = 1, tMeas = 0, last = null;
      const blips = [];
      const sAng = stat('Угол сервопривода'), sDist = stat('Измеренное расстояние'), sFound = stat('Ближайший объект', 'wide');
      let geo = null;
      function layoutGeo() {
        const { w, h: hh } = cv;
        const split = w > 700;
        const A = split ? { x: 0, y: 0, w: w / 2, h: hh } : { x: 0, y: 0, w, h: hh / 2 };
        const B = split ? { x: w / 2, y: 0, w: w / 2, h: hh } : { x: 0, y: hh / 2, w, h: hh / 2 };
        const scA = Math.max(0.05, Math.min(A.w / 2 - 24, A.h - 62) / p.range);
        const scB = Math.max(0.05, Math.min(B.w / 2 - 34, B.h - 66) / p.range);
        geo = { A, B, scA, scB, oA: { x: A.x + A.w / 2, y: A.y + A.h - 34 }, oB: { x: B.x + B.w / 2, y: B.y + B.h - 30 } };
      }
      cv.onResize = layoutGeo;
      const toWorld = (mx, my) => ({ x: (mx - geo.oA.x) / geo.scA, y: (geo.oA.y - my) / geo.scA });
      let dragObj = null;
      cv.canvas.addEventListener('pointerdown', e => {
        const r = cv.canvas.getBoundingClientRect(); const w = toWorld(e.clientX - r.left, e.clientY - r.top);
        dragObj = objs.find(o => Math.hypot(o.x - w.x, o.y - w.y) < o.r + 6);
        if (dragObj) cv.canvas.setPointerCapture(e.pointerId);
      });
      cv.canvas.addEventListener('pointermove', e => {
        const r = cv.canvas.getBoundingClientRect(); const w = toWorld(e.clientX - r.left, e.clientY - r.top);
        cv.canvas.style.cursor = objs.some(o => Math.hypot(o.x - w.x, o.y - w.y) < o.r + 6) ? 'grab' : 'default';
        if (dragObj) { dragObj.x = clamp(w.x, -p.range, p.range); dragObj.y = clamp(w.y, 2, p.range); }
      });
      cv.canvas.addEventListener('pointerup', () => dragObj = null);

      function measure(a) {
        const half = p.beam / 2 * DEG; let best = null;
        for (const o of objs) {
          const d = Math.hypot(o.x, o.y); const oa = Math.atan2(o.y, o.x);
          const angR = Math.asin(Math.min(1, o.r / d));
          if (Math.abs(oa - a) <= half + angR) { const dd = Math.max(0, d - o.r); if (dd <= p.range && (!best || dd < best)) best = dd; }
        }
        return best;
      }

      const stop = UI.loop(dt => {
        layoutGeo();
        ang += dir * p.speed * dt;
        if (ang >= 180) { ang = 180; dir = -1; } else if (ang <= 0) { ang = 0; dir = 1; }
        tMeas += dt;
        if (tMeas >= 0.06) { // HC-SR04: ~60 ms bitta o'lchov
          tMeas = 0;
          const d = measure(ang * DEG); last = d;
          blips.push({ a: ang, d, age: 0 });
        }
        blips.forEach(b => b.age += dt);
        const life = 180 / p.speed * 1.05;
        while (blips.length && blips[0].age > life) blips.shift();
        draw();
      });

      let pulseT = 0;
      function draw() {
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const { A, B, scA, scB, oA, oB } = geo;
        const half = p.beam / 2 * DEG, a = ang * DEG; pulseT += 0.016;
        // --- yuqoridan ko'rinish: masofa yoylari, nur sektori, obyektlar, robot
        ctx.save(); ctx.beginPath(); ctx.rect(A.x, A.y, A.w, A.h); ctx.clip();
        ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
        for (let r = 20; r <= p.range; r += 20) { ctx.beginPath(); ctx.arc(oA.x, oA.y, r * scA, Math.PI, 0); ctx.stroke(); }
        ctx.setLineDash([]);
        VZ.ticks(ctx, oA.x, oA.y, p.range * scA, Math.PI, Math.PI * 2, Math.PI / 18, { len: 3, major: 3 });
        VZ.beam(ctx, oA.x, oA.y, p.range * scA, -a - half, -a + half, P.accent, { r0: 10, fill: last != null ? 0.3 : 0.14, edge: 0.6, phase: pulseT * 1.4 });
        if (last != null) { ctx.strokeStyle = P.ice; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(oA.x, oA.y, Math.max(0, last) * scA, -a - half, -a + half); ctx.stroke(); }
        objs.forEach((o, i) => {
          const x = oA.x + o.x * scA, y = oA.y - o.y * scA, r = Math.max(3, o.r * scA);
          const d = Math.hypot(o.x, o.y), inBeam = Math.abs(Math.atan2(o.y, o.x) - a) <= half + Math.asin(Math.min(1, o.r / d)) && d - o.r <= p.range;
          if (i === 0) VZ.bot(ctx, x, y, Math.PI / 2, r, P.ice, { eyes: false, wedge: true });
          else { ctx.fillStyle = P.panel2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = P.steel; ctx.lineWidth = 1.5; ctx.stroke(); VZ.hatch(ctx, x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, VZ.rgba(P.steel, 0.5), 4); }
          if (inBeam) { ctx.strokeStyle = VZ.rgba(P.accent, 0.9); ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
          VZ.chip(ctx, o.name, x, y - r - 15, { color: inBeam ? P.text : P.muted, marker: i === 0 ? P.ice : P.steel });
        });
        VZ.bot(ctx, oA.x, oA.y + 9, -Math.PI / 2, 14, P.accent, { eyes: false });
        ctx.save(); ctx.translate(oA.x, oA.y); ctx.rotate(-a); VZ.sonar(ctx, 0, 0, 0, 0.42); ctx.restore();
        VZ.caption(ctx, "Вид сверху", A.x + 14, A.y + 22);
        ctx.restore();
        // --- radar ekrani: to'q fon, to'q sariq yugurik nur, obyekt izi — nur kengligidagi yoy bo'laklari
        ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.y, B.w, B.h); ctx.clip();
        ctx.fillStyle = P.bg2; ctx.fillRect(B.x, B.y, B.w, B.h);
        ctx.strokeStyle = P.line2; ctx.lineWidth = 1; ctx.beginPath(); if (B.x > 0) { ctx.moveTo(B.x + 0.5, B.y); ctx.lineTo(B.x + 0.5, B.y + B.h); } else { ctx.moveTo(B.x, B.y + 0.5); ctx.lineTo(B.x + B.w, B.y + 0.5); } ctx.stroke();
        const RB = p.range * scB, step = p.range > 100 ? 40 : 20;
        ctx.font = VZ.mono(10, 500); ctx.textAlign = 'center';
        let lastLx = -1e9; /* tor ekranda masofa yozuvlari bir-biriga yopishmasin: joy yetmaganlari tashlab ketiladi */
        for (let r = step; r <= p.range; r += step) { ctx.strokeStyle = r + step > p.range ? P.line2 : P.line; ctx.beginPath(); ctx.arc(oB.x, oB.y, r * scB, Math.PI, 0); ctx.stroke(); const lx = oB.x + r * scB - 16; if (lx - lastLx >= 42) { ctx.fillStyle = P.dim; ctx.fillText(r + ' см', lx, oB.y + 14); lastLx = lx; } }
        ctx.strokeStyle = P.line; ctx.setLineDash([2, 4]);
        for (let d = 0; d <= 180; d += 30) {
          const x = Math.cos(d * DEG), y = Math.sin(d * DEG);
          ctx.beginPath(); ctx.moveTo(oB.x + x * 10, oB.y - y * 10); ctx.lineTo(oB.x + x * RB, oB.y - y * RB); ctx.stroke();
          ctx.fillStyle = P.muted; ctx.fillText(d + '°', oB.x + x * (RB + 16), oB.y - y * (RB + 16) + 4);
        }
        ctx.setLineDash([]);
        VZ.ticks(ctx, oB.x, oB.y, RB, Math.PI, Math.PI * 2, Math.PI / 36, { len: 3, major: 6, color: VZ.rgba(P.accent, 0.5) });
        /* yugurik nur va uning so'nib boruvchi izi */
        const sweep = 0.5; for (let i = 0; i < 6; i++) { const a1 = -a + (dir > 0 ? 1 : -1) * sweep * i / 6, a2 = -a + (dir > 0 ? 1 : -1) * sweep * (i + 1) / 6; ctx.fillStyle = VZ.rgba(P.accent, 0.16 * (1 - i / 6)); ctx.beginPath(); ctx.moveTo(oB.x, oB.y); ctx.arc(oB.x, oB.y, RB, Math.min(a1, a2), Math.max(a1, a2)); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = P.accent2; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(oB.x, oB.y); ctx.lineTo(oB.x + Math.cos(a) * RB, oB.y - Math.sin(a) * RB); ctx.stroke();
        const life = 180 / p.speed * 1.05;
        ctx.lineCap = 'round';
        for (const b of blips) if (b.d != null) {
          const al = Math.max(0, 1 - b.age / life);
          ctx.strokeStyle = VZ.rgba(P.ice, 0.15 + 0.85 * al); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(oB.x, oB.y, Math.max(0, b.d) * scB, -(b.a * DEG) - 0.022, -(b.a * DEG) + 0.022); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        VZ.caption(ctx, 'Экран радара', B.x + 14, B.y + 22, { color: P.accent2 });
        ctx.restore();
        // ko'rsatkichlar
        sAng.set(Math.round(ang) + '°');
        sDist.set(last == null ? "— (нет данных)" : fmt(last, 0) + ' см', last == null ? P.dim : P.ok);
        const hits = blips.filter(b => b.d != null);
        if (hits.length) {
          const best = hits.reduce((m, b) => b.d < m.d ? b : m);
          const side = best.a > 100 ? 'слева' : best.a < 80 ? "справа" : 'спереди';
          const spread = Math.max(...hits.map(b => b.a)) - Math.min(...hits.map(b => b.a));
          sFound.set(`≈ ${Math.round(best.a)}° (${side}), ${fmt(best.d, 0)} см · ширина следа ${Math.round(spread)}°`);
        } else sFound.set("Topilmadi", P.dim);
      }

      side.append(
        card('Настройки',
          slider({ label: 'Скорость сервопривода', min: 20, max: 400, step: 10, value: p.speed, unit: '°/s', onInput: x => p.speed = x }).el,
          slider({ label: 'Максимальная дальность', min: 40, max: 200, step: 10, value: p.range, unit: 'sm', onInput: x => { p.range = x; /* obyektlar yangi masofa ichida qoladi — aks holda ekrandan chiqib, ushlab bo'lmay qolardi */ objs.forEach(o => { o.x = clamp(o.x, -x, x); o.y = clamp(o.y, 2, x); }); layoutGeo(); } }).el,
          slider({ label: 'Ширина луча', min: 5, max: 40, step: 1, value: p.beam, unit: '°', onInput: x => p.beam = x }).el,
          h('div', { class: 'btns' },
            UI.btn('+ Добавить объект', () => { if (objs.length < 4) objs.push({ x: (-0.4 + Math.random() * 0.8) * p.range, y: (0.3 + Math.random() * 0.6) * p.range, r: 3 + Math.random() * 5, name: 'Объект ' + objs.length }); }),
            UI.btn('Очистить', () => { objs.splice(1); blips.length = 0; }))),
        card('Показания', h('div', { class: 'stats' }, sAng.el, sDist.el, sFound.el))
      );
      below.append(
        card('Почему след шире объекта?', h('p', null, "Луч датчика — не тонкая линия, а конус. Если объект попадает в любую часть конуса, датчик считает, что он находится в направлении, куда повернут сервопривод. Поэтому на радаре объект выглядит растянутым. Измените ширину луча и сравните результат.")),
        card('Скорость сервопривода и частота измерений', h('p', null, "Одно измерение HC-SR04 занимает около 60 мс. Если сервопривод вращается со скоростью 300°/с, между измерениями он проходит 18° — небольшой объект можно пропустить. Попробуйте изменить скорость вращения.")),
        card('Применение в сумо', h('p', null, "Радар работает сравнительно медленно, поэтому в поединках его используют редко. Чаще устанавливают несколько неподвижных датчиков: слева, спереди и справа. Однако перед стартом радар может помочь определить положение соперника."))
      );
      return () => { stop(); cv.dispose(); };
    },
  });

  /* ===================== 2. Скорость звука и температура ===================== */
  Lessons.add({
    section: 'sonar', id: 'temp', title: 'Скорость звука и температура', short: "Изменение температуры влияет на измерение расстояния",
    intro: "Датчик рассчитывает расстояние по времени прохождения звука: d = v · t / 2. Скорость звука зависит от температуры воздуха. Если в программе используется постоянное значение скорости, в холодном или тёплом помещении измерение может содержать погрешность.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: "Impuls sekinlashtirib ko'rsatilgan" });
      const cv = UI.canvas(viz);
      const p = { T: 35, d: 100, prog: '340' };
      const vOf = T => 331.3 + 0.606 * T;
      const sV = stat('Haqiqiy tovush tezligi'), sT = stat('Qaytish vaqti'), sM = stat('Измеренное расстояние'), sE = stat('Xato');
      let ph = 0;
      function assumed() { return p.prog === 'comp' ? vOf(p.T) : +p.prog; }
      function compute() {
        const v = vOf(p.T); const t = 2 * (p.d / 100) / v; const m = t * assumed() / 2 * 100;
        return { v, t, m, err: m - p.d };
      }
      function update() {
        const r = compute();
        sV.set(fmt(r.v, 1) + ' m/s'); sT.set(fmt(r.t * 1e6, 0) + ' µs');
        sM.set(fmt(r.m, 1) + ' см'); const pc = r.err / p.d * 100;
        sE.set((r.err >= 0 ? '+' : '') + fmt(r.err, 1) + ' sm (' + (pc >= 0 ? '+' : '') + fmt(pc, 1) + '%)', Math.abs(pc) < 1 ? P.ok : Math.abs(pc) < 3 ? P.warn : P.bad);
      }
      const stop = UI.loop(dt => {
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const r = compute();
        /* yuqori qism balandligi: past ekranda ham chizg'ich ostidagi yozuv grafikka chiqib ketmasin */
        const topH = clamp(hh * 0.5, Math.min(214, hh - 166), 280), H = clamp((topH - 142) / 2, 30, 50);
        // yuqori: sensor, devor va santimetrli chizg'ich
        const x0 = 72, maxD = 300, sc = (w - 132) / maxD, y0 = H + 74 + Math.max(0, topH - 142 - 2 * H) / 2;
        VZ.caption(ctx, `Havo: ${p.T} °C`, 14, 22, { color: P.muted });
        /* harorat shkalasi: sovuq — oq-ko'kimtir, issiq — to'q sariq */
        const thermo = clamp((p.T + 20) / 70, 0, 1), tx = 14, tw = 120, ty = 33;
        const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0); tg.addColorStop(0, P.ice); tg.addColorStop(1, P.accent);
        ctx.fillStyle = P.line2; ctx.fillRect(tx, ty, tw, 3); ctx.fillStyle = tg; ctx.fillRect(tx, ty, tw * thermo, 3);
        ctx.strokeStyle = P.line2; ctx.lineWidth = 1; ctx.beginPath(); for (let T = -20; T <= 50; T += 10) { const x = tx + (T + 20) / 70 * tw; ctx.moveTo(x + 0.5, ty + 5); ctx.lineTo(x + 0.5, ty + (T % 20 ? 8 : 11)); } ctx.stroke();
        ctx.fillStyle = P.text; ctx.beginPath(); ctx.arc(tx + tw * thermo, ty + 1.5, 4, 0, 7); ctx.fill(); ctx.strokeStyle = P.bg; ctx.lineWidth = 1.5; ctx.stroke();
        const ry = y0 + H + 12;
        ctx.strokeStyle = P.line2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, ry + 0.5); ctx.lineTo(x0 + maxD * sc, ry + 0.5);
        for (let d = 0; d <= maxD; d += 10) { const x = Math.round(x0 + d * sc) + 0.5; ctx.moveTo(x, ry); ctx.lineTo(x, ry + (d % 50 ? 4 : 8)); } ctx.stroke();
        ctx.font = VZ.mono(10, 500); ctx.fillStyle = P.dim; ctx.textAlign = 'center';
        for (let d = 0; d <= maxD; d += 50) ctx.fillText(String(d), x0 + d * sc, ry + 20);
        const wx = x0 + p.d * sc, mx = x0 + r.m * sc;
        ctx.strokeStyle = P.line; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(x0 + 12, y0); ctx.lineTo(wx, y0); ctx.stroke(); ctx.setLineDash([]);
        drawSensor(ctx, x0 - 2, y0, 0, 0.9);
        /* devor */
        ctx.fillStyle = P.panel2; ctx.fillRect(wx, y0 - H, 12, 2 * H); VZ.hatch(ctx, wx, y0 - H, 12, 2 * H, VZ.rgba(P.steel, 0.5), 6);
        ctx.strokeStyle = P.ice; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx, y0 - H); ctx.lineTo(wx, y0 + H); ctx.stroke();
        /* xato oralig'i: haqiqiy masofa va sensor "o'ylagan" masofa orasi */
        if (Math.abs(mx - wx) > 1.5) { const c = Math.abs(r.err / p.d) < 0.03 ? P.warn : P.bad; ctx.fillStyle = VZ.rgba(c, 0.16); ctx.fillRect(Math.min(mx, wx), y0 - H + 10, Math.abs(mx - wx), 2 * H - 20); }
        ctx.setLineDash([5, 4]); ctx.strokeStyle = P.accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(mx, y0 - H + 6); ctx.lineTo(mx, ry); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = P.accent; ctx.beginPath(); ctx.moveTo(mx, ry); ctx.lineTo(mx - 4, ry - 7); ctx.lineTo(mx + 4, ry - 7); ctx.closePath(); ctx.fill();
        const cl = (x, hw) => clamp(x, hw + 6, w - hw - 6);
        VZ.chip(ctx, 'Haqiqiy: ' + p.d + ' см', cl(wx + 6, 70), y0 - H - 14, { marker: P.ice });
        VZ.chip(ctx, "Sensor o'ylaydi: " + fmt(r.m, 1) + ' см', cl(mx, 90), ry + 38, { marker: P.accent, color: P.accent2, border: VZ.rgba(P.accent, 0.5) });
        // impuls: borayotgan (to'q sariq) va qaytayotgan (oq) to'lqin paketi
        const speedDisp = r.v * 0.6;
        ph += dt * speedDisp / (2 * p.d) ; if (ph > 1.25) ph = 0;
        if (ph <= 1) {
          const goOut = ph < 0.5; const pos = goOut ? ph * 2 : 2 - ph * 2;
          const px = x0 + 12 + (p.d * sc - 12) * pos, c = goOut ? P.accent : P.ice;
          ctx.strokeStyle = VZ.rgba(c, 0.25); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(goOut ? x0 + 12 : wx, y0); ctx.lineTo(px, y0); ctx.stroke();
          ctx.strokeStyle = c; ctx.lineWidth = 1.8; ctx.beginPath();
          for (let i = -22; i <= 22; i += 1.5) { const env = Math.exp(-((i / 10) ** 2)), xx = px + i, yy = y0 + Math.sin(i * 0.9) * 11 * env; if (xx < x0 + 10 || xx > wx) continue; i === -22 || xx - 1.5 < x0 + 10 ? ctx.moveTo(xx, yy) : ctx.lineTo(xx, yy); }
          ctx.stroke();
        }
        // pastki: xato grafigi — nol chizig'idan to'ldirilgan maydon
        const gx = 64, gy = topH + 40, gw = w - 96, gh = hh - topH - 96, zy = gy + gh / 2;
        const errAt = T => { const v = vOf(T); const ass = p.prog === 'comp' ? v : +p.prog; return (2 * (p.d / 100) / v * ass / 2 * 100) - p.d; };
        let emax = 1; for (let T = -20; T <= 50; T += 2) emax = Math.max(emax, Math.abs(errAt(T)));
        emax = Math.ceil(emax);
        ctx.strokeStyle = P.line2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, topH + 0.5); ctx.lineTo(w, topH + 0.5); ctx.stroke();
        ctx.font = VZ.mono(10, 500); ctx.fillStyle = P.dim; ctx.textAlign = 'right';
        for (let k = -2; k <= 2; k++) { const y = Math.round(zy - k / 2 * gh / 2) + 0.5; ctx.strokeStyle = k ? P.line : P.line2; if (k) ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillText(fmt(k / 2 * emax, 1), gx - 8, y + 3.5); }
        ctx.textAlign = 'center'; ctx.strokeStyle = P.line2; ctx.beginPath();
        for (let T = -20; T <= 50; T += 5) { const x = Math.round(gx + (T + 20) / 70 * gw) + 0.5; ctx.moveTo(x, zy - (T % 10 ? 2 : 4)); ctx.lineTo(x, zy + (T % 10 ? 2 : 4)); } ctx.stroke();
        for (let T = -20; T <= 50; T += 10) ctx.fillText(T + '°C', gx + (T + 20) / 70 * gw, gy + gh + 18);
        VZ.caption(ctx, `Xato (sm), masofa ${p.d} sm bo'lganda`, gx, gy - 14, { color: P.muted });
        const curve = (cont) => { for (let T = -20; T <= 50; T += 1) { const x = gx + (T + 20) / 70 * gw, y = zy - errAt(T) / emax * gh / 2; T === -20 && !cont ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } };
        ctx.beginPath(); ctx.moveTo(gx, zy); curve(true); ctx.lineTo(gx + gw, zy); ctx.closePath();
        const ag = ctx.createLinearGradient(0, gy, 0, gy + gh); ag.addColorStop(0, VZ.rgba(P.accent, 0.32)); ag.addColorStop(0.5, VZ.rgba(P.accent, 0.04)); ag.addColorStop(0.5, VZ.rgba(P.ice, 0.03)); ag.addColorStop(1, VZ.rgba(P.ice, 0.22));
        ctx.fillStyle = ag; ctx.fill();
        ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.beginPath(); curve(); ctx.stroke();
        const cx = gx + (p.T + 20) / 70 * gw, cy = zy - r.err / emax * gh / 2;
        ctx.strokeStyle = VZ.rgba(P.text, 0.35); ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(cx, gy); ctx.lineTo(cx, gy + gh); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = P.bg; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill(); ctx.strokeStyle = P.text; ctx.lineWidth = 2; ctx.stroke();
        VZ.chip(ctx, (r.err >= 0 ? '+' : '') + fmt(r.err, 1) + ' см', clamp(cx, gx + 34, gx + gw - 34), cy + ((cy < zy ? cy - 28 > gy - 10 : cy + 28 > gy + gh + 8) ? -18 : 18), { mono: true }); /* tepada joy bo'lmasa — nuqta ostiga, sarlavhani to'smasin */
      });
      side.append(
        card('Sharoit',
          slider({ label: 'Havo harorati', min: -20, max: 50, step: 1, value: p.T, unit: '°C', onInput: x => { p.T = x; update(); } }).el,
          slider({ label: 'Фактическое расстояние', min: 10, max: 300, step: 5, value: p.d, unit: 'sm', onInput: x => { p.d = x; update(); } }).el,
          select({ label: 'Dasturdagi tovush tezligi', value: p.prog, options: [['340', '340 m/s  (0.034 — ko\'p misollarda)'], ['343', '343 m/s  (20 °C uchun)'], ['comp', 'Harorat sensori bilan moslashtirilgan']], onChange: x => { p.prog = x; update(); } }).el),
        card('Natija', h('div', { class: 'stats' }, sV.el, sT.el, sM.el, sE.el))
      );
      update();
      below.append(
        card('Настройка демонстрацииlar', h('pre', { class: 'code' }, 'v = 331,3 + 0,606 · T   (m/s, T — °C)\nt = 2 · d / v_haqiqiy\nd_o\'lchangan = t · v_dasturdagi / 2')),
        card('Arduino kodi', h('pre', { class: 'code' },
          h('span', { class: 'cm' }, '// odatiy kod (340 m/s deb oladi)\n'),
          'long t = pulseIn(ECHO, HIGH);\nfloat d = t * 0.034 / 2;\n\n',
          h('span', { class: 'cm' }, '// harorat bilan to\'g\'rilangan\n'),
          'float v = 331.3 + 0.606 * temp;  ', h('span', { class: 'cm' }, '// m/s\n'),
          'float d = t * (v / 10000.0) / 2;')),
        card('Sumo uchun bu muhimmi?', h('p', null, "Mini-sumoda masofalar kichik (≤ 77 см), xato bir necha santimetr bo'ladi — odatda sezilmaydi. Lekin aniq o'lchov требуется bo'lgan loyihalarda (masalan, suv sathini o'lchash) harorat albatta hisobga olinadi.")),
        card('Вопрос', h('div', { class: 'q' }, "Qishda sovuq sport zalida (5 °C) robot raqibni haqiqiy masofadan yaqinroq или uzoqroq deb o'ylaydimi? Grafikdan tekshiring."))
      );
      return () => { stop(); cv.dispose(); };
    },
  });

  /* ===================== 3. Sensor ko'rmaydigan narsalar ===================== */
  Lessons.add({
    section: 'sonar', id: 'blind', title: "Что может не обнаружить датчик?", short: 'Мягкие, наклонные и тонкие объекты',
    intro: "Ультразвук oyna kabi qaytadi: tushish burchagi qaytish burchagiga teng. Agar aks-sado sensorga qaytmasa или juda kuchsiz bo'lsa, sensor объектni \"ko'rmaydi\". Shakl va materialni o'zgartirib, nurlarni kuzating.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: 'Nurlar soddalashtirilgan: oyna kabi qaytish modeli' });
      const cv = UI.canvas(viz);
      const p = { shape: 'flat', mat: 'hard', angle: 25, diam: 1.5, dist: 50 };
      const BEAM = 22 * DEG, AP = 2.2;
      const lobe = phi => Math.exp(-((phi / (11 * DEG)) ** 2));
      const echoBar = bar("Aks-sado kuchi", P.ok);
      const verdict = h('div', { style: 'font-size:18px;font-weight:700;margin-top:6px' });
      const why = h('p', { style: 'font-size:13px' });
      let strength = 0, particles = [], tBurst = 0;

      function target() {
        const refl = p.mat === 'hard' ? 1 : 0.12;
        if (p.shape === 'thin') return { type: 'circle', cx: p.dist, cy: 0, r: p.diam / 2, refl };
        const a = (p.shape === 'tilt' ? p.angle : 0) * DEG;
        const half = 40;
        const tx = -Math.sin(a), ty = Math.cos(a);
        return { type: 'seg', x1: p.dist - tx * half, y1: -ty * half, x2: p.dist + tx * half, y2: ty * half, refl };
      }
      function hit(ox, oy, dx, dy, tg) {
        if (tg.type === 'seg') {
          const ex = tg.x2 - tg.x1, ey = tg.y2 - tg.y1;
          const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return null;
          const t = ((tg.x1 - ox) * ey - (tg.y1 - oy) * ex) / den;
          const u = ((tg.x1 - ox) * dy - (tg.y1 - oy) * dx) / den;
          if (t <= 1e-6 || u < 0 || u > 1) return null;
          let nx = -ey, ny = ex; const L = Math.hypot(nx, ny); nx /= L; ny /= L;
          if (nx * dx + ny * dy > 0) { nx = -nx; ny = -ny; }
          return { t, nx, ny };
        }
        const fx = ox - tg.cx, fy = oy - tg.cy;
        const b = fx * dx + fy * dy, c = fx * fx + fy * fy - tg.r * tg.r, disc = b * b - c;
        if (disc < 0) return null; const t = -b - Math.sqrt(disc); if (t <= 1e-6) return null;
        const hx = ox + dx * t, hy = oy + dy * t; return { t, nx: (hx - tg.cx) / tg.r, ny: (hy - tg.cy) / tg.r };
      }
      function trace(phi, tg) {
        const dx = Math.cos(phi), dy = Math.sin(phi);
        const H = hit(0, 0, dx, dy, tg); if (!H) return null;
        const hx = dx * H.t, hy = dy * H.t;
        const dot = dx * H.nx + dy * H.ny; const rx = dx - 2 * dot * H.nx, ry = dy - 2 * dot * H.ny;
        let back = false;
        if (rx < 0) { const t2 = -hx / rx; const y = hy + ry * t2; back = Math.abs(y) <= AP; }
        return { hx, hy, rx, ry, back };
      }
      function computeStrength() {
        const N = 3000; const tg = target();
        const flat = { type: 'seg', x1: p.dist, y1: -40, x2: p.dist, y2: 40, refl: 1 };
        let s = 0, base = 0;
        for (let i = 0; i < N; i++) {
          const phi = -BEAM + 2 * BEAM * i / (N - 1);
          const r = trace(phi, tg); if (r && r.back) s += lobe(phi) * tg.refl;
          const rb = trace(phi, flat); if (rb && rb.back) base += lobe(phi);
        }
        let diffuse = 0;
        if (p.shape !== 'thin') diffuse = 0.06 * tg.refl; else diffuse = 0.06 * tg.refl * Math.min(1, p.diam / 8);
        const distF = Math.min(1, Math.pow(40 / p.dist, 0.8));
        strength = clamp((s / Math.max(base, 1e-9) + diffuse) * distF, 0, 1);
        const seen = strength >= 0.25;
        echoBar.set(strength, Math.round(strength * 100) + '%'); echoBar.setColor(seen ? P.ok : strength > 0.12 ? P.warn : P.bad);
        verdict.textContent = seen ? "✓ Sensor ko'radi" : strength > 0.12 ? '~ Ishonchsiz (ba\'zan ko\'radi)' : "✗ Sensor ko'rmaydi";
        verdict.style.color = seen ? P.ok : strength > 0.12 ? P.warn : P.bad;
        const msgs = {
          flat: "Tekis sirt to'g'ri qaragan: nur to'g'ri orqaga qaytadi.",
          tilt: p.angle > 16 ? `Sirt ${p.angle}° qiya: aks-sado yon tomonga ketadi va sensorga qaytmaydi. Pona shaklidagi raqiblar shuning uchun \"ko'rinmas\" bo'lishi mumkin.` : `Sirt ${p.angle}° qiya: nur konusi keng bo'lgani uchun hali qaytuvchi nurlar bor.`,
          thin: `Ingichka объект (${p.diam} см): juda kam nur unga tegadi va qaytgan nurlar ham har tomonga sochiladi.`,
        };
        why.textContent = msgs[p.shape] + (p.mat === 'soft' ? " Yumshoq material (mato, porolon) tovushni yutadi — qaytgan energiya ~8 marta kam." : '');
      }

      const stop = UI.loop(dt => {
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const maxX = Math.max(p.dist + 30, 80);
        const sc = Math.max(0.05, Math.min((w - 90) / maxX, (hh - 40) / 90));
        const ox = 50, oy = hh / 2;
        const X = x => ox + x * sc, Y = y => oy - y * sc;
        VZ.beam(ctx, X(0), Y(0), maxX * sc, -BEAM, BEAM, P.accent, { r0: 8, fill: 0.1, edge: 0.3, arcs: [0.25, 0.5, 0.75] });
        const tg = target();
        /* nishon: qattiq sirt — po'lat plita, yumshoq sirt — tukli (punktir) qatlam */
        const soft = p.mat === 'soft';
        ctx.lineCap = 'round';
        if (tg.type === 'seg') {
          if (soft) { ctx.strokeStyle = VZ.rgba('#C7B48E', 0.35); ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(X(tg.x1), Y(tg.y1)); ctx.lineTo(X(tg.x2), Y(tg.y2)); ctx.stroke(); ctx.strokeStyle = '#C7B48E'; ctx.lineWidth = 7; ctx.setLineDash([1, 7]); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1.5; ctx.stroke(); }
          else { ctx.strokeStyle = P.iron; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(X(tg.x1) + 3, Y(tg.y1)); ctx.lineTo(X(tg.x2) + 3, Y(tg.y2)); ctx.stroke(); ctx.strokeStyle = P.ice; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(tg.x1), Y(tg.y1)); ctx.lineTo(X(tg.x2), Y(tg.y2)); ctx.stroke(); }
        } else {
          const rr = Math.max(2.5, tg.r * sc); ctx.fillStyle = soft ? '#C7B48E' : P.ice; ctx.beginPath(); ctx.arc(X(tg.cx), Y(tg.cy), rr, 0, 7); ctx.fill();
          ctx.strokeStyle = VZ.rgba(soft ? '#C7B48E' : P.ice, 0.4); ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(X(tg.cx), Y(tg.cy), rr + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.lineCap = 'butt';
        tBurst -= dt;
        if (tBurst <= 0) {
          tBurst = 1.6;
          for (let i = 0; i < 41; i++) {
            const phi = -BEAM + 2 * BEAM * i / 40;
            particles.push({ x: 0, y: 0, dx: Math.cos(phi), dy: Math.sin(phi), amp: lobe(phi), bounced: false, phi, life: 0 });
          }
        }
        const v = 60 * dt * Math.max(1, p.dist / 50);
        for (const q of particles) {
          q.life += dt;
          if (!q.bounced) {
            const H = hit(q.x, q.y, q.dx, q.dy, tg);
            if (H && H.t <= v) {
              q.x += q.dx * H.t; q.y += q.dy * H.t;
              const dot = q.dx * H.nx + q.dy * H.ny; q.dx -= 2 * dot * H.nx; q.dy -= 2 * dot * H.ny;
              q.bounced = true; q.amp *= tg.refl;
              /* sensor oynasiga qaytadigan nur alohida rangda ko'rsatiladi */
              q.home = q.dx < 0 && Math.abs(q.y + q.dy * (-q.x / q.dx)) <= AP; continue;
            }
          }
          q.x += q.dx * v; q.y += q.dy * v;
        }
        particles = particles.filter(q => q.life < 4 && q.x > -10 && q.x < maxX + 40 && Math.abs(q.y) < 80);
        /* har bir zarra — to'lqin frontining kichik bo'lagi (harakat yo'nalishiga ko'ndalang chiziqcha) */
        ctx.lineCap = 'round';
        for (const q of particles) {
          const c = !q.bounced ? P.accent : q.home ? P.ok : P.ice, L = q.bounced ? 3.4 : 3;
          ctx.strokeStyle = VZ.rgba(c, 0.2 + 0.8 * q.amp); ctx.lineWidth = q.home ? 2.2 : 1.6;
          const px = X(q.x), py = Y(q.y); ctx.beginPath(); ctx.moveTo(px - q.dy * L, py - q.dx * L); ctx.lineTo(px + q.dy * L, py + q.dx * L); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        drawSensor(ctx, X(0) - 10, Y(0), 0, 0.8);
        /* sensorning qabul oynasi */
        ctx.strokeStyle = P.muted; ctx.lineWidth = 1; ctx.beginPath(); for (const sy of [-1, 1]) { ctx.moveTo(X(0) - 20, Y(sy * AP)); ctx.lineTo(X(0) + 6, Y(sy * AP)); } ctx.stroke();
        VZ.legend(ctx, 14, 20, [[P.accent, 'chiqqan nur', 'line'], [P.ice, 'qaytgan nur', 'line'], [P.ok, 'sensorga yetib kelgan nur', 'line']]);
        VZ.dim(ctx, X(0), Y(-40), X(p.dist), Y(-40), p.dist + ' см', { tick: 4 });
      });

      const angleS = slider({ label: 'Qiyalik burchagi', min: 0, max: 60, step: 1, value: p.angle, unit: '°', onInput: x => { p.angle = x; computeStrength(); } });
      const diamS = slider({ label: 'Диаметр объекта', min: 0.3, max: 8, step: 0.1, value: p.diam, unit: 'sm', fmt: x => fmt(x, 1), onInput: x => { p.diam = x; computeStrength(); } });
      const showCtl = () => { angleS.el.style.display = p.shape === 'tilt' ? '' : 'none'; diamS.el.style.display = p.shape === 'thin' ? '' : 'none'; };
      side.append(
        card('Obyekt',
          seg({ options: [['flat', 'Tekis'], ['tilt', 'Qiya'], ['thin', 'Ingichka']], value: p.shape, onChange: x => { p.shape = x; showCtl(); particles = []; computeStrength(); } }).el,
          h('div', { style: 'height:8px' }),
          seg({ options: [['hard', 'Qattiq (plastik)'], ['soft', 'Yumshoq (mato)']], value: p.mat, onChange: x => { p.mat = x; particles = []; computeStrength(); } }).el,
          angleS.el, diamS.el,
          slider({ label: 'Дальность', min: 20, max: 120, step: 5, value: p.dist, unit: 'sm', onInput: x => { p.dist = x; particles = []; computeStrength(); } }).el),
        card('Natija', echoBar.el, verdict, why)
      );
      showCtl(); computeStrength();
      below.append(
        card('Raqib nega ko\'rinmay qoladi?', h('ul', null,
          h('li', null, h('b', null, 'Qiya sirt: '), "pona shaklidagi robot nurni yerga или yon tomonga qaytaradi."),
          h('li', null, h('b', null, 'Yumshoq sirt: '), "mato, porolon, jun — tovush energiyasini yutadi."),
          h('li', null, h('b', null, 'Ingichka объект: '), "stol oyog'i, sim — nurga juda kichik maydon ko'rsatadi."))),
        card('Muhandislar yechimi', h('ul', null,
          h('li', null, "Ikki xil sensorni birga ishlatish (ultratovush + IR/lazer)."),
          h('li', null, "Bir nechta sensorni turli burchakda o'rnatish."),
          h('li', null, "\"Ko'rmadi\" degan javobga darhol ishonmaslik: oxirgi bir necha o'lchovni hisobga olish."))),
        card('Вопрос', h('div', { class: 'q' }, "O'z robotingizni raqib sensoriga \"ko'rinmas\" qilish uchun korpusni qanday shaklda yasash mumkin? Bu qoidalarga zid emasmi?"))
      );
      return () => { stop(); cv.dispose(); };
    },
  });

  /* ===================== 4. Два робота — одинаковые датчики (crosstalk) ===================== */
  Lessons.add({
    section: 'sonar', id: 'crosstalk', title: 'Два робота — одинаковые датчики', short: 'Перекрёстные помехи: чужой сигнал мешает измерению',
    intro: "Ikkala robotda ham 40 kHz li bir xil HC-SR04 sensor. A robot o'z aks-sadosini kutayotganda B robotning to'g'ridan-to'g'ri kelgan signalini eshitib qoladi — va raqibni haqiqiydan yaqinroq deb o'ylaydi.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: "To'lqinlar sekinlashtirib, sxematik ko'rsatilgan" });
      const cv = UI.canvas(viz);
      const p = { d: 80, bOn: true, mode: 'raw' };
      const V = 34300, TA = 0.060, TB = 0.0612, TIMEOUT = 0.025;
      let tA = 0, tB = 0.013, k = 0, hist = [], acc = null, med = [], waves = [], tick = 0;
      const sRaw = stat("Oxirgi xom o'lchov"), sOut = stat('Робот qaroriga kirgan qiymat'), sBad = stat("Noto'g'ri o'lchovlar", 'wide');
      function ping() {
        let jitter = p.mode === 'jitter' ? Math.random() * 0.02 : 0;
        const trig = tA + jitter;
        const own = trig + 2 * p.d / V;
        let first = own, src = 'own';
        if (p.bOn) {
          const n0 = Math.floor((trig - tB - p.d / V) / TB) - 1;
          for (let n = n0; n <= n0 + 3; n++) {
            const e = tB + n * TB; const arr = e + p.d / V;
            if (arr > trig + 0.0003 && arr < trig + TIMEOUT && arr < first) { first = arr; src = 'B'; }
          }
        }
        const raw = (first - trig) * V / 2;
        let out;
        if (p.mode === 'raw') out = raw;
        else if (p.mode === 'jitter') {
          if (acc == null || Math.abs(raw - acc.last) < 5) { out = raw; acc = { last: raw, out: raw }; }
          else { out = acc.out; acc.last = raw; }
        } else { med.push(raw); if (med.length > 5) med.shift(); const s = [...med].sort((a, b) => a - b); out = s[Math.floor(s.length / 2)]; }
        hist.push({ raw, out, bad: Math.abs(raw - p.d) > 3 });
        if (hist.length > 80) hist.shift();
        tA += TA;
        // sxematik to'lqinlar
        waves.push({ from: 'A', t: 0 });
        if (p.bOn) { const ph = (((tB - trig) % TB) + TB) % TB; waves.push({ from: 'B', t: -ph / TA * 0.9 }); }
        sRaw.set(fmt(raw, 1) + ' см', Math.abs(raw - p.d) > 3 ? P.bad : P.ok);
        sOut.set(fmt(out, 1) + ' см', Math.abs(out - p.d) > 3 ? P.bad : P.ok);
        const bad = hist.filter(x => Math.abs(x.out - p.d) > 3).length;
        sBad.set(`${Math.round(bad / hist.length * 100)}% (qarorga kirgan) · ${Math.round(hist.filter(x => x.bad).length / hist.length * 100)}% (xom)`);
      }
      const stop = UI.loop(dt => {
        tick += dt; if (tick > 0.9) { tick = 0; ping(); }
        waves.forEach(wv => wv.t += dt);
        waves = waves.filter(wv => wv.t < 1.6);
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const topH = hh * 0.42;
        const ax = 90, bx = w - 90, cy = topH / 2 - 2;
        /* robotlar: A — to'q sariq, B — oq; sensorlar bir-biriga qaragan */
        VZ.bot(ctx, ax - 6, cy, 0, 26, P.accent, { eyes: false });
        ctx.globalAlpha = p.bOn ? 1 : 0.4; VZ.bot(ctx, bx + 6, cy, Math.PI, 26, P.ice, { eyes: false }); ctx.globalAlpha = 1;
        drawSensor(ctx, ax + 26, cy, 0, 0.62); ctx.globalAlpha = p.bOn ? 1 : 0.4; drawSensor(ctx, bx - 26, cy, Math.PI, 0.62); ctx.globalAlpha = 1;
        VZ.chip(ctx, 'A', ax - 6, cy - 42, { marker: P.accent, mono: true, size: 12, weight: 600 });
        /* "o'chirilgan" yozuvi B belgisining o'rnida turadi: pastda u masofa o'lchami chizig'i ostida qolib ketardi */
        if (p.bOn) VZ.chip(ctx, 'B', bx + 6, cy - 42, { marker: P.ice, mono: true, size: 12, weight: 600 });
        else VZ.chip(ctx, 'B sensori o\'chirilgan', bx + 32, cy - 42, { color: P.dim, align: 'right', marker: P.ice });
        VZ.dim(ctx, ax + 34, cy + 44, bx - 34, cy + 44, p.d + ' см', { tick: 4, color: P.dim });
        const span = bx - ax - 68;
        /* to'lqin: uchta ketma-ket yoy; A signali — uzluksiz, A aks-sadosi — punktir, B signali — oq */
        const wave = (x, r, a0, c, al, dash) => { if (dash) ctx.setLineDash([5, 4]); for (let k = 0; k < 3; k++) { const rr = r - k * 7; if (rr <= 2) continue; ctx.strokeStyle = VZ.rgba(c, al * (1 - k * 0.32)); ctx.lineWidth = 2 - k * 0.4; ctx.beginPath(); ctx.arc(x, cy, rr, a0 - 0.5, a0 + 0.5); ctx.stroke(); } ctx.setLineDash([]); };
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, topH - 30); ctx.clip();
        for (const wv of waves) {
          if (wv.t < 0) continue;
          const sp = span / 0.55;
          const r = wv.t * sp;
          const al = Math.max(0, 1 - wv.t / 1.4);
          if (wv.from === 'A') { if (r <= span) wave(ax + 34, r, 0, P.accent, al); else wave(bx - 34, r - span, Math.PI, P.accent, al, true); }
          else wave(bx - 34, r, Math.PI, P.ice, al);
        }
        ctx.restore();
        VZ.legend(ctx, 14, topH - 14, [[P.accent, 'A signali', 'line'], [P.accent, 'A ning aks-sadosi', 'dash'], [P.ice, 'B ning signali', 'line']]);
        ctx.strokeStyle = P.line2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, topH + 0.5); ctx.lineTo(w, topH + 0.5); ctx.stroke();
        // grafik: har bir o'lchov — asosdan ko'tarilgan ustuncha va nuqta; filtrdan keyingi qiymat — pog'onali chiziq
        const gx = 56, gy = topH + 38, gw = w - 84, gh = hh - topH - 60, by0 = gy + gh;
        const maxY = Math.max(160, p.d * 1.6);
        ctx.font = VZ.mono(10, 500); ctx.fillStyle = P.dim; ctx.textAlign = 'right';
        for (let y = 0; y <= maxY; y += 40) { const yy = Math.round(by0 - y / maxY * gh) + 0.5; ctx.strokeStyle = y ? P.line : P.line2; if (y) ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke(); ctx.setLineDash([]); ctx.fillText(y, gx - 8, yy + 3.5); }
        VZ.caption(ctx, "A robot o'lchovlari (sm) — oxirgi 80 ta", gx, gy - 14, { color: P.muted });
        const ty = by0 - p.d / maxY * gh;
        ctx.fillStyle = VZ.rgba(P.ok, 0.08); ctx.fillRect(gx, ty - 3 / maxY * gh, gw, 6 / maxY * gh);
        ctx.setLineDash([6, 4]); ctx.strokeStyle = P.ok; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx, ty); ctx.lineTo(gx + gw, ty); ctx.stroke(); ctx.setLineDash([]);
        VZ.chip(ctx, 'haqiqiy', gx + gw, ty - 14, { align: 'right', color: P.ok, border: VZ.rgba(P.ok, 0.45) });
        const n = hist.length; const X = i => gx + gw - 4 - (n - 1 - i) * ((gw - 8) / 80);
        hist.forEach((pt, i) => {
          const x = X(i), y = by0 - Math.min(pt.raw, maxY) / maxY * gh, c = pt.bad ? P.bad : P.steel;
          ctx.strokeStyle = VZ.rgba(c, pt.bad ? 0.5 : 0.28); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, by0); ctx.lineTo(x, y); ctx.stroke();
          ctx.fillStyle = pt.bad ? P.bad : P.ice; ctx.beginPath(); ctx.arc(x, y, pt.bad ? 3 : 2.4, 0, 7); ctx.fill();
        });
        if (p.mode !== 'raw' && n) {
          ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); let py = 0;
          hist.forEach((pt, i) => { const y = by0 - Math.min(pt.out, maxY) / maxY * gh; if (i) { ctx.lineTo(X(i), py); ctx.lineTo(X(i), y); } else ctx.moveTo(X(i), y); py = y; }); ctx.stroke(); ctx.lineJoin = 'miter';
        }
      });
      side.append(
        card('Настройки',
          slider({ label: 'Расстояние между роботами', min: 20, max: 150, step: 5, value: p.d, unit: 'sm', onInput: x => { p.d = x; hist = []; med = []; acc = null; } }).el,
          check({ label: 'B robot sensori yoqilgan', value: true, onChange: x => { p.bOn = x; hist = []; } }).el,
          select({ label: 'A robot dasturi', value: p.mode, options: [['raw', 'Oddiy: har o\'lchovga ishonadi'], ['jitter', 'Yechim 1: tasodifiy kechikish + tekshirish'], ['median', 'Yechim 2: median filtr (5 ta)']], onChange: x => { p.mode = x; hist = []; med = []; acc = null; } }).el),
        card('Natija', h('div', { class: 'stats' }, sRaw.el, sOut.el, sBad.el),
          h('p', { style: 'font-size:12px;color:var(--muted)' }, "Qizil nuqtalar — begona signal tufayli noto'g'ri o'lchov. To'q sariq chiziq — filtrdan keyingi qiymat."))
      );
      below.append(
        card('Nima bo\'lyapti?', h('p', null, "HC-SR04 qaysi sensor signal yuborganini bilmaydi — u faqat 40 kHz tovushni eshitadi. B ning signali A ga to'g'ridan-to'g'ri keladi (yo'l 2 marta qisqa), shuning uchun A raqibni yarim masofada или tasodifiy joyda \"ko'radi\". Ikkala sensorning o'lchov davri biroz farq qilgani uchun xatolar to'lqinsimon takrorlanadi.")),
        card('Yechimlar', h('ul', null,
          h('li', null, h('b', null, 'Tasodifiy kechikish: '), "o'lchovlar orasiga 0–20 ms tasodifiy pauza qo'yish — begona signal bir joyda qotib qolmaydi."),
          h('li', null, h('b', null, 'Tekshirish: '), "yangi qiymat oldingisidan juda farq qilsa, unga darhol ishonmaslik."),
          h('li', null, h('b', null, 'Median filtr: '), "oxirgi 5 ta o'lchovning o'rtachasini (median) olish."),
          h('li', null, h('b', null, 'Boshqa sensor: '), "IR или lazer (VL53L0X) sensorlar bunday chalkashmaydi."))),
        card('Arduino: median filtr', h('pre', { class: 'code' }, 'float buf[5]; int i = 0;\n\nfloat olchov() {\n  buf[i] = masofa();  i = (i + 1) % 5;\n  float s[5]; memcpy(s, buf, sizeof s);\n  sortla(s, 5);\n  return s[2];   ', h('span', { class: 'cm' }, '// o\'rtadagi qiymat'), '\n}'))
      );
      return () => { stop(); cv.dispose(); };
    },
  });

  /* ===================== 5. Сравнение датчиков ===================== */
  Lessons.add({
    section: 'sonar', id: 'compare', title: 'Сравнение датчиков', short: 'Ультразвук, ИК и лазер (VL53L0X)',
    intro: "Сравните три популярных датчика расстояния: HC-SR04 (ультразвук), Sharp GP2Y0A21 (инфракрасный) и VL53L0X (лазерный ToF). Перемещайте цель и меняйте материал поверхности, чтобы увидеть, как различаются показания датчиков.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: 'Перетаскивайте цель мышью' });
      const cv = UI.canvas(viz);
      const S = [
        { id: 'us', name: 'HC-SR04', kind: 'Ультразвук', color: P.ice, dash: null, min: 2, max: 400, fov: 30, price: '≈ 1–2 $', on: true,
          mat: { white: 1, black: 1, glass: 1, soft: 0.15, tilt: 0.1 } },
        { id: 'ir', name: 'Sharp GP2Y0A21', kind: 'Инфракрасный', color: P.accent, dash: null, min: 10, max: 80, fov: 6, price: '≈ 4–8 $', on: true,
          mat: { white: 1, black: 0.55, glass: 0.05, soft: 0.9, tilt: 0.8 } },
        { id: 'tof', name: 'VL53L0X', kind: 'Лазер (ToF)', color: P.steel, dash: [5, 4], min: 3, max: 200, fov: 25, price: '≈ 3–6 $', on: true,
          mat: { white: 1, black: 0.5, glass: 0.1, soft: 0.85, tilt: 0.75 } },
      ];
      const mats = [['white', 'Белый пластик'], ['black', 'Чёрная ткань'], ['glass', 'Стекло'], ['soft', 'Мягкая ткань'], ['tilt', 'Наклонный металл']];
      const tgt = { x: 50, y: 4, r: 5, mat: 'white' };
      const res = {};
      const chips = h('div', { style: 'display:flex;flex-direction:column;gap:6px' });
      let geo;
      function evalS(s) {
        const d = Math.hypot(tgt.x, tgt.y) - tgt.r; const a = Math.abs(Math.atan2(tgt.y, tgt.x)) / DEG;
        const angR = Math.asin(Math.min(1, tgt.r / Math.hypot(tgt.x, tgt.y))) / DEG;
        const f = s.mat[tgt.mat];
        const eff = s.max * (s.id === 'us' ? (f > 0.5 ? 1 : 0.25) : f);
        if (a > s.fov / 2 + angR) return { ok: false, why: "вне конуса луча" };
        if (d < s.min) return { ok: false, why: `слишком близко (мин. ${s.min} см)` };
        if (f < 0.2) return { ok: false, why: s.id === 'us' ? (tgt.mat === 'soft' ? 'звук поглощается' : 'эхо отражается в сторону') : 'свет проходит насквозь' };
        if (d > eff) return { ok: false, why: eff < s.max ? `для этого материала дальность около ${Math.round(eff)} см` : `слишком далеко (макс. ${s.max} см)` };
        return { ok: true, d };
      }
      function refresh() {
        chips.innerHTML = '';
        for (const s of S) {
          const r = evalS(s); res[s.id] = r;
          chips.append(h('div', { class: 'prow', style: s.on ? '' : 'opacity:.4' }, h('span', { class: 'dot', style: `background:${s.color}` }),
            h('span', { class: 'nm' }, s.name), r.ok ? h('span', { class: 'pill ok' }, '✓ ' + Math.round(r.d) + ' см') : h('span', { class: 'pill no', title: r.why }, '✗ ' + r.why)));
        }
      }
      cv.onResize = () => { const { w, h: hh } = cv; geo = { ox: 70, oy: hh / 2 - 8, sc: Math.max(0.05, Math.min((w - 104) / 150, (hh / 2 - 34) / 40)) }; };
      const toW = (mx, my) => ({ x: (mx - geo.ox) / geo.sc, y: (geo.oy - my) / geo.sc });
      let drag = false;
      cv.canvas.addEventListener('pointerdown', e => { const r = cv.canvas.getBoundingClientRect(); const w = toW(e.clientX - r.left, e.clientY - r.top); if (Math.hypot(w.x - tgt.x, w.y - tgt.y) < tgt.r + 5) { drag = true; cv.canvas.setPointerCapture(e.pointerId); } });
      cv.canvas.addEventListener('pointermove', e => {
        const r = cv.canvas.getBoundingClientRect(); const w = toW(e.clientX - r.left, e.clientY - r.top);
        cv.canvas.style.cursor = Math.hypot(w.x - tgt.x, w.y - tgt.y) < tgt.r + 5 ? 'grab' : 'default';
        if (drag) { tgt.x = clamp(w.x, 1, 150); tgt.y = clamp(w.y, -38, 38); refresh(); }
      });
      cv.canvas.addEventListener('pointerup', () => drag = false);
      const stop = UI.loop((dt, t) => {
        cv.onResize();
        const { ctx, w, h: hh } = cv; const { ox, oy, sc } = geo; ctx.clearRect(0, 0, w, hh);
        /* masofa yoylari (sensor markazidan) va pastda santimetrli chizg'ich */
        ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
        for (let x = 25; x <= 150; x += 25) { ctx.beginPath(); ctx.arc(ox, oy, x * sc, -1.05, 1.05); ctx.stroke(); }
        ctx.setLineDash([]);
        const ry = hh - 26; ctx.strokeStyle = P.line2; ctx.beginPath(); ctx.moveTo(ox, ry + 0.5); ctx.lineTo(ox + 150 * sc, ry + 0.5);
        for (let x = 0; x <= 150; x += 5) { const px = Math.round(ox + x * sc) + 0.5; ctx.moveTo(px, ry); ctx.lineTo(px, ry + (x % 25 ? 3 : 7)); } ctx.stroke();
        ctx.fillStyle = P.dim; ctx.font = VZ.mono(10, 500); ctx.textAlign = 'center';
        for (let x = 0; x <= 150; x += 25) ctx.fillText(x + ' см', ox + x * sc, ry + 20);
        for (const s of S) {
          if (!s.on) continue;
          const half = s.fov / 2 * DEG; const R = Math.min(s.max, 150) * sc, ok = res[s.id] && res[s.id].ok;
          VZ.beam(ctx, ox, oy, R, -half, half, s.color, { r0: s.min * sc, fill: ok ? 0.26 : 0.1, edge: ok ? 0.9 : 0.5, dash: s.dash, arcs: [], phase: ok ? t * 1.1 : null });
          if (ok) {
            const pulse = (t * 1.6) % 1;
            ctx.strokeStyle = VZ.rgba(s.color, 1 - pulse); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ox + tgt.x * sc, oy - tgt.y * sc, tgt.r * sc + 3 + Math.max(0, pulse) * 10, 0, 7); ctx.stroke();
          }
        }
        VZ.bot(ctx, ox - 26, oy, 0, 22, '#2A303D', { eyes: false });
        drawSensor(ctx, ox - 4, oy, 0, 0.5);
        /* nishon — material ko'rinishida */
        const tx = ox + tgt.x * sc, ty = oy - tgt.y * sc, tr = Math.max(3, tgt.r * sc);
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(tx, ty, tr, 0, 7);
        if (tgt.mat === 'white') { ctx.fillStyle = '#F4F6FA'; ctx.fill(); }
        else if (tgt.mat === 'black') { ctx.fillStyle = '#050608'; ctx.fill(); ctx.strokeStyle = P.steel; ctx.stroke(); }
        else if (tgt.mat === 'glass') { ctx.fillStyle = 'rgba(232,238,247,0.07)'; ctx.fill(); ctx.strokeStyle = P.ice; ctx.stroke(); ctx.beginPath(); ctx.arc(tx, ty, tr * 0.62, -2.4, -1.3); ctx.stroke(); }
        else if (tgt.mat === 'soft') { ctx.fillStyle = VZ.rgba('#C7B48E', 0.55); ctx.fill(); ctx.strokeStyle = '#C7B48E'; ctx.lineWidth = 3; ctx.setLineDash([1, 5]); ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt'; }
        else { const g = ctx.createLinearGradient(tx - tr, ty - tr, tx + tr, ty + tr); g.addColorStop(0, '#F4F6FA'); g.addColorStop(0.5, '#6F7D93'); g.addColorStop(1, '#C9D2E0'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = P.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx - tr * 0.6, ty + tr * 0.6); ctx.lineTo(tx + tr * 0.6, ty - tr * 0.6); ctx.stroke(); }
        { const ly = ty - tr - 16; VZ.chip(ctx, 'Цель', tx, ly < 12 ? ty + tr + 16 : ly, { color: P.text }); } /* tepada joy qolmasa — nishon ostiga */
      });
      side.append(
        card('Материал цели', select({ value: tgt.mat, options: mats, onChange: x => { tgt.mat = x; refresh(); } }).el,
          slider({ label: 'Размер цели', min: 1, max: 10, step: 0.5, value: tgt.r * 2, unit: 'sm', fmt: x => fmt(x, 1), onInput: x => { tgt.r = x / 2; refresh(); } }).el),
        card("Датчики", ...S.map(s => check({ label: `${s.name} — ${s.kind}`, value: true, onChange: on => { s.on = on; refresh(); } }).el), h('div', { style: 'height:6px' }), chips)
      );
      refresh();
      const rows = [
        ['Принцип работы', 'Tovush aks-sadosi vaqti', 'IR nur, uchburchak usuli', 'Лазер nur qaytish vaqti'],
        ['Дальность', '2–400 см', '10–80 см', '3–200 sm (odatda ~120)'],
        ['Угол обзора', '≈ 15–30° (keng)', '≈ 5° (juda tor)', '≈ 25°'],
        ['Время измерения', '≈ 60 ms', '≈ 40 ms', '≈ 20–33 ms'],
        ['Подключение', 'Trig + Echo (2 pin)', 'Analog (1 pin)', 'I2C (SDA, SCL)'],
        ['Цена (примерно)', '≈ 1–2 $', '≈ 4–8 $', '≈ 3–6 $'],
        ["Размерi", '4,5 × 2 см', '4,5 × 1,3 см', '≈ 1 × 1,3 sm (modul)'],
        ['Преимущества', 'Недорогой, не зависит от цвета, обнаруживает стекло', 'Узкий луч — точное направление', 'Высокая точность (мм), компактный и быстрый'],
        ['Недостатки', 'Медленный, широкий конус, взаимные помехи, сложности с мягкими и наклонными поверхностями', 'Ошибки ближе 10 см, зависимость от чёрных поверхностей, нелинейность', 'Стекло, яркое солнце и тёмные поверхности могут уменьшать дальность'],
        ['Применение в сумо', 'Для начального мини-сумо', 'Передний или боковой датчик', 'Микро-, нано- и современный мини-сумо'],
      ];
      const bars = (title, vals, unit, max) => {
        const c = card(title);
        S.forEach((s, i) => { const b = bar(s.name, s.color); b.set(vals[i] / max, vals[i] + ' ' + unit); c.append(b.el); });
        return c;
      };
      below.append(
        card('Сравнительная таблица', h('div', { class: 'tbl-wrap' }, h('table', { class: 't' }, h('tr', null, h('th', null, ''), S.map(s => h('th', { style: `color:${s.color}` }, s.name))),
          rows.map(r => h('tr', null, h('th', null, r[0]), r.slice(1).map(c => h('td', null, c))))))),
        bars('Максимальная дальность', [400, 80, 200], 'sm', 400),
        bars('Угол обзора', [30, 6, 25], '°', 30),
        bars('Средняя цена', [1.5, 6, 4.5], '$', 6),
        card('Вопрос', h('div', { class: 'q' }, "Agar faqat bitta sensor qo'ya olsangiz va raqib qora rangli pona bo'lsa — qaysi birini tanlaysiz? Nega?"))
      );
      below.firstChild.style.gridColumn = '1 / -1';
      return () => { stop(); cv.dispose(); };
    },
  });
})();

