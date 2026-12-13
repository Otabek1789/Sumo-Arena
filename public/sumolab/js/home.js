/* js/home.js */
/* SumoArena bosh sahifasi: chapda matn, o'ngda 3D "dohyo oynasi" (bosqich tablari bilan), bo'limlar bento-to'ri, o'qish yo'li. */
(() => {
  const { h } = UI;
  const LANG = (window.SumoI18n && window.SumoI18n.lang) || 'uz';
  const tx = (o) => (o && (o[LANG] || o.uz)) || '';
  const ico = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    robots: ico('<rect x="4" y="8" width="13" height="9" rx="2"/><path d="M17 10l3.5 7H17"/><circle cx="8" cy="19" r="1.6"/><circle cx="14" cy="19" r="1.6"/><path d="M8 8V5h5v3"/>'),
    battle: ico('<path d="M4 20l7-7M20 20l-7-7M5 4l6 6M19 4l-6 6"/><path d="M3 17l4 4M21 17l-4 4"/>'),
    sonar: ico('<circle cx="5" cy="12" r="2"/><path d="M10 7.5a6.5 6.5 0 0 1 0 9M14 4.5a11 11 0 0 1 0 15M18 2a14.5 14.5 0 0 1 0 20"/>'),
    strategy: ico('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>'),
    build: ico('<path d="M14.5 6.5a4 4 0 0 1 5 5l-2-2-2 .5-.5 2 2 2a4 4 0 0 1-5-5L4 17.5 6.5 20l8-8"/>'),
    lab: ico('<path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>'),
  };
  const TXT = {
    tag: { uz: 'Robot-sumo maktabi', ru: 'Школа робо-сумо', en: 'Robot-sumo school' },
    h1a: { uz: "Robotingni yig'.", ru: 'Собери робота.', en: 'Build your robot.' },
    h1b: { uz: 'Ringda sina.', ru: 'Испытай на ринге.', en: 'Test it in the ring.' },
    lead: { uz: "Mini-sumo robot qanday ishlashini 3D modelda ko'rib chiqing, sensor va taktika bo'yicha tajriba o'tkazing, o'z robotingizni detalma-detal yig'ib, virtual dohyoda jangga chiqaring.",
      ru: 'Разберите мини-сумо робота в 3D, проведите опыты с датчиками и тактикой, соберите своего робота по деталям и выпустите его на виртуальное дохё.',
      en: 'Take a mini-sumo robot apart in 3D, run experiments with sensors and tactics, build your own robot part by part and send it into a virtual dohyo.' },
    start: { uz: "O'rganishni boshlash", ru: 'Начать обучение', en: 'Start learning' },
    build: { uz: "Robot yig'ish", ru: 'Собрать робота', en: 'Build a robot' },
    nLessons: { uz: 'interaktiv dars', ru: 'интерактивных уроков', en: 'interactive lessons' },
    nParts: { uz: 'detal konstruktorda', ru: 'деталей в конструкторе', en: 'parts in the builder' },
    nSecs: { uz: "o'quv bo'limi", ru: 'учебных разделов', en: 'learning sections' },
    n3d: { uz: 'fizika va arena', ru: 'физика и арена', en: 'physics and arena' },
    stage: { uz: 'dohyo · 3D model', ru: 'дохё · 3D-модель', en: 'dohyo · 3D model' },
    drag: { uz: "Sichqoncha bilan aylantiring · g'ildirak bilan yaqinlashtiring", ru: 'Вращайте мышью · приближайте колесом', en: 'Drag to rotate · scroll to zoom' },
    touch: { uz: "Barmoq bilan aylantiring", ru: 'Вращайте пальцем', en: 'Drag with a finger to rotate' },
    secKick: { uz: "Bo'limlar", ru: 'Разделы', en: 'Sections' },
    secH: { uz: "Nimani o'rganamiz?", ru: 'Что будем изучать?', en: 'What will you learn?' },
    secP: { uz: "Har bir bo'lim — alohida mavzu: istalganidan boshlash mumkin. Darslar ichida slayderlar, 3D sahnalar va mini-o'yinlar bor.",
      ru: 'Каждый раздел — отдельная тема, начинать можно с любого. Внутри уроков — слайдеры, 3D-сцены и мини-игры.',
      en: 'Each section is a separate topic — start with any of them. Lessons are full of sliders, 3D scenes and mini-games.' },
    lessons: { uz: 'dars', ru: 'уроков', en: 'lessons' },
    open: { uz: 'Ochish →', ru: 'Открыть →', en: 'Open →' },
    pathKick: { uz: "O'qish yo'li", ru: 'Путь обучения', en: 'Learning path' },
    pathH: { uz: 'Uch qadamda chempion', ru: 'Три шага до чемпиона', en: 'Three steps to champion' },
    pathP: { uz: "Mavzularni ketma-ket o'ting yoki kerakli joyidan boshlang — hammasi brauzerda ishlaydi.",
      ru: 'Проходите темы по порядку или начните с нужной — всё работает прямо в браузере.',
      en: 'Go through the topics in order or jump to the one you need — everything runs in the browser.' },
    ctaH: { uz: "Birinchi robotingiz sizni kutyapti", ru: 'Ваш первый робот уже ждёт', en: 'Your first robot is waiting' },
    ctaP: { uz: "Shassi, motor, datchik va pichoqni tanlang — hakam robotingizni tekshiradi, keyin esa dohyoga!", ru: 'Выберите шасси, моторы, датчики и отвал — судья проверит робота, а затем на дохё!', en: 'Pick a chassis, motors, sensors and a blade — the judge checks your robot, then off to the dohyo!' },
    ctaB: { uz: "Ustaxonani ochish", ru: 'Открыть мастерскую', en: 'Open the workshop' },
    ctaA: { uz: 'Arenaga kirish', ru: 'Выйти на арену', en: 'Enter the arena' },
    tick: { uz: ['MINI-SUMO', '500 G', 'DOHYO Ø 77 SM', 'HC-SR04', 'N20 MOTOR', 'ARDUINO NANO', 'LiPo 2S', '3D ARENA', 'YUKO!'],
      ru: ['МИНИ-СУМО', '500 Г', 'ДОХЁ Ø 77 СМ', 'HC-SR04', 'МОТОР N20', 'ARDUINO NANO', 'LiPo 2S', '3D-АРЕНА', 'ЮКО!'],
      en: ['MINI-SUMO', '500 G', 'DOHYO Ø 77 CM', 'HC-SR04', 'N20 MOTOR', 'ARDUINO NANO', 'LiPo 2S', '3D ARENA', 'YUKO!'] },
    foot: { uz: "Brauzerda ishlaydi · o'rnatish shart emas", ru: 'Работает в браузере · установка не нужна', en: 'Runs in the browser · nothing to install' },
  };
  const SECS = [
    ['robots', '/robots/sizes', { uz: '3D robotlar', ru: '3D-роботы', en: '3D robots' },
      { uz: "Mini, mikro va nano sinflar, gusenitsali va 4WD shassi, pichoq shakllari, og'ir robotlar.", ru: 'Классы мини, микро и нано, гусеницы и 4WD, формы отвала, тяжёлые роботы.', en: 'Mini, micro and nano classes, tracks and 4WD, blade shapes, heavy robots.' }],
    ['battle', '/battle/battle', { uz: 'Robot janglari', ru: 'Бои роботов', en: 'Robot battles' },
      { uz: "Qurollar, arenadagi to'siqlar va jang taktikasi — natijani darhol simulyatsiyada ko'ring.", ru: 'Оружие, препятствия арены и тактика боя — результат сразу виден в симуляции.', en: 'Weapons, arena hazards and fight tactics — see the result instantly in the simulation.' }],
    ['lab', '/lab/sensors', { uz: 'Laboratoriya', ru: 'Лаборатория', en: 'Lab' },
      { uz: "Sensorlar laboratoriyasi, arena muharriri, janglar takrori va detallar kutubxonasi.", ru: 'Лаборатория датчиков, редактор арены, повторы боёв и библиотека деталей.', en: 'Sensor lab, arena editor, fight replays and the parts library.' }],
    ['sonar', '/sonar/radar', { uz: 'Ultratovush', ru: 'Ультразвук', en: 'Ultrasound' },
      { uz: "Radar, o'lchash masofasi, ko'rinmas jismlar va sensorlarning o'zaro xalaqiti.", ru: 'Радар, дальность, невидимые объекты и взаимные помехи датчиков.', en: 'Radar, range, invisible objects and sensor crosstalk.' }],
    ['strategy', '/strategy/dohyo', { uz: 'Strategiya', ru: 'Стратегия', en: 'Strategy' },
      { uz: "Dohyo qoidalari, uch asosiy taktika, xatolar tahlili va sinf turniri.", ru: 'Правила дохё, три тактики, разбор ошибок и турнир класса.', en: 'Dohyo rules, three tactics, mistake analysis and a class tournament.' }],
    ['build', '/build/garage', { uz: "Robot yig'ish", ru: 'Сборка робота', en: 'Robot builder' },
      { uz: "Detallarni tanlang, massani nazorat qiling, saqlang va 3D arenada sinab ko'ring.", ru: 'Подбирайте детали, следите за массой, сохраняйте и испытывайте на 3D-арене.', en: 'Pick parts, watch the mass, save and test on the 3D arena.' }],
  ];
  const STEPS = [
    [{ uz: "Tuzilishini tushuning", ru: 'Поймите устройство', en: 'Understand the robot' },
      { uz: "Sinflar, o'lchamlar, motor, kontroller, batareya va sensorlar nima uchun kerakligini 3D modelda ko'ring.", ru: 'Посмотрите в 3D, зачем нужны классы, размеры, мотор, контроллер, аккумулятор и датчики.', en: 'See in 3D why classes, sizes, motors, controller, battery and sensors matter.' }],
    [{ uz: "Tajriba o'tkazing", ru: 'Экспериментируйте', en: 'Experiment' },
      { uz: "Parametrlarni o'zgartiring, algoritmlarni solishtiring: massa, ishqalanish va tezlik natijaga qanday ta'sir qiladi?", ru: 'Меняйте параметры и сравнивайте алгоритмы: как масса, сцепление и скорость влияют на результат?', en: 'Change parameters and compare algorithms: how do mass, grip and speed change the outcome?' }],
    [{ uz: "Yig'ing va jang qiling", ru: 'Соберите и сразитесь', en: 'Build and fight' },
      { uz: "O'z robotingizni yig'ing, qoidalarga mosligini tekshiring va virtual dohyoda raqib bilan kurashing.", ru: 'Соберите робота, проверьте соответствие правилам и сразитесь с соперником на виртуальном дохё.', en: 'Build your robot, check it against the rules and fight an opponent on the virtual dohyo.' }],
  ];

  /* ---------- Bosh sahifa roboti: o'ziga xos korpus ----------
     Ichki detallar (motor, batareya, plata, datchik) o'sha-o'sha; korpus esa "soyabonli" poyga uslubida:
     qora karbon gavda, datchik ustiga chiqqan tom, ikki yonda olovrang old qanotlar, g'ildirak ustida yoylar.
     O'lchamlar robot koordinatasida (sm): uzunlik x bo'ylab, old tomon +x. */
  function heroDress(asm) {
    const T = THREE, U = Parts3D.util;
    const carbon = () => new T.MeshStandardMaterial({ color: 0x14161b, roughness: 0.58, metalness: 0.2, envMapIntensity: 0.55 });
    const flame = () => new T.MeshStandardMaterial({ color: 0xFF5A3C, roughness: 0.4, metalness: 0.12 });
    const lit = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
    const prism = (pts, depth, mat, z = 0, bevel = 0.07) => {
      const sh = new T.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
      const geo = new T.ExtrudeGeometry(sh, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); geo.translate(0, 0, -(depth - bevel * 2) / 2 + z);
      const m = new T.Mesh(geo, mat); m.castShadow = true; return m;
    };
    const slab = (w, hh, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); m.castShadow = true; return m; };
    const g = new T.Group();
    /* gavda: pastki tor qism (g'ildiraklar orasida) va tepadagi keng qism */
    g.add(prism([[-4.7, 1.05], [2.7, 1.05], [2.7, 3.5], [-4.7, 3.5]], 7.4, carbon()));
    g.add(prism([[-4.9, 3.5], [2.75, 3.5], [2.75, 5.0], [-4.2, 5.0], [-4.9, 4.3]], 9.86, carbon()));
    /* tom: datchik ustiga soyabon bo'lib chiqadi; ustida raqam va belgi */
    g.add(prism([[-4.2, 5.0], [4.62, 5.0], [4.62, 5.08], [4.3, 5.2], [-4.0, 5.2]], 9.86, carbon(), 0, 0.04));
    const dc = U.canvas(1024, 1152), dx = dc.getContext('2d'), dt = U.tex(dc); dt.anisotropy = 8;
    const drawRoof = () => {
      dx.fillStyle = '#15171c'; dx.fillRect(0, 0, 1024, 1152);
      dx.strokeStyle = 'rgba(255,255,255,0.09)'; dx.lineWidth = 3; dx.strokeRect(26, 26, 972, 1100); dx.beginPath(); dx.moveTo(26, 400); dx.lineTo(998, 400); dx.moveTo(26, 752); dx.lineTo(998, 752); dx.stroke();
      dx.fillStyle = '#F2F4F8'; dx.fillRect(0, 548, 1024, 56); dx.fillStyle = '#FF5A3C'; dx.fillRect(0, 516, 1024, 12); dx.fillRect(0, 624, 1024, 12);
      dx.fillStyle = '#F2F4F8'; dx.font = '800 250px Unbounded, Manrope, sans-serif'; dx.textBaseline = 'alphabetic'; dx.fillText('01', 70, 330);
      dx.strokeStyle = '#F2F4F8'; dx.lineWidth = 16; dx.beginPath(); dx.arc(790, 940, 96, 0, 7); dx.stroke(); dx.fillRect(758, 892, 18, 96); dx.fillRect(804, 892, 18, 96);
      dx.fillStyle = 'rgba(242,244,248,0.6)'; dx.font = '600 34px JetBrains Mono, monospace'; dx.fillText('MINI-SUMO · Ø 77 SM · 500 G', 70, 1070);
      dx.fillStyle = 'rgba(255,255,255,0.35)'; for (const [px, py] of [[60, 60], [964, 60], [60, 1092], [964, 1092]]) { dx.beginPath(); dx.arc(px, py, 9, 0, 7); dx.fill(); }
      dt.needsUpdate = true;
    };
    drawRoof(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawRoof);
    const roof = new T.Mesh(new T.PlaneGeometry(8.1, 9.6), new T.MeshStandardMaterial({ map: dt, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.5 })); roof.rotation.x = -Math.PI / 2; roof.position.set(0.1, 5.252, 0); g.add(roof);
    /* orqa suzgich */
    g.add(prism([[-4.0, 5.2], [-2.2, 5.2], [-3.4, 6.0], [-4.0, 6.0]], 0.16, flame(), 0, 0.03));
    for (const sd of [-1, 1]) {
      /* old qanotlar (datchikning ikki yonida) va ulardagi chiroq */
      g.add(prism([[2.75, 2.95], [4.55, 2.95], [4.55, 3.7], [3.7, 5.0], [2.75, 5.0]], 2.3, flame(), sd * 3.78));
      g.add(slab(0.06, 0.2, 1.6, lit(0xffffff), 4.58, 3.3, sd * 3.78));
      /* yon chiziq, orqa chiroq */
      g.add(slab(6.6, 0.2, 0.05, flame(), -0.75, 4.25, sd * 4.95));
      g.add(slab(0.05, 0.24, 1.7, lit(0xFF3B2F), -4.93, 3.95, sd * 2.7));
      /* g'ildirak ustidagi yoy */
      const arc = new T.Mesh(new T.CylinderGeometry(1.76, 1.76, 1.02, 22, 1, true, Math.PI * 0.62, Math.PI * 0.76), Object.assign(flame(), { side: T.DoubleSide })); arc.rotation.x = Math.PI / 2; arc.position.set(-2, 1.5, sd * 4.4); arc.castShadow = true; g.add(arc);
    }
    /* orqa panjara */
    for (let i = 0; i < 4; i++) g.add(slab(0.05, 0.1, 2.6, lit(0x2c313b), -4.92, 3.0 - i * 0.3, 0));
    /* eski quti-korpus o'rniga qo'yiladi (shaffoflik va "portlatish" shu guruh orqali ishlaydi) */
    const holder = asm.items.shell, old = holder.children[0];
    old.traverse(o => { if (o.geometry) o.geometry.dispose(); }); while (old.children.length) old.remove(old.children[0]);
    old.scale.set(1, 1, 1); g.position.set(-holder.userData.base[0], -holder.userData.base[1], -holder.userData.base[2]); old.add(g);
    /* pona chetidagi chiziq va g'ildirak qopqoqlari */
    const edge = slab(0.22, 0.22, 9.9, flame(), -1.12, 2.62, 0); asm.items.wedge.add(edge);
    for (const [k, sd] of [['wheelL', 1], ['wheelR', -1]]) { const cap = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.07, 24), flame()); cap.rotation.x = Math.PI / 2; cap.position.set(0, 1.5, sd * 0.6); asm.items[k].add(cap); }
  }
  /* Datchik nuri: masofa yoylari chizilgan sektor (gorizontal va vertikal kesim) */
  function heroBeam(color) {
    const T = THREE, N = 512, c = Parts3D.util.canvas(N, N), x = c.getContext('2d'), m = N / 2;
    const gr = x.createRadialGradient(m, m, 0, m, m, m); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0.22)'); x.fillStyle = gr; x.beginPath(); x.arc(m, m, m, 0, 7); x.fill();
    for (const [f, a, w] of [[0.25, 0.5, 2], [0.5, 0.6, 2], [0.75, 0.7, 2], [0.985, 1, 4]]) { x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; x.beginPath(); x.arc(m, m, m * f, 0, 7); x.stroke(); }
    const mat = new T.MeshBasicMaterial({ map: Parts3D.util.tex(c), color, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending });
    const g = new T.Group(), half = 0.13;
    const flat = new T.Mesh(new T.CircleGeometry(30, 24, -half, half * 2), mat); flat.rotation.x = -Math.PI / 2; g.add(flat);
    g.add(new T.Mesh(new T.CircleGeometry(30, 24, -half, half * 2), mat));
    return { g, mat };
  }

  Lessons.add({
    section: 'home', id: 'start', title: 'Главная', short: '', full: true, noHead: true,
    mount(body) {
      const canvas = h('canvas', { 'aria-label': "3D-модель мини-сумо робота. Перетаскивайте, чтобы вращать." });
      const BEATS = [
        { name: { uz: "Umumiy ko'rinish", ru: 'Обзор', en: 'Overview' }, mode: 'solid', ex: 0, wires: false, cone: false, cam: [0.75, 1.02, 30],
          title: { uz: 'Mini-sumo robot', ru: 'Мини-сумо робот', en: 'Mini-sumo robot' },
          rows: [[{ uz: "O'lcham", ru: 'Размер', en: 'Size' }, { uz: '10 × 10 sm', ru: '10 × 10 см', en: '10 × 10 cm' }], [{ uz: 'Massa', ru: 'Масса', en: 'Mass' }, { uz: '≤ 500 g', ru: '≤ 500 г', en: '≤ 500 g' }], [{ uz: 'Ring', ru: 'Ринг', en: 'Ring' }, { uz: 'Ø 77 sm', ru: 'Ø 77 см', en: 'Ø 77 cm' }]] },
        { name: { uz: 'Ichki tuzilish', ru: 'Конструкция', en: 'Inside' }, hots: true, mode: 'glass', ex: 1, wires: false, cone: false, cam: [0.95, 1.05, 46],
          title: { uz: 'Ichki komponentlar', ru: 'Внутренние компоненты', en: 'Internal components' },
          rows: [[{ uz: 'Motor', ru: 'Мотор', en: 'Motor' }, 'N20 · 6 V'], [{ uz: 'Batareya', ru: 'Аккумулятор', en: 'Battery' }, 'LiPo 2S'], [{ uz: 'Kontroller', ru: 'Контроллер', en: 'Controller' }, 'Arduino Nano']] },
        { name: { uz: 'Elektr sxema', ru: 'Электросхема', en: 'Wiring' }, hots: true, mode: 'glass', ex: 0, wires: true, cone: false, cam: [0.55, 0.8, 26],
          title: { uz: 'Ulanish sxemasi', ru: 'Подключение компонентов', en: 'How parts connect' },
          rows: [[{ uz: 'Qizil', ru: 'Красный', en: 'Red' }, { uz: '(+) quvvat', ru: '(+) питание', en: '(+) power' }], [{ uz: 'Qora', ru: 'Чёрный', en: 'Black' }, 'GND'], [{ uz: 'Rangli', ru: 'Цветной', en: 'Coloured' }, { uz: 'signal', ru: 'сигнал', en: 'signal' }]] },
        { name: { uz: 'Sensor', ru: 'Датчик', en: 'Sensor' }, mode: 'solid', ex: 0, wires: false, cone: true, cam: [1.45, 1.1, 48],
          title: { uz: 'Ultratovush sensori', ru: 'Ультразвуковой датчик', en: 'Ultrasonic sensor' },
          rows: [[{ uz: 'Model', ru: 'Модель', en: 'Model' }, 'HC-SR04'], [{ uz: "Ko'rish burchagi", ru: 'Угол обзора', en: 'Field of view' }, '≈ 15°'], [{ uz: 'Masofa', ru: 'Диапазон', en: 'Range' }, { uz: '2–400 sm', ru: '2–400 см', en: '2–400 cm' }]] },
      ];
      let bi = 0;
      const tabs = h('div', { class: 'h-tabs', role: 'tablist', 'data-no-i18n': '' });
      const btns = BEATS.map((b, i) => { const x = h('button', { type: 'button', class: 'h-tab', role: 'tab', onclick: () => go(i) }, h('span', { class: 'n' }, '0' + (i + 1)), h('b', null, tx(b.name))); tabs.append(x); return x; });
      const rTitle = h('b'), rRows = h('div', { class: 'rows' });
      const spec = h('div', { class: 'h-spec', 'data-no-i18n': '' }, rTitle, rRows);
      const stepEl = h('span', { 'data-no-i18n': '' });
      const hots = h('div', { style: 'position:absolute;inset:0;z-index:2;pointer-events:none' });
      const infoBox = h('aside', { class: 'h-info', hidden: true, 'aria-live': 'polite' });
      const lessonCount = Lessons.list.filter(l => !['home', 'plus'].includes(l.section)).length;
      const secCount = Lessons.sections.filter(s => !s.hidden && s.id !== 'plus').length;
      const partCount = (Parts3D.PARTS || []).length;

      const hero = h('section', { class: 'h-hero' },
        h('div', { class: 'h-copy', 'data-no-i18n': '' },
          h('span', { class: 'h-tag' }, h('i', null, '★'), tx(TXT.tag)),
          h('h1', null, tx(TXT.h1a), ' ', h('em', null, tx(TXT.h1b))),
          h('p', { class: 'lead' }, tx(TXT.lead)),
          h('div', { class: 'btns' },
            h('a', { class: 'btn pri', href: '/robots/sizes' }, tx(TXT.start), h('span', { class: 'arr', 'aria-hidden': 'true' }, '→')),
            h('a', { class: 'btn', href: '/build/workshop/new-empty' }, tx(TXT.build))),
          h('div', { class: 'h-nums' },
            ...[[lessonCount, TXT.nLessons], [partCount + '+', TXT.nParts], [secCount, TXT.nSecs], ['3D', TXT.n3d]].map(([v, t]) => h('div', null, h('b', null, String(v)), h('span', null, tx(t)))))),
        h('div', { class: 'h-stage-wrap' },
          h('div', { class: 'h-badge', 'aria-hidden': 'true', html: '<svg viewBox="0 0 120 120"><defs><path id="hb" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0"/></defs><linearGradient id="hbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF5A3C"/><stop offset="1" stop-color="#FF8A4A"/></linearGradient><circle cx="60" cy="60" r="58" fill="url(#hbg)"/><g class="spin"><text font-family="JetBrains Mono,monospace" font-size="11.5" font-weight="700" fill="#fff" letter-spacing="2.4"><textPath href="#hb">SUMOARENA ★ ROBOT-SUMO ★ 3D DOHYO ★ </textPath></text></g><circle cx="60" cy="60" r="24" fill="#0D1017"/><circle cx="60" cy="60" r="15" fill="none" stroke="#fff" stroke-width="3"/><rect x="54.5" y="54" width="3" height="12" rx="1.5" fill="#fff"/><rect x="62.5" y="54" width="3" height="12" rx="1.5" fill="#fff"/></svg>' }),
        h('div', { class: 'h-stage' },
          h('div', { class: 'h-stage-top', 'data-no-i18n': '' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')), h('b', null, tx(TXT.stage)), stepEl),
          h('div', { class: 'h-scene' }, canvas, hots, spec, infoBox),
          tabs,
          h('div', { class: 'h-hint', 'data-no-i18n': '' }, tx(window.matchMedia && matchMedia('(hover: none)').matches ? TXT.touch : TXT.drag)))));

      const bento = h('div', { class: 'h-bento', 'data-no-i18n': '' },
        ...SECS.map(([k, href, t, d]) => {
          const n = Lessons.list.filter(l => l.section === k).length;
          return h('a', { class: 'h-tile rv', href, 'data-n': '0' + (SECS.findIndex(s => s[0] === k) + 1) },
            h('div', { class: 'meta' }, h('span', { class: 'ico', html: ICONS[k] }), h('span', null, n + ' ' + tx(TXT.lessons))),
            h('h3', null, tx(t)), h('p', null, tx(d)), h('span', { class: 'go' }, tx(TXT.open)));
        }));
      const head = (k, t, p) => h('div', { class: 'h-sec-head', 'data-no-i18n': '' }, h('div', null, h('span', { class: 'h-kicker' }, tx(k)), h('h2', null, tx(t))), h('p', null, tx(p)));
      const steps = h('div', { class: 'h-steps', 'data-no-i18n': '' },
        ...STEPS.map(([t, p], i) => h('article', { class: 'h-step rv' }, h('span', { class: 'n' }, String(i + 1)), h('h3', null, tx(t)), h('p', null, tx(p)))));
      const tickRow = () => h('div', { class: 'row' }, ...tx(TXT.tick) && (TXT.tick[LANG] || TXT.tick.uz).flatMap(w => [h('span', null, w), h('i', null, '★')]));
      const ticker = h('div', { class: 'h-ticker', 'aria-hidden': 'true', 'data-no-i18n': '' }, h('div', { class: 'track' }, tickRow(), tickRow()));
      const cta = h('section', { class: 'h-cta rv', 'data-no-i18n': '' },
        h('div', null, h('h2', null, tx(TXT.ctaH)), h('p', null, tx(TXT.ctaP))),
        h('div', { class: 'btns' }, h('a', { class: 'btn pri', href: '/build/workshop/new-empty' }, tx(TXT.ctaB), h('span', { class: 'arr', 'aria-hidden': 'true' }, '→')), h('a', { class: 'btn', href: '/build/arena' }, tx(TXT.ctaA))));
      body.append(h('div', { class: 'home' }, hero, ticker,
        h('section', null, head(TXT.secKick, TXT.secH, TXT.secP), bento),
        h('section', null, head(TXT.pathKick, TXT.pathH, TXT.pathP), steps), cta,
        h('footer', { class: 'home-foot', 'data-no-i18n': '' }, h('span', { class: 'brand-title' }, 'Sumo', h('b', null, 'Arena')), h('span', null, tx(TXT.foot)))));

      /* --- 3D-сцена --- */
      const v = Garage.viewer(canvas, { th: 0.75, ph: 1.02, r: 30, ty: 3.2, auto: 0.06, minR: 14, maxR: 90 });
      const T = THREE, asm = Parts3D.assemble();
      heroDress(asm);
      v.scene.add(asm.root); asm.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
      asm.root.position.x = -4;
      const U = Parts3D.util, dc = U.canvas(1024, 1024), dx = dc.getContext('2d');
      dx.fillStyle = '#0d0e10'; dx.fillRect(0, 0, 1024, 1024); dx.strokeStyle = '#ECEEF1'; dx.lineWidth = 30; dx.beginPath(); dx.arc(512, 512, 497, 0, 7); dx.stroke();
      dx.fillStyle = '#E8703A'; dx.fillRect(512 - 80, 512 - 66, 13, 132); dx.fillRect(512 + 67, 512 - 66, 13, 132);
      dx.strokeStyle = 'rgba(255,255,255,0.05)'; dx.lineWidth = 2; for (let rr = 51; rr < 470; rr += 51) { dx.beginPath(); dx.arc(512, 512, rr, 0, 7); dx.stroke(); }
      const ring = new T.Mesh(new T.CylinderGeometry(38.5, 38.5, 2.5, 96), [new T.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.5 }), new T.MeshStandardMaterial({ map: U.tex(dc), roughness: 0.82, metalness: 0, envMapIntensity: 0.25 }), new T.MeshStandardMaterial({ color: 0x0b0c0e })]);
      ring.position.set(0, -1.25, 0); ring.receiveShadow = true; v.scene.add(ring);
      v.studio.ground.position.y = -2.5;
      const beam = heroBeam(0xFF6A3D), coneMat = beam.mat, cone = beam.g; cone.position.set(0.4, 3.9, 0); v.scene.add(cone);
      /* Интерактивные метки деталей: нажмите, чтобы открыть описание и изображение */
      const order = Parts3D.ASSEMBLY.filter(a => a.part || a.key === 'deck');
      const nameOf = (a) => a.label || (a.part ? Parts3D.byId(a.part).name : 'Верхняя площадка (акрил)');
      const hotEls = {}; let selKey = null, selHelper = null;
      order.forEach((a, i) => {
        const b = h('button', { type: 'button', class: 'hot', 'aria-label': (i + 1) + ': ' + nameOf(a), onclick: () => showInfo(a.key) }, String(i + 1), h('span', { class: 'tip' }, nameOf(a)));
        b.style.pointerEvents = 'auto'; hots.append(b); hotEls[a.key] = b;
      });
      function showInfo(key) {
        selKey = key; const a = order.find(x => x.key === key), i = order.indexOf(a);
        Object.entries(hotEls).forEach(([k, el]) => el.classList.toggle('sel', k === key));
        if (selHelper) { v.scene.remove(selHelper); selHelper.geometry.dispose(); }
        const bb = new T.Box3().setFromObject(asm.items[key]); bb.expandByScalar(0.15); selHelper = new T.Box3Helper(bb, 0xFF5A3C); v.scene.add(selHelper);
        infoBox.innerHTML = ''; infoBox.hidden = false;
        const close = h('button', { type: 'button', class: 'btn sm', 'aria-label': 'Закрыть', style: 'position:absolute;right:12px;top:12px;width:36px;padding:0', onclick: () => { infoBox.hidden = true; selKey = null; Object.values(hotEls).forEach(el => el.classList.remove('sel')); if (selHelper) { v.scene.remove(selHelper); selHelper = null; } } }, '×');
        infoBox.append(close, h('div', { class: 'lbl' }, `Деталь ${i + 1} / ${order.length}`));
        if (a.part) {
          const p = Parts3D.byId(a.part);
          /* korpus bu yerda o'ziga xos — katalogdagi oddiy quti surati ko'rsatilmaydi */
          /* detal surati panel ochilgandan keyin chiziladi: birinchi surat bir necha soniya oladi va bosish paytida sahifani qotirib qo'yardi */
          const pic = key === 'shell' ? null : h('img', { alt: p.name, style: 'width:100%;aspect-ratio:4/3;max-width:100%;object-fit:contain;border-radius:12px;background:var(--thumb);margin:8px 0' });
          if (pic) setTimeout(() => { if (selKey === key && pic.isConnected) pic.src = Garage.partThumb(a.part); }, 80);
          infoBox.append(pic || h('div', { style: 'height:6px' }),
            h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, h('b', { style: 'font-size:17px' }, nameOf(a)), h('span', { class: 'pill ' + ({ требуетсяli: 'ok', foydali: 'info', 'mos-emas': 'mid', taqiqlangan: 'no' }[p.tag]) }, Parts3D.TAGS[p.tag])),
            h('div', { class: 'mono', style: 'display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin:10px 0;font-size:12.5px' }, [['Масса', p.mass + ' г'], ['Прочность', (p.hp || '—') + ' ед.'], ["Размер", p.size], ...(p.dmgTxt ? [['Оружие', p.dmgTxt]] : []), ['Напряжение', p.volt], ['Цена', p.price]].map(([k, val]) => [h('span', { style: 'color:var(--dim)' }, k), h('span', null, val)])),
            h('p', { style: 'margin:0 0 6px;color:var(--muted);font-size:14px' }, p.desc), h('p', { style: 'margin:0;font-size:14px' }, h('b', null, 'Для сумо: '), p.why));
          if (p.pins && p.pins.length) infoBox.append(h('div', { class: 'lbl', style: 'margin-top:10px' }, 'Контакты'), h('ul', { style: 'margin:4px 0 0;padding-left:18px;color:var(--muted);font-size:13.5px' }, p.pins.map(x => h('li', null, x))));
        } else infoBox.append(h('b', { style: 'display:block;font-size:17px;margin-top:8px' }, nameOf(a)), h('p', { style: 'margin:6px 0 0;color:var(--muted);font-size:14px' }, "Shaffof akril plita va to'rtta latun tirgak: pastda моторы va batareya, yuqorida \"miya\" va drayver."));
        const ws = Parts3D.WIRES.filter(w => w.from === key || w.to === key);
        if (ws.length) infoBox.append(h('div', { class: 'lbl', style: 'margin-top:10px' }, 'Подключённые провода'), h('div', { style: 'display:flex;flex-direction:column;gap:5px;margin-top:4px;font-size:13px' }, ws.map(w => h('div', { style: 'display:flex;gap:8px;align-items:center' }, h('i', { style: `flex:none;width:18px;height:5px;border-radius:3px;background:#${w.color.toString(16).padStart(6, '0')};box-shadow:0 0 0 1px rgba(0,0,0,.25)` }), w.name))));
      }
      const tmpB = new T.Box3(), tmpV = new T.Vector3();
      let exT = 0, exGoal = 0, lastAsp = 0;
      v.onFrame = (dt) => {
        if (Math.abs(v.cam.aspect - lastAsp) > 0.01) { lastAsp = v.cam.aspect; go(bi); }
        const showH = BEATS[bi].hots;
        for (const a of order) {
          const el = hotEls[a.key]; if (!showH) { el.style.opacity = 0; el.style.pointerEvents = 'none'; continue; }
          tmpB.setFromObject(asm.items[a.key]); tmpB.getCenter(tmpV); tmpV.y = tmpB.max.y + 0.3;
          const p = v.project(tmpV); el.style.transform = `translate(${p.x - 12}px, ${p.y - 12}px)`; el.style.opacity = p.z < 1 ? 1 : 0; el.style.pointerEvents = 'auto';
        }
        if (selHelper && selKey && exT !== exGoal) { selHelper.box.setFromObject(asm.items[selKey]).expandByScalar(0.15); }
        if (Math.abs(exGoal - exT) > 0.001) { exT += (exGoal - exT) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(exGoal - exT) < 0.002) exT = exGoal; asm.setExplode(exT, exT === exGoal); }
        const target = BEATS[bi].cone ? 0.62 + Math.sin(performance.now() / 300) * 0.12 : 0; coneMat.opacity += (target - coneMat.opacity) * Math.min(1, dt * 4);
      };
      function go(i) {
        bi = i; const b = BEATS[i];
        btns.forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-selected', k === i); });
        asm.setShell(b.mode); exGoal = b.ex; asm.showWires = b.wires || b.ex > 0; asm.rebuildWires();
        const asp = v.cam.aspect || 1.3;
        const f = asp >= 1 ? 1.75 : 1.75 / asp;
        /* robot "dohyo oynasi" markazida */
        v.focus([-4 + (b.cone ? 8 : 0), b.ex ? 6 : 3, 0], b.cam[2] * f, b.cam[0], b.cam[1]);
        rTitle.textContent = tx(b.title); stepEl.textContent = (i + 1) + ' / ' + BEATS.length;
        rRows.innerHTML = ''; b.rows.forEach(([k, val]) => rRows.append(h('span', null, tx(k)), h('span', null, typeof val === 'string' ? val : tx(val))));
      }
      go(0);
      /* Raqamlar noldan sanab chiqadi */
      body.querySelectorAll('.h-nums b').forEach((el) => {
        const m = /^(\d+)(\+?)$/.exec(el.textContent); if (!m) return;
        const to = +m[1], t0 = performance.now();
        const tick = (now) => { const k = Math.min(1, (now - t0) / 1400), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e) + m[2]; if (k < 1 && el.isConnected) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      /* Pastga aylantirganda bloklar navbat bilan paydo bo'ladi */
      const rv = [...body.querySelectorAll('.rv')]; let io = null;
      if ('IntersectionObserver' in window) {
        io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
        rv.forEach((el, i) => { el.style.transitionDelay = (i % 3) * 70 + 'ms'; io.observe(el); });
      } else rv.forEach(el => el.classList.add('in'));
      /* tasma ekrandan chiqqanda animatsiya to'xtaydi */
      const tio = new IntersectionObserver(es => ticker.classList.toggle('run', es[es.length - 1].isIntersecting)); tio.observe(ticker);
      return () => { if (io) io.disconnect(); tio.disconnect(); v.dispose(); };
    },
  });
})();
