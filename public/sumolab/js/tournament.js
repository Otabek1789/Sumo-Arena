/* js/tournament.js */
/* 3-bo'lim: sinf turniri (olimpiya tizimi, 2 g'alabagacha). Ishtirokchilar: garajda yig'ilgan robotlar
   (o'quvchi yuborgan SUMO1:… kodi orqali) yoki oddiy sozlamali robotlar. */
(() => {
  const { h, slider, select, check, card, stat, layout } = UI;
  const KEY = 'sumo-turnir-v1';
  const MAX = 32;
  /* Ishtirokchi ranglari: sayt palitrasidagi iliq va neytral tuslar (to'q sariq, oq, po'lat, qum) */
  const COLORS = ['#FF6A3D', '#E8EEF7', '#F5B942', '#9AA8BD', '#FF9B6B', '#C7B48E', '#6F7D93', '#FFD08A', '#D9482B', '#B8C4D6', '#A8672F', '#F0E6D2', '#7A8597', '#FFB199', '#5E6B80', '#E0A040'];
  const SAMPLE = [
    ['Орёл', 8, 45, 'charge', true], ['Сталь', 3, 35, 'counter', true], ['Молния', 10, 60, 'charge', false], ['Tulpor', 6, 50, 'dodge', true],
    ['Lochin', 7, 40, 'dodge', true], ['Qoya', 2, 30, 'counter', true], ['Bo\'ron', 9, 55, 'dodge', false], ['Sher', 5, 50, 'charge', true],
  ];

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } }
  /* Saqlangan turnirni tozalaydi: kodi o'qilmaydigan yoki sozlamasi yetishmaydigan ishtirokchi olib tashlanadi.
     Ro'yxat o'zgarsa, jadval ham bekor qilinadi (u ishtirokchilar tartib raqamiga bog'langan). */
  function clean(T) {
    if (!T || typeof T !== 'object' || !Array.isArray(T.players)) return null;
    const ok = (p) => p && typeof p.name === 'string' && p.name && (p.code ? !!specOf(p) : (typeof p.strat === 'string' && Object.prototype.hasOwnProperty.call(Sim.STRATS, p.strat) && isFinite(p.speed) && isFinite(p.dist)));
    const good = T.players.filter(ok);
    const n = good.length;
    /* jadval shakli ham tekshiriladi: har raundda oldingisining yarmicha jang, har jangda natijalar ro'yxati va tasodif urug'i bo'lishi kerak */
    const roundsOk = Array.isArray(T.rounds) && T.rounds.length && T.rounds.every((R, r) => Array.isArray(R) && R.length === 2 ** (T.rounds.length - 1 - r) && R.every(m => m && Array.isArray(m.log) && isFinite(m.seed) && [m.a, m.b, m.winner].every(i => i == null || (Number.isInteger(i) && i >= 0 && i < n))));
    if (good.length !== T.players.length || (T.rounds && !roundsOk)) { T.players = good; T.rounds = null; save(T); }
    if (!isFinite(T.seed)) T.seed = Date.now() % 100000;
    return T;
  }

  function makeBracket(players, seed) {
    const rnd = Sim.rng(seed);
    const order = players.map((p, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    let size = 2; while (size < order.length) size *= 2;
    const slots = [];
    // bo'sh joylar (bye) juft bo'lmasligi uchun tarqatiladi
    const byes = size - order.length; let oi = 0;
    for (let m = 0; m < size / 2; m++) { slots.push(order[oi++] ?? null); slots.push(m < byes ? null : (order[oi++] ?? null)); }
    const rounds = [];
    let cur = [];
    for (let i = 0; i < slots.length; i += 2) cur.push({ a: slots[i], b: slots[i + 1], sa: 0, sb: 0, winner: null, seed: Math.floor(rnd() * 1e9), log: [] });
    rounds.push(cur);
    while (cur.length > 1) { const nx = []; for (let i = 0; i < cur.length; i += 2) nx.push({ a: undefined, b: undefined, sa: 0, sb: 0, winner: null, seed: Math.floor(rnd() * 1e9), log: [] }); rounds.push(nx); cur = nx; }
    return rounds;
  }

  function propagate(T) {
    const R = T.rounds;
    for (let r = 0; r < R.length; r++) for (let i = 0; i < R[r].length; i++) {
      const m = R[r][i];
      if (m.winner == null) {
        if (r === 0 && m.a != null && m.b == null) m.winner = m.a, m.bye = true;
        else if (r === 0 && m.b != null && m.a == null) m.winner = m.b, m.bye = true;
      }
      if (m.winner != null && r + 1 < R.length) {
        const nx = R[r + 1][Math.floor(i / 2)];
        if (i % 2 === 0) nx.a = m.winner; else nx.b = m.winner;
      }
    }
  }

  const cfgOf = (p, col) => ({ name: p.name, color: p.color, speed: p.speed, attackDist: p.dist, strategy: p.strat, wedge: p.wedge });
  const STARTS = ['face', 'side', 'face', 'back', 'face'];

  /* --- Garaj robotlari: ishtirokchi robot kodi (SUMO1:…) bilan saqlanadi --- */
  const specCache = new Map();
  function specOf(p) {
    if (!p || !p.code || !window.Garage) return null;
    if (!specCache.has(p.code)) { let sp = null; try { sp = Garage.importCode(p.code); } catch (e) { sp = null; } specCache.set(p.code, sp); }
    return specCache.get(p.code);
  }
  /* Simulyatsiya uchun robot: garaj roboti bo'lsa — haqiqiy massa, motor, sensor va strategiyasi bilan */
  function mk(p) { const sp = specOf(p); return sp ? Garage.simConfig(sp, { name: p.name, color: p.color }) : Sim.robot(cfgOf(p)); }
  function runRoundP(A, B, seed, start) {
    const w = Sim.world({ seed, limit: 25 }); const a = mk(A), b = mk(B);
    w.robots = [a, b]; Sim.place(w, a, b, start);
    let n = 0; while (!w.over && n++ < 25 * 130) Sim.step(w);
    return { winner: w.winner === a ? 0 : w.winner === b ? 1 : -1 };
  }
  /* Matndan kodlarni ajratadi. Har qatorda bitta kod; kod oldidagi matn — o'quvchi ismi ("Ali: SUMO1:…") */
  /* Matndan robot kodlarini o'qiydi. Qo'llab-quvvatlanadi:
       "Ali: SUMO1:…"            — ism kod oldida, shu qatorda;
       "Ali" / "SUMO1:…"         — ism alohida qatorda, kod keyingisida;
       kod bir necha qatorga bo'lingan (pochta yoki messenjer uzun qatorni bo'lib yuborgan).
     Natija: [{ owner, spec | null }] — spec null bo'lsa, kod o'qilmadi. */
  function readCodes(text) {
    const B64 = /^[A-Za-z0-9+/=]+$/, trimName = (x) => x.replace(/[\s:—–\-.,;|]+$/, '').trim();
    const tok = [];
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.trim(); if (!line) { tok.push({ t: 'gap' }); continue; }
      const i = line.indexOf('SUMO1:');
      if (i < 0) { tok.push({ t: B64.test(line) ? 'b64' : 'text', v: line }); continue; }
      const before = trimName(line.slice(0, i));
      line.slice(i).split(/(?=SUMO1:)/).forEach((part, k) => { const m = /^SUMO1:[A-Za-z0-9+/=]*/.exec(part.replace(/\s+/g, '')); if (m) tok.push({ t: 'code', v: m[0], owner: k === 0 ? before : '' }); });
    }
    const out = []; let nameHint = '';
    for (let i = 0; i < tok.length; i++) {
      const k = tok[i];
      if (k.t === 'gap') continue;
      if (k.t !== 'code') { nameHint = k.v.length <= 24 ? trimName(k.v) : ''; continue; }
      /* koddan keyingi "davom" qatorlari: eng ko'p qator bilan boshlab, o'qiladigan variantni tanlaymiz */
      const tail = []; let j = i + 1; while (j < tok.length && tok[j].t === 'b64') tail.push(tok[j++].v);
      let spec = null, used = 0;
      for (let n = tail.length; n >= 0 && !spec; n--) { try { spec = Garage.importCode(k.v + tail.slice(0, n).join('')); used = n; } catch (e) { spec = null; } }
      out.push({ owner: (k.owner || nameHint).slice(0, 16), spec });
      nameHint = '';
      const rest = tail.slice(spec ? used : tail.length);          /* ishlatilmagan qator — keyingi kod egasining ismi bo'lishi mumkin */
      if (rest.length && rest[rest.length - 1].length <= 24) nameHint = rest[rest.length - 1];
      i = j - 1;
    }
    return out;
  }
  /* Robotning "imzosi": ichki raqam va sanalarsiz mazmuni. Har import yangi id beradi, shuning uchun kodlarni emas, shuni solishtiramiz */
  function sig(sp) { if (!sp) return ''; const o = JSON.parse(JSON.stringify(sp)); for (const k of ['id', 'created', 'updated', 'history', 'bot']) delete o[k]; return JSON.stringify(o); }
  /* Sumo turniri qoidasi bo'yicha robotdagi muammo (bo'lmasa — bo'sh satr) */
  function sumoIssue(sp, a) {
    if (sp.slots && sp.slots.weapon) return 'qurol sumoda taqiqlangan';
    if (a.mass > 500) return `massa ${a.mass} g > 500 g`;
    if (!a.legal) return 'qoidaga mos emas';
    if (!a.stats.canMove) return 'harakatlana olmaydi';
    return '';
  }
  /* Robot nomlari (shablon nomlari ham) tanlangan tilda ko'rsatiladi */
  const tn = (x) => (window.SumoI18n ? SumoI18n.tr(x) : x);

  /* Bitta uchrashuv: 2 ta g'alabagacha, ko'pi bilan 5 raund */
  function playMatchFast(T, m) {
    const A = T.players[m.a], B = T.players[m.b];
    m.sa = 0; m.sb = 0; m.log = [];
    for (let k = 0; k < 5 && m.sa < 2 && m.sb < 2; k++) {
      const r = runRoundP(A, B, m.seed + k * 31, STARTS[k]);
      m.log.push(r.winner);
      if (r.winner === 0) m.sa++; else if (r.winner === 1) m.sb++;
    }
    finish(T, m);
  }
  function finish(T, m) {
    if (m.sa === m.sb) { // qur'a
      const coin = Sim.rng(m.seed)() < 0.5; if (coin) m.sa++; else m.sb++; m.coin = true;
    }
    m.winner = m.sa > m.sb ? m.a : m.b;
    propagate(T);
  }

  Lessons.add({
    section: 'strategy', id: 'tournament', title: 'Sinf turniri', short: "Sinf uchun: o'quvchilar yig'gan robotlar jangi",
    intro: "O'quvchilar yig'gan robotlar olimpiya tizimida kurashadi: har bir uchrashuv ikki g'alabagacha, ko'pi bilan besh raund davom etadi. Robotlarni kod orqali, shu kompyuter garajidan yoki oddiy sozlama bilan qo'shish mumkin. Natijalar shu brauzerda saqlanadi.",
    mount(body) {
      const { viz, side, below } = layout(body, { short: true, hint: 'Jang shu yerda ko\'rsatiladi' });
      const cv = UI.canvas(viz);
      let T = clean(load()) || { players: [], rounds: null, seed: Date.now() % 100000 };
      let live = null;
      const bracketEl = h('div');
      const plist = h('div', { class: 'plist' });
      const liveInfo = stat('Joriy jang', 'wide');

      // --- ishtirokchi qo'shish formasi
      const f = { name: '', speed: 6, dist: 45, strat: 'charge', wedge: true };
      const nameIn = h('input', { type: 'text', placeholder: "Название робота (masalan, Орёл)", maxlength: 18 });
      const sp = slider({ label: 'Скорость (yuqori — kuch kamroq)', min: 1, max: 10, value: f.speed, onInput: x => f.speed = x });
      const ds = slider({ label: 'Дистанция атаки', min: 10, max: 70, step: 5, value: f.dist, unit: 'sm', onInput: x => f.dist = x });
      const st = select({ label: 'Strategiya', value: f.strat, options: Object.entries(Sim.STRATS).map(([k, v]) => [k, v.name]), onChange: x => f.strat = x });
      const wd = check({ label: 'Pona (wedge) bor', value: true, onChange: x => f.wedge = x });
      function addPlayer(p) {
        if (T.rounds) return alert("Turnir boshlangan. Yangi ishtirokchi qo'shish uchun avval \"Qayta boshlash\" ni bosing.");
        if (T.players.length >= MAX) return alert(`Joy qolmadi: ko'pi bilan ${MAX} ishtirokchi.`);
        T.players.push(Object.assign({ color: COLORS[T.players.length % COLORS.length] }, p)); save(T); render();
      }
      const addBtn = UI.btn('+ Qo\'shish', () => {
        const name = nameIn.value.trim() || 'Робот ' + (T.players.length + 1);
        addPlayer({ name, speed: f.speed, dist: f.dist, strat: f.strat, wedge: f.wedge }); nameIn.value = ''; nameIn.focus();
      }, 'primary');
      nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') addBtn.click(); });

      const startBtn = UI.btn('🏁 Turnirni boshlash', () => {
        if (T.players.length < 2) return alert('Kamida 2 ishtirokchi требуется.');
        T.seed = (T.seed * 7 + 13) % 1000003; T.rounds = makeBracket(T.players, T.seed); propagate(T); save(T); render();
      }, 'primary');
      const resetBtn = UI.btn('↺ Qayta boshlash', () => { stopLive(); T.rounds = null; save(T); render(); drawIdle(); });
      const clearBtn = UI.btn('Hammasini o\'chirish', () => { if (!confirm("Barcha ishtirokchilar o'chirilsinmi?")) return; stopLive(); T = { players: [], rounds: null, seed: Date.now() % 100000 }; save(T); render(); drawIdle(); });
      const sampleBtn = UI.btn('Namuna: 8 robot', () => { if (T.rounds) return; SAMPLE.forEach(([name, speed, dist, strat, wedge]) => { if (T.players.length < MAX) T.players.push({ name, speed, dist, strat, wedge, color: COLORS[T.players.length % COLORS.length] }); }); save(T); render(); });
      const allBtn = UI.btn('⚡ Hammasini tez o\'ynash', () => {
        if (!T.rounds) return;
        stopLive();
        for (const R of T.rounds) for (const m of R) if (m.winner == null && m.a != null && m.b != null) playMatchFast(T, m);
        // keyingi bosqichlar ham to'lishi uchun takrorlash
        for (let k = 0; k < 5; k++) for (const R of T.rounds) for (const m of R) if (m.winner == null && m.a != null && m.b != null) playMatchFast(T, m);
        save(T); render();
      });

      /* --- 1) Robot kodi orqali: o'quvchilar yuborgan kodlar --- */
      let onlyLegal = true;
      const uniq = (name) => { let n = name, k = 2; while (T.players.some(p => p.name === n)) n = name + ' ' + (k++); return n; };
      const codeIn = h('textarea', { rows: 4, placeholder: "SUMO1:… kodlarini shu yerga joylang. Har bir kod alohida qatorda; oldiga ism yozish mumkin: Ali: SUMO1:…" });
      const ownerIn = h('input', { type: 'text', placeholder: "O'quvchi ismi (ixtiyoriy)", maxlength: 16 });
      const codeMsg = h('p', { style: 'margin:8px 0 0;font-size:13px;color:var(--muted)' });
      function addSpec(sp, owner, rejected) {
        /* avval kod orqali o'tkaziladi: turnirda aynan shu (tekshirilgan) ko'rinishdagi robot jang qiladi va takrorlar to'g'ri taniladi */
        try { sp = Garage.importCode(Garage.exportCode(sp)); } catch (e) { rejected.push(String(sp && sp.name || 'robot') + ' (kod buzilgan)'); return false; }
        const a = Garage.analyze(sp, Garage.sizeOf(sp)), base = (owner ? owner + ' · ' + sp.name : sp.name).slice(0, 30), code = Garage.exportCode(sp);
        const issue = sumoIssue(sp, a);
        if (onlyLegal && issue) { rejected.push(`${base} (${issue})`); return false; }
        /* aynan shu robot shu nom bilan allaqachon bor — ro'yxat ikkinchi marta joylangan */
        const mine = sig(sp); if (T.players.some(p => p.code && (p.name === base || p.name.replace(/ \d+$/, '') === base) && sig(specOf(p)) === mine)) { rejected.push(`${base} (allaqachon qo'shilgan)`); return false; }
        if (T.players.length >= MAX) { rejected.push(`Joy qolmadi: ko'pi bilan ${MAX} ishtirokchi.`); return false; }
        T.players.push({ name: uniq(base), color: sp.color, code }); return true;
      }
      function addCodes(text, owner) {
        if (T.rounds) return alert("Turnir boshlangan. Yangi ishtirokchi qo'shish uchun avval \"Qayta boshlash\" ni bosing.");
        const list = readCodes(text); codeMsg.innerHTML = '';
        if (!list.length) { codeMsg.append("Kod topilmadi. Kod SUMO1: bilan boshlanishi kerak."); return; }
        let ok = 0; const rejected = [];
        list.forEach((it, i) => {
          if (!it.spec) { rejected.push(`${it.owner || '#' + (i + 1)} (kod buzilgan)`); return; }
          if (addSpec(it.spec, it.owner || (list.length === 1 ? owner : ''), rejected)) ok++;
        });
        save(T); render();
        codeMsg.append(h('span', null, `Qo'shildi: ${ok} ta robot.`));
        if (rejected.length) { const box = h('span', { style: 'color:var(--no-t)' }, h('span', null, 'Qabul qilinmadi:'), ' '); [...new Set(rejected)].forEach((x, k) => box.append(k ? ', ' : '', h('span', null, x))); codeMsg.append(h('br'), box); }
        if (ok) { codeIn.value = ''; ownerIn.value = ''; }
      }
      const paneCode = h('div', { style: 'margin-top:12px' },
        h('div', { class: 'ctl' }, ownerIn), codeIn,
        check({ label: 'Faqat qoidaga mos robotlar', value: true, onChange: x => { onlyLegal = x; } }).el,
        h('div', { class: 'btns' }, UI.btn("+ Kodlarni qo'shish", () => addCodes(codeIn.value, ownerIn.value.trim()), 'primary')), codeMsg);

      /* --- 2) Shu kompyuter garajidan --- */
      const paneGarage = h('div', { style: 'margin-top:12px', hidden: true });
      function renderGarage() {
        paneGarage.innerHTML = '';
        const mine = window.Garage ? Garage.list() : [];
        if (!mine.length) { paneGarage.append(h('p', { style: 'margin:0;color:var(--muted);font-size:13.5px' }, "Garajda saqlangan robot yo'q. Avval «Robot yig'ish» bo'limida robot yig'ib saqlang.")); return; }
        const addOne = (sp) => { if (T.rounds) return alert("Turnir boshlangan. Yangi ishtirokchi qo'shish uchun avval \"Qayta boshlash\" ni bosing."); const rj = []; addSpec(sp, '', rj); save(T); render(); if (rj.length) alert('Qabul qilinmadi: ' + rj.join(', ')); };
        const rows = h('div', { class: 'plist' });
        mine.forEach(sp => rows.append(h('div', { class: 'prow' }, h('span', { class: 'dot', style: `background:${sp.color}` }), h('span', { class: 'nm' }, sp.name), UI.btn("Qo'shish", () => addOne(sp), 'sm'))));
        paneGarage.append(rows, h('div', { class: 'btns', style: 'margin-top:10px' }, UI.btn("Hammasini qo'shish", () => { if (T.rounds) return; const rj = []; mine.forEach(sp => addSpec(sp, '', rj)); save(T); render(); if (rj.length) alert('Qabul qilinmadi: ' + [...new Set(rj)].join(', ')); }, 'primary')));
      }

      /* --- 3) Oddiy sozlama (garajsiz, tez sinov uchun) --- */
      const paneSimple = h('div', { style: 'margin-top:12px', hidden: true },
        h('div', { class: 'ctl' }, h('label', null, h('span', null, 'Nomi')), nameIn), sp.el, ds.el, st.el, wd.el,
        h('div', { class: 'btns' }, addBtn, sampleBtn));
      const modeSeg = UI.seg({ options: [['code', 'Robot kodi'], ['garage', 'Garajdan'], ['simple', 'Oddiy sozlama']], value: 'code', onChange: (v) => { paneCode.hidden = v !== 'code'; paneGarage.hidden = v !== 'garage'; paneSimple.hidden = v !== 'simple'; if (v === 'garage') renderGarage(); } });

      side.append(
        card("Ishtirokchi qo'shish", modeSeg.el, paneCode, paneGarage, paneSimple),
        card('Ishtirokchilar', plist),
        card('Turnir', h('div', { class: 'btns' }, startBtn, allBtn, resetBtn, clearBtn), h('div', { class: 'stats', style: 'margin-top:8px' }, liveInfo.el))
      );
      const bracketCard = card('Turnir jadvali', bracketEl);
      bracketCard.style.gridColumn = '1 / -1';
      below.append(bracketCard,
        card('Sozlamalar nimani anglatadi?', h('ul', null,
          h('li', null, h('b', null, 'Скорость: '), "tez robot ko'proq maydonni egallaydi, lekin reduktor kichik — itarish kuchi kamroq (8 dan yuqorida kuch sezilarli kamayadi). Juda sekin robot esa zarba kuchini (inersiya) нетotadi."),
          h('li', null, h('b', null, 'Дистанция атаки: '), "sensor qaysi masofadan raqibni \"ko'radi\". Juda katta — ring tashqarisidagini ko'rishi mumkin; juda kichik — raqibni topa olmaydi."),
          h('li', null, h('b', null, 'Pona: '), "raqibga old tomondan tegsa, uning tutishini kamaytiradi.")),
        ),
        card('Sinfda o\'tkazish', h('ul', null,
          h('li', null, "O'quvchi «Robot yig'ish» bo'limida robot yig'adi, saqlaydi va «Kodni nusxalash» tugmasini bosadi."),
          h('li', null, "Kodni o'qituvchiga yuboradi: Telegram, pochta yoki fleshka orqali."),
          h('li', null, "O'qituvchi kodlarni «Robot kodi» oynasiga joylaydi — har biri alohida qatorda, oldiga ism yozish mumkin."),
          h('li', null, "Turnirni boshlang va janglarni katta ekranda birga tomosha qiling."),
          h('li', null, "Har jangdan keyin: nega bu robot победил? Qaysi parametr hal qildi?")))
      );

      function render() {
        plist.innerHTML = '';
        if (!T.players.length) plist.append(h('div', { style: 'color:var(--muted);font-size:13px' }, "Hali ishtirokchi нет. Nom kiriting или \"Namuna\" tugmasini bosing."));
        T.players.forEach((p, i) => {
          const del = h('button', { title: "Удалить", onclick: () => { if (T.rounds) return alert('Turnir davomida o\'chirib bo\'lmaydi.'); T.players.splice(i, 1); save(T); render(); } }, '×');
          const gs = specOf(p); let meta, pic = null;
          if (gs) {
            const a = Garage.analyze(gs, Garage.sizeOf(gs));
            meta = h('span', { class: 'meta' }, `${a.mass} g · ≈ ${a.stats.push} gk · ${a.stats.maxV} sm/s`);
            const issue = sumoIssue(gs, a); if (issue) meta.append(' · ', h('span', { style: 'color:var(--no-t)' }, issue));
            if (!(window.SumoPerf && SumoPerf.low)) {
              pic = h('img', { alt: '', width: 40, height: 30 });
              /* rasm navbat bilan chiziladi; sahifadan chiqib ketilsa, navbatdagi ishlar bekor bo'ladi */
              Garage.thumbInto(pic, gs, null, 160);
            }
          } else meta = h('span', { class: 'meta' }, `tezlik ${p.speed} · ${p.dist} sm · ${Sim.STRATS[p.strat].name}${p.wedge ? ' · pona' : ''}`);
          plist.append(h('div', { class: 'prow' }, h('span', { class: 'dot', style: `background:${p.color}` }), pic, h('span', { class: 'nm' }, p.name), meta, T.rounds ? null : del));
        });
        startBtn.disabled = !!T.rounds; allBtn.disabled = !T.rounds;
        bracketEl.innerHTML = '';
        if (!T.rounds) { bracketEl.append(h('p', { style: 'color:var(--muted)' }, "Ishtirokchilarni qo'shing va \"Turnirni boshlash\" ni bosing.")); return; }
        const last = T.rounds[T.rounds.length - 1][0];
        if (last.winner != null) {
          const P = T.players, champ = P[last.winner], second = P[last.winner === last.a ? last.b : last.a];
          const semi = T.rounds.length > 1 ? T.rounds[T.rounds.length - 2].filter(m => m.winner != null && m.a != null && m.b != null).map(m => P[m.winner === m.a ? m.b : m.a]) : [];
          const podium = h('div', { class: 'podium' },
            h('div', { class: 'champ' }, '🏆 Chempion: ', h('span', { style: `color:${champ.color}` }, champ.name)),
            second ? h('div', { class: 'place' }, h('b', null, "2-o'rin"), h('span', null, second.name)) : null,
            semi.length ? h('div', { class: 'place' }, h('b', null, "3–4-o'rin"), h('span', null, semi.map(x => x.name).join(', '))) : null,
            h('div', { class: 'btns' }, UI.btn('Natijani nusxalash', () => {
              const t = (x) => (window.SumoI18n ? SumoI18n.tr(x) : x);
              const lines = ['SumoArena — ' + t('Sinf turniri'), t('Chempion') + ': ' + t(champ.name)];
              if (second) lines.push(t("2-o'rin") + ': ' + t(second.name));
              if (semi.length) lines.push(t("3–4-o'rin") + ': ' + semi.map(x => t(x.name)).join(', '));
              const text = lines.join('\n'); const done = () => window.Garage && Garage.toast('Natija nusxalandi');
              try { navigator.clipboard.writeText(text).then(done, () => prompt('', text)); } catch (e) { prompt('', text); }
            }, 'sm')));
          bracketEl.append(podium);
        }
        const names = (n, i) => i === n - 1 ? 'Final' : i === n - 2 ? 'Yarim final' : i === n - 3 ? 'Chorak final' : `${i + 1}-bosqich`;
        const br = h('div', { class: 'bracket' });
        T.rounds.forEach((R, ri) => {
          const col = h('div', { class: 'round' }, h('h4', null, names(T.rounds.length, ri)));
          R.forEach(m => {
            const row = (idx, sc) => {
              if (idx === undefined) return h('div', { class: 'p empty' }, h('span', { class: 'nm' }, 'kutilmoqda...'));
              if (idx === null) return h('div', { class: 'p empty' }, h('span', { class: 'nm' }, "— (bo'sh)"));
              const p = T.players[idx];
              const cls = m.winner == null ? '' : m.winner === idx ? 'win' : 'lose';
              return h('div', { class: 'p ' + cls }, h('span', { class: 'dot', style: `background:${p.color}` }), h('span', { class: 'nm' }, p.name), m.bye ? null : h('span', { class: 'sc' }, m.winner == null && !m.log.length ? '' : sc));
            };
            const el = h('div', { class: 'match' + (live && live.m === m ? ' live' : '') }, row(m.a, m.sa), row(m.b, m.sb));
            if (m.winner == null && m.a != null && m.b != null) {
              el.append(h('div', { class: 'acts' },
                UI.btn('▶ Ko\'rish', () => watch(m), 'sm primary'),
                UI.btn('⚡ Быстро', () => { if (live && live.m === m) stopLive(); playMatchFast(T, m); save(T); render(); }, 'sm')));
            } else if (m.coin) el.append(h('div', { class: 'acts', style: 'font-size:11px;color:var(--muted)' }, "Teng hisob — qur'a bilan aniqlandi"));
            col.append(el);
          });
          br.append(col);
        });
        bracketEl.append(br);
      }

      function drawIdle() {
        const { ctx } = cv; ctx.clearRect(0, 0, cv.w, cv.h);
        const w = Sim.world({}); Sim.drawRing(ctx, w, Sim.view(cv, w));
        UI.viz.chip(ctx, 'Jadvaldan "▶ Ko\'rish" ni bosing', cv.w / 2, cv.h / 2 + 34, { size: 13, color: UI.viz.P.muted, pad: 12 });
        liveInfo.set('—');
      }
      cv.onResize = () => { if (!live) drawIdle(); };

      function stopLive() { if (!live) return; live.run.stop(); const m = live.m; if (m && m.winner == null) { m.sa = 0; m.sb = 0; m.log = []; } live = null; }
      function watch(m) {
        stopLive();
        m.sa = 0; m.sb = 0; m.log = [];
        live = { m, k: 0 };
        render();
        playRound();
      }
      function playRound() {
        const m = live.m, A = T.players[m.a], B = T.players[m.b], k = live.k;
        const w = Sim.world({ seed: m.seed + k * 31, trails: true });
        const ra = mk(A), rb = mk(B);
        if (ra.color === rb.color) rb.color = ra.color.toLowerCase() === '#e8eef7' ? '#FF6A3D' : '#E8EEF7'; /* ekranda farqlash uchun */
        w.robots = [ra, rb]; Sim.place(w, ra, rb, STARTS[k]);
        liveInfo.set(`${tn(A.name)} ${m.sa} : ${m.sb} ${tn(B.name)} — ${k + 1}-raund`);
        live.run = Sim.runner(cv, w, {
          speed: 1.5,
          extra: { after(ctx) { const V = UI.viz; ctx.save();
            /* hisob tablosi: ikki ism, o'rtada mono hisob, ostida g'alaba belgilari */
            ctx.font = V.mono(16, 600); const sc = `${m.sa} : ${m.sb}`, sw = ctx.measureText(sc).width, x = cv.w - 14;
            ctx.font = V.sans(12, 600); const nb = tn(B.name), na = tn(A.name), wb = ctx.measureText(nb).width;
            ctx.textAlign = 'right'; ctx.fillStyle = V.P.text; ctx.fillText(nb, x, 21); ctx.fillStyle = rb.color; ctx.fillRect(x - wb - 12, 13, 7, 7);
            ctx.font = V.mono(16, 600); ctx.fillStyle = V.P.accent2; ctx.fillText(sc, x - wb - 22, 22);
            ctx.font = V.sans(12, 600); ctx.fillStyle = V.P.text; ctx.fillText(na, x - wb - 32 - sw, 21); ctx.fillStyle = ra.color; ctx.fillRect(x - wb - 44 - sw - ctx.measureText(na).width, 13, 7, 7);
            ctx.restore(); } },
          onEnd(w) {
            const r = w.winner === ra ? 0 : w.winner === rb ? 1 : -1;
            m.log.push(r); if (r === 0) m.sa++; else if (r === 1) m.sb++;
            liveInfo.set(`${tn(A.name)} ${m.sa} : ${m.sb} ${tn(B.name)} — ${w.winner ? tn(w.winner.name + ' raundni победил') : tn('ничья')}`);
            render();
            const me = live; /* shu jang qayta ishga tushirilsa, eski taymer yangisiga aralashmasin */
            setTimeout(() => {
              if (!live || live !== me) return;
              live.run.stop();
              if (m.sa < 2 && m.sb < 2 && live.k < 4) { live.k++; playRound(); }
              else { finish(T, m); save(T); liveInfo.set(tn(`G'olib: ${tn(T.players[m.winner].name)} (${m.sa}:${m.sb})`) + (m.coin ? ' — ' + tn("qur'a") : ''), T.players[m.winner].color); live = null; render(); }
            }, 1300);
          },
        });
      }

      render(); setTimeout(drawIdle, 50);
      return () => { stopLive(); save(T); cv.dispose(); };
    },
  });
})();

