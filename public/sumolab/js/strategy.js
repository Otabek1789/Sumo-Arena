/* js/strategy.js */
/* 3-bo'lim: ring qoidalari, taktikalar, keng tarqalgan xatolar */
(() => {
  const { h, slider, select, seg, check, card, stat, layout, clamp, fmt, roundRect, arrow } = UI;

  /* ===================== 1. Правила дохё (ринга) ===================== */
  const RINGS = {
    mini: { name: 'Мини-сумо', D: 77, border: 2.5, gap: 10, lineW: 1, lineL: 10, hgt: 2.5, robot: 10, mass: '500 g' },
    std: { name: "Standart (3 kg)", D: 154, border: 5, gap: 20, lineW: 2, lineL: 20, hgt: 5, robot: 20, mass: '3 kg' },
  };
  Lessons.add({
    section: 'strategy', id: 'dohyo', title: 'Правила дохё (ринга)', short: "Размеры, стартовая линия и граница",
    intro: "Ринг для сумо называется «дохё». Это чёрный круг с белой граничной линией по краю и двумя коричневыми стартовыми линиями (сикири-сэн) в центре. Нажмите на элемент в списке, чтобы выделить его на схеме. Кнопка «Показать старт» демонстрирует начало раунда.",
    mount(body) {
      const { viz, side, below } = layout(body);
      const cv = UI.canvas(viz);
      let cls = 'mini', hl = null, anim = null;
      const items = [
        ['ring', 'Диаметр ринга'], ['border', 'Белая граничная линия'], ['lines', 'Стартовые линии (сикири-сэн)'], ['robot', 'Размер робота'], ['height', 'Высота ринга'],
      ];
      const list = h('div', { style: 'display:flex;flex-direction:column;gap:5px' });
      function renderList() {
        const R = RINGS[cls];
        const val = { ring: R.D + ' см', border: R.border + ' см', lines: `${R.lineL} × ${R.lineW} см, oralig'i ${R.gap} sm`, robot: `${R.robot} × ${R.robot} см, ${R.mass}`, height: R.hgt + ' см' };
        list.innerHTML = '';
        items.forEach(([k, n]) => {
          const b = h('button', { type: 'button', class: 'prow', style: `cursor:pointer;text-align:left;${hl === k ? 'border-color:var(--accent)' : ''}` },
            h('span', { class: 'nm' }, n), h('span', { class: 'meta', style: 'color:var(--text);font-weight:600' }, val[k]));
          b.addEventListener('click', () => { hl = hl === k ? null : k; renderList(); });
          list.append(b);
        });
      }
      const w = Sim.world({ R: 38.5, border: 2.5, seed: 7 });
      function startDemo() {
        const R = RINGS[cls];
        w.R = R.D / 2; w.border = R.border; w.over = false; w.t = 0; w.started = false;
        const sz = R.robot / 2;
        const A = Sim.robot({ name: 'Белый', color: UI.viz.P.ice, half: sz, strategy: 'charge', attackDist: R.D * 0.6 });
        const B = Sim.robot({ name: 'Оранжевый', color: UI.viz.P.accent, half: sz, strategy: 'dodge', attackDist: R.D * 0.6, speed: 7 });
        if (cls === 'std') { A.mass = B.mass = 3; [A, B].forEach(r => { r.grip = 0.9 * r.mass * 981; r.motorF = r.grip; r.maxV *= 1.3; }); }
        w.robots = [A, B];
        A.x = -(R.gap / 2 + R.lineW + sz + 1); B.x = -A.x; A.y = B.y = 0; A.a = 0; B.a = Math.PI;
        anim = { t: 0, phase: 'count', msg: '' };
      }
      const stop = UI.loop((dt, time) => {
        const { ctx } = cv; ctx.clearRect(0, 0, cv.w, cv.h);
        const R = RINGS[cls];
        w.R = R.D / 2; w.border = R.border;
        const sc = Math.max(0.01, (Math.min(cv.w, cv.h) / 2 - 56) / w.R); const cx = cv.w / 2, cy = cv.h / 2 + 4; const v = { cx, cy, sc };
        if (anim) {
          anim.t += dt;
          if (anim.phase === 'count' && anim.t >= 5) { anim.phase = 'fight'; w.started = true; }
          if (anim.phase === 'fight') { let k = Math.ceil(dt / Sim.DT); while (k-- > 0 && !w.over) Sim.step(w); if (w.over) { anim.phase = 'end'; anim.t = 0; } }
          if (anim.phase === 'end' && anim.t > 3) resetIdle(); /* robotlar start joyiga qaytadi — "Robot o'lchami" belgisi o'z joyida chiqadi */
        }
        const V = UI.viz, P = V.P, pulse = 0.5 + 0.5 * Math.sin(time * 5), Rp = w.R * sc;
        Sim.drawRing(ctx, w, v);
        const hlc = V.rgba(P.accent, 0.45 + 0.5 * pulse), col = k => hl === k ? P.accent : P.muted;
        /* burchak qavslari — tanlangan element atrofida */
        const brackets = (x, y, ww, hh2, c) => { const q = Math.min(8, ww / 3, hh2 / 3); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const px = x + sx * ww, py = y + sy * hh2, dx = sx ? -q : q, dy = sy ? -q : q; ctx.moveTo(px + dx, py); ctx.lineTo(px, py); ctx.lineTo(px, py + dy); } ctx.stroke(); };
        if (hl === 'ring') { ctx.strokeStyle = hlc; ctx.lineWidth = 2; ctx.setLineDash([10, 6]); ctx.lineDashOffset = -time * 14; ctx.beginPath(); ctx.arc(cx, cy, Rp + 5, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
        if (hl === 'border') { ctx.strokeStyle = hlc; ctx.lineWidth = Math.max(3, w.border * sc); ctx.beginPath(); ctx.arc(cx, cy, (w.R - w.border / 2) * sc, 0, 7); ctx.stroke(); }
        if (hl === 'lines') for (const s of [-1, 1]) { const x = cx + s * (R.gap / 2) * sc; brackets(x - (s < 0 ? R.lineW * sc : 0) - 5, cy - R.lineL / 2 * sc - 5, R.lineW * sc + 10, R.lineL * sc + 10, hlc); }
        /* o'lcham chiziqlari: diametr (pastda), start chiziqlari oralig'i (tepada), chegara kengligi (chiqarma chiziq bilan) */
        const ay = cy + Rp + 30;
        ctx.strokeStyle = V.rgba(col('ring'), 0.45); ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath();
        if (!(hl === 'height' && cx - Rp < 260)) for (const sx of [-1, 1]) { ctx.moveTo(cx + sx * Rp, cy); ctx.lineTo(cx + sx * Rp, ay + 4); } ctx.stroke(); ctx.setLineDash([]);
        /* tor ekranda yon kesim chizmasi shu joyni egallaydi — diametr yozuvi u bilan ustma-ust tushmasin */
        if (!(hl === 'height' && cx - Rp < 260)) V.dim(ctx, cx - Rp, ay, cx + Rp, ay, 'Ø ' + R.D + ' см', { color: col('ring') });
        const ly = cy - R.lineL / 2 * sc - 16;
        ctx.strokeStyle = V.rgba(col('lines'), 0.45); ctx.setLineDash([2, 4]); ctx.beginPath();
        for (const sx of [-1, 1]) { ctx.moveTo(cx + sx * R.gap / 2 * sc, cy - R.lineL / 2 * sc - 2); ctx.lineTo(cx + sx * R.gap / 2 * sc, ly - 3); } ctx.stroke(); ctx.setLineDash([]);
        V.dim(ctx, cx - R.gap / 2 * sc, ly, cx + R.gap / 2 * sc, ly, R.gap + ' см', { color: col('lines'), tick: 4, dy: -15 });
        const ba = -0.62, bx = cx + Math.cos(ba) * (w.R - w.border / 2) * sc, by = cy + Math.sin(ba) * (w.R - w.border / 2) * sc, ex = Math.min(cv.w - 12, cx + Rp + 34), ey = by - 34;
        ctx.strokeStyle = col('border'); ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex - 22, ey); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = col('border'); ctx.beginPath(); ctx.arc(bx, by, 2.5, 0, 7); ctx.fill();
        V.chip(ctx, 'белая граница ' + R.border + ' см', ex, ey - 13, { align: 'right', mono: true, border: V.rgba(col('border'), 0.5) });
        if (hl === 'height') {
          /* yon kesim: pol chizig'i, dohyo plitasi (oq chekka bilan) va balandlik o'lchami */
          const hx = 54, hy = cv.h - 54, hw = 170, hh2 = Math.max(8, R.hgt * 4);
          ctx.strokeStyle = P.line2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 40, hy + 0.5); ctx.lineTo(hx + hw + 26, hy + 0.5); ctx.stroke();
          V.hatch(ctx, hx - 40, hy + 1, hw + 66, 7, P.line2, 5);
          ctx.fillStyle = '#050608'; ctx.fillRect(hx, hy - hh2, hw, hh2); ctx.fillStyle = '#F4F6FA'; ctx.fillRect(hx, hy - hh2, 9, hh2); ctx.fillRect(hx + hw - 9, hy - hh2, 9, hh2);
          ctx.strokeStyle = hlc; ctx.lineWidth = 2; ctx.strokeRect(hx, hy - hh2, hw, hh2);
          V.dim(ctx, hx - 16, hy - hh2, hx - 16, hy, '', { color: P.accent, tick: 4 });
          V.chip(ctx, 'Вид сбоку: высота ' + R.hgt + ' см', hx - 40, hy + 24, { align: 'left', border: V.rgba(P.accent, 0.5) });
        }
        /* robot nomlari faqat jang paytida: sanoq va "o'lcham" rejimida ular start chiziqlari oralig'i yozuvini to'sib qo'yardi */
        if (anim || hl === 'robot') w.robots.forEach(r => Sim.drawРобот(ctx, r, v, { cone: false, labels: false, names: !!anim && anim.phase !== 'count' }));
        if (hl === 'robot' && !anim) {
          const r = w.robots[0]; if (r) brackets(cx + r.x * sc - r.half * sc - 6, cy - r.half * sc - 6, r.half * 2 * sc + 12, r.half * 2 * sc + 12, hlc);
        }
        if (anim) {
          if (anim.phase === 'count') {
            /* kutish: ring atrofida qisqarib boruvchi yoy va sanoq */
            const left = Math.max(0, 5 - anim.t) / 5;
            ctx.strokeStyle = P.line2; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, Rp + 12, 0, 7); ctx.stroke();
            ctx.strokeStyle = P.warn; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, Rp + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke(); ctx.lineCap = 'butt';
            V.chip(ctx, 'Старт! Ожидание: ' + Math.ceil(5 - anim.t) + ' s', cx, 22, { size: 14, weight: 700, color: P.warn, border: V.rgba(P.warn, 0.5), pad: 12 });
          }
          else if (anim.phase === 'fight') V.chip(ctx, 'Бой!', cx, 22, { size: 14, weight: 700, color: P.ok, border: V.rgba(P.ok, 0.5), pad: 12 });
          else V.chip(ctx, w.winner ? `Юко! ${w.winner.name} получает 1 очко` : 'Ничья', cx, 22, { size: 14, weight: 700, color: P.accent2, border: V.rgba(P.accent, 0.55), pad: 12, marker: w.winner ? w.winner.color : null });
        }
      });
      // robotlarni ko'rsatish uchun boshlang'ich holat
      function resetIdle() { startDemo(); anim = null; }
      resetIdle();
      side.append(
        card('Категория', seg({ options: [['mini', 'Мини-сумо'], ['std', 'Стандарт, 3 кг']], value: cls, onChange: x => { cls = x; renderList(); resetIdle(); } }).el),
        card('Размеры (нажмите для просмотра)', list),
        card('Запуск', h('div', { class: 'btns' }, UI.btn('▶ Показать старт', () => startDemo(), 'primary'), UI.btn('Остановить', resetIdle)))
      );
      renderList();
      below.append(
        card('Основные правила', h('ul', null,
          h('li', null, "Поединок обычно состоит из трёх раундов. Побеждает робот, первым набравший 2 очка (юко)."),
          h('li', null, "После команды судьи автономный робот обязан выждать 5 секунд и только затем начать движение."),
          h('li', null, "Если любая часть робота касается поверхности за пределами ринга, очко получает соперник."),
          h('li', null, "Роботов размещают за стартовыми линиями (или в положении, указанном судьёй)."))),
        card('Почему ринг чёрный, а граница белая?', h('p', null, "Инфракрасные датчики линии на нижней стороне робота различают чёрную и белую поверхности: чёрная отражает меньше света, белая — больше. Если датчик обнаруживает белую линию, робот понимает, что находится у края ринга, и должен немедленно отъехать назад.")),
        card('Обычно запрещено', h('ul', null,
          h('li', null, "Оружие и механизмы, способные повредить соперника или ринг."),
          h('li', null, "Использование жидкостей, порошков и газов, а также нанесение липких веществ на ринг."),
          h('li', null, "Устройства, специально мешающие работе датчиков соперника (например, ИК-излучатели)."),
          h('li', null, "Точные ограничения зависят от регламента соревнований — обязательно ознакомьтесь с правилами организаторов.")))
      );
      return () => { stop(); cv.dispose(); };
    },
  });

  /* ===================== 2. Тактические схемы ===================== */
  Lessons.add({
    section: 'strategy', id: 'tactics', title: 'Тактические схемы', short: "Сравнение трёх стратегий в поединке",
    intro: "Доступны три стратегии: прямая атака, обход с ударом сбоку, выжидание и контратака. Выберите стратегию для белого и оранжевого роботов, запустите поединок, а затем проведите серию из сотен боёв и изучите статистику.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: 'Сектор перед роботом показывает область обнаружения соперника' });
      const cv = UI.canvas(viz);
      const cfg = { A: { strategy: 'charge', speed: 6 }, B: { strategy: 'dodge', speed: 6 }, start: 'face', simSpeed: 1 };
      const score = { A: 0, B: 0, D: 0 };
      const sA = stat("Oq g'alabalari"), sB = stat("To'q sariq g'alabalari"), sD = stat('Ничья'), sRes = stat('Oxirgi natija', 'wide');
      let run = null, seed = 1;
      function cfgOf(k) { return { name: k === 'A' ? 'Белый' : 'Оранжевый', color: k === 'A' ? UI.viz.P.ice : UI.viz.P.accent, strategy: cfg[k].strategy, speed: cfg[k].speed, attackDist: 50 }; }
      function start() {
        if (run) run.stop();
        const w = Sim.world({ seed: seed++, trails: true });
        const A = Sim.robot(cfgOf('A')), B = Sim.robot(cfgOf('B'));
        w.robots = [A, B]; Sim.place(w, A, B, cfg.start);
        run = Sim.runner(cv, w, {
          speed: cfg.simSpeed, onEnd(w) {
            if (w.winner === A) score.A++; else if (w.winner === B) score.B++; else score.D++;
            upd(); sRes.set(w.winner ? `${w.winner.name} победил (${w.t.toFixed(1)} s) — ${w.reason}` : w.reason, w.winner ? w.winner.color : UI.viz.P.muted);
            if (auto.value) setTimeout(() => { if (run && run.w === w) start(); }, 1200);
          },
        });
        run.w = w;
      }
      function upd() { sA.set(score.A, UI.viz.P.ice); sB.set(score.B, UI.viz.P.accent2); sD.set(score.D); }
      /* faqat sumo ringida ishlaydigan strategiyalar: qolganlari (rampa, ustun, olov, uloqtirgich) jang arenasi uchun va bu yerda oddiy hujumga aylanib qolardi */
      const SUMO = ['charge', 'dodge', 'counter', 'spin', 'zigzag', 'patrol', 'hunter', 'ambush', 'rush'].filter(k => Sim.STRATS[k]);
      const opts = SUMO.map(k => [k, Sim.STRATS[k].name]);
      const descA = h('p', { style: 'font-size:12px;color:var(--muted);margin:2px 0 0' }), descB = h('p', { style: 'font-size:12px;color:var(--muted);margin:2px 0 0' });
      const setDesc = () => { descA.textContent = Sim.STRATS[cfg.A.strategy].desc; descB.textContent = Sim.STRATS[cfg.B.strategy].desc; };
      const auto = check({ label: 'Avtomatik keyingi raund', value: true });
      side.append(
        card("Oq robot", select({ value: cfg.A.strategy, options: opts, onChange: x => { cfg.A.strategy = x; setDesc(); } }).el, descA,
          slider({ label: 'Скорость (yuqori — kuch kamroq)', min: 1, max: 10, value: cfg.A.speed, onInput: x => cfg.A.speed = x }).el),
        card("To'q sariq robot", select({ value: cfg.B.strategy, options: opts, onChange: x => { cfg.B.strategy = x; setDesc(); } }).el, descB,
          slider({ label: 'Скорость (yuqori — kuch kamroq)', min: 1, max: 10, value: cfg.B.speed, onInput: x => cfg.B.speed = x }).el),
        card('Jang',
          select({ label: "Начальное положение", value: cfg.start, options: [['face', 'Лицом к лицу'], ['side', 'Бок о бок'], ['back', 'Спиной друг к другу']], onChange: x => cfg.start = x }).el,
          seg({ options: [['0.5', '0.5×'], ['1', '1×'], ['2', '2×'], ['4', '4×']], value: '1', onChange: x => { cfg.simSpeed = +x; if (run) run.speed = +x; } }).el,
          auto.el,
          h('div', { class: 'btns', style: 'margin-top:8px' }, UI.btn('▶ Yangi jang', start, 'primary'), UI.btn('Hisobni tozalash', () => { score.A = score.B = score.D = 0; upd(); }))),
        card('Hisob', h('div', { class: 'stats' }, sA.el, sB.el, sD.el, sRes.el))
      );
      setDesc(); upd();

      // statistika
      const statOut = h('div');
      const matrixOut = h('div');
      function batch() {
        let a = 0, b = 0, d = 0; const N = 200;
        for (let i = 0; i < N; i++) {
          const r = Sim.runRound(cfgOf('A'), cfgOf('B'), 1000 + i * 7919, cfg.start);
          if (r.winner === 0) a++; else if (r.winner === 1) b++; else d++;
        }
        statOut.innerHTML = '';
        const mk = (n, v, c) => { const bb = UI.bar(n, c); bb.set(v / N, `${v} (${Math.round(v / N * 100)}%)`); return bb.el; };
        statOut.append(mk("Oq: " + Sim.STRATS[cfg.A.strategy].name, a, UI.viz.P.ice), mk("To'q sariq: " + Sim.STRATS[cfg.B.strategy].name, b, UI.viz.P.accent), mk('Ничья', d, UI.viz.P.dim));
      }
      let matrixRun = 0;
      function matrix() {
        const keys = SUMO, N = 60, run = ++matrixRun;
        const tbl = h('table', { class: 't matrix' }, h('tr', null, h('th', null, 'Oq \\ To\'q sariq'), keys.map(k => h('th', { class: 'c' }, Sim.STRATS[k].name))));
        matrixOut.innerHTML = ''; matrixOut.append(h('div', { class: 'tbl-wrap' }, tbl), h('p', { style: 'font-size:12px;color:var(--muted)' }, `Har katakda: oq g'alabasi / to'q sariq g'alabasi (${N} tadan jang, tezlik 6, "${{ face: 'yuzma-yuz', side: 'yonma-yon', back: 'orqama-orqa' }[cfg.start]}" start). Qolgani — ничья.`));
        /* minglab jang birdaniga hisoblansa, sahifa bir necha soniya qotib qolardi — jadval qatorma-qator to'ldiriladi */
        let ri = 0;
        (function row() {
          if (run !== matrixRun || !tbl.isConnected) return;
          const ka = keys[ri], tr = h('tr', null, h('th', null, Sim.STRATS[ka].name));
          for (const kb of keys) {
            let a = 0, b = 0;
            for (let i = 0; i < N; i++) {
              const r = Sim.runRound({ name: 'A', strategy: ka, speed: 6, attackDist: 50 }, { name: 'B', strategy: kb, speed: 6, attackDist: 50 }, 500 + i * 104729, cfg.start);
              if (r.winner === 0) a++; else if (r.winner === 1) b++;
            }
            const pct = Math.round(a / N * 100);
            tr.append(h('td', { class: 'c', style: `background:rgba(${pct > 50 ? '232,238,247' : '255,106,61'},${Math.abs(pct - 50) / (pct > 50 ? 190 : 120)})` }, `${pct}% / ${Math.round(b / N * 100)}%`));
          }
          tbl.append(tr);
          if (++ri < keys.length) setTimeout(row, 0);
        })();
      }
      below.append(
        card('200 ta jang (joriy sozlamalar)', UI.btn('Hisoblash', batch, 'primary'), statOut),
        card('Hamma juftliklar jadvali', UI.btn('Jadvalni hisoblash', matrix, 'primary'), matrixOut),
        card("O'ylab ko'ring", h('div', { class: 'q' }, "Qaysi strategiya hammaga qarshi yaxshi? \"Tosh-qaychi-qog'oz\" kabi aylanma ustunlik bormi?"),
          h('div', { class: 'q', style: 'margin-top:6px' }, "Начальное положениеni o'zgartiring. Natijalar qanday o'zgaradi? Nega?"),
          h('div', { class: 'note', style: 'margin-top:6px' }, "Bu soddalashtirilgan model: natijalar haqiqiy robotlarda farq qilishi mumkin. Lekin g'oyalar to'g'ri — ularni haqiqiy robotda sinab ko'ring!"))
      );
      below.lastChild.style.gridColumn = '';
      start();
      return () => { if (run) run.stop(); run = null; cv.dispose(); };
    },
  });

  /* ===================== 3. Распространённые ошибки ===================== */
  const MISTAKES = {
    edge: {
      title: "Ringdan o'zi chiqib ketadi",
      bad: ["// chiziq sensori: oq = kichik qiymat (~150), qora = katta (~900)", "void loop() {", "  int c = analogRead(CHIZIQ);", { bad: "  if (c > 800) {          // XATO: oq chiziq KICHIK qiymat beradi!" }, "    orqagaQayt();", "  }", "  oldingaYur(70);", "}"],
      good: ["void loop() {", "  int c = analogRead(CHIZIQ);", { good: "  if (c < 400) {          // oq chiziq → qiymat kichik" }, "    orqagaQayt();  buril();", "    return;", "  }", "  oldingaYur(70);", "}"],
      expl: "Sensor qiymati teskari tushunilgan: oq yuzadan yorug'lik ko'p qaytadi va ko'p IR sensor modullarida bu KICHIK son beradi. Shart hech qachon bajarilmaydi — robot chiziqni sezmaydi. Avval Serial Monitor orqali qora va oqda qanday qiymat chiqishini tekshiring!",
    },
    spin: {
      title: 'Cheksiz aylanadi',
      bad: ["// masofa() millimetrda qaytaradi (VL53L0X)", "void loop() {", "  int d = masofa();", { bad: "  if (d < 40) hujum();     // XATO: 40 mm = 4 sm!" }, "  else joyidaAylan();", "}"],
      good: ["void loop() {", "  int d = masofa();          // mm", { good: "  if (d < 400) hujum();      // 40 см" }, { good: "  else if (aylanishVaqti > 2000) oldingaBirOz();" }, "  else joyidaAylan();", "}"],
      expl: "O'lchov birligi xatosi: sensor millimetrda javob beradi, dasturchi esa santimetr deb o'ylagan. Raqib 30 sm uzoqlikda turibdi, lekin shart faqat 4 sm da bajariladi — robot abadiy aylanadi. Qo'shimcha himoya: uzoq aylanib hech narsa topmasa, biroz oldinga yurib qidirishni davom ettirish.",
    },
    wall: {
      title: 'Devorga hujum qiladi',
      bad: ["void loop() {", "  int d = masofa();      // см", { bad: "  if (d < 200) hujum();  // XATO: ring atigi 77 sm!" }, { bad: "  else if (chiziq()) orqagaQayt();  // chiziq — ikkinchi o'rinda" }, "  else qidir();", "}"],
      good: ["void loop() {", { good: "  if (chiziq()) { orqagaQayt(); return; }  // birinchi!" }, "  int d = masofa();", { good: "  if (d < 70) hujum();   // faqat ring ichidagilar" }, "  else qidir();", "}"],
      expl: "Ikki xato birga: (1) sensor masofasi chegaralanmagan — robot ring tashqarisidagi devorni или tomoshabinni raqib deb o'ylaydi; (2) hujum paytida chiziq sensori tekshirilmaydi, chunki u ikkinchi o'rinda. Natijada robot o'zi ringdan chiqib ketadi.",
    },
  };
  function brainFor(key, fixed) {
    const esc = (r, s, dt) => {
      const st = r.st;
      if (!(st.esc > 0) && (s.line1 || s.line2)) { st.esc = 0.42; st.escDir = s.line1 ? -1 : 1; }
      if (st.esc > 0) { st.esc -= dt; r.label = 'Линия! Назад'; return st.esc > 0.22 ? { f: -1, t: 0 } : { f: 0, t: st.escDir }; }
      return null;
    };
    if (key === 'edge') return (r, s, dt) => {
      if (fixed) { const e = esc(r, s, dt); if (e) return e; }
      if (s.seen) { r.label = 'Hujum'; return { f: 1, t: Sim.clamp(s.angle * 4, -1, 1) }; }
      r.label = fixed ? "Oldinga (chiziqni kuzatadi)" : 'Oldinga (chiziqni ko\'rmaydi)'; return { f: 0.7, t: 0.08 };
    };
    if (key === 'spin') return (r, s, dt) => {
      const st = r.st; const e = esc(r, s, dt); if (e) return e;
      const lim = fixed ? 40 : 4;
      if (s.seen && s.dist < lim) { st.spinT = 0; r.label = 'Атака!'; return { f: 1, t: Sim.clamp(s.angle * 4, -1, 1) }; }
      st.spinT = (st.spinT || 0) + dt;
      if (fixed && st.spinT > 2) { if (st.spinT > 2.5) st.spinT = 0; r.label = 'Oldinga bir oz'; return { f: 0.6, t: 0 }; }
      r.label = s.seen ? `Ko'rdi (${Math.round(s.dist)} см), lekin shart: < ${lim}` : 'Aylanmoqda...';
      return { f: 0, t: 0.7 };
    };
    return (r, s, dt) => {
      if (fixed) { const e = esc(r, s, dt); if (e) return e; }
      if (s.seen && (!fixed || s.dist < 70)) { r.label = `Hujum → ${s.what}`; return { f: 1, t: Sim.clamp(s.angle * 4, -1, 1) }; }
      if (!fixed) { const e = esc(r, s, dt); if (e) return e; }
      r.label = 'Поиск'; return { f: 0.1, t: 0.8 };
    };
  }
  function setupMistake(key, fixed) {
    const w = Sim.world({ seed: 3, trails: true, limit: 14 });
    const me = Sim.robot({ name: 'Робот', color: UI.viz.P.accent, attackDist: key === 'wall' ? 200 : 60, speed: 5 });
    me.brain = brainFor(key, fixed);
    const dummy = Sim.robot({ name: 'Соперник', color: UI.viz.P.iron, strategy: 'idle', dummy: true });
    w.robots = [me, dummy];
    if (key === 'edge') { me.x = -20; me.y = 10; me.a = -2.6; dummy.x = 15; dummy.y = 18; dummy.a = 2; }
    if (key === 'spin') { me.x = -12; me.y = 0; me.a = Math.PI; dummy.x = 22; dummy.y = 4; dummy.a = Math.PI; me.attackDist = 60; }
    if (key === 'wall') {
      me.x = 6; me.y = 0; me.a = 0.15; dummy.x = -20; dummy.y = -14; dummy.a = 0;
      w.obstacles = [{ type: 'seg', x1: 88, y1: -50, x2: 88, y2: 50, name: 'devor' }, { type: 'circle', x: -10, y: 66, r: 8, name: 'tomoshabin' }];
      w.viewR = 96;
    }
    return { w, me, dummy };
  }
  window.SumoMistakes = { setupMistake };
  Lessons.add({
    section: 'strategy', id: 'mistakes', title: 'Распространённые ошибки', short: "Выезд за границу, бесконечное вращение и атака стены",
    intro: "Uchta klassik xato. Har birida avval \"Ошибочный код\"ni ishga tushiring — robot qanday noto'g'ri ishlashini ko'ring. Keyin \"Исправленный код\"ga o'tib solishtiring.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: "Kulrang robot — harakatsiz raqib" });
      const cv = UI.canvas(viz);
      let key = 'edge', fixed = false, run = null;
      const codeBox = h('pre', { class: 'code' }), expl = h('p'), status = stat('Natija', 'wide');
      function code() {
        const m = MISTAKES[key], lines = fixed ? m.good : m.bad;
        codeBox.innerHTML = '';
        lines.forEach(l => {
          if (typeof l === 'string') codeBox.append(l.trim().startsWith('//') ? h('span', { class: 'cm' }, l) : l, '\n');
          else codeBox.append(h('span', { class: l.bad ? 'bad' : 'good' }, l.bad || l.good), '\n');
        });
        expl.textContent = m.expl;
      }
      function start() {
        if (run) run.stop();
        code();
        const { w, me, dummy } = setupMistake(key, fixed);
        status.set('Kuzatilmoqda...', UI.viz.P.muted);
        run = Sim.runner(cv, w, {
          opt: { cone: true, labels: true, trail: true, lineSensors: true },
          extra: {
            before(ctx, v) {
              const V = UI.viz, P = V.P;
              for (const ob of w.obstacles) {
                if (ob.type === 'seg') {
                  /* devor: shtrixlangan po'lat to'siq */
                  const x = v.cx + ob.x1 * v.sc, y = v.cy + ob.y1 * v.sc, hh = (ob.y2 - ob.y1) * v.sc;
                  ctx.fillStyle = P.panel2; ctx.fillRect(x, y, 10, hh); V.hatch(ctx, x, y, 10, hh, V.rgba(P.steel, 0.55), 6);
                  ctx.strokeStyle = P.steel; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + hh); ctx.stroke();
                  V.chip(ctx, 'Devor', x + 5, y - 14, { color: P.muted });
                } else {
                  /* tomoshabin: ring tashqarisidagi begona obyekt — punktir halqali doira */
                  const x = v.cx + ob.x * v.sc, y = v.cy + ob.y * v.sc, r = ob.r * v.sc;
                  ctx.fillStyle = P.panel2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = P.steel; ctx.lineWidth = 1.5; ctx.stroke();
                  ctx.fillStyle = P.steel; ctx.beginPath(); ctx.arc(x, y - r * 0.2, r * 0.3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, y + r * 0.75, r * 0.55, Math.PI, 0); ctx.fill();
                  ctx.strokeStyle = V.rgba(P.steel, 0.5); ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.stroke(); ctx.setLineDash([]);
                  V.chip(ctx, 'Tomoshabin', x, y + r + 18, { color: P.muted });
                }
              }
            },
          },
          onEnd(w) {
            if (me.out) status.set("✗ Робот o'zi ringdan chiqib ketdi!", UI.viz.P.bad);
            else if (dummy.out) status.set('✓ Raqib ringdan chiqarildi!', UI.viz.P.ok);
            else status.set(key === 'spin' && !fixed ? '✗ 14 soniya aylandi — hech narsa qilmadi' : 'Vaqt tugadi', key === 'spin' && !fixed ? UI.viz.P.bad : UI.viz.P.warn);
          },
        });
      }
      const fixSeg = seg({ options: [['bad', '✗ Ошибочный код'], ['good', '✓ To\'g\'ri kod']], value: 'bad', onChange: x => { fixed = x === 'good'; start(); } });
      side.append(
        card('Xato turi', seg({ options: [['edge', 'Chiqib ketish'], ['spin', 'Aylanish'], ['wall', 'Devor']], value: key, onChange: x => { key = x; start(); } }).el),
        card('Код', fixSeg.el, codeBox, h('div', { class: 'btns', style: 'margin-top:8px' }, UI.btn('↻ Qayta boshlash', start, 'primary'))),
        card('', h('div', { class: 'stats' }, status.el))
      );
      below.append(
        card('Tushuntirish', expl),
        card('Har doim tekshiring', h('ul', null,
          h('li', null, "Sensor qiymatlarini Serial Monitor'da ko'ring: qora, oq, raqib bor/нет holatlarda."),
          h('li', null, "O'lchov birligini (mm, см, µs) kod izohida yozib qo'ying."),
          h('li', null, "Датчик линии — eng yuqori ustuvorlik. Hujumdan ham muhimroq!"),
          h('li', null, "Sensor masofasini ring diametri bilan cheklang."))),
        card('Вопрос', h('div', { class: 'q' }, "Yana qanday xato bo'lishi mumkin? Masalan: start tugmasidan keyin 5 soniya kutmaslik, batareya zaryadi tugashi, g'ildirak changga botishi..."))
      );
      code(); start();
      return () => { if (run) run.stop(); cv.dispose(); };
    },
  });
})();

