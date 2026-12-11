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
        const A = Sim.robot({ name: 'Синий', color: '#5B8CFF', half: sz, strategy: 'charge', attackDist: R.D * 0.6 });
        const B = Sim.robot({ name: 'Оранжевый', color: '#FF7A45', half: sz, strategy: 'dodge', attackDist: R.D * 0.6, speed: 7 });
        if (cls === 'std') { A.mass = B.mass = 3; [A, B].forEach(r => { r.grip = 0.9 * r.mass * 981; r.motorF = r.grip; r.maxV *= 1.3; }); }
        w.robots = [A, B];
        A.x = -(R.gap / 2 + R.lineW + sz + 1); B.x = -A.x; A.y = B.y = 0; A.a = 0; B.a = Math.PI;
        anim = { t: 0, phase: 'count', msg: '' };
      }
      const stop = UI.loop((dt, time) => {
        const { ctx } = cv; ctx.clearRect(0, 0, cv.w, cv.h);
        const R = RINGS[cls];
        w.R = R.D / 2; w.border = R.border;
        const sc = Math.max(0.01, (Math.min(cv.w, cv.h) / 2 - 46) / w.R); const cx = cv.w / 2, cy = cv.h / 2 + 6; const v = { cx, cy, sc };
        if (anim) {
          anim.t += dt;
          if (anim.phase === 'count' && anim.t >= 5) { anim.phase = 'fight'; w.started = true; }
          if (anim.phase === 'fight') { let k = Math.ceil(dt / Sim.DT); while (k-- > 0 && !w.over) Sim.step(w); if (w.over) { anim.phase = 'end'; anim.t = 0; } }
          if (anim.phase === 'end' && anim.t > 3) anim = null;
        }
        const pulse = 0.5 + 0.5 * Math.sin(time * 5);
        Sim.drawRing(ctx, w, v);
        const hlc = `rgba(249,115,22,${0.35 + 0.5 * pulse})`;
        ctx.lineWidth = 3; ctx.strokeStyle = hlc;
        if (hl === 'ring') { ctx.beginPath(); ctx.arc(cx, cy, w.R * sc, 0, 7); ctx.stroke(); }
        if (hl === 'border') { ctx.lineWidth = Math.max(3, w.border * sc); ctx.beginPath(); ctx.arc(cx, cy, (w.R - w.border / 2) * sc, 0, 7); ctx.stroke(); }
        if (hl === 'lines') { for (const s of [-1, 1]) { const x = cx + s * (R.gap / 2) * sc; ctx.strokeRect(x - (s < 0 ? R.lineW * sc : 0) - 3, cy - R.lineL / 2 * sc - 3, R.lineW * sc + 6, R.lineL * sc + 6); } }
        // o'lcham chiziqlari
        ctx.font = '12px Segoe UI'; ctx.textAlign = 'center';
        const ay = cy + w.R * sc + 22;
        arrow(ctx, cx - w.R * sc, ay, cx + w.R * sc, ay, hl === 'ring' ? '#fb923c' : '#94a3b8', true);
        ctx.fillStyle = '#0b1220'; ctx.fillRect(cx - 40, ay - 9, 80, 18); ctx.fillStyle = '#e2e8f0'; ctx.fillText('Ø ' + R.D + ' см', cx, ay + 4);
        const ly = cy - R.lineL / 2 * sc - 14;
        arrow(ctx, cx - R.gap / 2 * sc, ly, cx + R.gap / 2 * sc, ly, hl === 'lines' ? '#fb923c' : '#94a3b8', true, 5);
        ctx.fillStyle = '#e2e8f0'; ctx.fillText(R.gap + ' см', cx, ly - 6);
        const bx = cx + Math.cos(-0.6) * w.R * sc, by = cy + Math.sin(-0.6) * w.R * sc;
        ctx.strokeStyle = hl === 'border' ? '#fb923c' : '#94a3b8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 40, by - 40); ctx.lineTo(bx + 110, by - 40); ctx.stroke();
        ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0'; ctx.fillText('белая граница ' + R.border + ' см', bx + 44, by - 46);
        if (hl === 'height') {
          const hx = 20, hy = cv.h - 60, hw = 160;
          ctx.fillStyle = '#0b0d12'; ctx.fillRect(hx, hy - R.hgt * 4, hw, R.hgt * 4); ctx.fillStyle = '#f1f5f9'; ctx.fillRect(hx + hw - 10, hy - R.hgt * 4, 10, R.hgt * 4);
          ctx.fillStyle = '#334155'; ctx.fillRect(0, hy, hx + hw + 60, 2);
          ctx.fillStyle = '#fb923c'; ctx.fillText('Вид сбоку: высота ' + R.hgt + ' см', hx, hy + 18);
        }
        if (anim || hl === 'robot') w.robots.forEach(r => Sim.drawРобот(ctx, r, v, { cone: false, labels: false }));
        if (hl === 'robot' && !anim) {
          const r = w.robots[0]; if (r) { ctx.strokeStyle = hlc; ctx.lineWidth = 2; ctx.strokeRect(cx + r.x * sc - r.half * sc - 4, cy - r.half * sc - 4, r.half * 2 * sc + 8, r.half * 2 * sc + 8); }
        }
        if (anim) {
          ctx.textAlign = 'center'; ctx.font = 'bold 26px Segoe UI';
          if (anim.phase === 'count') { ctx.fillStyle = '#facc15'; ctx.fillText('Старт! Ожидание: ' + Math.ceil(5 - anim.t) + ' s', cx, 34); }
          else if (anim.phase === 'fight') { ctx.fillStyle = '#4ade80'; ctx.fillText('Бой!', cx, 34); }
          else { ctx.fillStyle = '#fb923c'; ctx.fillText(w.winner ? `Юко! ${w.winner.name} получает 1 очко` : 'Ничья', cx, 34); }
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
    intro: "Доступны три стратегии: прямая атака, обход с ударом сбоку, выжидание и контратака. Выберите стратегию для синего и оранжевого роботов, запустите поединок, а затем проведите серию из сотен боёв и изучите статистику.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: 'Жёлтый конус показывает область обнаружения соперника' });
      const cv = UI.canvas(viz);
      const cfg = { A: { strategy: 'charge', speed: 6 }, B: { strategy: 'dodge', speed: 6 }, start: 'face', simSpeed: 1 };
      const score = { A: 0, B: 0, D: 0 };
      const sA = stat('Ko\'k g\'alabalari'), sB = stat("To'q sariq g'alabalari"), sD = stat('Ничья'), sRes = stat('Oxirgi natija', 'wide');
      let run = null, seed = 1;
      function cfgOf(k) { return { name: k === 'A' ? "Ko'k" : 'Оранжевый', color: k === 'A' ? '#5B8CFF' : '#FF7A45', strategy: cfg[k].strategy, speed: cfg[k].speed, attackDist: 50 }; }
      function start() {
        if (run) run.stop();
        const w = Sim.world({ seed: seed++, trails: true });
        const A = Sim.robot(cfgOf('A')), B = Sim.robot(cfgOf('B'));
        w.robots = [A, B]; Sim.place(w, A, B, cfg.start);
        run = Sim.runner(cv, w, {
          speed: cfg.simSpeed, onEnd(w) {
            if (w.winner === A) score.A++; else if (w.winner === B) score.B++; else score.D++;
            upd(); sRes.set(w.winner ? `${w.winner.name} победил (${w.t.toFixed(1)} s) — ${w.reason}` : w.reason, w.winner ? w.winner.color : '#94a3b8');
            if (auto.value) setTimeout(() => { if (run && run.w === w) start(); }, 1200);
          },
        });
        run.w = w;
      }
      function upd() { sA.set(score.A, '#60a5fa'); sB.set(score.B, '#f87171'); sD.set(score.D); }
      const opts = Object.entries(Sim.STRATS).map(([k, v]) => [k, v.name]);
      const descA = h('p', { style: 'font-size:12px;color:var(--muted);margin:2px 0 0' }), descB = h('p', { style: 'font-size:12px;color:var(--muted);margin:2px 0 0' });
      const setDesc = () => { descA.textContent = Sim.STRATS[cfg.A.strategy].desc; descB.textContent = Sim.STRATS[cfg.B.strategy].desc; };
      const auto = check({ label: 'Avtomatik keyingi raund', value: true });
      side.append(
        card("Ko'k robot", select({ value: cfg.A.strategy, options: opts, onChange: x => { cfg.A.strategy = x; setDesc(); } }).el, descA,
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
        statOut.append(mk("Ko'k: " + Sim.STRATS[cfg.A.strategy].name, a, '#3b82f6'), mk("To'q sariq: " + Sim.STRATS[cfg.B.strategy].name, b, '#ef4444'), mk('Ничья', d, '#64748b'));
      }
      function matrix() {
        const keys = Object.keys(Sim.STRATS); const N = 80;
        const tbl = h('table', { class: 't matrix' }, h('tr', null, h('th', null, 'Ko\'k \\ To\'q sariq'), keys.map(k => h('th', { class: 'c' }, Sim.STRATS[k].name))));
        for (const ka of keys) {
          const tr = h('tr', null, h('th', null, Sim.STRATS[ka].name));
          for (const kb of keys) {
            let a = 0, b = 0;
            for (let i = 0; i < N; i++) {
              const r = Sim.runRound({ name: 'A', strategy: ka, speed: 6, attackDist: 50 }, { name: 'B', strategy: kb, speed: 6, attackDist: 50 }, 500 + i * 104729, cfg.start);
              if (r.winner === 0) a++; else if (r.winner === 1) b++;
            }
            const pct = Math.round(a / N * 100);
            tr.append(h('td', { class: 'c', style: `background:rgba(${pct > 50 ? '59,130,246' : '239,68,68'},${Math.abs(pct - 50) / 120})` }, `${pct}% / ${Math.round(b / N * 100)}%`));
          }
          tbl.append(tr);
        }
        matrixOut.innerHTML = ''; matrixOut.append(h('div', { class: 'tbl-wrap' }, tbl), h('p', { style: 'font-size:12px;color:var(--muted)' }, `Har katakda: ko'k g'alabasi / to'q sariq g'alabasi (${N} tadan jang, tezlik 6, "${{ face: 'yuzma-yuz', side: 'yonma-yon', back: 'orqama-orqa' }[cfg.start]}" start). Qolgani — ничья.`));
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
    const me = Sim.robot({ name: 'Робот', color: '#FF7A45', attackDist: key === 'wall' ? 200 : 60, speed: 5 });
    me.brain = brainFor(key, fixed);
    const dummy = Sim.robot({ name: 'Соперник', color: '#64748b', strategy: 'idle', dummy: true });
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
        status.set('Kuzatilmoqda...', '#94a3b8');
        run = Sim.runner(cv, w, {
          opt: { cone: true, labels: true, trail: true, lineSensors: true },
          extra: {
            before(ctx, v) {
              for (const ob of w.obstacles) {
                if (ob.type === 'seg') { ctx.fillStyle = '#475569'; ctx.fillRect(v.cx + ob.x1 * v.sc, v.cy + ob.y1 * v.sc, 8, (ob.y2 - ob.y1) * v.sc); ctx.fillStyle = '#cbd5e1'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText('Devor', v.cx + ob.x1 * v.sc + 4, v.cy + ob.y1 * v.sc - 6); }
                else { ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.arc(v.cx + ob.x * v.sc, v.cy + ob.y * v.sc, ob.r * v.sc, 0, 7); ctx.fill(); ctx.fillStyle = '#e9d5ff'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText('Tomoshabin', v.cx + ob.x * v.sc, v.cy + (ob.y + ob.r) * v.sc + 14); }
              }
            },
          },
          onEnd(w) {
            if (me.out) status.set("✗ Робот o'zi ringdan chiqib ketdi!", '#f87171');
            else if (dummy.out) status.set('✓ Raqib ringdan chiqarildi!', '#4ade80');
            else status.set(key === 'spin' && !fixed ? '✗ 14 soniya aylandi — hech narsa qilmadi' : 'Vaqt tugadi', key === 'spin' && !fixed ? '#f87171' : '#facc15');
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

