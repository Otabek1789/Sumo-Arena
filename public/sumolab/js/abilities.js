/* js/abilities.js */
/* Специальные способности (только в режиме «Аркада»). Робот активирует их автоматически при выполнении выбранного условия. */
window.Abilities = (function () {
  const KEY = 'sumolab-yutuqlar-v1';
  const TRIGGERS = {
    start: 'В начале матча',
    see: "При обнаружении соперника",
    near: 'Когда соперник приближается на расстояние менее 15 см',
    push: 'Когда робот упирается в соперника дольше 0,4 с',
    edge: 'Когда робот достигает края ринга',
  };
  const has = (spec, ids) => ids.some(id => Object.values(spec.slots).some(v => v && v.split(':')[0] === id) || spec.extras.includes(id));

  /* fire(r, w, opp) — ishga tushganda bir marta; fx(r, a) — faol bo'lgan har bir qadamda */
  const LIST = [
    { id: 'turbo', name: 'Turbo', dur: 1.5, uses: 1, trig: ['near', 'see', 'push', 'start'], def: 'near', color: 0xFF9F1C,
      desc: 'На 1,5 секунды увеличивает скорость и силу толчка в 1,4 раза.', science: "Аккумулятор LiPo способен кратковременно отдавать повышенный ток.",
      need: s => has(s, ['lipo', 'lipo3']) ? null : 'Требуется LiPo-аккумулятор (2S или 3S)',
      fx: (r, f) => { f.speed *= 1.45; f.force *= 1.4; } },
    { id: 'anchor', name: 'Сталь oyoq', dur: 2, uses: 2, cd: 1.5, trig: ['push', 'edge', 'near'], def: 'push', color: 0x9AA3AE,
      desc: "На 2 секунды усиливает сцепление ×2,2, но робот остаётся неподвижным.", science: 'Сила сцепления F = μ · N: bosim (N) увеличивается, itarib bo\'lmaydi.',
      need: () => null, fx: (r, f) => { f.grip *= 2.2; f.anchor = true; } },
    { id: 'eagle', name: "Орлиный глаз", dur: 4, uses: 1, trig: ['start', 'edge', 'see'], def: 'start', color: 0xFFC861,
      desc: "В течение 4 секунд датчик обнаруживает объекты в 1,6 раза дальше и охватывает вдвое более широкий угол.", science: "Так же работает датчик на сервоприводе в режиме радара.",
      need: s => s.slots.sensor ? null : 'Требуется датчик расстояния', fx: (r, f) => { f.range *= 1.6; f.cone *= 2; } },
    { id: 'lift', name: 'Подъёмник', dur: 3, uses: 1, cd: 0.8, trig: ['near', 'see'], def: 'near', color: 0xE5E7EB,
      desc: "При следующем контакте сцепление соперника падает на 70% на 1,2 с.", science: "Если клин или пластина приподнимает соперника, его колёса хуже держатся за ринг.",
      need: s => ['wedge', 'wedge2', 'wedgeRubber', 'plow'].includes(s.slots.front) ? null : 'Нужен клин', fx: () => { } },
    { id: 'fireShield', name: 'Огнеупорный экран', dur: 6, uses: 1, cd: 0.5, trig: ['near', 'push'], def: 'near', color: 0xF97316,
      desc: "На 6 с робот не получает урон от огненных форсунок и горения.", science: "Теплоизоляция и огнестойкое покрытие на электронике защищают робота от кратковременного пламени.",
      need: () => null, fx: (r, f) => { f.fireImmune = true; } },
    { id: 'rampBoost', name: 'Разгон для рампы', dur: 2, uses: 2, cd: 1, trig: ['see', 'start'], def: 'see', color: 0xFACC15,
      desc: "На 2 с скорость ×1,4. Если за это время заехать на рампу, прыжок получается на 80% сильнее.", science: "Чем больше скорость при въезде на рампу, тем выше и дальше летит робот.",
      need: () => null, fx: (r, f) => { f.speed *= 1.4; f.rampBoost = true; } },
    { id: 'repair', name: 'Экстренный ремонт', dur: 0.2, uses: 1, cd: 0.5, trig: ['near', 'push'], def: 'near', color: 0x22C55E,
      desc: "Мгновенно восстанавливает 18% прочности. Работает только в режиме «Бой роботов».", science: "Запасной модуль и ремонтный состав позволяют быстро заменить повреждённые контакты.",
      need: () => null, fire: (r, w, o) => { if (!w.battle || !r.maxHp) return 'Ремонт работает только в бою роботов'; r.hp = Math.min(r.maxHp, r.hp + r.maxHp * 0.18); return true; } },
    { id: 'smoke', name: 'Дымовая завеса', dur: 3.5, uses: 2, cd: 2, trig: ['see', 'near'], def: 'near', color: 0x94A3B8,
      desc: "На 3,5 с соперник не видит робота. Подходит, чтобы скрыться за колонной и зайти с другой стороны.", science: "Дым рассеивает луч ультразвука и ИК-датчиков, и соперник теряет цель.",
      need: () => null, fx: (r, f) => { f.stealth = true; } },
    { id: 'overclock', name: 'Overclock', dur: 12, uses: 1, trig: ['start'], def: 'start', color: 0xEF4444,
      desc: "В течение 12 секунд сила увеличивается на 25%. Затем моторы нагреваются, и мощность снижается на 20%.", science: "При превышении допустимого напряжения мотор действительно перегревается.",
      need: s => s.extras.includes('cap') ? null : "Требуется конденсатор (дополнительная деталь)", fx: (r, f) => { f.force *= 1.25; f.speed *= 1.1; } },
    { id: 'noise', name: 'Помехи', dur: 3, uses: 1, trig: ['see', 'start', 'near'], def: 'see', color: 0x7FD3FF,
      desc: "В течение 3 секунд ультразвуковой датчик соперника получает ложные данные о расстоянии.", science: 'Перекрёстные помехи: одинаковый сигнал 40 кГц может сбивать показания другого датчика.',
      need: s => s.slots.sensor === 'hcsr04' ? null : 'Требуется датчик HC-SR04 (он излучает сигнал 40 кГц)',
      fire: (r, w, o) => { if (o.sensorKind === 'us') { o.ext.noise = 3; return true; } return "Не сработало: у соперника нет ультразвукового датчика"; } },
    /* --- sirli (yutuq bilan ochiladi) --- */
    { id: 'drift', name: 'Drift', dur: 0.45, uses: 2, cd: 1, trig: ['near', 'edge'], def: 'near', color: 0xA855F7, secret: 'win3',
      desc: 'Мгновенно скользит вбок, когда соперник атакует.', science: "Робота, атакующего сбоку, сложнее оттолкнуть: это тактика уклонения.",
      need: () => null, fire: (r, w) => { const side = w.rng() < 0.5 ? 1 : -1, c = Math.cos(r.a), s = Math.sin(r.a); r.vx += -s * side * 75; r.vy += c * side * 75; r.a += side * 0.9; return true; }, fx: (r, f) => { f.speed *= 1.2; } },
    { id: 'stealth', name: "Невидимость", dur: 3, uses: 1, trig: ['start', 'see', 'edge'], def: 'see', color: 0x94A3B8, secret: 'light',
      desc: "В течение 3 секунд датчик соперника не обнаруживает ваш робот.", science: "Qiya va yumshoq sirt ultratovushni qaytarmaydi — sensor объектni \"ko'rmaydi\".",
      need: s => s.slots.shell ? null : 'Требуется корпус', fx: (r, f) => { f.stealth = true; } },
    { id: 'lastChance', name: "Последний шанс", dur: 0.6, uses: 1, trig: ['edge'], def: 'edge', color: 0x5FD49A, secret: 'clean',
      desc: "Один раз перед падением с ринга возвращает робота к центру.", science: 'Датчик линии shu ishni qiladi — faqat buni har doim bajaradi.',
      need: () => null, fire: (r) => { const d = Math.hypot(r.x, r.y) || 1; r.vx = -r.x / d * 85; r.vy = -r.y / d * 85; r.a = Math.atan2(-r.y, -r.x); return true; }, fx: (r, f) => { f.force *= 1.5; f.noBrain = true; } },
    { id: 'emp', name: 'ЭМИ-удар', dur: 0.4, uses: 1, trig: ['near', 'push'], def: 'push', color: 0x60A5FA, secret: 'underdog',
      desc: "Останавливает моторы соперника на одну секунду, если тот находится ближе 12 см.", science: "Электромагнитный импульс может нарушить работу электроники. Такие воздействия запрещены в настоящих соревнованиях.",
      need: () => null, fire: (r, w, o) => { const d = Math.hypot(o.x - r.x, o.y - r.y) - r.rad - o.rad; if (d < 12) { o.ext.stun = 1; return true; } return 'Соперник находился слишком далеко'; } },
    { id: 'fly', name: 'Прыжок', dur: 0.95, uses: 1, trig: ['near', 'edge', 'push'], def: 'near', color: 0x22D3EE, secret: 'fights5',
      desc: "Перепрыгивает через соперника и приземляется позади него. Если приземлиться за пределами ринга, робот проиграет.", science: 'Воздушный винт или вентилятор создаёт тягу — по такому принципу летают дроны.',
      need: s => has(s, ['propeller', 'fan']) ? null : 'Требуется воздушный винт или вентилятор',
      fire: (r, w) => {
        /* chetgacha masofa: |p + t·h| = R tenglamasidan */
        const hx = Math.cos(r.a), hy = Math.sin(r.a), b = r.x * hx + r.y * hy, c = r.x * r.x + r.y * r.y - w.R * w.R;
        const toEdge = -b + Math.sqrt(Math.max(0, b * b - c)), d = Math.min(28, toEdge - 10);
        if (d < 14) return "недостаточно места для прыжка — робот слишком близко к краю";
        const dur = 0.95, sp = d / dur; r.vx = hx * sp; r.vy = hy * sp; r.fly = dur; r.flyDur = dur; return true;
      } },
  ];

  /* --- новые способности --- */
  LIST.push(
    { id: 'ram', name: 'Таран', dur: 0.8, uses: 1, trig: ['see', 'near', 'start'], def: 'see', color: 0xF97316,
      desc: 'На 0,8 с сила ×1,8 и скорость ×1,3 — мощный удар в лоб.', science: 'Импульс p = m·v: чем выше скорость при столкновении, тем сильнее удар.',
      need: () => null, fx: (r, f) => { f.force *= 1.8; f.speed *= 1.3; } },
    { id: 'dash', name: 'Рывок', dur: 0.5, uses: 3, cd: 0.8, trig: ['see', 'start', 'near'], def: 'see', color: 0xFACC15,
      desc: 'Три коротких ускорения по 0,5 с: скорость ×1,7.', science: 'Короткий импульс тока даёт резкий разгон — как стартовый спурт.',
      need: () => null, fx: (r, f) => { f.speed *= 1.7; f.force *= 1.2; } },
    { id: 'shield', name: 'Бронекорпус', dur: 3, uses: 1, trig: ['push', 'near', 'edge'], def: 'push', color: 0x64748B,
      desc: 'На 3 с сцепление ×1,6 и сила ×1,15: толкать вас гораздо тяжелее.', science: 'Больше сила прижима — больше трение: F = μ·N.',
      need: s => s.slots.shell ? null : 'Нужен корпус', fx: (r, f) => { f.grip *= 1.6; f.force *= 1.15; } },
    { id: 'radar', name: 'Радар', dur: 5, uses: 1, trig: ['start', 'edge'], def: 'start', color: 0x34D399,
      desc: 'На 5 с дальность датчика ×1,3 и угол обзора ×3 — как сканирующий радар.', science: 'Датчик на сервоприводе «качается» и видит шире.',
      need: s => (s.slots.sensor && s.slots.sensor !== 'camera') ? null : 'Нужен датчик расстояния', fx: (r, f) => { f.range *= 1.3; f.cone *= 3; } },
    { id: 'magnetGrip', name: 'Магнитный захват', dur: 3, uses: 1, trig: ['push', 'near'], def: 'push', color: 0xEF4444,
      desc: 'На 3 с сцепление ×1,8 — робот «прилипает» к рингу.', science: 'Неодимовый магнит притягивает стальное основание — прижим растёт.',
      need: s => s.extras.includes('magnet') ? null : 'Нужен неодимовый магнит', fx: (r, f) => { f.grip *= 1.8; f.force *= 1.1; } },
    { id: 'oil', name: 'Масляное пятно', dur: 0.3, uses: 1, trig: ['near', 'push'], def: 'near', color: 0xA3E635,
      desc: 'Соперник в 25 см теряет сцепление на 1,5 с (сцепление ×0,3).', science: 'Скользкая поверхность снижает коэффициент трения μ.',
      need: () => null, fire: (r, w, o) => { const d = Math.hypot(o.x - r.x, o.y - r.y) - r.rad - o.rad; if (d < 25) { o.ext.grip = 1.5; return true; } return 'соперник слишком далеко'; } },
    { id: 'retreat', name: 'Отскок', dur: 0.5, uses: 2, cd: 1, trig: ['edge', 'near'], def: 'edge', color: 0x38BDF8,
      desc: 'Резко отпрыгивает назад от края или от атаки.', science: 'Реверс моторов + хорошее сцепление = быстрое торможение.',
      need: () => null, fire: (r) => { const c = Math.cos(r.a), sn = Math.sin(r.a); r.vx -= c * 80; r.vy -= sn * 80; return true; }, fx: (r, f) => { f.grip *= 1.3; } },
    { id: 'jammer', name: 'Глушилка', dur: 4, uses: 1, trig: ['see', 'near'], def: 'see', color: 0xC084FC,
      desc: '4 с ложные сигналы на ультразвуковом датчике соперника.', science: 'Сигнал той же частоты 40 кГц сбивает чужой датчик с толку.',
      need: s => s.slots.sensor === 'hcsr04' ? null : 'Нужен HC-SR04 (излучает 40 кГц)',
      fire: (r, w, o) => { if (o.sensorKind === 'us') { o.ext.noise = 4; return true; } return 'не подействовало: у соперника нет ультразвукового датчика'; } }
  );
  const RU = {
    turbo: ['Турбо', 'На 1,5 с скорость и сила ×1,4.', 'Батарея кратковременно отдаёт больше тока — LiPo на это способна.', 'Нужна LiPo-батарея (2S или 3S)'],
    anchor: ['Железная лапа', 'На 2 с «приклеивается» к рингу: сцепление ×2,2, но робот не едет.', 'Сила сцепления F = μ·N: больше прижим — труднее сдвинуть.', null],
    eagle: ['Орлиный глаз', 'На 4 с датчик видит в 1,6 раза дальше и вдвое шире.', 'Датчик на сервоприводе (радар) тоже ищет шире.', 'Нужен датчик расстояния'],
    overclock: ['Разгон', '12 с сила +25%. Потом моторы перегреваются и сила падает на 20%.', 'Моторы при повышенном напряжении греются — как и в жизни.', 'Нужен конденсатор (доп. деталь)'],
    noise: ['Помехи', 'На 3 с показывает ультразвуковому датчику соперника ложное расстояние.', 'Урок про перекрёстные помехи: сигнал 40 кГц путает чужой датчик.', 'Нужен датчик HC-SR04 (излучает 40 кГц)'],
    drift: ['Дрифт', 'Мгновенно скользит вбок, когда соперник атакует.', 'Бок толкнуть легче, чем лоб — уходим от удара.', null],
    stealth: ['Невидимка', 'На 3 с датчик соперника вас вообще не видит.', 'Скошенная мягкая поверхность не отражает ультразвук.', 'Нужен корпус'],
    lastChance: ['Последний шанс', 'Один раз вытягивает робота к центру перед падением с ринга.', 'Датчик линии делает то же — просто всегда.', null],
    emp: ['ЭМИ-удар', 'Останавливает моторы соперника в радиусе 12 см на 1 с.', 'Электромагнитный импульс временно выводит электронику из строя (в настоящем сумо запрещён!).', null],
    fly: ['Прыжок', 'Перепрыгивает через соперника и приземляется за ним. Осторожно: упадёшь за ринг — проиграешь!', 'Воздушный винт или вентилятор создают тягу — так летают дроны.', 'Нужен воздушный винт или вентилятор'],
  };
  const baseNeed = {};
  LIST.forEach(a => { const t = RU[a.id]; if (!t) return; a.name = t[0]; a.desc = t[1]; a.science = t[2]; if (t[3]) { const n0 = a.need; a.need = sp => n0(sp) ? t[3] : null; } });
  Object.assign(TRIGGERS, { start: 'В начале боя', see: 'Когда видит соперника', near: 'Когда соперник ближе 15 см', push: 'При толкании (контакт дольше 0,4 с)', edge: 'У края ринга' });
  const byId = id => LIST.find(a => a.id === id);

  /* ---------- Yutuqlar ---------- */
  const ACH = {
    win3: { name: '3 победы', how: 'Выиграйте 3 боя на арене любым роботом' },
    light: { name: 'Лёгкий чемпион', how: 'Выиграйте бой роботом легче 300 г' },
    clean: { name: 'Чистая победа', how: 'Выиграйте, не отдав сопернику ни очка (минимум 2 раунда)' },
    underdog: { name: 'Маленький герой', how: 'Победите робота, у которого сила толчка больше вашей' },
    fights5: { name: 'Опытный', how: 'Проведите 5 боёв на арене' },
  };
  function loadAch() { try { return Object.assign({ wins: 0, fights: 0, got: {} }, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return { wins: 0, fights: 0, got: {} }; } }
  function saveAch(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { } }
  const unlocked = (id) => { const a = byId(id); return !a.secret || !!loadAch().got[a.secret]; };
  /* match natijasi: yangi ochilgan qobiliyatlar ro'yxatini qaytaradi */
  function recordMatch({ won, mass, myPush, oppPush, oppPoints, rounds }) {
    const a = loadAch(), before = Object.assign({}, a.got);
    a.fights++; if (won) a.wins++;
    if (a.wins >= 3) a.got.win3 = true;
    if (a.fights >= 5) a.got.fights5 = true;
    if (won && mass < 300) a.got.light = true;
    if (won && oppPoints === 0 && rounds >= 2) a.got.clean = true;
    if (won && myPush < oppPush) a.got.underdog = true;
    saveAch(a);
    return LIST.filter(x => x.secret && a.got[x.secret] && !before[x.secret]);
  }

  /* ---------- Для боя: подключение способностей к роботу ---------- */
  function attach(r, spec) {
    r.abil = (spec.abilities || []).slice(0, 2).map(x => byId(x.id) && { def: byId(x.id), trigger: x.trigger || byId(x.id).def, uses: byId(x.id).uses, active: 0, revealed: false, ok: !byId(x.id).need(spec) }).filter(Boolean);
    r.ext = { stun: 0, grip: 0, noise: 0 }; r.fx = base(); r.contactT = 0; r.hot = false;
    const kind = { hcsr04: 'us', vl53: 'tof', vl53l1: 'tof', sharp: 'ir', camera: 'cam' }[spec.slots.sensor] || null;
    r.sensorKind = kind; r.stealthShell = spec.slots.shell === 'shellStealth';
  }
  const base = () => ({ speed: 1, force: 1, grip: 1, range: 1, cone: 1, stealth: false, anchor: false, stun: false, noBrain: false });

  function tick(w, r, s, dt) {
    if (!r.abil) return;
    const opp = (window.Sim && Sim.foe && Sim.foe(w, r)) || w.robots.find(o => o !== r && !o.dummy);
    const f = base();
    if (r.ext.stun > 0) { r.ext.stun -= dt; f.stun = true; }
    if (r.ext.grip > 0) { r.ext.grip -= dt; f.grip *= 0.3; }
    if (r.ext.noise > 0) r.ext.noise -= dt;
    if (r.ext.flip > 0) r.ext.flip -= dt;
    if (r.hot) f.force *= 0.8;
    // tegishni o'lchash
    const touching = opp && !opp.out && Math.hypot(opp.x - r.x, opp.y - r.y) < r.rad + opp.rad + 0.4;
    r.contactT = touching ? r.contactT + dt : 0;
    for (const a of r.abil) {
      if (a.cdT > 0) a.cdT -= dt;
      if (a.active > 0) {
        a.active -= dt; a.def.fx && a.def.fx(r, f);
        if (a.def.id === 'lift' && touching && !a.liftDone) { opp.ext.grip = 1.2; a.liftDone = true; a.active = 0; ev(w, r, a, "соперник приподнят"); }
        if (a.active <= 0 && a.def.id === 'overclock') r.hot = true;
        continue;
      }
      if (!a.ok || a.uses <= 0 || a.cdT > 0 || !w.started || f.stun) continue;
      const d = Math.hypot(r.x, r.y);
      const t = a.trigger;
      /* "start" — jang boshida; ko'p martalik qobiliyat birinchi ishlatilgach, qolgan urinishlar tayyor bo'lishi bilan sarflanadi (aks holda ular raund oxirigacha ishlatilmay qolardi) */
      const go = t === 'start' ? (w.t < 0.3 || a.uses < a.def.uses) : t === 'see' ? s.seen && s.what === 'robot' : t === 'near' ? s.seen && s.dist < 15 : t === 'push' ? r.contactT > 0.4 : t === 'edge' ? (d > w.R - 6.5 || s.line1 || s.line2) : false;
      if (!go) continue;
      a.uses--; a.cdT = a.def.dur + (a.def.cd != null ? a.def.cd : 0.5); a.active = a.def.dur; a.revealed = true; a.liftDone = false;
      const res = a.def.fire ? a.def.fire(r, w, opp) : true;
      ev(w, r, a, res === true ? '' : res);
    }
    r.fx = f;
  }
  function ev(w, r, a, note) { (w.events || (w.events = [])).push({ t: w.t, robot: r, ability: a.def, note }); }

  return { LIST, TRIGGERS, ACH, byId, unlocked, loadAch, recordMatch, attach, tick };
})();

