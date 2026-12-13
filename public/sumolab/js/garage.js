/* js/garage.js */
/* Гараж: характеристики робота, расчёты, сохранение и сборка из деталей в 3D. */
window.Garage = (function () {
  const P = (id) => Parts3D.byId(id);
  /* Faqat obyektning o'z kaliti: "__proto__", "constructor" kabi meros kalitlar kodda kelsa, qabul qilinmaydi */
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const KEY = 'sumolab-garaj-v1', DRAFT = 'sumolab-garaj-qoralama';

  /* ---------- Slotlar: robotning qaysi joyiga qaysi detal qo'yiladi ---------- */
  const SLOTS = [
    { id: 'chassis', name: 'Основание', req: true, opts: ['plate', 'carbon'],
      guide: "Каждый робот начинается с основания. Алюминиевая пластина — место, где всё крепится винтами." },
    { id: 'motors', name: 'Моторы', count: 2, req: true, opts: ['n20', 'n20power', 'n20fast', 'n20mid', 'tt', 'coreless', 'servo'],
      guide: "Два мотора: левый и правый. Если они вращаются с разной скоростью, робот поворачивает. Редукторный мотор сильнее." },
    { id: 'drive', name: "Колёса", count: 2, req: true, opts: ['wheel', 'wheelPU', 'wheel40', 'track', 'mecanum', 'wheelFoam', 'wheelSil', 'wheelBig60', 'trackHeavy', 'legs6', 'caster', 'propeller'],
      guide: "Что наденете на ось мотора? Сила толкания зависит от сцепления с рингом — выбирайте хорошие шины." },
    { id: 'power', name: 'Аккумулятор', req: true, opts: ['lipo', 'lipo3', 'lipo1', 'cell18650', 'aapack', 'lipo2s1000', 'lifepo4', 'nimh', 'bat9v', 'powerbank', 'solar'],
      guide: "Моторы могут кратковременно потреблять большой ток. Не каждый аккумулятор рассчитан на такую нагрузку." },
    { id: 'brain', name: 'Микроконтроллер', req: true, opts: ['nano', 'promini', 'esp32', 'stm32', 'rpi'],
      guide: "Мозг робота: читает датчики и отдаёт команды моторам." },
    { id: 'driver', name: 'Драйвер моторов', req: true, opts: ['tb6612', 'drv8833', 'l298n', 'breadboard'],
      guide: "Вывод Arduino не может напрямую питать мотор — между ними нужен драйвер." },
    { id: 'sensor', name: 'Датчик расстояния', req: true, opts: ['hcsr04', 'vl53', 'vl53l1', 'sharp', 'camera'],
      guide: "Как робот обнаруживает соперника? Без датчика расстояния он не сможет определить его положение." },
    { id: 'line', name: 'Датчики линии', req: true, opts: ['tcrt:1', 'tcrt:2', 'qre:2'],
      guide: "Датчики обнаруживают светлую границу ринга. Пара датчиков помогает контролировать левую и правую стороны." },
    { id: 'front', name: 'Передняя часть', opts: ['wedge', 'wedge2', 'blade', 'bumper', 'wedgeRubber', 'plow'],
      guide: 'Передний модуль определяет внешний вид робота. Выберите клин, резиновый клин, V-отвал, плоский отвал или бампер.' },
    { id: 'weapon', name: 'Оружие (режим «Бой роботов»)', opts: ['flipper', 'drumFront', 'discSpinner', 'hammer', 'forks', 'flamethrower', 'vertSpinner', 'spike', 'shocker'],
      guide: "Оружие работает только в режиме «Бой роботов». В обычном сумо оно запрещено правилами: подбрасывать и ломать соперника нельзя." },
    { id: 'switch', name: 'Выключатель питания', opts: ['switch'],
      guide: "По правилам должна быть возможность быстро отключить робота." },
    { id: 'start', name: 'Модуль запуска', opts: ['startmod'],
      guide: "На официальных соревнованиях робот получает сигнал START с пульта судьи." },
    { id: 'shell', name: 'Корпус', opts: ['shell', 'shellStealth', 'shellRound', 'shellArmor', 'shellLite', 'shellRam', 'shellSpike', 'shellDome', 'shellCage'],
      guide: "Корпус защищает внутренние компоненты. На него также можно наклеить декоративные наклейки." },
  ];
  const optPart = (v) => v ? v.split(':')[0] : null;
  const optCount = (v, slot) => v && v.includes(':') ? +v.split(':')[1] : (slot && slot.count) || 1;

  const STRATS = { charge: "Атака по прямой", dodge: "Обход с атакой сбоку", counter: 'Ожидание и контратака', flipper: 'Подбрасыватель: удар и отход', ramper: 'Атака с рампы', pillar: 'Круг у колонны', ventTrap: 'Загнать в огонь', spin: 'Радар на месте', zigzag: 'Зигзаг', patrol: 'Патруль по кругу', hunter: 'Охотник', ambush: 'Засада', rush: 'Рывок на старте' };
  const COLORS = ['#FF6A3D', '#E8EEF7', '#F5B942', '#9AA8BD', '#FF9B6B', '#C7B48E', '#D9482B', '#FFD08A', '#6F7D93', '#B8C4D6'];

  function blank(name) {
    return { v: 1, id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name || 'Новый робот', color: '#FF6A3D',
      slots: {}, extras: [], stickers: [], abilities: [], brain: { strategy: 'charge', attack: 45 }, created: Date.now(), updated: Date.now(), history: [] };
  }
  const TEMPLATES = [
    { key: 'empty', name: "Пустой (с нуля)", desc: "Hech narsa нет — hammasini o'zingiz tanlaysiz. Qo'llanma bilan eng yaxshisi.", make: () => blank('Мой робот') },
  ];


  /* --- новые шаблоны и русификация --- */
  (function () {
    const RUT = { empty: ['Пустой (с нуля)', 'Ничего нет — выбираете всё сами. Лучше всего вместе с подсказками.', 'Мой робот'] };
    /* Garajda faqat eng kuchli 8 ta shablon qoladi: 22 ta shablon bir-biri bilan sumo, arkada va jang rejimlarida
       o'ynatib ko'rilgan va g'alabalar ulushi bo'yicha saralangan. Avval 4 ta eng kuchli sumo roboti (qurolsiz —
       sinf turniriga faqat shular qo'yiladi), keyin 4 ta eng kuchli jangovar robot. Ko'p shablon garajni sekinlashtirardi. */
    TEMPLATES.forEach(t => { const r = RUT[t.key]; if (r) { t.name = r[0]; t.desc = r[1]; const mk = t.make; t.make = () => { const x = mk(); x.name = r[2]; return x; }; } });
    /* stiker korpus tomida turadi: balandlik korpus turiga bog'liq (zirhli korpusda — ustki plita ustida, taranli korpusda — ko'ndalang to'sin yonida) */
    const E = [0, 4.21, 0], N = [0, 1, 0], TOP = { shellRam: [0, 4.77, 2.4], shellArmor: [0, 4.46, 0], shellLite: [0, 3.09, 0], shellDome: [0, 5.05, 2.6] };
    /* hayvon stikerlarining kaliti "a-" bilan boshlanadi (a-owl, a-bear…): shablonlarda qisqa nom yozilgan, shu yerda to'g'rilanadi —
       aks holda stiker bo'sh chiqar va robot kodi ulashilganda yo'qolib qolardi */
    const sid = (id) => Parts3D.STICKERS.some(x => x.id === id) ? id : 'a-' + id;
    const mk = (key, name, desc, rname, color, slots, extras, abilities, strategy, attack, st) => ({ key, name, desc, make: () => Object.assign(blank(rname), { color, slots, extras, stickers: st && slots.shell ? [{ id: sid(st), p: TOP[slots.shell] || E, n: N, s: 2.6 }] : [], abilities, brain: { strategy, attack } }) });
    TEMPLATES.push(
      mk('ghost', 'Призрак', 'Скошенный корпус «стелс» плохо виден ультразвуку. Уходит от удара и бьёт сбоку.', 'Призрак', '#B8C4D6',
        { chassis: 'carbon', motors: 'n20', drive: 'wheelPU', power: 'lipo', brain: 'promini', driver: 'tb6612', sensor: 'sharp', line: 'tcrt:2', front: 'wedge', switch: 'switch', start: 'startmod', shell: 'shellStealth' },
        ['cap'], [{ id: 'stealth', trigger: 'see' }, { id: 'drift', trigger: 'near' }], 'dodge', 50, 'owl'),
      mk('bulldozer', 'Бульдозер', 'Мощные N20 1:150, уретановые шины, балласт и двухъярусный клин: толкает всё на пути.', 'Бульдозер', '#F5B942',
        { chassis: 'plate', motors: 'n20power', drive: 'wheelPU', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge2', switch: 'switch', start: 'startmod', shell: 'shell' },
        ['ballast', 'cap'], [{ id: 'ram', trigger: 'push' }, { id: 'shield', trigger: 'push' }], 'charge', 45, 'tiger'),
      mk('sensor-guard', 'Защитник границы', 'Два датчика линии и передний дальномер помогают раньше замечать край ринга и не терять соперника.', 'Защитник', '#E8EEF7',
        { chassis: 'plate', motors: 'n20', drive: 'wheelPU', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'qre:2', front: 'wedge', switch: 'switch', start: 'startmod', shell: 'shell' },
        ['cap'], [{ id: 'retreat', trigger: 'edge' }, { id: 'shield', trigger: 'push' }], 'counter', 42, 'bear'),
      mk('lastchance', 'Камикадзе', 'Острая тактика: «Таран» и «Отскок». Бьёт на скорости и отпрыгивает от края.', 'Камикадзе', '#D9482B',
        { chassis: 'plate', motors: 'n20fast', drive: 'wheelPU', power: 'lipo3', brain: 'stm32', driver: 'tb6612', sensor: 'vl53', line: 'qre:2', front: 'wedge', switch: 'switch', start: 'startmod' },
        ['cap', 'mpu', 'fuse'], [{ id: 'ram', trigger: 'start' }, { id: 'retreat', trigger: 'edge' }], 'charge', 65, 'flame'),
      mk('discbot', 'Диск-убийца', 'Боевой шаблон: горизонтальный диск с мощным уроном, но с отдачей. Ищет соперника по следу.', 'Диск-убийца', '#FF6A3D',
        { chassis: 'plate', motors: 'n20mid', drive: 'wheelFoam', power: 'lipo3', brain: 'nano', driver: 'tb6612', sensor: 'sharp', line: 'tcrt:2', front: 'wedge', weapon: 'discSpinner', switch: 'switch', start: 'startmod', shell: 'shellRound' },
        ['cap', 'heatsink'], [{ id: 'dash', trigger: 'see' }, { id: 'retreat', trigger: 'edge' }], 'hunter', 60, 'shark'),
      mk('vspinner', 'Вертикальник', 'Боевой шаблон: вертикальный спиннер подбрасывает и калечит соперника. Тяжёлый бронекорпус держит отдачу.', 'Вертикальник', '#9AA8BD',
        { chassis: 'plate', motors: 'tt', drive: 'wheelFoam', power: 'nimh', brain: 'nano', driver: 'l298n', sensor: 'sharp', line: 'tcrt:2', front: 'wedge', weapon: 'vertSpinner', switch: 'switch', start: 'startmod', shell: 'shellArmor' },
        ['fuse'], [{ id: 'ram', trigger: 'push' }, { id: 'shield', trigger: 'push' }], 'charge', 60, 'wolf'),
      mk('flipperbot', 'Подкидыватель', 'Боевой шаблон: клин плюс подкидыватель. Оружие работает только в режиме «Бой роботов», а в обычном сумо это просто быстрый робот с клином.', 'Подбрасыватель', '#FFD08A',
        { chassis: 'plate', motors: 'n20mid', drive: 'wheelFoam', power: 'lipo2s1000', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge', weapon: 'flipper', switch: 'switch', start: 'startmod', shell: 'shellRound' },
        ['cap', 'heatsink'], [{ id: 'dash', trigger: 'see' }, { id: 'retreat', trigger: 'edge' }], 'flipper', 50, 'bolt'),
      mk('flamer', 'Огнемётчик', 'Боевой шаблон: огнемёт на дистанции и бронекорпус. Только режим «Бой роботов».', 'Огнемётчик', '#FF9B6B',
        { chassis: 'plate', motors: 'n20mid', drive: 'wheelSil', power: 'lipo2s1000', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge', weapon: 'flamethrower', switch: 'switch', start: 'startmod', shell: 'shellRam' },
        ['cap'], [{ id: 'retreat', trigger: 'edge' }, { id: 'dash', trigger: 'see' }], 'patrol', 55, 'fox')
    );
  })();
  /* ---------- Hisob-kitob ---------- */
  const MOTOR = { n20: { force: 1, speed: 7, turn: 1 }, n20power: { force: 1.35, speed: 4.5, turn: 0.85 }, n20fast: { force: 0.7, speed: 10, turn: 1.1 }, n20mid: { force: 1.15, speed: 5.8, turn: 0.95 }, tt: { force: 1.6, speed: 4, turn: 0.7 }, coreless: { force: 0.35, speed: 9, turn: 1.1 }, servo: { force: 0.45, speed: 1.2, turn: 0.5 } };
  const DRIVE = { wheel: { mu: 1.0, sp: 1, turn: 1 }, wheelPU: { mu: 1.25, sp: 1, turn: 0.95 }, wheelFoam: { mu: 1.45, sp: 1, turn: 0.95 }, legs6: { mu: 1.6, sp: 0.45, turn: 0.7 }, wheelBig60: { mu: 1.1, sp: 1.3, turn: 1 }, trackHeavy: { mu: 1.75, sp: 0.6, turn: 0.7 }, wheelSil: { mu: 1.3, sp: 1.05, turn: 1 }, wheel40: { mu: 1.0, sp: 1.3, turn: 0.95, f: 0.78 }, mecanum: { mu: 0.55, sp: 0.9, turn: 1.2 }, track: { mu: 1.15, sp: 0.82, turn: 0.55 }, caster: { mu: 0.12, sp: 1, turn: 1 }, propeller: { mu: 0, sp: 1, turn: 1 } };
  const DRIVER = { tb6612: 1, drv8833: 0.85, l298n: 0.8, breadboard: 0 };
  const POWER = { lipo: 1, lipo3: 1.3, lipo1: 0.5, lipo2s1000: 1.12, lifepo4: 0.9, nimh: 0.7, cell18650: 0.55, aapack: 0.72, bat9v: 0.42, powerbank: 0.45, solar: 0.05 };
  const SENSOR = { hcsr04: { range: 60, cone: 12 }, vl53: { range: 70, cone: 12 }, vl53l1: { range: 85, cone: 13 }, sharp: { range: 70, cone: 5 }, camera: { range: 0, cone: 20 } };

  function mass(spec) {
    let m = 0; const items = [];
    for (const s of SLOTS) { const v = spec.slots[s.id]; if (!v) continue; const p = P(optPart(v)), n = optCount(v, s); m += p.mass * n; items.push([p.name + (n > 1 ? ' × ' + n : ''), p.mass * n]); }
    for (const e of spec.extras) { m += P(e).mass; items.push([P(e).name, P(e).mass]); }
    if (spec.slots.chassis) { m += 8; items.push(['Провода и винты', 8]); }
    m += spec.stickers.length * 0.5;
    return { total: Math.round(m), items };
  }

  const WEAPONS = {
    flipper: { type: 'flipper', reach: 3.5, arc: 0.6, reload: 2.2, dmg: 8 },
    drumFront: { type: 'drum', reach: 2.5, arc: 0.7, dps: 20 },
    discSpinner: { type: 'disc', reach: 2.5, arc: 0.9, dps: 34, recoil: 5 },
    hammer: { type: 'hammer', reach: 4.5, arc: 0.5, reload: 3, dmg: 30 },
    forks: { type: 'forks', reach: 3, arc: 0.6, dps: 5 },
    flamethrower: { type: 'flame', reach: 9, arc: 0.3, dps: 11 },
    vertSpinner: { type: 'vspin', reach: 2.5, arc: 0.8, dps: 42, recoil: 8 },
    spike: { type: 'spike', reach: 1.8, arc: 0.5, reload: 0.6, dmg: 7 },
    shocker: { type: 'shock', reach: 3, arc: 0.8, dps: 6, reload: 2.5 },
  };
  function hpOf(spec) {
    let h = 0;
    for (const s of SLOTS) { const v = spec.slots[s.id]; if (!v) continue; h += (P(optPart(v)).hp || 10) * optCount(v, s); }
    for (const e of spec.extras) h += P(e).hp || 5;
    return Math.round(h * 0.9);
  }
  function analyze(spec, size) {
    const s = spec.slots, M = mass(spec).total, out = { mass: M, massLimit: s.weapon ? 750 : 500, hp: hpOf(spec), checks: [], problems: [], stats: {} };
    const add = (lvl, text) => out.checks.push({ lvl, text });
    const mo = MOTOR[s.motors], dr = DRIVE[s.drive], dv = s.driver != null ? DRIVER[s.driver] : 0, pw = s.power ? POWER[s.power] * ((s.power === 'lipo1' || s.power === 'cell18650') && spec.extras.includes('boost') ? 1.35 : 1) : 0;
    const lineN = s.line ? optCount(s.line) : 0;
    let sens = s.sensor ? Object.assign({}, SENSOR[s.sensor]) : { range: 0, cone: 12 };
    if (s.sensor === 'camera' && (s.brain === 'esp32' || s.brain === 'rpi')) sens = { range: 50, cone: 20 };
    const magnets = Math.min(2, spec.extras.filter(e => e === 'magnet').length);

    // harakatlana oladimi?
    const why = [];
    if (!s.chassis) why.push("нет основания");
    if (!s.brain) why.push("нет микроконтроллера");
    if (!s.driver) why.push("нет драйвера моторов"); else if (s.driver === 'breadboard') why.push("макетная плата не заменяет драйвер моторов");
    if (!s.motors) why.push("нет моторов");
    if (!s.drive) why.push("нет колёс"); else if (s.drive === 'propeller') why.push("воздушный винт не толкает ринг");
    if (!s.power) why.push("нет батареи"); else if (s.power === 'solar') why.push("солнечная панель не даёт моторам достаточно тока");
    const canMove = why.length === 0;

    const massKg = Math.max(0.05, M / 1000);
    const mu = dr ? dr.mu : 0;
    const grip = mu * massKg * 981 * (1 + 0.35 * magnets);
    const motorF = canMove ? 2 * (mo ? mo.force : 0) * dv * pw * 260 * (dr && dr.f || 1) * ({ bumper: 0.9, flipper: 0.92, drumFront: 0.95, plow: 0.97 }[s.front] || 1) : 0;
    const push = Math.min(grip, motorF);
    const maxV = canMove ? (25 + (mo ? mo.speed : 0) * 10) * Math.sqrt(pw) * (dr ? dr.sp : 1) : 0;
    const turn = (mo ? mo.turn : 1) * (dr ? dr.turn : 1) * (spec.extras.includes('mpu') ? 1.15 : 1);
    out.stats = { push: Math.round(push), grip: Math.round(grip), motorF: Math.round(motorF), maxV: Math.round(maxV), range: sens.range, cone: sens.cone, lineN, turn, canMove, why, wedge: s.front === 'wedge' || s.front === 'wedge2', magnets };

    // talablar ro'yxati
    { const lim = s.weapon ? 750 : 500; add(M <= lim ? 'y' : 'n', `Масса ${M} г ${M <= lim ? '≤' : '>'} ${lim} г${s.weapon ? ' (класс с оружием)' : ''}`); }
    /* 3 mm — egiladigan kabel va ulagichlar uchun ruxsat */
    const fits = size && size.x <= 15.3 && size.z <= 15.3 && (size.y == null || size.y <= 15.3);
    if (size) add(fits ? 'y' : 'n', `Размер ${size.x.toFixed(1)} × ${size.z.toFixed(1)}${size.y != null ? ' × ' + size.y.toFixed(1) : ''} см ${fits ? '≤' : '>'} 15 × 15 × 15 см`);
    add(canMove ? 'y' : 'n', canMove ? 'Робот harakatlana oladi' : 'Не может двигаться: ' + why.join(', '));
    add(sens.range > 0 ? 'y' : 'n', sens.range > 0 ? `Обнаруживает соперника на расстоянии до ${sens.range} см` : (s.sensor === 'camera' ? "Камера установлена, но Arduino Nano не может анализировать изображение" : "Нет датчика расстояния — робот не видит соперника"));
    add(lineN === 2 ? 'y' : lineN === 1 ? 'w' : 'n', lineN === 2 ? 'Датчики линии стоят в обоих углах' : lineN === 1 ? "Один датчик линии — робот может съехать с другой стороны" : "Датчик линии нет — ringdan o'zi chiqib ketadi");
    if (!s.switch) add('w', "Выключатель питания нет (qoidalarda talab qilinadi)");
    if (!s.start) add('w', "Модуль запуска нет (rasmiy musobaqada talab qilinadi)");
    if (!s.shell) add('w', "Нет корпуса — внутренние компоненты не защищены от ударов");
    if (s.driver === 'l298n') add('w', "L298N тяжёлый и часть напряжения превращает в тепло");
    if (s.power === 'lipo3' && s.driver === 'drv8833') add('n', 'DRV8833 работает до 10,8 В — 3S LiPo (11,1 В) его сожжёт');
    if (s.power === 'lipo3' && /^n20/.test(s.motors || '')) add('w', 'N20 на 6 В при 11,1 В очень сильные, но греются и быстро изнашиваются');
    if (s.power === 'lipo1' || s.power === 'cell18650') add('w', '3,7 V past — моторы va Arduino sust ishlaydi' + (spec.extras.includes('boost') ? ' (повышающий модуль немного помогает)' : ''));
    if (s.power === 'powerbank') add('w', "Пауэрбанк тяжёлый и отключается при большом токе");
    if (s.brain === 'rpi') add('w', "Raspberry Pi слишком большой и тяжёлый — в мини-сумо не помещается");
    if (s.drive === 'mecanum') add('w', "Колесо mecanum roliklari itarishda sirpanadi");
    if (s.weapon) add('y', 'Оружие работает только в режиме «Бой роботов»: в обычном сумо оно запрещено правилами.');
    if (s.weapon === 'drumFront') add('y', "Барабан — вращающийся узел: нужен защитный кожух, проверьте регламент");
    if (s.weapon === 'flipper') add('g', "Подкидыватель лишает соперника сцепления, но нужен мощный серво");
    if (s.shell === 'shellArmor') add('y', "Бронированный корпус тяжёлый — следите за массой робота");
    if (s.shell === 'shellStealth') add('y', "Наклонный корпус: ультразвуковой соперник увидит вас только вблизи");
    if (spec.extras.includes('ballast')) add('y', "Балласт добавляет массу — растут сцепление и сила толкания");
    if (s.power === 'bat9v') add('w', '9 V batareya katta tok bera olmaydi — моторы sust');
    if (s.power === 'aapack') add('w', "Батарейки AA тяжёлые (110 г)");
    if (s.motors === 'servo') add('w', "Серво не вращается полностью — для колёс не подходит");
    if (s.motors === 'coreless') add('w', 'Моторчик без сердечника слишком слаб для мини-сумо');
    if (s.drive === 'caster') add('w', "Шаровая опора не цепляется за ринг — робот скользит");
    const banned = spec.extras.filter(e => P(e).tag === 'taqiqlangan');
    if (banned.length) add('n', 'Запрещённая деталь: ' + banned.map(e => P(e).name).join(', '));
    const useless = spec.extras.filter(e => P(e).tag === 'mos-emas');
    if (useless.length) add('w', 'Бесполезный груз: ' + [...new Set(useless)].map(e => P(e).name).join(', '));
    if (magnets) add('y', `Магниты повышают сцепление на ${Math.round(magnets * 35)}% (проверьте правила)`);
    if (spec.extras.includes('cap')) add('y', 'Конденсатор защищает от просадки напряжения');
    out.legal = M <= (s.weapon ? 750 : 500) && !banned.length && (!size || fits);
    out.ready = canMove && out.legal;
    // umumiy baho (0–100)
    let score = 0;
    if (canMove) score += 25;
    score += Math.min(20, push / 25);
    score += Math.min(15, maxV / 7);
    score += Math.min(15, sens.range / 4.5);
    score += lineN * 6;
    if (out.stats.wedge) score += 5;
    if (!out.legal) score -= 20;
    out.score = Math.max(0, Math.min(100, Math.round(score)));
    return out;
  }

  /* ---------- Simulyator uchun robot ---------- */
  function simConfig(spec, overrides) {
    const a = analyze(spec), st = a.stats;
    const r = Sim.robot(Object.assign({ name: spec.name, color: spec.color, strategy: spec.brain.strategy, wedge: st.wedge }, overrides || {}));
    r.mass = Math.max(0.05, a.mass / 1000);
    r.grip = st.grip; r.motorF = st.motorF; r.maxV = st.maxV; r.maxW = 7 * st.turn;
    r.attackDist = st.range > 0 ? Math.min(st.range, spec.brain.attack || st.range) : 0;
    r.cone = st.cone * Math.PI / 180;
    r.lineMask = [st.lineN >= 1, st.lineN >= 2];
    if (!st.canMove) r.disabled = 'Не может двигаться: ' + st.why[0];
    r.maxHp = r.hp = hpOf(spec); if (spec.slots.weapon && WEAPONS[spec.slots.weapon]) r.weapon = Object.assign({}, WEAPONS[spec.slots.weapon]);
    r.spec = spec; r.analysis = a;
    if (window.Abilities) Abilities.attach(r, spec);
    return r;
  }

  /* ---------- Сохранение ---------- */
  /* Saqlangan yozuvni tekshiradi: buzilgan yoki eski versiyadan qolgan ma'lumot sahifani qulatmasin */
  function sane(r) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.slots || typeof r.slots !== 'object') return null;
    for (const k of Object.keys(r.slots)) { const sl = SLOTS.find(x => x.id === k); if (!sl || !sl.opts.includes(r.slots[k])) delete r.slots[k]; }
    r.name = String(r.name || 'Робот').slice(0, 24);
    if (!/^#[0-9a-f]{6}$/i.test(r.color)) r.color = '#FF6A3D';
    r.extras = (Array.isArray(r.extras) ? r.extras : []).filter(e => typeof e === 'string' && P(e));
    r.stickers = (Array.isArray(r.stickers) ? r.stickers : []).filter(t => t && typeof t.id === 'string' && Array.isArray(t.p) && Array.isArray(t.n) && t.p.length >= 3 && t.n.length >= 3);
    r.abilities = (Array.isArray(r.abilities) ? r.abilities : []).filter(a => a && typeof a.id === 'string');
    if (!r.brain || !own(STRATS, r.brain.strategy)) r.brain = { strategy: 'charge', attack: 45 };
    if (!Array.isArray(r.history)) r.history = [];
    if (r.offsets && (typeof r.offsets !== 'object' || Array.isArray(r.offsets))) delete r.offsets;
    return r;
  }
  function loadAll() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.robots)) { d.robots = d.robots.map(sane).filter(Boolean); return d; } } catch (e) { } return { v: 1, robots: [] }; }
  function saveAll(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; }
    /* joy yetmasa — rasm keshi (qayta chizsa bo'ladigan ma'lumot) o'chiriladi va yana bir marta urinib ko'riladi */
    catch (e) { try { localStorage.removeItem(THUMB_KEY); store = {}; localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (_) { return false; } }
  }
  const strip = (spec) => { const c = JSON.parse(JSON.stringify(spec)); delete c.history; return c; };
  function list() { return loadAll().robots.sort((a, b) => b.updated - a.updated); }
  function get(id) { return loadAll().robots.find(r => r.id === id) || null; }
  function save(spec, { snapshot = true, label } = {}) {
    const d = loadAll(), i = d.robots.findIndex(r => r.id === spec.id), now = Date.now();
    const copy = strip(spec); copy.updated = now;
    const prev = i >= 0 ? d.robots[i] : null;
    copy.history = prev ? (prev.history || []) : [];
    /* o'zgarmagan robot qayta saqlansa, tarixga yangi nusxa qo'shilmaydi: aks holda 10 ta bir xil yozuv eski versiyalarni siqib chiqarardi */
    const sameAs = (h) => { if (!h || !h.spec) return false; const a = strip(copy), b = strip(h.spec); delete a.updated; delete b.updated; return JSON.stringify(a) === JSON.stringify(b); };
    if (snapshot && !sameAs(copy.history[0])) { copy.history = [{ at: now, label: label || 'Saqlandi', spec: strip(copy) }].concat(copy.history).slice(0, 10); }
    if (i >= 0) d.robots[i] = copy; else d.robots.push(copy);
    const ok = saveAll(d); spec.updated = now; spec.history = copy.history;
    return ok;
  }
  function remove(id) { const d = loadAll(); d.robots = d.robots.filter(r => r.id !== id); saveAll(d); }
  function duplicate(id) { const s = get(id); if (!s) return null; const c = strip(s); c.id = blank().id; c.name = s.name + ' (копия)'; c.created = c.updated = Date.now(); c.history = []; save(c, { label: 'Копия olindi' }); return c; }
  function saveDraft(spec) { try { localStorage.setItem(DRAFT, JSON.stringify(strip(spec))); } catch (e) { } }
  function loadDraft() { try { return sane(JSON.parse(localStorage.getItem(DRAFT))); } catch (e) { return null; } }
  function exportCode(spec) { const j = JSON.stringify(strip(Object.assign({}, spec, { history: [] }))); return 'SUMO1:' + btoa(unescape(encodeURIComponent(j))); }
  function importCode(code) {
    const m = String(code || '').replace(/\s+/g, '').match(/^SUMO1:([A-Za-z0-9+/=]+)$/); if (!m) throw new Error("Неверный код: он должен начинаться с SUMO1:");
    let s; try { s = JSON.parse(decodeURIComponent(escape(atob(m[1])))); } catch (e) { throw new Error("Код повреждён: проверьте, что он скопирован целиком."); }
    if (!s || typeof s !== 'object' || !s.slots) throw new Error("В коде не найден робот.");
    const c = Object.assign(blank(), { name: String(s.name || 'Import').slice(0, 24), color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : '#FF6A3D' });
    for (const sl of SLOTS) { const v = s.slots[sl.id]; if (v && sl.opts.includes(v)) c.slots[sl.id] = v; }
    c.extras = (Array.isArray(s.extras) ? s.extras : []).filter(e => P(e)).slice(0, 12);
    const num = (x, lim) => Math.max(-lim, Math.min(lim, Number.isFinite(+x) ? +x : 0));
    c.stickers = (Array.isArray(s.stickers) ? s.stickers : []).filter(t => t && Parts3D.STICKERS.some(x => x.id === t.id) && Array.isArray(t.p) && Array.isArray(t.n) && t.p.length >= 3 && t.n.length >= 3).slice(0, 12)
      .map(t => ({ id: t.id, p: t.p.slice(0, 3).map(x => num(x, 8)), n: t.n.slice(0, 3).map(x => num(x, 1)), s: Math.min(4, Math.max(1, +t.s || 2.4)), r: num(t.r, 7) })).filter(t => t.n.some(x => x));
    c.offsets = {};
    if (s.offsets && typeof s.offsets === 'object') for (const k of Object.keys(s.offsets).slice(0, 40)) { const o = s.offsets[k]; if (/^[A-Za-z0-9]{1,20}$/.test(k) && Array.isArray(o)) c.offsets[k] = [0, 1, 2, 3].map(i => Math.max(-8, Math.min(8, +o[i] || 0))); }
    c.abilities = (Array.isArray(s.abilities) ? s.abilities : []).filter(a => a && window.Abilities && Abilities.byId(a.id)).slice(0, 2).map(a => ({ id: a.id, trigger: own(Abilities.TRIGGERS, a.trigger) ? a.trigger : Abilities.byId(a.id).def }));
    if (s.brain && own(STRATS, s.brain.strategy)) c.brain = { strategy: s.brain.strategy, attack: Math.min(70, Math.max(10, +s.brain.attack || 45)) };
    return c;
  }

  /* ---------- Сборка 3D-модели ---------- */
  /* Робот koordinatasi: old +x, chap +z, sm. Plita ustki yuzasi y=1,0; akril qavat ustki yuzasi y=2,95. */
  const DECK_Y = 2.95;
  const PIN = { nano: 0.85, esp32: 0.85, tb6612: 0.85, startmod: 0.6, cap: 0.3, promini: 0.85, stm32: 0.85, drv8833: 0.85 };
  const EXTRA_ANCHORS = {
    top: [[0.6, 5.25, 0], [-2.2, 5.25, 0], [-0.8, 5.25, 2.3], [-0.8, 5.25, -2.3], [1.8, 5.25, 2.0]],
    deck: [[1.3, DECK_Y, 1.9], [-3.9, DECK_Y, 0.2], [0.3, DECK_Y, 3.3], [2.1, DECK_Y, -0.5], [-0.2, DECK_Y, -3.4], [-3.0, DECK_Y, 2.0]],
    bottom: [[0.8, 0.32, 0], [-0.6, 0.32, 1.6], [-0.6, 0.32, -1.6]],
    back: [[-5.6, 1.0, 0], [-5.6, 1.0, 2.5]],
    front: [[5.4, 1.0, 0], [5.4, 1.0, 2.5]],
  };
  const EXTRA_KIND = { magnet: 'bottom', caster: 'bottom', solar: 'top', propeller: 'top', fan: 'top', ledstrip: 'top', speaker: 'top', pump: 'back', aapack: 'back', bat9v: 'back', breadboard: 'top', camera: 'top', l298n: 'top', esp32: 'top', lipo: 'back', track: 'back', wheel: 'back', n20: 'deck', coreless: 'deck', servo: 'top', plate: 'top', wedge: 'back', blade: 'back', shell: 'top', screws: 'deck', jumpers: 'deck', ballast: 'bottom', carbon: 'top', antenna: 'top', flash: 'top', eyes8x8: 'top', rpi: 'top', shellStealth: 'top', tcs: 'bottom', qre: 'bottom', aqpump: 'back', powerbank: 'back', cell18650: 'back', lipo1: 'back', lipo3: 'back', microsw: 'back', mecanum: 'back', wheel40: 'back', wheelPU: 'back', wedge2: 'back', bumper: 'back', n20fast: 'deck', n20power: 'deck' };

  function build3D(spec, opt = {}) {
    Parts3D.init(); const T = THREE, U = Parts3D.util;
    const root = new T.Group(), items = {}, s = spec.slots;
    const put = (key, partId, pos, o = {}) => {
      const obj = Parts3D.byId(partId).build(); const h = new T.Group(); h.add(obj);
      if (o.rotY) obj.rotation.y = o.rotY; if (o.rotX) obj.rotation.x = o.rotX; if (o.rotZ) obj.rotation.z = o.rotZ; if (o.scale) obj.scale.set(...o.scale);
      h.position.set(...pos); h.userData = { key, part: partId }; obj.traverse(m => { m.userData.key = key; });
      root.add(h); items[key] = h; return h;
    };
    if (s.chassis) put('chassis', s.chassis, [0, s.chassis === 'carbon' ? 0.75 : 0.7, 0]);
    if (['wedge', 'wedge2', 'wedgeRubber'].includes(s.front)) put('front', s.front, [3.9, 0, 0]);
    if (s.front === 'plow') put('front', 'plow', [4.0, 0, 0]);
    { const fx0 = ['wedge', 'wedge2', 'wedgeRubber', 'plow', 'bumper'].includes(s.front) ? 1.3 : 0; const wp = { flipper: [4.1, 0, 0], drumFront: [5.0, 0, 0], discSpinner: [3.0, 3.1, 0], hammer: [-1.5, 3.1, 0], forks: [4.5, 0, 0], flamethrower: [1.8, 3.1, 0], vertSpinner: [3.3, 0, 0], spike: [3.9, 0, 0], shocker: [4.2, 0, 0] }[s.weapon]; if (wp && ['flipper', 'drumFront', 'forks', 'spike', 'shocker', 'vertSpinner'].includes(s.weapon)) wp[0] += fx0; if (wp) put('weapon', s.weapon, wp); }
    if (s.front === 'bumper') put('front', 'bumper', [4.3, 0, 0]);
    if (s.front === 'blade') put('front', 'blade', [4.7, 0, 0]);
    if (s.motors) { put('motorL', s.motors, [-2.0, s.motors === 'servo' ? 1.0 : 1.0, 2.0], { rotY: s.motors === 'servo' ? Math.PI / 2 : 0 }); put('motorR', s.motors, [-2.0, 1.0, -2.0], { rotY: s.motors === 'servo' ? -Math.PI / 2 : Math.PI }); }
    if (['wheel', 'wheelPU', 'wheelFoam', 'wheelSil'].includes(s.drive)) { put('driveL', s.drive, [-2.0, 0, 4.4]); put('driveR', s.drive, [-2.0, 0, -4.4]); }
    if (s.drive === 'wheel40') { put('driveL', 'wheel40', [-2.0, -0.5, 4.4]); put('driveR', 'wheel40', [-2.0, -0.5, -4.4]); }
    if (s.drive === 'mecanum') { put('driveL', 'mecanum', [-2.0, -0.9, 4.0]); put('driveR', 'mecanum', [-2.0, -0.9, -4.0]); }
    if (s.drive === 'legs6') put('driveL', 'legs6', [0, 0, 0]);
    if (s.drive === 'wheelBig60') { put('driveL', 'wheelBig60', [-2.0, 0, 4.9]); put('driveR', 'wheelBig60', [-2.0, 0, -4.9]); }
    if (s.drive === 'trackHeavy') { put('driveL', 'trackHeavy', [-0.6, 0, 4.6]); put('driveR', 'trackHeavy', [-0.6, 0, -4.6]); }
    if (s.drive === 'track') { put('driveL', 'track', [-0.6, 0, 4.45]); put('driveR', 'track', [-0.6, 0, -4.45]); }
    if (s.drive === 'caster') { put('driveL', 'caster', [-2.0, 0, 4.2]); put('driveR', 'caster', [-2.0, 0, -4.2]); }
    if (s.drive === 'propeller') { put('driveL', 'propeller', [-2.0, 1.6, 4.6], { rotX: Math.PI / 2 }); put('driveR', 'propeller', [-2.0, 1.6, -4.6], { rotX: -Math.PI / 2 }); }
    if (['lipo', 'lipo3', 'lipo1', 'lipo2s1000', 'lifepo4', 'nimh'].includes(s.power)) put('power', s.power, [0.2, 1.0, 0], { rotY: Math.PI / 2 });
    if (s.power === 'cell18650') put('power', 'cell18650', [0.2, 1.0, 0], { rotY: Math.PI / 2 });
    if (s.power === 'powerbank') put('power', 'powerbank', [0.0, 1.0, 0], { rotY: Math.PI / 2 });
    if (s.power === 'aapack') put('power', 'aapack', [0.0, 1.0, 0], { rotY: Math.PI / 2, scale: [1, 1, 1] });
    if (s.power === 'bat9v') put('power', 'bat9v', [0.4, 1.0, 0], { rotY: Math.PI / 2 });
    if (s.power === 'solar') put('power', 'solar', [-0.6, 5.25, 0]);
    const lineN = s.line ? optCount(s.line) : 0;
    const lp = s.line ? optPart(s.line) : 'tcrt';
    if (lineN >= 1) put('lineL', lp, lp === 'qre' ? [3.0, 1.0, 3.6] : [2.0, 1.0, 3.4], { rotY: Math.PI / 2 });
    if (lineN >= 2) put('lineR', lp, lp === 'qre' ? [3.0, 1.0, -3.6] : [2.0, 1.0, -3.4], { rotY: Math.PI / 2 });
    const needDeck = s.brain || s.driver || s.sensor || s.switch || s.start;
    if (needDeck && s.chassis) {
      const M = U.mats(), d = new T.Group();
      d.add(U.B(9.4, 0.2, 9.4, new T.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.25, roughness: 0.05 }), 0, -0.1, 0));
      for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) d.add(U.C(0.25, 1.85, M.brass, x, -1.0, z, 'y', 6));
      d.position.set(0, DECK_Y, 0); d.userData = { key: 'deck' }; d.traverse(m => { m.userData.key = 'deck'; }); root.add(d); items.deck = d;
    }
    const onDeck = (id) => DECK_Y - (PIN[id] || 0);
    if (s.brain) put('brain', s.brain, [s.brain === 'esp32' ? -1.4 : s.brain === 'rpi' ? -0.6 : -1.6, s.brain === 'rpi' ? DECK_Y : onDeck(s.brain), 0], { rotY: Math.PI / 2 });
    if (s.driver === 'tb6612' || s.driver === 'drv8833') put('driver', s.driver, [1.3, onDeck(s.driver), -2.3]);
    if (s.driver === 'l298n') put('driver', 'l298n', [1.5, DECK_Y, -2.4]);
    if (s.driver === 'breadboard') put('driver', 'breadboard', [1.3, DECK_Y, -2.4], { rotY: Math.PI / 2 });
    if (s.sensor === 'hcsr04') put('sensor', 'hcsr04', [3.1, DECK_Y, 0], { rotY: Math.PI / 2 });
    if (s.sensor === 'vl53' || s.sensor === 'vl53l1') put('sensor', s.sensor, [3.7, DECK_Y, 0], { rotY: Math.PI / 2 });
    if (s.sensor === 'sharp') put('sensor', 'sharp', [3.2, DECK_Y, 0], { rotY: Math.PI / 2 });
    if (s.sensor === 'camera') put('sensor', 'camera', [3.3, DECK_Y + 1.8, 0], { rotZ: -Math.PI / 2 });
    if (s.switch) put('switch', 'switch', [-4.0, DECK_Y, 3.3]);
    if (s.start) put('start', 'startmod', [-4.0, onDeck('startmod'), -3.4]);
    const used = { top: 0, deck: 0, bottom: 0, back: 0 };
    spec.extras.forEach((e, i) => {
      let kind = EXTRA_KIND[e] || 'deck'; const list = EXTRA_ANCHORS[kind]; const p = list[used[kind]++ % list.length];
      put('extra' + i, e, [p[0], kind === 'deck' ? DECK_Y - (PIN[e] || 0) : p[1], p[2]], { rotY: kind === 'top' ? 0.3 * i : 0 });
    });
    // korpus
    let shellH = null;
    if (s.shell) {
      /* qora karbon korpus, robot rangi — chiziq va belgilarda (Parts3D.shellBody) */
      const sh = Parts3D.shellBody(s.shell, spec.color || '#FF6A3D', 0.776, 1.4); sh.scale.set(0.776, 1.4, 1);
      shellH = new T.Group(); shellH.add(sh); shellH.position.set(-1.1, 1.0, 0); shellH.userData = { key: 'shell', part: 'shell' };
      /* materiallar har bir robot uchun alohida nusxa: bezak detallari (boltlar, tikanlar) umumiy Parts3D materiallaridan foydalanadi,
         shaffof rejim esa ularni butun saytdagi detallar uchun shaffof qilib qo'yardi */
      sh.traverse(m => { m.userData.key = 'shell'; m.userData.isShell = true; if (m.isMesh) { m.material = m.material.clone(); m.material.userData.op = m.material.opacity; } });
      root.add(shellH); items.shell = shellH;
      for (const st of spec.stickers || []) addSticker(shellH, st);
    }
    // o'quvchi ko'chirgan детали: [dx, dy, dz, burilish]
    const off = spec.offsets || {};
    for (const k in off) {
      const hld = items[k], o = off[k]; if (!hld || k === 'chassis' || !Array.isArray(o)) continue;
      hld.position.x += +o[0] || 0; hld.position.y += +o[1] || 0; hld.position.z += +o[2] || 0;
      if (o[3]) hld.children[0].rotation.y += +o[3];
    }
    // o'lcham (korpus va stikerlarsiz)
    /* effektlar (masalan, olov purkagichning alangasi) o'lchashda hisobga olinmaydi: aks holda robot "o'lchamga sig'maydi" deb chiqardi */
    const fxs = []; root.traverse(o => { if (o.userData.fx && o.parent) fxs.push([o, o.parent]); }); fxs.forEach(([o, par]) => par.remove(o));
    const bb = new T.Box3();
    for (const k in items) { if (k === 'shell') continue; bb.expandByObject(items[k]); }
    if (shellH) bb.expandByObject(shellH.children[0]);
    fxs.forEach(([o, par]) => par.add(o));
    const size = bb.isEmpty() ? { x: 0, y: 0, z: 0 } : { x: bb.max.x - bb.min.x, y: bb.max.y - bb.min.y, z: bb.max.z - bb.min.z };
    // simlar
    const wires = new T.Group(); root.add(wires);
    if (opt.wires !== false) buildWires(wires, items);
    return { root, items, shell: shellH, size, wires,
      setShellMode(mode) { if (!shellH) return; shellH.children[0].traverse(m => { if (m.isMesh) { const solid = mode === 'solid', op = m.material.userData.op == null ? 1 : m.material.userData.op, tr = !solid || op < 1; if (m.material.transparent !== tr) { m.material.transparent = tr; m.material.needsUpdate = true; } m.material.opacity = solid ? op : 0.2; m.material.depthWrite = solid && op >= 1; m.castShadow = solid; } }); },
    };
  }

  function addSticker(shellH, st) {
    const T = THREE, m = Parts3D.stickerMesh(st.id, st.s || 2.4);
    const n = new T.Vector3(...st.n).normalize();
    m.position.set(...st.p).addScaledVector(n, 0.02);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n);
    if (st.r) m.rotateZ(st.r);
    m.userData.sticker = st; shellH.add(m); return m;
  }

  function topOf(h) { const b = new THREE.Box3().setFromObject(h); const c = b.getCenter(new THREE.Vector3()); return [c.x, b.max.y + 0.05, c.z]; }
  function buildWires(group, items) {
    const U = Parts3D.util, pairs = [];
    const link = (a, b, color) => { if (items[a] && items[b]) pairs.push([a, b, color]); };
    link('power', 'switch', 0xd8322f); link('switch', 'driver', 0xd8322f); link('switch', 'brain', 0xd8322f);
    if (!items.switch) { link('power', 'driver', 0xd8322f); link('power', 'brain', 0xd8322f); }
    link('power', 'brain', 0x1a1a1a);
    link('brain', 'driver', 0xf2c230); link('driver', 'motorL', 0xf08a1c); link('driver', 'motorR', 0xeceef1);
    link('brain', 'sensor', 0x2c6fd1); link('brain', 'lineL', 0xa855f7); link('brain', 'lineR', 0xa855f7); link('brain', 'start', 0x8a8f98);
    pairs.forEach(([a, b, c], i) => {
      const pa = topOf(items[a]), pb = topOf(items[b]); const off = (i % 3 - 1) * 0.35;
      pa[2] += off; pb[2] += off;
      const mid = [(pa[0] + pb[0]) / 2, Math.max(pa[1], pb[1]) + 1.0, (pa[2] + pb[2]) / 2];
      group.add(U.wire([pa, [pa[0], pa[1] + 0.5, pa[2]], mid, [pb[0], pb[1] + 0.5, pb[2]], pb], c, 0.065));
    });
  }

  /* ---------- Rasm (thumbnail) ---------- */
  /* Bitta rasm ≈ 0,3 s (birinchisi — bir necha soniya: shaderlar tayyorlanadi), shuning uchun:
     — tayyor shablonlar rasmi oldindan chizilgan fayl (img/tpl/*.webp, scripts/garage-thumbs.mjs);
     — saqlangan robotlar rasmi brauzer xotirasida keshlanadi va navbat bilan, sahifani to'xtatmasdan chiziladi. */
  const THUMB_VER = 4, THUMB_KEY = 'sumoarena-thumbs-v' + THUMB_VER, THUMB_MAX = 16;
  let tr = null, ts = null, tc = null, stage = null; const thumbCache = new Map();
  let store = null;
  const thumbStore = () => { if (!store) { try { store = JSON.parse(localStorage.getItem(THUMB_KEY)) || {}; } catch (e) { store = {}; } } return store; };
  const hash = (str) => { let a = 2166136261, b = 5381; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const thumbKey = (spec, w) => JSON.stringify([spec.slots, spec.extras, spec.stickers, spec.color, spec.offsets || 0]) + (w && w !== 640 ? '@' + w : '');
  function remember(k, url) {
    const st = thumbStore(); st[k] = [Date.now(), url];
    const ks = Object.keys(st); if (ks.length > THUMB_MAX) ks.sort((p, q) => st[p][0] - st[q][0]).slice(0, ks.length - THUMB_MAX).forEach(x => delete st[x]);
    try { localStorage.setItem(THUMB_KEY, JSON.stringify(st)); } catch (e) { store = {}; try { localStorage.removeItem(THUMB_KEY); } catch (_) { } }
  }
  /* Keshdagi rasm (bo'lsa) — 3D chizmasdan, darhol */
  function thumbCached(spec, w) {
    const key = thumbKey(spec, w); if (thumbCache.has(key)) return thumbCache.get(key);
    const hit = thumbStore()[hash(key)]; if (hit) { thumbCache.set(key, hit[1]); return hit[1]; }
    return undefined;
  }
  function thumb(spec, w = 640, h = 480) {
    const key = thumbKey(spec, w), old = thumbCached(spec, w);
    if (old !== undefined) return old;
    const T = THREE; thumbGL();
    tr.setSize(w, h); tc.aspect = w / h; tc.updateProjectionMatrix();
    const r = build3D(spec, { wires: false }); ts.add(r.root);
    const b = new T.Box3().setFromObject(r.root);
    if (b.isEmpty()) { ts.remove(r.root); thumbCache.set(key, null); return null; }
    const c = b.getCenter(new T.Vector3()), sp = b.getBoundingSphere(new T.Sphere());
    stage.position.set(c.x, 0, c.z); stage.scale.setScalar(Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.63);
    const d = sp.radius / Math.sin(T.MathUtils.degToRad(15)) * 0.98, dir = new T.Vector3(1.0, 0.72, 1.05).normalize();
    c.y *= 0.72; tc.position.copy(c).addScaledVector(dir, d); tc.lookAt(c); stage.visible = true; tr.render(ts, tc);
    let url = tr.domElement.toDataURL('image/webp', 0.9); if (url.indexOf('data:image/webp') !== 0) url = tr.domElement.toDataURL('image/png');
    ts.remove(r.root); freeTree(r.root);
    thumbCache.set(key, url); if (w === 640) remember(hash(key), url); return url;
  }
  function thumbGL() {
    const T = THREE; if (tr) return;
    {
      tr = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); tr.setPixelRatio(1); ts = new T.Scene(); Parts3D.studio(tr, ts); tc = new T.PerspectiveCamera(30, 4 / 3, 0.1, 400);
      /* aylana sahna: robot ostidagi ingichka halqa (arena va dars sahnalaridagi kabi) */
      stage = new T.Group();
      const ring = (r0, r1, op) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 72), new T.MeshBasicMaterial({ color: 0xE8EEF7, transparent: true, opacity: op, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; stage.add(m); };
      ring(0, 1, 0.045); ring(0.985, 1, 0.5); ring(1.07, 1.078, 0.22); ts.add(stage);
    }
  }
  /* Rasmni <img> ga qo'yadi: keshda bo'lsa darhol, bo'lmasa navbat bilan (har kadrda ko'pi bilan bitta robot) */
  const thumbQueue = []; let thumbBusy = false;
  function thumbInto(img, spec, onEmpty, w = 640) {
    const put = (u) => { if (u) img.src = u; else if (onEmpty) onEmpty(); };
    const hit = thumbCached(spec, w); if (hit !== undefined) { put(hit); return; }
    thumbQueue.push([img, spec, put, w]); if (thumbBusy) return; thumbBusy = true;
    const next = () => {
      let job; while ((job = thumbQueue.shift()) && !job[0].isConnected);
      if (!job) { thumbBusy = false; return; }
      try { job[2](thumb(job[1], job[3], Math.round(job[3] * 0.75))); } catch (e) { console.error(e); }
      setTimeout(() => requestAnimationFrame(next), 60);
    };
    setTimeout(() => requestAnimationFrame(next), 120);
  }
  const tplThumb = (key) => '/sumolab/img/tpl/' + key + '.webp?v=' + THUMB_VER;
  const partThumbs = {};
  function partThumb(id) {
    if (partThumbs[id]) return partThumbs[id];
    const T = THREE; thumbGL();
    stage.visible = false; tr.setSize(400, 300); tc.aspect = 4 / 3; tc.updateProjectionMatrix();
    const g = Parts3D.build(id); ts.add(g);
    const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()), sp = b.getBoundingSphere(new T.Sphere());
    tc.position.copy(c).addScaledVector(new T.Vector3(0.95, 0.75, 1.15).normalize(), sp.radius / Math.sin(T.MathUtils.degToRad(15)) * 1.2); tc.lookAt(c); tr.render(ts, tc);
    partThumbs[id] = tr.domElement.toDataURL('image/png'); ts.remove(g); freeTree(g);
    return partThumbs[id];
  }

  function toast(text) {
    const t = UI.h('div', { class: 'toast', role: 'status' }, text); document.body.append(t);
    setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 400); }, 2200);
  }
  const fmtDate = (t) => { const d = new Date(t); return d.toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }); };

  /* ---------- Umumiy 3D ko'ruvchi: studiya yorug'ligi, aylantirish, raycast, tozalash ---------- */
  function viewer(canvas, o = {}) {
    const T = THREE; Parts3D.init();
    const renderer = new T.WebGLRenderer({ canvas, antialias: !SumoPerf.low, alpha: true });
    renderer.setPixelRatio(SumoPerf.ratio());
    const scene = new T.Scene(); const studio = Parts3D.studio(renderer, scene);
    const gov = SumoPerf.governor(renderer, scene);
    const cam = new T.PerspectiveCamera(o.fov || 32, 1, 0.1, 2000);
    const orb = { th: o.th ?? 0.8, ph: o.ph ?? 1.05, r: o.r ?? 30, tg: new T.Vector3(0, o.ty ?? 2, 0), auto: o.auto ?? 0 };
    const goal = { th: orb.th, ph: orb.ph, r: orb.r, tg: orb.tg.clone(), on: false };
    const apply = () => { orb.ph = Math.max(0.12, Math.min(o.maxPh || 1.5, orb.ph)); cam.position.set(orb.tg.x + orb.r * Math.sin(orb.ph) * Math.sin(orb.th), orb.tg.y + orb.r * Math.cos(orb.ph), orb.tg.z + orb.r * Math.sin(orb.ph) * Math.cos(orb.th)); cam.lookAt(orb.tg); };
    let drag = null, moved = 0, idle = 0, alive = true, visible = true, last = performance.now();
    const pd = e => { drag = { x: e.clientX, y: e.clientY }; moved = 0; goal.on = false; idle = 0; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } };
    const pm = e => { if (!drag || v.locked) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); orb.th -= dx * 0.008; orb.ph -= dy * 0.008; drag = { x: e.clientX, y: e.clientY }; apply(); };
    const pu = e => { if (drag && moved < 6 && v.onClick) v.onClick(e); drag = null; };
    const wh = e => { if (v.locked) return; e.preventDefault(); goal.on = false; orb.r = Math.max(o.minR ?? 4, Math.min(o.maxR ?? 120, orb.r * Math.exp(e.deltaY * 0.0012))); apply(); };
    canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm); canvas.addEventListener('pointerup', pu); canvas.addEventListener('wheel', wh, { passive: false });
    const ro = new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(canvas);
    const v = { renderer, scene, cam, orb, studio, onFrame: null, onClick: o.onClick || null, locked: false,
      /* burchak eng qisqa yo'l bilan: avtomatik aylanishdan keyin kamera bir necha marta orqaga aylanib ketmasin */
      focus(tg, r, th, ph) { goal.tg.set(...tg); goal.r = r; goal.th = th == null ? orb.th : orb.th + Math.atan2(Math.sin(th - orb.th), Math.cos(th - orb.th)); goal.ph = ph ?? orb.ph; goal.on = true; },
      raycast(e, objs) { const b = canvas.getBoundingClientRect(); const m = new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); const rc = new T.Raycaster(); rc.setFromCamera(m, cam); return rc.intersectObjects(objs, true); },
      project(p) { const q = p.clone().project(cam); return { x: (q.x + 1) / 2 * canvas.clientWidth, y: (1 - q.y) / 2 * canvas.clientHeight, z: q.z }; },
      apply,
      dispose() { alive = false; ro.disconnect(); io.disconnect(); canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm); canvas.removeEventListener('pointerup', pu); canvas.removeEventListener('wheel', wh);
        scene.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) [].concat(x.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
        if (scene.environment) scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
    };
    function loop(now) {
      if (!alive) return; requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!visible) return;
      if (!drag) { idle += dt; if (orb.auto && idle > 3 && !goal.on) { orb.th += orb.auto * dt; apply(); } }
      if (goal.on) { const k = 1 - Math.exp(-dt * 4); orb.th += (goal.th - orb.th) * k; orb.ph += (goal.ph - orb.ph) * k; orb.r += (goal.r - orb.r) * k; orb.tg.lerp(goal.tg, k); apply(); if (Math.abs(goal.r - orb.r) < 0.02 && orb.tg.distanceTo(goal.tg) < 0.01 && Math.abs(goal.th - orb.th) < 0.002) goal.on = false; }
      /* Kamera matritsalari shu kadr uchun yangilanadi: aks holda ekrandagi belgilar (raqamlar) bir kadr eski
         kamera bo'yicha joylashib, aylantirganda robotdan ortda qolardi */
      cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      try { v.onFrame && v.onFrame(dt, now / 1000); } catch (err) { console.error(err); v.onFrame = null; }
      renderer.render(scene, cam); gov();
    }
    apply(); requestAnimationFrame(loop);
    return v;
  }
  /* Sahnadan olingan modelning videoxotirasini bo'shatadi: geometriya va teksturalar. Materiallar qoladi — ularning bir qismi
     Parts3D da umumiy, o'chirilsa shaderlar qayta tayyorlanardi; tekstura keyin kerak bo'lsa, o'zi qayta yuklanadi */
  function freeTree(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) [].concat(x.material).forEach(m => { if (m.map && !m.map.userData.shared) m.map.dispose(); }); }); }
  /* Robotning haqiqiy o'lchami (sm): qoidaga moslikni garaj va turnir ham ustaxonadagi kabi tekshirishi uchun. Natija eslab qolinadi */
  const sizeCache = new Map();
  function sizeOf(spec) {
    const key = JSON.stringify([spec.slots, spec.extras, spec.offsets || 0]);
    if (sizeCache.has(key)) return sizeCache.get(key);
    let size = null; try { const b = build3D(spec, { wires: false }); size = b.size; freeTree(b.root); } catch (e) { /* o'lchab bo'lmadi — o'lcham tekshirilmaydi */ }
    if (sizeCache.size > 300) sizeCache.clear();
    sizeCache.set(key, size); return size;
  }
  /* Korpus tomining balandligi (korpus ushlagichi koordinatasida, sm): stikerlar shu yuzada turadi */
  const shellTop = (kind) => ({ shellLite: 2.2, shellRam: 3.4, shellDome: 3.6 }[kind] || 3.0) * 1.4 + 0.01;
  function disposeTree(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) [].concat(x.material).forEach(m => { if (m.map && !m.map.userData.shared) m.map.dispose(); m.dispose(); }); }); }

  /* Готовые соперники для арены */
  const BOTS = TEMPLATES.filter(t => t.key !== 'empty').map(t => { const s = t.make(); s.id = 'bot-' + t.key; s.bot = true; return s; });

  return { SLOTS, STRATS, COLORS, TEMPLATES, BOTS, optPart, optCount, blank, mass, analyze, simConfig, list, get, save, remove, duplicate, saveDraft, loadDraft, exportCode, importCode, build3D, addSticker, shellTop, sizeOf, freeTree, thumb, thumbInto, tplThumb, partThumb, toast, fmtDate, viewer, disposeTree };
})();

