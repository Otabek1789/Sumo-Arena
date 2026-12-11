/* js/ultrasonic.js */
/* 2-bo'lim: ultratovush sensor darslari (2D canvas) */
(() => {
  const { h, slider, select, seg, check, card, bar, stat, layout, clamp, fmt, roundRect, arrow } = UI;
  const DEG = Math.PI / 180;

  function drawSensor(ctx, x, y, ang, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
    ctx.fillStyle = '#1e66c9'; roundRect(ctx, -4, -24, 8, 48, 2); ctx.fill();
    for (const dy of [-12, 12]) {
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(6, dy, 9, -Math.PI / 2, Math.PI / 2); ctx.fill();
      ctx.fillStyle = '#2a2e35'; ctx.fillRect(4, dy - 8, 3, 16);
    }
    ctx.restore();
  }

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
        const scA = Math.max(0.05, Math.min(A.w / 2 - 20, A.h - 50) / p.range);
        const scB = Math.max(0.05, Math.min(B.w / 2 - 20, B.h - 50) / p.range);
        geo = { A, B, scA, scB, oA: { x: A.x + A.w / 2, y: A.y + A.h - 26 }, oB: { x: B.x + B.w / 2, y: B.y + B.h - 26 } };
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
          if (Math.abs(oa - a) <= half + angR) { const dd = d - o.r; if (dd <= p.range && (!best || dd < best)) best = dd; }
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

      function draw() {
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const { A, B, scA, scB, oA, oB } = geo;
        // --- вид сверху
        ctx.save(); ctx.beginPath(); ctx.rect(A.x, A.y, A.w, A.h); ctx.clip();
        ctx.fillStyle = '#0E1118'; ctx.fillRect(A.x, A.y, A.w, A.h);
        ctx.strokeStyle = '#1d2127'; ctx.lineWidth = 1;
        for (let r = 20; r <= p.range; r += 20) { ctx.beginPath(); ctx.arc(oA.x, oA.y, r * scA, Math.PI, 0); ctx.stroke(); }
        const half = p.beam / 2 * DEG, a = ang * DEG;
        ctx.fillStyle = 'rgba(34,211,238,0.14)'; ctx.beginPath(); ctx.moveTo(oA.x, oA.y);
        ctx.arc(oA.x, oA.y, p.range * scA, -a - half, -a + half); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(34,211,238,0.6)'; ctx.beginPath(); ctx.moveTo(oA.x, oA.y); ctx.lineTo(oA.x + Math.cos(a) * p.range * scA, oA.y - Math.sin(a) * p.range * scA); ctx.stroke();
        for (const o of objs) {
          ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(oA.x + o.x * scA, oA.y - o.y * scA, o.r * scA, 0, 7); ctx.fill();
          ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = '#fecaca'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText(o.name, oA.x + o.x * scA, oA.y - o.y * scA - o.r * scA - 6);
        }
        ctx.fillStyle = '#f97316'; roundRect(ctx, oA.x - 14, oA.y - 2, 28, 22, 4); ctx.fill();
        ctx.save(); ctx.translate(oA.x, oA.y); ctx.rotate(-a); ctx.fillStyle = '#1e66c9'; ctx.fillRect(-2, -9, 8, 18); ctx.restore();
        ctx.fillStyle = '#94a3b8'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'left'; ctx.fillText("Вид сверху", A.x + 10, A.y + 18);
        ctx.restore();
        // --- radar
        ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.y, B.w, B.h); ctx.clip();
        ctx.fillStyle = '#04140e'; ctx.fillRect(B.x, B.y, B.w, B.h);
        ctx.strokeStyle = 'rgba(34,197,94,0.35)'; ctx.fillStyle = 'rgba(134,239,172,0.7)'; ctx.font = '11px Segoe UI'; ctx.textAlign = 'center';
        const step = p.range > 100 ? 40 : 20;
        for (let r = step; r <= p.range; r += step) { ctx.beginPath(); ctx.arc(oB.x, oB.y, r * scB, Math.PI, 0); ctx.stroke(); ctx.fillText(r + ' см', oB.x + r * scB - 14, oB.y + 14); }
        for (let d = 0; d <= 180; d += 30) {
          const x = Math.cos(d * DEG), y = Math.sin(d * DEG);
          ctx.beginPath(); ctx.moveTo(oB.x, oB.y); ctx.lineTo(oB.x + x * p.range * scB, oB.y - y * p.range * scB); ctx.stroke();
          ctx.fillText(d + '°', oB.x + x * (p.range * scB + 12), oB.y - y * (p.range * scB + 12) + 4);
        }
        const grd = ctx.createRadialGradient(oB.x, oB.y, 0, oB.x, oB.y, p.range * scB);
        grd.addColorStop(0, 'rgba(34,197,94,0.05)'); grd.addColorStop(1, 'rgba(34,197,94,0.25)');
        ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(oB.x, oB.y);
        const tail = dir > 0 ? [-a, -a + 0.35] : [-a - 0.35, -a];
        ctx.arc(oB.x, oB.y, p.range * scB, tail[0], tail[1]); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(oB.x, oB.y); ctx.lineTo(oB.x + Math.cos(a) * p.range * scB, oB.y - Math.sin(a) * p.range * scB); ctx.stroke();
        const life = 180 / p.speed * 1.05;
        for (const b of blips) if (b.d != null) {
          const al = 1 - b.age / life;
          ctx.fillStyle = `rgba(134,239,172,${al})`; ctx.beginPath();
          ctx.arc(oB.x + Math.cos(b.a * DEG) * b.d * scB, oB.y - Math.sin(b.a * DEG) * b.d * scB, 4, 0, 7); ctx.fill();
        }
        ctx.fillStyle = '#86efac'; ctx.textAlign = 'left'; ctx.font = '12px Segoe UI'; ctx.fillText('Экран радара', B.x + 10, B.y + 18);
        ctx.restore();
        // ko'rsatkichlar
        sAng.set(Math.round(ang) + '°');
        sDist.set(last == null ? "— (нет данных)" : fmt(last, 0) + ' см', last == null ? '#64748b' : '#4ade80');
        const hits = blips.filter(b => b.d != null);
        if (hits.length) {
          const best = hits.reduce((m, b) => b.d < m.d ? b : m);
          const side = best.a > 100 ? 'слева' : best.a < 80 ? "справа" : 'спереди';
          const spread = Math.max(...hits.map(b => b.a)) - Math.min(...hits.map(b => b.a));
          sFound.set(`≈ ${Math.round(best.a)}° (${side}), ${fmt(best.d, 0)} см · ширина следа ${Math.round(spread)}°`);
        } else sFound.set("Topilmadi", '#64748b');
      }

      side.append(
        card('Настройки',
          slider({ label: 'Скорость сервопривода', min: 20, max: 400, step: 10, value: p.speed, unit: '°/s', onInput: x => p.speed = x }).el,
          slider({ label: 'Максимальная дальность', min: 40, max: 200, step: 10, value: p.range, unit: 'sm', onInput: x => { p.range = x; layoutGeo(); } }).el,
          slider({ label: 'Ширина луча', min: 5, max: 40, step: 1, value: p.beam, unit: '°', onInput: x => p.beam = x }).el,
          h('div', { class: 'btns' },
            UI.btn('+ Добавить объект', () => { if (objs.length < 4) objs.push({ x: -40 + Math.random() * 80, y: 30 + Math.random() * 60, r: 3 + Math.random() * 5, name: 'Объект ' + objs.length }); }),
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
        sE.set((r.err >= 0 ? '+' : '') + fmt(r.err, 1) + ' sm (' + (pc >= 0 ? '+' : '') + fmt(pc, 1) + '%)', Math.abs(pc) < 1 ? '#4ade80' : Math.abs(pc) < 3 ? '#facc15' : '#f87171');
      }
      const stop = UI.loop(dt => {
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const r = compute();
        const topH = hh * 0.48;
        // yuqori: sensor va devor
        const x0 = 60, maxD = 300, sc = (w - 120) / maxD, y0 = topH / 2 + 10;
        ctx.fillStyle = '#161A24'; ctx.fillRect(0, 0, w, topH);
        ctx.fillStyle = '#94a3b8'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'left';
        ctx.fillText(`Havo: ${p.T} °C`, 12, 20);
        const thermo = clamp((p.T + 20) / 70, 0, 1);
        ctx.fillStyle = '#1f2937'; roundRect(ctx, 12, 28, 10, 60, 5); ctx.fill();
        ctx.fillStyle = `hsl(${220 - thermo * 220},80%,55%)`; roundRect(ctx, 12, 28 + 60 * (1 - thermo), 10, 60 * thermo, 5); ctx.fill();
        drawSensor(ctx, x0, y0, 0, 0.9);
        const wx = x0 + p.d * sc;
        ctx.fillStyle = '#64748b'; ctx.fillRect(wx, y0 - 60, 10, 120);
        ctx.fillStyle = '#cbd5e1'; ctx.textAlign = 'center'; ctx.fillText('Haqiqiy: ' + p.d + ' см', wx + 5, y0 - 68);
        const mx = x0 + r.m * sc;
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx, y0 - 50); ctx.lineTo(mx, y0 + 50); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fb923c'; ctx.fillText("Sensor o'ylaydi: " + fmt(r.m, 1) + ' см', mx, y0 + 66);
        // impuls
        const speedDisp = r.v * 0.6;
        ph += dt * speedDisp / (2 * p.d) ; if (ph > 1.25) ph = 0;
        if (ph <= 1) {
          const goOut = ph < 0.5; const pos = goOut ? ph * 2 : 2 - ph * 2;
          const px = x0 + 12 + (p.d * sc - 12) * pos;
          ctx.strokeStyle = goOut ? 'rgba(34,211,238,0.9)' : 'rgba(74,222,128,0.9)'; ctx.lineWidth = 2;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(px - (goOut ? k * 7 : -k * 7), y0, 14 + k * 3, goOut ? -0.6 : Math.PI - 0.6, goOut ? 0.6 : Math.PI + 0.6); ctx.stroke(); }
        }
        // pastki: grafik
        const gx = 60, gy = topH + 30, gw = w - 90, gh = hh - topH - 88;
        const errAt = T => { const v = vOf(T); const ass = p.prog === 'comp' ? v : +p.prog; return (2 * (p.d / 100) / v * ass / 2 * 100) - p.d; };
        let emax = 1; for (let T = -20; T <= 50; T += 2) emax = Math.max(emax, Math.abs(errAt(T)));
        emax = Math.ceil(emax);
        ctx.strokeStyle = '#262a31'; ctx.lineWidth = 1; ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'right'; ctx.font = '11px Segoe UI';
        for (let k = -2; k <= 2; k++) { const y = gy + gh / 2 - k / 2 * gh / 2; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke(); ctx.fillText(fmt(k / 2 * emax, 1), gx - 6, y + 4); }
        ctx.textAlign = 'center';
        for (let T = -20; T <= 50; T += 10) { const x = gx + (T + 20) / 70 * gw; ctx.fillText(T + '°C', x, gy + gh + 16); }
        ctx.textAlign = 'left'; ctx.fillText(`Xato (sm), masofa ${p.d} sm bo'lganda`, gx, gy - 10);
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2; ctx.beginPath();
        for (let T = -20; T <= 50; T += 1) { const x = gx + (T + 20) / 70 * gw, y = gy + gh / 2 - errAt(T) / emax * gh / 2; T === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
        const cx = gx + (p.T + 20) / 70 * gw, cy = gy + gh / 2 - r.err / emax * gh / 2;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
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
      const echoBar = bar("Aks-sado kuchi", '#22c55e');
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
        echoBar.set(strength, Math.round(strength * 100) + '%'); echoBar.setColor(seen ? '#22c55e' : strength > 0.12 ? '#eab308' : '#ef4444');
        verdict.textContent = seen ? "✓ Sensor ko'radi" : strength > 0.12 ? '~ Ishonchsiz (ba\'zan ko\'radi)' : "✗ Sensor ko'rmaydi";
        verdict.style.color = seen ? '#4ade80' : strength > 0.12 ? '#facc15' : '#f87171';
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
        ctx.fillStyle = 'rgba(34,211,238,0.07)'; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.arc(X(0), Y(0), maxX * sc, -BEAM, BEAM); ctx.closePath(); ctx.fill();
        const tg = target();
        ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.strokeStyle = p.mat === 'hard' ? '#94a3b8' : '#a16207';
        if (tg.type === 'seg') { ctx.beginPath(); ctx.moveTo(X(tg.x1), Y(tg.y1)); ctx.lineTo(X(tg.x2), Y(tg.y2)); ctx.stroke(); }
        else { ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(X(tg.cx), Y(tg.cy), Math.max(2, tg.r * sc), 0, 7); ctx.fill(); }
        if (p.mat === 'soft' && tg.type === 'seg') { ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(X(tg.x1) + 6, Y(tg.y1)); ctx.lineTo(X(tg.x2) + 6, Y(tg.y2)); ctx.stroke(); ctx.setLineDash([]); }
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
              q.bounced = true; q.amp *= tg.refl; continue;
            }
          }
          q.x += q.dx * v; q.y += q.dy * v;
        }
        particles = particles.filter(q => q.life < 4 && q.x > -10 && q.x < maxX + 40 && Math.abs(q.y) < 80);
        for (const q of particles) {
          ctx.fillStyle = q.bounced ? `rgba(74,222,128,${0.25 + 0.75 * q.amp})` : `rgba(34,211,238,${0.25 + 0.75 * q.amp})`;
          ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), q.bounced ? 2.6 : 2.2, 0, 7); ctx.fill();
        }
        drawSensor(ctx, X(0) - 10, Y(0), 0, 0.8);
        ctx.strokeStyle = 'rgba(250,204,21,0.6)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
        ctx.strokeRect(X(0) - 16, Y(AP), 14, AP * 2 * sc); ctx.setLineDash([]);
        ctx.fillStyle = '#94a3b8'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'left';
        ctx.fillText('ko\'k — chiqqan nur, yashil — qaytgan nur', 12, 18);
        ctx.textAlign = 'center'; ctx.fillText(p.dist + ' см', X(p.dist / 2), Y(-38));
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
        sRaw.set(fmt(raw, 1) + ' см', Math.abs(raw - p.d) > 3 ? '#f87171' : '#4ade80');
        sOut.set(fmt(out, 1) + ' см', Math.abs(out - p.d) > 3 ? '#f87171' : '#4ade80');
        const bad = hist.filter(x => Math.abs(x.out - p.d) > 3).length;
        sBad.set(`${Math.round(bad / hist.length * 100)}% (qarorga kirgan) · ${Math.round(hist.filter(x => x.bad).length / hist.length * 100)}% (xom)`);
      }
      const stop = UI.loop(dt => {
        tick += dt; if (tick > 0.9) { tick = 0; ping(); }
        waves.forEach(wv => wv.t += dt);
        waves = waves.filter(wv => wv.t < 1.6);
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const topH = hh * 0.42;
        const ax = 90, bx = w - 90, cy = topH / 2 + 6;
        ctx.fillStyle = '#161A24'; ctx.fillRect(0, 0, w, topH);
        for (const [x, c, nm, f] of [[ax, '#f97316', 'A', 1], [bx, '#3b82f6', 'B', -1]]) {
          ctx.fillStyle = c; roundRect(ctx, x - 26, cy - 26, 52, 52, 6); ctx.fill();
          drawSensor(ctx, x + f * 28, cy, f > 0 ? 0 : Math.PI, 0.7);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText(nm, x, cy + 6);
        }
        if (!p.bOn) { ctx.fillStyle = '#64748b'; ctx.font = '12px Segoe UI'; ctx.fillText('B sensori o\'chirilgan', bx, cy + 44); }
        const span = bx - ax - 60;
        for (const wv of waves) {
          if (wv.t < 0) continue;
          const sp = span / 0.55;
          const r = wv.t * sp;
          const al = Math.max(0, 1 - wv.t / 1.4);
          if (wv.from === 'A') {
            if (r <= span) { ctx.strokeStyle = `rgba(251,146,60,${al})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ax + 30, cy, r, -0.5, 0.5); ctx.stroke(); }
            else { const rr = r - span; ctx.strokeStyle = `rgba(74,222,128,${al})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx - 30, cy, rr, Math.PI - 0.5, Math.PI + 0.5); ctx.stroke(); }
          } else {
            ctx.strokeStyle = `rgba(96,165,250,${al})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx - 30, cy, r, Math.PI - 0.5, Math.PI + 0.5); ctx.stroke();
          }
        }
        ctx.fillStyle = '#94a3b8'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'left';
        ctx.fillText("to'q sariq — A signali, yashil — A ning aks-sadosi, ko'k — B ning signali", 12, topH - 10);
        // grafik
        const gx = 56, gy = topH + 26, gw = w - 80, gh = hh - topH - 50;
        const maxY = Math.max(160, p.d * 1.6);
        ctx.strokeStyle = '#262a31'; ctx.fillStyle = '#94a3b8'; ctx.font = '11px Segoe UI'; ctx.textAlign = 'right';
        for (let y = 0; y <= maxY; y += 40) { const yy = gy + gh - y / maxY * gh; ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke(); ctx.fillText(y, gx - 6, yy + 4); }
        ctx.textAlign = 'left'; ctx.fillText("A robot o'lchovlari (sm) — oxirgi 80 ta", gx, gy - 8);
        const ty = gy + gh - p.d / maxY * gh;
        ctx.setLineDash([6, 4]); ctx.strokeStyle = '#22c55e'; ctx.beginPath(); ctx.moveTo(gx, ty); ctx.lineTo(gx + gw, ty); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#4ade80'; ctx.fillText('haqiqiy', gx + gw - 46, ty - 5);
        const n = hist.length; const X = i => gx + gw - (n - 1 - i) * (gw / 80);
        hist.forEach((pt, i) => { ctx.fillStyle = pt.bad ? '#f87171' : '#fbbf24'; ctx.beginPath(); ctx.arc(X(i), gy + gh - Math.min(pt.raw, maxY) / maxY * gh, 3, 0, 7); ctx.fill(); });
        if (p.mode !== 'raw' && n) {
          ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 2; ctx.beginPath();
          hist.forEach((pt, i) => { const y = gy + gh - Math.min(pt.out, maxY) / maxY * gh; i ? ctx.lineTo(X(i), y) : ctx.moveTo(X(i), y); }); ctx.stroke();
        }
      });
      side.append(
        card('Настройки',
          slider({ label: 'Расстояние между роботами', min: 20, max: 150, step: 5, value: p.d, unit: 'sm', onInput: x => { p.d = x; hist = []; med = []; acc = null; } }).el,
          check({ label: 'B robot sensori yoqilgan', value: true, onChange: x => { p.bOn = x; hist = []; } }).el,
          select({ label: 'A robot dasturi', value: p.mode, options: [['raw', 'Oddiy: har o\'lchovga ishonadi'], ['jitter', 'Yechim 1: tasodifiy kechikish + tekshirish'], ['median', 'Yechim 2: median filtr (5 ta)']], onChange: x => { p.mode = x; hist = []; med = []; acc = null; } }).el),
        card('Natija', h('div', { class: 'stats' }, sRaw.el, sOut.el, sBad.el),
          h('p', { style: 'font-size:12px;color:var(--muted)' }, "Qizil nuqtalar — begona signal tufayli noto'g'ri o'lchov. Ko'k chiziq — filtrdan keyingi qiymat."))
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
        { id: 'us', name: 'HC-SR04', kind: 'Ультразвук', color: '#22d3ee', min: 2, max: 400, fov: 30, price: '≈ 1–2 $', on: true,
          mat: { white: 1, black: 1, glass: 1, soft: 0.15, tilt: 0.1 } },
        { id: 'ir', name: 'Sharp GP2Y0A21', kind: 'Инфракрасный', color: '#f472b6', min: 10, max: 80, fov: 6, price: '≈ 4–8 $', on: true,
          mat: { white: 1, black: 0.55, glass: 0.05, soft: 0.9, tilt: 0.8 } },
        { id: 'tof', name: 'VL53L0X', kind: 'Лазер (ToF)', color: '#a3e635', min: 3, max: 200, fov: 25, price: '≈ 3–6 $', on: true,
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
      cv.onResize = () => { const { w, h: hh } = cv; geo = { ox: 60, oy: hh / 2, sc: Math.max(0.05, Math.min((w - 90) / 150, (hh / 2 - 20) / 40)) }; };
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
        ctx.strokeStyle = '#1d2127'; ctx.fillStyle = '#64748b'; ctx.font = '11px Segoe UI'; ctx.textAlign = 'center';
        for (let x = 0; x <= 150; x += 25) { ctx.beginPath(); ctx.moveTo(ox + x * sc, 10); ctx.lineTo(ox + x * sc, hh - 20); ctx.stroke(); ctx.fillText(x + ' см', ox + x * sc, hh - 6); }
        for (const s of S) {
          if (!s.on) continue;
          const half = s.fov / 2 * DEG; const R = Math.min(s.max, 150) * sc;
          ctx.fillStyle = s.color + '22'; ctx.strokeStyle = s.color + 'aa'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(ox + s.min * sc * Math.cos(half), oy - s.min * sc * Math.sin(half));
          ctx.arc(ox, oy, R, -half, half); ctx.lineTo(ox + s.min * sc * Math.cos(half), oy + s.min * sc * Math.sin(half)); ctx.arc(ox, oy, s.min * sc, half, -half, true); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (res[s.id] && res[s.id].ok) {
            const pulse = (t * 2) % 1;
            ctx.strokeStyle = s.color; ctx.globalAlpha = 1 - pulse; ctx.beginPath(); ctx.arc(ox + tgt.x * sc, oy - tgt.y * sc, (tgt.r + pulse * 6) * sc, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
          }
        }
        ctx.fillStyle = '#f97316'; roundRect(ctx, ox - 40, oy - 22, 36, 44, 5); ctx.fill();
        const mcol = { white: '#e5e7eb', black: '#111827', glass: 'rgba(147,197,253,0.35)', soft: '#a16207', tilt: '#94a3b8' }[tgt.mat];
        ctx.fillStyle = mcol; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ox + tgt.x * sc, oy - tgt.y * sc, tgt.r * sc, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e2e8f0'; ctx.font = '12px Segoe UI'; ctx.fillText('Цель', ox + tgt.x * sc, oy - tgt.y * sc - tgt.r * sc - 6);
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

