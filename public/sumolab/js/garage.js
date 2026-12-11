/* js/garage.js */
/* Гараж: характеристики робота, расчёты, сохранение и сборка из деталей в 3D. */
window.Garage = (function () {
  const P = (id) => Parts3D.byId(id);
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
  const COLORS = ['#F97316', '#5B8CFF', '#22C55E', '#EAB308', '#A855F7', '#EF4444', '#14B8A6', '#E5E7EB', '#1F2937', '#EC4899'];

  function blank(name) {
    return { v: 1, id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name || 'Новый робот', color: '#F97316',
      slots: {}, extras: [], stickers: [], abilities: [], brain: { strategy: 'charge', attack: 45 }, created: Date.now(), updated: Date.now(), history: [] };
  }
  const TEMPLATES = [
    { key: 'empty', name: "Пустой (с нуля)", desc: "Hech narsa нет — hammasini o'zingiz tanlaysiz. Qo'llanma bilan eng yaxshisi.", make: () => blank('Мой робот') },
    { key: 'classic', name: 'Классический мини-сумо', desc: "Правильно собранный робот: N20, LiPo, TB6612, HC-SR04, 2 датчика линии, pona.", make: () => Object.assign(blank('Орёл'), { color: '#5B8CFF',
      slots: { chassis: 'plate', motors: 'n20', drive: 'wheel', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge', switch: 'switch', start: 'startmod', shell: 'shell' },
      extras: ['cap'], stickers: [{ id: 'eyes', p: [1.3, 4.21, 0], n: [0, 1, 0], s: 2.6 }], abilities: [{ id: 'turbo', trigger: 'near' }, { id: 'lift', trigger: 'near' }], brain: { strategy: 'charge', attack: 50 } }) },
    { key: 'tank', name: 'Гусеничный танк', desc: "Гусеницы, драйвер L298N и батареи AA: тяжёлая и сильная конструкция, но медленная.", make: () => Object.assign(blank('Сталь'), { color: '#6B7280',
      slots: { chassis: 'plate', motors: 'n20', drive: 'track', power: 'aapack', brain: 'nano', driver: 'l298n', sensor: 'sharp', line: 'tcrt:2', front: 'blade', switch: 'switch', shell: 'shell' },
      extras: ['magnet', 'magnet'], stickers: [{ id: 'tiger', p: [-1.7, 4.21, 0], n: [0, 1, 0], s: 2.8 }], abilities: [{ id: 'anchor', trigger: 'push' }, { id: 'eagle', trigger: 'start' }], brain: { strategy: 'counter', attack: 40 } }) },
    { key: 'light', name: 'Лёгкий и манёвренный', desc: 'Лазерный датчик, ESP32, korpussiz. Быстро поворачивает, но имеет небольшую массу.', make: () => Object.assign(blank('Молния'), { color: '#EAB308',
      slots: { chassis: 'plate', motors: 'n20', drive: 'wheel', power: 'lipo', brain: 'esp32', driver: 'tb6612', sensor: 'vl53', line: 'tcrt:2', front: 'wedge', switch: 'switch', start: 'startmod' },
      extras: ['mpu', 'ledstrip', 'fan', 'cap'], stickers: [], abilities: [{ id: 'fly', trigger: 'near' }, { id: 'overclock', trigger: 'start' }], brain: { strategy: 'dodge', attack: 55 } }) },
    { key: 'broken', name: 'Ошибки robot', desc: "Намеренно собран с ошибками: 9 V batareya, maket plata, kamera, havo vinti... Tuzatib ko'ring!", make: () => Object.assign(blank('Ошибки'), { color: '#EF4444',
      slots: { chassis: 'plate', motors: 'servo', drive: 'propeller', power: 'bat9v', brain: 'nano', driver: 'breadboard', sensor: 'camera', front: 'blade', shell: 'shell' },
      extras: ['speaker', 'solar', 'bt'], stickers: [], brain: { strategy: 'charge', attack: 40 } }) },
  ];


  /* --- новые шаблоны и русификация --- */
  (function () {
    const RUT = { empty: ['Пустой (с нуля)', 'Ничего нет — выбираете всё сами. Лучше всего вместе с подсказками.', 'Мой робот'],
      classic: ['Классический мини-сумо', 'Правильно собранный робот: N20, LiPo, TB6612, HC-SR04, 2 датчика линии, клин.', 'Орёл'],
      tank: ['Гусеничный танк', 'Гусеницы, L298N и AA-батареи: тяжёлый и сильный, но медленный.', 'Броня'],
      light: ['Лёгкий и шустрый', 'Лазерный датчик, ESP32, без корпуса. Быстро поворачивает, но лёгкий.', 'Молния'],
      broken: ['Робот с ошибками', 'Нарочно собран с ошибками: батарея 9 В, макетная плата, камера, воздушный винт… Попробуйте исправить!', 'Ошибки'] };
    for (let i = TEMPLATES.length - 1; i >= 0; i--) if (TEMPLATES[i].key === 'broken') TEMPLATES.splice(i, 1);
    TEMPLATES.forEach(t => { const r = RUT[t.key]; if (r) { t.name = r[0]; t.desc = r[1]; const mk = t.make; t.make = () => { const x = mk(); x.name = r[2]; return x; }; } });
    const E = [0, 4.21, 0], N = [0, 1, 0];
    const mk = (key, name, desc, rname, color, slots, extras, abilities, strategy, attack, st) => ({ key, name, desc, make: () => Object.assign(blank(rname), { color, slots, extras, stickers: st ? [{ id: st, p: E, n: N, s: 2.6 }] : [], abilities, brain: { strategy, attack } }) });
    TEMPLATES.push(
      mk('sprinter', 'Спринтер', 'Быстрые N20 1:50, большие колёса 40 мм и гироскоп: разгоняется и бьёт первым.', 'Стрела', '#F97316',
        { chassis: 'plate', motors: 'n20fast', drive: 'wheel40', power: 'lipo', brain: 'esp32', driver: 'tb6612', sensor: 'vl53l1', line: 'qre:2', front: 'wedge', switch: 'switch', start: 'startmod' },
        ['mpu', 'cap', 'heatsink'], [{ id: 'dash', trigger: 'see' }, { id: 'turbo', trigger: 'near' }], 'charge', 60, 'bolt'),
      mk('bulldozer', 'Бульдозер', 'Мощные N20 1:150, уретановые шины, балласт и двухъярусный клин: толкает всё на пути.', 'Бульдозер', '#EAB308',
        { chassis: 'plate', motors: 'n20power', drive: 'wheelPU', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge2', switch: 'switch', start: 'startmod', shell: 'shell' },
        ['ballast', 'cap'], [{ id: 'ram', trigger: 'push' }, { id: 'shield', trigger: 'push' }], 'charge', 45, 'tiger'),
      mk('ghost', 'Призрак', 'Скошенный корпус «стелс» плохо виден ультразвуку. Уходит от удара и бьёт сбоку.', 'Призрак', '#94A3B8',
        { chassis: 'carbon', motors: 'n20', drive: 'wheelPU', power: 'lipo', brain: 'promini', driver: 'tb6612', sensor: 'sharp', line: 'tcrt:2', front: 'wedge', switch: 'switch', start: 'startmod', shell: 'shellStealth' },
        ['cap'], [{ id: 'stealth', trigger: 'see' }, { id: 'drift', trigger: 'near' }], 'dodge', 50, 'owl'),
      mk('hawk', 'Ястреб', 'Вентилятор даёт тягу для прыжка через соперника. Лазерный датчик ищет цель издалека.', 'Ястреб', '#38BDF8',
        { chassis: 'plate', motors: 'n20', drive: 'wheel', power: 'lipo', brain: 'esp32', driver: 'tb6612', sensor: 'vl53l1', line: 'tcrt:2', front: 'wedge', switch: 'switch', start: 'startmod' },
        ['fan', 'mpu', 'cap'], [{ id: 'fly', trigger: 'near' }, { id: 'radar', trigger: 'start' }], 'dodge', 55, 'eagle'),
      mk('fortress', 'Крепость', 'Гусеницы, два неодимовых магнита и балласт: почти невозможно сдвинуть с места.', 'Крепость', '#475569',
        { chassis: 'plate', motors: 'n20power', drive: 'track', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'blade', switch: 'switch', shell: 'shell' },
        ['magnet', 'magnet', 'ballast'], [{ id: 'magnetGrip', trigger: 'push' }, { id: 'anchor', trigger: 'edge' }], 'counter', 40, 'bear'),
      mk('trickster', 'Хитрец', 'Глушит ультразвуковые датчики и пускает масляное пятно. Ждёт и контратакует.', 'Хитрец', '#A855F7',
        { chassis: 'plate', motors: 'n20', drive: 'wheelPU', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'plow', switch: 'switch', start: 'startmod', shell: 'shell' },
        ['cap', 'sideSkirt'], [{ id: 'jammer', trigger: 'see' }, { id: 'oil', trigger: 'near' }], 'counter', 45, 'fox'),
      mk('lastchance', 'Камикадзе', 'Острая тактика: «Таран» и «Отскок». Бьёт на скорости и отпрыгивает от края.', 'Камикадзе', '#EF4444',
        { chassis: 'plate', motors: 'n20fast', drive: 'wheelPU', power: 'lipo3', brain: 'stm32', driver: 'tb6612', sensor: 'vl53', line: 'qre:2', front: 'wedge', switch: 'switch', start: 'startmod' },
        ['cap', 'mpu', 'fuse'], [{ id: 'ram', trigger: 'start' }, { id: 'retreat', trigger: 'edge' }], 'charge', 65, 'flame'),
      mk('scorpion', 'Скорпион', 'Лёгкий и ловкий: прыжок над врагом и дрифт. Подходит для достижения «Лёгкий чемпион».', 'Скорпион', '#14B8A6',
        { chassis: 'plate', motors: 'n20', drive: 'wheel', power: 'lipo', brain: 'promini', driver: 'drv8833', sensor: 'vl53', line: 'tcrt:2', front: 'wedge', switch: 'switch' },
        ['mpu'], [{ id: 'dash', trigger: 'start' }, { id: 'retreat', trigger: 'near' }], 'dodge', 55, 'snake'),
      mk('sensor-guard', 'Защитник границы', 'Два датчика линии и передний дальномер помогают раньше замечать край ринга и не терять соперника.', 'Защитник', '#22C55E',
        { chassis: 'plate', motors: 'n20', drive: 'wheelPU', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'qre:2', front: 'wedge', switch: 'switch', start: 'startmod', shell: 'shell' },
        ['cap'], [{ id: 'retreat', trigger: 'edge' }, { id: 'shield', trigger: 'push' }], 'counter', 42, 'bear'),
      mk('compact', 'Компактный разведчик', 'Лёгкая двухколёсная платформа с быстрым лазерным датчиком. Подходит для манёвренного поиска соперника.', 'Разведчик', '#38BDF8',
        { chassis: 'carbon', motors: 'n20fast', drive: 'wheel', power: 'lipo', brain: 'promini', driver: 'drv8833', sensor: 'vl53', line: 'tcrt:2', front: 'wedge', switch: 'switch', start: 'startmod' },
        ['mpu', 'encoder'], [{ id: 'dash', trigger: 'see' }, { id: 'retreat', trigger: 'edge' }], 'dodge', 52, 'owl'),
      mk('traction', 'Тягач', 'Ставка на сцепление: мощные моторы, мягкие шины и низкий клин для устойчивого толкания.', 'Тягач', '#EAB308',
        { chassis: 'plate', motors: 'n20power', drive: 'wheelPU', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedgeRubber', switch: 'switch', start: 'startmod', shell: 'shell' },
        ['ballast', 'cap'], [{ id: 'ram', trigger: 'push' }, { id: 'anchor', trigger: 'edge' }], 'charge', 48, 'tiger'),
      mk('flamer', 'Огнемётчик', 'Боевой шаблон: огнемёт на дистанции и бронекорпус. Только режим «Бой роботов».', 'Огнемётчик', '#F97316',
        { chassis: 'plate', motors: 'n20mid', drive: 'wheelSil', power: 'lipo2s1000', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge', weapon: 'flamethrower', switch: 'switch', start: 'startmod', shell: 'shellRam' },
        ['cap'], [{ id: 'retreat', trigger: 'edge' }, { id: 'dash', trigger: 'see' }], 'patrol', 55, 'fox'),
      mk('vspinner', 'Вертикальник', 'Боевой шаблон: вертикальный спиннер подбрасывает и калечит соперника. Тяжёлый бронекорпус держит отдачу.', 'Вертикальник', '#EF4444',
        { chassis: 'plate', motors: 'tt', drive: 'wheelFoam', power: 'nimh', brain: 'nano', driver: 'l298n', sensor: 'sharp', line: 'tcrt:2', front: 'wedge', weapon: 'vertSpinner', switch: 'switch', start: 'startmod', shell: 'shellArmor' },
        ['fuse'], [{ id: 'ram', trigger: 'push' }, { id: 'shield', trigger: 'push' }], 'charge', 60, 'wolf'),
      mk('hexapod', 'Шестиног', 'Боевой шаблон: шесть ног, шипастый корпус и шип-таран. Медленный, но очень цепкий.', 'Шестиног', '#22C55E',
        { chassis: 'plate', motors: 'n20power', drive: 'legs6', power: 'lipo2s1000', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge', weapon: 'spike', switch: 'switch', start: 'startmod', shell: 'shellSpike' },
        ['cap', 'encoder'], [{ id: 'anchor', trigger: 'edge' }, { id: 'ram', trigger: 'push' }], 'ambush', 50, 'snake'),
      mk('tankbot', 'Танк-молот', 'Боевой шаблон: бронегусеницы, купол и молот сверху. Очень живучий.', 'Танк-молот', '#64748B',
        { chassis: 'plate', motors: 'tt', drive: 'trackHeavy', power: 'lipo2s1000', brain: 'nano', driver: 'l298n', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge2', weapon: 'hammer', switch: 'switch', start: 'startmod', shell: 'shellDome' },
        ['ballast'], [{ id: 'anchor', trigger: 'edge' }, { id: 'ram', trigger: 'push' }], 'counter', 45, 'bear'),
      mk('shockbot', 'Шокер', 'Боевой шаблон: быстрый робот с большими колёсами и шокером. Оглушает и добивает.', 'Шокер', '#FACC15',
        { chassis: 'carbon', motors: 'n20fast', drive: 'wheelBig60', power: 'lipo', brain: 'nano', driver: 'tb6612', sensor: 'vl53', line: 'tcrt:2', front: 'wedgeRubber', weapon: 'shocker', switch: 'switch', start: 'startmod', shell: 'shellCage' },
        ['cap', 'mpu'], [{ id: 'dash', trigger: 'see' }, { id: 'retreat', trigger: 'edge' }], 'zigzag', 65, 'bolt'),
      mk('discbot', 'Диск-убийца', 'Боевой шаблон: горизонтальный диск с мощным уроном, но с отдачей. Ищет соперника по следу.', 'Диск-убийца', '#A855F7',
        { chassis: 'plate', motors: 'n20mid', drive: 'wheelFoam', power: 'lipo3', brain: 'nano', driver: 'tb6612', sensor: 'sharp', line: 'tcrt:2', front: 'wedge', weapon: 'discSpinner', switch: 'switch', start: 'startmod', shell: 'shellRound' },
        ['cap', 'heatsink'], [{ id: 'dash', trigger: 'see' }, { id: 'retreat', trigger: 'edge' }], 'hunter', 60, 'shark'),
      mk('flipperbot', 'Подкидыватель', 'Боевой шаблон: клин плюс подкидыватель. Оружие работает только в режиме «Бой роботов», а в обычном сумо это просто быстрый робот с клином.', 'Подбрасыватель', '#FBBF24',
        { chassis: 'plate', motors: 'n20mid', drive: 'wheelFoam', power: 'lipo2s1000', brain: 'nano', driver: 'tb6612', sensor: 'hcsr04', line: 'tcrt:2', front: 'wedge', weapon: 'flipper', switch: 'switch', start: 'startmod', shell: 'shellRound' },
        ['cap', 'heatsink'], [{ id: 'dash', trigger: 'see' }, { id: 'retreat', trigger: 'edge' }], 'flipper', 50, 'bolt'),
      mk('drummer', 'Барабанщик', 'Боевой шаблон: барабан и тяжёлый корпус. Барабан действует только в режиме «Бой роботов».', 'Барабанщик', '#A3E635',
        { chassis: 'plate', motors: 'tt', drive: 'wheelSil', power: 'nimh', brain: 'nano', driver: 'l298n', sensor: 'sharp', line: 'tcrt:2', front: 'wedge', weapon: 'drumFront', switch: 'switch', start: 'startmod', shell: 'shellArmor' },
        ['ballast', 'fuse'], [{ id: 'ram', trigger: 'push' }, { id: 'anchor', trigger: 'edge' }], 'rush', 45, 'shark')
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
  function loadAll() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.robots)) return d; } catch (e) { } return { v: 1, robots: [] }; }
  function saveAll(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } }
  const strip = (spec) => { const c = JSON.parse(JSON.stringify(spec)); delete c.history; return c; };
  function list() { return loadAll().robots.sort((a, b) => b.updated - a.updated); }
  function get(id) { return loadAll().robots.find(r => r.id === id) || null; }
  function save(spec, { snapshot = true, label } = {}) {
    const d = loadAll(), i = d.robots.findIndex(r => r.id === spec.id), now = Date.now();
    const copy = strip(spec); copy.updated = now;
    const prev = i >= 0 ? d.robots[i] : null;
    copy.history = prev ? (prev.history || []) : [];
    if (snapshot) { copy.history.unshift({ at: now, label: label || 'Saqlandi', spec: strip(copy) }); copy.history = copy.history.slice(0, 10); }
    if (i >= 0) d.robots[i] = copy; else d.robots.push(copy);
    const ok = saveAll(d); spec.updated = now; spec.history = copy.history;
    return ok;
  }
  function remove(id) { const d = loadAll(); d.robots = d.robots.filter(r => r.id !== id); saveAll(d); }
  function duplicate(id) { const s = get(id); if (!s) return null; const c = strip(s); c.id = blank().id; c.name = s.name + ' (копия)'; c.created = c.updated = Date.now(); c.history = []; save(c, { label: 'Копия olindi' }); return c; }
  function saveDraft(spec) { try { localStorage.setItem(DRAFT, JSON.stringify(strip(spec))); } catch (e) { } }
  function loadDraft() { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch (e) { return null; } }
  function exportCode(spec) { const j = JSON.stringify(strip(Object.assign({}, spec, { history: [] }))); return 'SUMO1:' + btoa(unescape(encodeURIComponent(j))); }
  function importCode(code) {
    const m = String(code || '').replace(/\s+/g, '').match(/^SUMO1:([A-Za-z0-9+/=]+)$/); if (!m) throw new Error("Неверный код: он должен начинаться с SUMO1:");
    let s; try { s = JSON.parse(decodeURIComponent(escape(atob(m[1])))); } catch (e) { throw new Error("Код повреждён: проверьте, что он скопирован целиком."); }
    if (!s || typeof s !== 'object' || !s.slots) throw new Error("В коде не найден робот.");
    const c = Object.assign(blank(), { name: String(s.name || 'Import').slice(0, 24), color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : '#F97316' });
    for (const sl of SLOTS) { const v = s.slots[sl.id]; if (v && sl.opts.includes(v)) c.slots[sl.id] = v; }
    c.extras = (Array.isArray(s.extras) ? s.extras : []).filter(e => P(e)).slice(0, 12);
    c.stickers = (Array.isArray(s.stickers) ? s.stickers : []).filter(t => Parts3D.STICKERS.some(x => x.id === t.id) && Array.isArray(t.p) && Array.isArray(t.n)).slice(0, 12)
      .map(t => ({ id: t.id, p: t.p.slice(0, 3).map(Number), n: t.n.slice(0, 3).map(Number), s: Math.min(4, Math.max(1, +t.s || 2.4)) }));
    c.offsets = {};
    if (s.offsets && typeof s.offsets === 'object') for (const k of Object.keys(s.offsets).slice(0, 40)) { const o = s.offsets[k]; if (/^[A-Za-z0-9]{1,20}$/.test(k) && Array.isArray(o)) c.offsets[k] = [0, 1, 2, 3].map(i => Math.max(-8, Math.min(8, +o[i] || 0))); }
    c.abilities = (Array.isArray(s.abilities) ? s.abilities : []).filter(a => a && window.Abilities && Abilities.byId(a.id)).slice(0, 2).map(a => ({ id: a.id, trigger: Abilities.TRIGGERS[a.trigger] ? a.trigger : Abilities.byId(a.id).def }));
    if (s.brain && STRATS[s.brain.strategy]) c.brain = { strategy: s.brain.strategy, attack: Math.min(70, Math.max(10, +s.brain.attack || 45)) };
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

  function shellAlt(kind, color) {
    const U = Parts3D.util, T = THREE; const o = { shellRound: [9.8, 3.0, 9.8, 2.2, 0.0, 1], shellArmor: [9.8, 3.0, 9.8, 0.3, 0.7, 1], shellLite: [9.8, 2.2, 9.8, 0.8, 0.0, 0.5], shellRam: [9.8, 3.4, 9.8, 0.5, 0.8, 1], shellSpike: [9.8, 3.0, 9.8, 0.4, 0.7, 1], shellDome: [9.8, 3.6, 9.8, 3.2, 0.6, 1], shellCage: [9.8, 3.0, 9.8, 0.5, 0.6, 0.45] }[kind];
    const m = new T.MeshPhysicalMaterial({ color, roughness: kind === 'shellArmor' ? 0.35 : 0.5, metalness: o[4], clearcoat: 0.25, transparent: o[5] < 1, opacity: o[5] });
    const mesh = U.rbox(o[0], o[1], o[2], o[3], m); Parts3D.decorShell(kind, mesh, o[1]); return mesh;
  }
  function shellMesh(color) {
    const U = Parts3D.util, T = THREE, c = U.canvas(512, 512), x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 4) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fillRect(0, i, 512, 1.5); }
    const m = new T.MeshPhysicalMaterial({ map: U.tex(c), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    return U.rbox(9.8, 3.0, 9.8, 0.8, m);
  }

  function stealthMesh(color) {
    const T = THREE, U = Parts3D.util, sh = new T.Shape(); sh.moveTo(-4.9, 0); sh.lineTo(4.9, 0); sh.lineTo(3.2, 3.0); sh.lineTo(-3.6, 3.0); sh.closePath();
    const geo = new T.ExtrudeGeometry(sh, { depth: 9.8, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 }); geo.translate(0, 0, -4.9);
    const c = U.canvas(256, 256), x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 4) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fillRect(0, i, 256, 1.5); }
    const m = new T.Mesh(geo, new T.MeshPhysicalMaterial({ map: U.tex(c), roughness: 0.6, clearcoat: 0.2 })); m.castShadow = true; m.receiveShadow = true; return m;
  }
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
      const sh = s.shell === 'shellStealth' ? stealthMesh(spec.color || '#2b2f36') : ['shellRound', 'shellArmor', 'shellLite', 'shellRam', 'shellSpike', 'shellDome', 'shellCage'].includes(s.shell) ? shellAlt(s.shell, spec.color || '#F97316') : shellMesh(spec.color || '#F97316'); sh.scale.set(0.776, 1.4, 1);
      shellH = new T.Group(); shellH.add(sh); shellH.position.set(-1.1, 1.0, 0); shellH.userData = { key: 'shell', part: 'shell' };
      sh.traverse(m => { m.userData.key = 'shell'; m.userData.isShell = true; });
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
    const bb = new T.Box3();
    for (const k in items) { if (k === 'shell') continue; bb.expandByObject(items[k]); }
    if (shellH) bb.expandByObject(shellH.children[0]);
    const size = bb.isEmpty() ? { x: 0, y: 0, z: 0 } : { x: bb.max.x - bb.min.x, y: bb.max.y - bb.min.y, z: bb.max.z - bb.min.z };
    // simlar
    const wires = new T.Group(); root.add(wires);
    if (opt.wires !== false) buildWires(wires, items);
    return { root, items, shell: shellH, size, wires,
      setShellMode(mode) { if (!shellH) return; shellH.children[0].traverse(m => { if (m.isMesh) { m.material.transparent = mode !== 'solid'; m.material.opacity = mode === 'solid' ? 1 : 0.2; m.material.depthWrite = mode === 'solid'; m.castShadow = mode === 'solid'; } }); },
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
  let tr = null, ts = null, tc = null; const thumbCache = new Map();
  function thumb(spec, w = 640, h = 480) {
    const key = JSON.stringify([spec.slots, spec.extras, spec.stickers, spec.color]);
    if (thumbCache.has(key)) return thumbCache.get(key);
    const T = THREE;
    if (!tr) { tr = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); tr.setPixelRatio(1); ts = new T.Scene(); Parts3D.studio(tr, ts); tc = new T.PerspectiveCamera(30, 4 / 3, 0.1, 400); }
    tr.setSize(w, h); tc.aspect = w / h; tc.updateProjectionMatrix();
    const r = build3D(spec, { wires: false }); ts.add(r.root);
    const b = new T.Box3().setFromObject(r.root);
    if (b.isEmpty()) { ts.remove(r.root); return null; }
    const c = b.getCenter(new T.Vector3()), sp = b.getBoundingSphere(new T.Sphere());
    const d = sp.radius / Math.sin(T.MathUtils.degToRad(15)) * 1.12, dir = new T.Vector3(1.0, 0.72, 1.05).normalize();
    tc.position.copy(c).addScaledVector(dir, d); tc.lookAt(c); tr.render(ts, tc);
    const url = tr.domElement.toDataURL('image/png'); ts.remove(r.root);
    r.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    thumbCache.set(key, url); return url;
  }
  const partThumbs = {};
  function partThumb(id) {
    if (partThumbs[id]) return partThumbs[id];
    const T = THREE; if (!tr) thumb(blank());
    tr.setSize(400, 300); tc.aspect = 4 / 3; tc.updateProjectionMatrix();
    const g = Parts3D.build(id); ts.add(g);
    const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()), sp = b.getBoundingSphere(new T.Sphere());
    tc.position.copy(c).addScaledVector(new T.Vector3(0.95, 0.75, 1.15).normalize(), sp.radius / Math.sin(T.MathUtils.degToRad(15)) * 1.2); tc.lookAt(c); tr.render(ts, tc);
    partThumbs[id] = tr.domElement.toDataURL('image/png'); ts.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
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
      focus(tg, r, th, ph) { goal.tg.set(...tg); goal.r = r; goal.th = th ?? orb.th; goal.ph = ph ?? orb.ph; goal.on = true; },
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
  function disposeTree(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) [].concat(x.material).forEach(m => { if (m.map && !m.map.userData.shared) m.map.dispose(); m.dispose(); }); }); }

  /* Готовые соперники для арены */
  const BOTS = TEMPLATES.filter(t => t.key !== 'empty').map(t => { const s = t.make(); s.id = 'bot-' + t.key; s.bot = true; return s; });

  return { SLOTS, STRATS, COLORS, TEMPLATES, BOTS, optPart, optCount, blank, mass, analyze, simConfig, list, get, save, remove, duplicate, saveDraft, loadDraft, exportCode, importCode, build3D, addSticker, thumb, partThumb, toast, fmtDate, viewer, disposeTree };
})();

