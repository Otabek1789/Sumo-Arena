/* js/parts3d.js */
/* Sumo Lab — детали kutubxonasi: har bir detalning 3D modeli (Three.js r149, birlik: см) va ma'lumoti.
   Har bir model: pastki qismi y=0 da, markazi x/z bo'yicha 0 da. Old tomoni +z (sensorlar) или +x (robotda). */
window.Parts3D = (function () {
  let T = null, M = null;

  function init() {
    if (M) return;
    T = window.THREE;
    if (T.ColorManagement) T.ColorManagement.legacyMode = false; /* hex ranglar sRGB deb olinadi */
    const S = (color, o) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, o || {}));
    M = {
      gold: S(0xD9AE55, { metalness: 1, roughness: 0.28 }),
      steel: S(0xCDD3DA, { metalness: 0.95, roughness: 0.22 }),
      alu: S(0xB7BEC7, { metalness: 0.85, roughness: 0.38 }),
      dark: S(0x5A6068, { metalness: 0.8, roughness: 0.35 }),
      black: S(0x17191D, { roughness: 0.5 }),
      gloss: S(0x0B0C0E, { roughness: 0.12, metalness: 0.2 }),
      rubber: S(0x141518, { roughness: 0.93 }),
      white: S(0xECEEF1, { roughness: 0.45 }),
      cream: S(0xE8E2D2, { roughness: 0.6 }),
      brass: S(0xC9A04A, { metalness: 1, roughness: 0.3 }),
      copper: S(0xC77A48, { metalness: 1, roughness: 0.3 }),
      red: S(0xD8322F, { roughness: 0.45 }),
      blueP: S(0x2E62D6, { roughness: 0.35, transparent: true, opacity: 0.88 }),
      termBlue: S(0x2C6FD1, { roughness: 0.4 }),
      paper: S(0x8D8A84, { roughness: 0.9, side: T.DoubleSide }),
      tube: S(0xDDE7EE, { roughness: 0.1, transparent: true, opacity: 0.5 }),
      lens: S(0x0A0E16, { roughness: 0.05, metalness: 0.6 }),
    };
  }

  /* ---------- yordamchilar ---------- */
  const rng = (seed) => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
  function mk(geo, mat) { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; }
  function B(w, h, d, mat, x = 0, y = 0, z = 0) { const m = mk(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
  function C(r, h, mat, x = 0, y = 0, z = 0, axis = 'y', seg = 28) {
    const m = mk(new T.CylinderGeometry(r, r, h, seg), mat);
    if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z); return m;
  }
  function Sph(r, mat, x = 0, y = 0, z = 0) { const m = mk(new T.SphereGeometry(r, 24, 16), mat); m.position.set(x, y, z); return m; }
  function rbox(w, h, d, r, mat) {
    const s = new T.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r);
    s.quadraticCurveTo(x + w, y + d, x + w - r, y + d); s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const b = Math.min(0.06, h / 4);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 6 });
    g.rotateX(-Math.PI / 2); g.translate(0, b, 0);
    return mk(g, mat);
  }
  function tex(c) { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(w)); c.height = Math.max(8, Math.round(h)); return c; }
  function fitText(ctx, text, maxW, size, weight = 700, font = 'Manrope, Segoe UI, sans-serif') {
    let s = size; ctx.font = `${weight} ${s}px ${font}`;
    while (ctx.measureText(text).width > maxW && s > 6) { s -= 1; ctx.font = `${weight} ${s}px ${font}`; }
    return s;
  }
  function shadeHex(hex, f) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const m = c => Math.max(0, Math.min(255, Math.round(f < 1 ? c * f : c + (255 - c) * (f - 1))));
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }

  /* Plata yuzasi: izlar (trace), padlar, teshiklar va yozuv */
  function pcbTexture(w, d, o) {
    const ppc = 110, c = canvas(w * ppc, d * ppc), x = c.getContext('2d'), R = rng(o.seed || 1);
    x.fillStyle = o.base; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = shadeHex(o.base, 1.22); x.lineWidth = Math.max(2, ppc * 0.03); x.lineCap = 'round'; x.globalAlpha = 0.75;
    for (let i = 0; i < (o.traces ?? 26); i++) {
      let px = R() * c.width, py = R() * c.height; x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 3; k++) { const L = (0.2 + R() * 0.6) * ppc; const a = Math.floor(R() * 8) * Math.PI / 4; px += Math.cos(a) * L; py += Math.sin(a) * L; x.lineTo(px, py); }
      x.stroke();
      x.fillStyle = '#d9b15a'; x.beginPath(); x.arc(px, py, ppc * 0.035, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    for (let i = 0; i < (o.pads ?? 10); i++) { x.fillStyle = '#d2a94f'; x.fillRect(R() * c.width, R() * c.height, ppc * 0.12, ppc * 0.07); }
    if (o.holes !== false) for (const [hx, hy] of [[0.12, 0.12], [w - 0.12, 0.12], [0.12, d - 0.12], [w - 0.12, d - 0.12]]) {
      if (w < 1.6 || d < 1.6) break;
      x.fillStyle = '#d9b15a'; x.beginPath(); x.arc(hx * ppc, hy * ppc, ppc * 0.09, 0, 7); x.fill();
      x.fillStyle = '#0b0c0e'; x.beginPath(); x.arc(hx * ppc, hy * ppc, ppc * 0.05, 0, 7); x.fill();
    }
    if (o.draw) o.draw(x, ppc, c);
    if (o.label) {
      x.fillStyle = o.ink || 'rgba(255,255,255,0.92)';
      const s = fitText(x, o.label, c.width * 0.8, ppc * (o.labelSize || 0.32));
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(o.label, c.width * (o.lx ?? 0.5), c.height * (o.ly ?? 0.5));
      if (o.sub) { fitText(x, o.sub, c.width * 0.8, s * 0.55, 500); x.fillText(o.sub, c.width * (o.lx ?? 0.5), c.height * (o.ly ?? 0.5) + s * 0.85); }
    }
    return tex(c);
  }
  function pcb(w, d, o) {
    const t = o.t || 0.16, side = new T.MeshStandardMaterial({ color: new T.Color(o.base).multiplyScalar(0.75), roughness: 0.6 });
    const top = new T.MeshStandardMaterial({ map: pcbTexture(w, d, o), roughness: 0.42, metalness: 0.05 });
    const bot = new T.MeshStandardMaterial({ color: o.base, roughness: 0.6 });
    const m = mk(new T.BoxGeometry(w, t, d), [side, side, top, bot, side, side]);
    return m;
  }
  /* pin header: x bo'ylab n ta pin, pastga (dir=-1) или yuqoriga (dir=1) */
  function header(n, rows = 1, dir = -1, len = 0.6) {
    const g = new T.Group(), p = 0.254;
    g.add(B(n * p, 0.25, rows * p, M.black, 0, dir * 0.125, 0));
    const im = new T.InstancedMesh(new T.BoxGeometry(0.064, len, 0.064), M.gold, n * rows); im.castShadow = true;
    const mm = new T.Matrix4(); let k = 0;
    for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) { mm.makeTranslation(-n * p / 2 + p / 2 + i * p, dir * len / 2 + (dir < 0 ? 0.12 : -0.12) * 0, -rows * p / 2 + p / 2 + r * p); im.setMatrixAt(k++, mm); }
    g.add(im); return g;
  }
  function chip(w, d, h, label, legs = true) {
    const g = new T.Group();
    const c = canvas(w * 120, d * 120), x = c.getContext('2d');
    x.fillStyle = '#16181c'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(210,214,220,0.8)'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (label) { fitText(x, label, c.width * 0.86, c.height * 0.24, 600); x.fillText(label, c.width / 2, c.height / 2); }
    x.beginPath(); x.arc(c.width * 0.12, c.height * 0.2, Math.min(c.width, c.height) * 0.06, 0, 7); x.fillStyle = 'rgba(255,255,255,0.18)'; x.fill();
    const top = new T.MeshStandardMaterial({ map: tex(c), roughness: 0.6 });
    g.add(mk(new T.BoxGeometry(w, h, d), [M.black, M.black, top, M.black, M.black, M.black]));
    g.children[0].position.y = h / 2 + 0.02;
    if (legs) {
      const n = Math.max(2, Math.round(w / 0.13)), im = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.04, 0.12), M.steel, n * 2), mm = new T.Matrix4();
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { mm.makeTranslation(-w / 2 + w * (i + 0.5) / n, 0.04, s * (d / 2 + 0.05)); im.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), mm); }
      g.add(im);
    }
    return g;
  }
  function smd(g, area, n, seed, y) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const cap = R() > 0.5, m = B(0.16, 0.07, 0.09, cap ? new T.MeshStandardMaterial({ color: 0xB08A5A, roughness: 0.6 }) : M.black, (R() - 0.5) * area[0], y + 0.035, (R() - 0.5) * area[1]);
      m.rotation.y = R() > 0.5 ? Math.PI / 2 : 0; g.add(m);
    }
  }
  function led(color, x, y, z) { return B(0.12, 0.07, 0.18, new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 0.3 }), x, y, z); }
  function wire(points, color, r = 0.06) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2])));
    return mk(new T.TubeGeometry(curve, Math.max(12, points.length * 10), r, 8, false), new T.MeshStandardMaterial({ color, roughness: 0.45 }));
  }
  function labelPlane(w, h, draw) {
    const c = canvas(w * 120, h * 120), x = c.getContext('2d'); draw(x, c.width, c.height);
    return new T.MeshStandardMaterial({ map: tex(c), roughness: 0.5 });
  }

  /* ---------- DETALLAR ---------- */
  const PARTS = [];
  const add = (p) => PARTS.push(p);

  /* ===== Boshqaruv (miya) ===== */
  add({ id: 'nano', name: 'Arduino Nano', cat: 'miya', tag: 'требуетсяli', mass: 7, size: '4,5 × 1,8 см', price: '≈ 3–5 $', volt: '7–12 V (VIN) или 5 V',
    desc: "Роботning \"miyasi\": ATmega328P mikrokontrolleri sensorlarni o'qiydi va моторыga buyruq beradi.",
    why: "Компактный и недорогой контроллер, программируемый через USB. Один из популярных вариантов для мини-сумо.",
    pins: ['D2–D13 цифровые', 'A0–A7 аналоговые', 'D3, D5, D6, D9–D11 PWM', '5V, 3.3V, GND, VIN'],
    build() {
      const g = new T.Group(), H = 0.85;
      const b = pcb(4.5, 1.8, { base: '#1d4fa8', label: 'ARDUINO NANO', sub: 'ATmega328P · 16 MHz', seed: 3, lx: 0.62, ly: 0.32, labelSize: 0.2 }); b.position.y = H + 0.08; g.add(b);
      const top = H + 0.16;
      const ch = chip(0.75, 0.75, 0.1, 'ATMEGA328P'); ch.position.set(0.3, top, 0.15); ch.rotation.y = Math.PI / 4; g.add(ch);
      g.add(B(0.9, 0.42, 0.78, M.steel, -2.25 + 0.42, top + 0.21, 0));
      g.add(B(0.38, 0.14, 0.38, M.black, 1.1, top + 0.07, -0.35), C(0.1, 0.08, M.white, 1.1, top + 0.18, -0.35));
      g.add(B(0.4, 0.16, 0.14, M.steel, -0.8, top + 0.08, 0.45));
      g.add(led(0x22ff66, 1.7, top + 0.035, 0.4), led(0xff7a1a, 1.7, top + 0.035, 0.15), led(0xff2a2a, 1.7, top + 0.035, -0.1));
      smd(g, [3, 1.1], 14, 5, top);
      for (const z of [-0.76, 0.76]) { const h = header(15, 1, -1, H); h.position.set(0, H, z); g.add(h); }
      return g;
    } });

  add({ id: 'esp32', name: 'Плата ESP32', cat: 'miya', tag: 'foydali', mass: 10, size: '5,2 × 2,8 см', price: '≈ 5–8 $', volt: '5 V (USB) / 3,3 V',
    desc: "Двухъядерный микроконтроллер с поддержкой Wi‑Fi и Bluetooth.",
    why: "Значительно быстрее Arduino, но крупнее и работает с логикой 3,3 В. В автономном поединке дистанционное управление по Wi‑Fi или Bluetooth не используется.",
    pins: ['GPIO 0–39', 'ADC, PWM, I2C, SPI', '3V3, GND, VIN'],
    build() {
      const g = new T.Group(), H = 0.85;
      const b = pcb(5.2, 2.8, { base: '#16181c', seed: 7, ink: 'rgba(255,255,255,0.7)' }); b.position.y = H + 0.08; g.add(b);
      const top = H + 0.16;
      const can = labelPlane(1.8, 2.5, (x, w, h) => { x.fillStyle = '#c9ced5'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a2d33'; x.textAlign = 'center'; fitText(x, 'ESP32-WROOM-32', w * 0.85, h * 0.12); x.fillText('ESP32-WROOM-32', w / 2, h * 0.45); fitText(x, 'Wi-Fi · BT', w * 0.6, h * 0.08, 500); x.fillText('Wi-Fi · BT', w / 2, h * 0.6); });
      g.add(mk(new T.BoxGeometry(1.8, 0.32, 2.5), [M.steel, M.steel, can, M.steel, M.steel, M.steel])); g.children[1].position.set(0.9, top + 0.16, 0);
      const ant = B(0.9, 0.02, 2.4, new T.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.6 }), 2.25, top + 0.01, 0); g.add(ant);
      for (let i = 0; i < 5; i++) g.add(B(0.06, 0.03, 1.8, M.gold, 2.0 + i * 0.12, top + 0.03, 0));
      g.add(B(0.75, 0.3, 0.6, M.steel, -2.4, top + 0.15, 0));
      g.add(chip(0.45, 0.45, 0.08, 'CP2102').translateX(-1.4).translateY(top));
      g.add(B(0.3, 0.14, 0.3, M.black, -1.6, top + 0.07, 0.95), B(0.3, 0.14, 0.3, M.black, -1.6, top + 0.07, -0.95));
      g.add(led(0xff2a2a, -0.8, top + 0.035, 1.0));
      smd(g, [2.4, 2], 16, 9, top);
      for (const z of [-1.27, 1.27]) { const h = header(19, 1, -1, H); h.position.set(-0.2, H, z); g.add(h); }
      return g;
    } });

  add({ id: 'tb6612', name: 'Драйвер моторов TB6612FNG', cat: 'miya', tag: 'требуетсяli', mass: 2, size: '2,0 × 2,0 см', price: '≈ 2–4 $', volt: 'Motor: 4,5–13,5 V, логика: 2,7–5,5 V',
    desc: "Позволяет управлять двумя моторами: менять направление и скорость вращения. Для питания моторов напрямую выводов Arduino недостаточно — нужен драйвер.",
    why: "Компактный и эффективный MOSFET-драйвер: до 1,2 А на канал (пиковое значение — 3,2 А). Подходит для мини-сумо.",
    pins: ['PWMA, AIN1, AIN2 — левый мотор', 'PWMB, BIN1, BIN2 — правый мотор', 'AO1/AO2, BO1/BO2 — выходы моторов', 'VM, VCC, STBY, GND — питание и режим ожидания'],
    build() {
      const g = new T.Group(), H = 0.85;
      const b = pcb(2.0, 2.0, { base: '#c8102e', label: 'TB6612FNG', seed: 11, ly: 0.8, labelSize: 0.22 }); b.position.y = H + 0.08; g.add(b);
      const top = H + 0.16;
      const ch = chip(0.75, 0.5, 0.1, 'TB6612'); ch.position.set(0, top, -0.05); g.add(ch);
      g.add(C(0.13, 0.25, new T.MeshStandardMaterial({ color: 0xB08A5A, roughness: 0.5 }), -0.6, top + 0.12, 0.35));
      smd(g, [1.2, 0.8], 6, 13, top);
      for (const z of [-0.89, 0.89]) { const h = header(8, 1, -1, H); h.position.set(0, H, z); g.add(h); }
      return g;
    } });

  add({ id: 'l298n', name: 'Драйвер моторов L298N', cat: 'miya', tag: 'mos-emas', mass: 30, size: '4,3 × 4,3 × 2,7 см', price: '≈ 2–3 $', volt: '5–35 V, 2 A',
    desc: "Крупный драйвер моторов старого типа с радиатором и винтовыми клеммами.",
    why: "Слишком крупный и тяжёлый для мини-сумо (30 г); часть напряжения теряется в виде тепла. Подходит скорее для крупных роботов и учебных стендов.",
    pins: ['IN1–IN4 — направление', 'ENA, ENB — скорость (PWM)', 'OUT1–OUT4 — моторы', '+12V, GND, +5V'],
    build() {
      const g = new T.Group();
      const b = pcb(4.3, 4.3, { base: '#b5212d', label: 'L298N', seed: 17, ly: 0.85, labelSize: 0.25 }); b.position.y = 0.4; g.add(b);
      for (const [x, z] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]]) g.add(C(0.18, 0.32, M.brass, x, 0.16, z, 'y', 6));
      const top = 0.48;
      const hs = new T.Group(); hs.add(B(2.3, 0.35, 1.6, M.black, 0, 0.175, 0));
      for (let i = 0; i < 9; i++) hs.add(B(0.12, 1.6, 1.6, M.black, -1.1 + i * 0.275, 1.1, 0));
      hs.position.set(0, top, -0.7); g.add(hs);
      for (const [x, z, n] of [[-2.0, 0.2, 2], [2.0, 0.2, 2], [0, 1.75, 3]]) {
        const tb = new T.Group();
        for (let i = 0; i < n; i++) { tb.add(B(0.5, 0.85, 0.75, M.termBlue, i * 0.5 - (n - 1) * 0.25, 0.425, 0)); tb.add(C(0.15, 0.06, M.steel, i * 0.5 - (n - 1) * 0.25, 0.88, 0)); }
        tb.position.set(x, top, z); if (x !== 0) tb.rotation.y = Math.PI / 2; g.add(tb);
      }
      for (const x of [-1.0, 1.0]) { g.add(C(0.38, 1.0, M.black, x, top + 0.5, 0.9)); g.add(C(0.36, 0.02, M.steel, x, top + 1.01, 0.9)); }
      g.add(chip(0.6, 0.6, 0.12, '78M05').translateX(0.9).translateY(top).translateZ(-1.9));
      return g;
    } });

  add({ id: 'breadboard', name: 'Макетная плата (breadboard)', cat: 'miya', tag: 'mos-emas', mass: 12, size: '5,5 × 3,5 см', price: '≈ 1 $', volt: '—',
    desc: "Макетная плата с отверстиями для сборки без пайки. Удобна для быстрой проверки схемы.",
    why: "Отлично подходит для настольных экспериментов, но при столкновении провода могут выскочить. Для робота используйте надёжно закреплённую и пропаянную плату.",
    pins: ['Каждые пять отверстий в группе соединены между собой', 'Боковые шины +/− — питание'],
    build() {
      const c = canvas(5.5 * 100, 3.5 * 100), x = c.getContext('2d');
      x.fillStyle = '#f2f1ec'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#d8d6cf'; x.fillRect(0, c.height / 2 - 12, c.width, 24);
      for (const [y, col] of [[14, '#d33'], [30, '#36c'], [c.height - 30, '#d33'], [c.height - 14, '#36c']]) { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.moveTo(10, y); x.lineTo(c.width - 10, y); x.stroke(); }
      x.fillStyle = '#3b3b3b';
      for (let i = 0; i < 21; i++) for (let j = 0; j < 10; j++) { const yy = j < 5 ? 62 + j * 25.4 : 62 + j * 25.4 + 38; x.fillRect(22 + i * 25.4, yy, 8, 8); }
      for (let i = 0; i < 17; i++) for (const y of [20, 36, c.height - 36, c.height - 20]) x.fillRect(40 + i * 28, y - 4, 7, 7);
      const top = new T.MeshStandardMaterial({ map: tex(c), roughness: 0.7 });
      return new T.Group().add(mk(new T.BoxGeometry(5.5, 0.85, 3.5), [M.white, M.white, top, M.white, M.white, M.white]).translateY(0.425));
    } });

  add({ id: 'oled', name: 'OLED-дисплей 0,96"', cat: 'miya', tag: 'foydali', mass: 3, size: '2,7 × 2,7 см', price: '≈ 3 $', volt: '3,3–5 V, I2C',
    desc: "Компактный дисплей 128×64 пикселя отображает показания датчиков и выбранную стратегию.",
    why: "Удобен при настройке: позволяет проверять датчики без компьютера. Для поединка не обязателен.",
    pins: ['VCC, GND', 'SCL, SDA (I2C)'],
    build() {
      const g = new T.Group();
      const b = pcb(2.7, 2.7, { base: '#1d4fa8', seed: 21, traces: 6 }); b.position.y = 0.08; g.add(b);
      const scr = labelPlane(2.5, 1.4, (x, w, h) => {
        x.fillStyle = '#04060a'; x.fillRect(0, 0, w, h); x.fillStyle = '#7fd3ff'; x.font = `600 ${h * 0.2}px JetBrains Mono, monospace`;
        x.fillText('SUMOARENA', w * 0.06, h * 0.28); x.font = `${h * 0.15}px JetBrains Mono, monospace`; x.fillText('Расстояние: 37 см', w * 0.06, h * 0.55); x.fillText('Линия: ЧЁРНАЯ', w * 0.06, h * 0.78);
      });
      const s = mk(new T.BoxGeometry(2.5, 0.12, 1.4), [M.gloss, M.gloss, scr, M.gloss, M.gloss, M.gloss]); s.position.set(0, 0.22, 0.25); g.add(s);
      g.add(B(2.5, 0.12, 0.45, M.gloss, 0, 0.22, -0.95));
      const h = header(4, 1, 1, 0.6); h.position.set(0, 0.16, -1.15); g.add(h);
      return g;
    } });

  add({ id: 'pot', name: 'Потенциометр 10 кОм', cat: 'miya', tag: 'foydali', mass: 2, size: '1,0 × 1,0 см', price: '≈ 0,3 $', volt: '—',
    desc: "Переменный резистор позволяет вручную настраивать параметры программы, например дистанцию обнаружения соперника.",
    why: "Позволяет менять настройки без повторной загрузки программы в контроллер.",
    pins: ['1 — 5V', '2 — движок (A)', '3 — GND'],
    build() {
      const g = new T.Group();
      const c = canvas(256, 128), x = c.getContext('2d');
      x.fillStyle = '#2458c9'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#eef2f8'; x.textAlign = 'center';
      x.font = 'bold 46px Arial, sans-serif'; x.fillText('103', 128, 62); x.font = 'bold 22px Arial, sans-serif'; x.fillText('3386P · 10K', 128, 100);
      const blue = new T.MeshStandardMaterial({ color: 0x2458c9, roughness: 0.38 });
      const face = new T.MeshStandardMaterial({ map: tex(c), roughness: 0.38 });
      const body = mk(new T.BoxGeometry(0.96, 0.5, 0.96), [blue, blue, blue, blue, face, blue]); body.position.y = 0.67; g.add(body);
      g.add(C(0.36, 0.03, new T.MeshStandardMaterial({ color: 0x1b3f95, roughness: 0.5 }), 0, 0.925, 0, 'y', 32));   /* diskning chuqurchasi */
      g.add(C(0.31, 0.07, M.white, 0, 0.95, 0, 'y', 32));
      g.add(B(0.5, 0.03, 0.09, M.dark, 0, 0.99, 0), B(0.09, 0.03, 0.5, M.dark, 0, 0.99, 0));                       /* otvyortka uchun xoch */
      g.add(B(0.07, 0.02, 0.07, M.white, 0.36, 0.925, 0.36));                                                     /* 1-oyoq belgisi */
      for (const [px, pz] of [[-0.254, 0.25], [0.254, 0.25], [0, -0.25]]) g.add(B(0.09, 0.44, 0.03, M.steel, px, 0.22, pz));
      return g;
    } });

  add({ id: 'cap', name: 'Конденсатор 470 мкФ', cat: 'miya', tag: 'foydali', mass: 2, size: 'Ø 0,8 × 1,3 см', price: '≈ 0,2 $', volt: '16 V',
    desc: "Электролитический конденсатор сглаживает кратковременные просадки напряжения при запуске моторов.",
    why: "Устанавливается рядом с драйвером, чтобы сгладить скачки тока при запуске моторов и снизить риск перезагрузки Arduino.",
    pins: ['Длинная ножка — (+)', 'Короткая ножка и белая полоса — (−)'],
    build() {
      const g = new T.Group();
      const c = canvas(512, 256), x = c.getContext('2d');
      x.fillStyle = '#17223f'; x.fillRect(0, 0, 512, 256);
      x.fillStyle = '#c9cfd9'; x.fillRect(0, 0, 70, 256);                      /* minus yo'li */
      x.fillStyle = '#17223f'; for (let i = 0; i < 3; i++) x.fillRect(17, 34 + i * 76, 36, 12);
      x.fillStyle = '#e6eaf1'; x.textAlign = 'center';
      x.font = 'bold 40px Arial, sans-serif'; x.fillText('470µF', 178, 104);
      x.font = 'bold 32px Arial, sans-serif'; x.fillText('16V', 178, 150);
      x.font = '22px Arial, sans-serif'; x.fillStyle = '#9aa6c0'; x.fillText('105°C', 178, 192);
      const tc = canvas(128, 128), tx = tc.getContext('2d');
      tx.fillStyle = '#c4c9d1'; tx.fillRect(0, 0, 128, 128); tx.strokeStyle = '#8b929c'; tx.lineWidth = 3; tx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const an = i * 2.094 - 1.57; tx.beginPath(); tx.moveTo(64, 64); tx.lineTo(64 + Math.cos(an) * 46, 64 + Math.sin(an) * 46); tx.stroke(); }
      const sleeve = new T.MeshStandardMaterial({ map: tex(c), roughness: 0.32, metalness: 0.05 });
      const top = new T.MeshStandardMaterial({ map: tex(tc), roughness: 0.3, metalness: 0.85 });
      const body = mk(new T.CylinderGeometry(0.4, 0.4, 1.16, 40), [sleeve, sleeve, M.rubber]); body.position.y = 1.0; g.add(body);
      const cap = mk(new T.CylinderGeometry(0.36, 0.4, 0.05, 40), [sleeve, top, sleeve]); cap.position.y = 1.605; g.add(cap);   /* tepa: qobiq chetidan biroz ichkarida */
      const neck = mk(new T.CylinderGeometry(0.385, 0.385, 0.05, 40), new T.MeshStandardMaterial({ color: 0x101828, roughness: 0.4 })); neck.position.y = 0.52; g.add(neck);   /* pastki siqilgan halqa */
      g.add(C(0.36, 0.06, M.rubber, 0, 0.4, 0, 'y', 32));
      g.add(C(0.028, 0.42, M.steel, -0.125, 0.21, 0, 'y', 10), C(0.028, 0.32, M.steel, 0.125, 0.25, 0, 'y', 10));
      return g;
    } });

  /* ===== Датчики ===== */
  add({ id: 'hcsr04', name: 'Ультразвуковые датчики HC-SR04', cat: 'sensor', tag: 'требуетсяli', mass: 9, size: '4,5 × 2,0 × 1,5 см', price: '≈ 1–2 $', volt: '5 V, 15 mA',
    desc: "Излучает звук частотой 40 кГц и рассчитывает расстояние по времени возврата эха: 2–400 см.",
    why: "Недорогой и простой в подключении. Имеет широкий угол обзора (~15°), сравнительно медленное обновление (~60 мс) и хуже работает с мягкими или наклонными поверхностями.",
    pins: ['VCC — 5V', 'TRIG — цифровой выход', 'ECHO — цифровой вход', 'GND'],
    build() {
      const g = new T.Group(), inner = new T.Group();
      const b = pcb(4.5, 2.0, { base: '#1f5fbf', label: 'HC-SR04', seed: 23, ly: 0.82, labelSize: 0.24 }); inner.add(b);
      for (const x of [-1.3, 1.3]) {
        inner.add(C(0.8, 1.2, M.steel, x, 0.68, 0, 'y', 40));
        inner.add(C(0.66, 0.02, new T.MeshStandardMaterial({ color: 0x23262c, roughness: 0.95 }), x, 1.29, 0, 'y', 40));
      }
      inner.add(B(0.45, 0.2, 0.18, M.steel, 0, 0.18, -0.35));
      const h = header(4, 1, 1, 0.6); h.rotation.x = Math.PI / 2; h.position.set(0, 0.0, 1.0); inner.add(h);
      inner.rotation.x = Math.PI / 2; inner.position.y = 1.0; g.add(inner);
      return g;
    } });

  add({ id: 'vl53', name: 'Лазерный датчик VL53L0X', cat: 'sensor', tag: 'требуетсяli', mass: 1, size: '1,3 × 1,8 см', price: '≈ 3–6 $', volt: '2,8–5 V, I2C',
    desc: "Измеряет время пролёта отражённого инфракрасного света (ToF): примерно 3–200 см с миллиметровой точностью.",
    why: "Очень компактный и быстрый датчик, подходящий даже для микро- и нано-сумо. На стекле и некоторых тёмных поверхностях дальность может снижаться.",
    pins: ['VIN, GND', 'SCL, SDA (I2C)', 'XSHUT — выключение', 'GPIO1 — прерывание'],
    build() {
      const g = new T.Group(), inner = new T.Group();
      inner.add(pcb(1.3, 1.8, { base: '#6b2bb6', seed: 29, traces: 8, holes: false }));
      inner.add(B(0.45, 0.12, 0.25, M.black, 0, 0.14, 0.2));
      inner.add(B(0.08, 0.02, 0.08, M.lens, -0.1, 0.21, 0.2), B(0.08, 0.02, 0.08, M.lens, 0.1, 0.21, 0.2));
      smd(inner, [1, 0.6], 4, 31, 0.08);
      const h = header(6, 1, 1, 0.6); h.rotation.x = Math.PI / 2; h.position.set(0, 0, 0.9); inner.add(h);
      inner.rotation.x = Math.PI / 2; inner.position.y = 0.9; g.add(inner);
      return g;
    } });

  add({ id: 'sharp', name: 'Инфракрасный датчик Sharp', cat: 'sensor', tag: 'foydali', mass: 5, size: '4,5 × 1,4 × 1,3 см', price: '≈ 4–8 $', volt: '5 V, аналог.',
    desc: "Измеряет расстояние инфракрасным лучом методом триангуляции (GP2Y0A21: 10–80 см).",
    why: "Узкий луч помогает точнее определить направление. На расстоянии менее 10 см возможны ошибки, а чёрная матовая поверхность может уменьшать измеряемую дальность.",
    pins: ['Vo — аналоговый выход', 'GND', 'VCC — 5V'],
    build() {
      const g = new T.Group();
      g.add(rbox(4.5, 1.3, 1.2, 0.25, M.black).translateY(0));
      for (const x of [-2.6, 2.6]) { const ear = rbox(0.9, 0.15, 0.9, 0.3, M.black); ear.position.set(x, 0.0, 0); g.add(ear); g.add(C(0.16, 0.17, M.dark, x, 0.08, 0)); }
      for (const x of [-0.8, 0.8]) { const l = Sph(0.42, M.lens, x, 0.65, 0.55); l.scale.z = 0.45; g.add(l); }
      g.add(B(0.9, 0.5, 0.5, M.white, 0, 0.6, -0.75));
      for (const [i, c] of [[-0.25, 0xffd23f], [0, 0x111111], [0.25, 0xd8322f]]) g.add(wire([[i, 0.6, -1.0], [i, 0.7, -1.6], [i * 2, 0.5, -2.4]], c, 0.05));
      return g;
    } });

  add({ id: 'tcrt', name: 'Датчик линии TCRT5000', cat: 'sensor', tag: 'требуетсяli', mass: 2, size: '1,0 × 3,2 см', price: '≈ 0,5 $', volt: '3,3–5 V',
    desc: "Направленные вниз ИК-светодиод и фототранзистор помогают отличать чёрную поверхность ринга от белой границы.",
    why: "Без этого датчика робот может самостоятельно выехать за границу ринга. Обычно устанавливают два датчика у передних углов.",
    pins: ['VCC, GND', 'DO — цифровой (компаратор)', 'AO — аналоговое значение'],
    build() {
      const g = new T.Group();
      const b = pcb(1.0, 3.2, { base: '#2563c9', seed: 37, traces: 6, holes: false, label: 'TCRT5000', ly: 0.35, labelSize: 0.14 }); b.position.y = 0.08; g.add(b);
      g.add(B(0.6, 0.7, 1.0, M.black, 0, 0.51, 1.05));
      g.add(Sph(0.16, new T.MeshStandardMaterial({ color: 0x4aa3ff, roughness: 0.1, transparent: true, opacity: 0.85 }), 0, 0.88, 0.82));
      g.add(Sph(0.16, M.gloss, 0, 0.88, 1.28));
      g.add(B(0.45, 0.4, 0.45, new T.MeshStandardMaterial({ color: 0x2156c2 }), 0, 0.36, -0.1), C(0.12, 0.06, M.white, 0, 0.59, -0.1));
      g.add(chip(0.4, 0.3, 0.08, 'LM393').translateY(0.16).translateZ(-0.75));
      g.add(led(0xff3b2f, 0.3, 0.19, -0.6), led(0x2fff7a, -0.3, 0.19, -0.6));
      const h = header(3, 1, 1, 0.6); h.rotation.y = Math.PI / 2; h.position.set(0, 0.16, -1.45); h.rotation.z = Math.PI / 2; g.add(h);
      return g;
    } });

  add({ id: 'mpu', name: 'Гироскоп MPU-6050', cat: 'sensor', tag: 'foydali', mass: 2, size: '2,0 × 1,6 см', price: '≈ 2 $', volt: '3–5 V, I2C',
    desc: "Акселерометр и гироскоп помогают определять поворот робота и резкие ускорения при столкновении.",
    why: "Помогает точно поворачивать и замечать, что вас толкают. Продвинутая доп. деталь.",
    pins: ['VCC, GND', 'SCL, SDA (I2C)', 'INT — прерывание'],
    build() {
      const g = new T.Group();
      const b = pcb(2.0, 1.6, { base: '#2563c9', label: 'GY-521', seed: 41, ly: 0.82, labelSize: 0.18 }); b.position.y = 0.08; g.add(b);
      g.add(chip(0.4, 0.4, 0.08, 'MPU6050', false).translateY(0.16).translateZ(-0.1));
      smd(g, [1.4, 0.8], 7, 43, 0.16);
      const h = header(8, 1, 1, 0.6); h.position.set(0, 0.16, 0.66); g.add(h);
      return g;
    } });

  add({ id: 'startmod', name: 'Модуль стартового сигнала (ИК)', cat: 'sensor', tag: 'требуетсяli', mass: 1, size: '1,5 × 1,2 см', price: '≈ 3 $', volt: '5 V',
    desc: "Принимает инфракрасные команды START и STOP от пульта судьи.",
    why: "На многих официальных соревнованиях такой модуль обязателен: робот должен запускаться и останавливаться по команде судьи.",
    pins: ['VCC, GND', 'START — цифровой выход', 'KILL — остановка'],
    build() {
      const g = new T.Group();
      const b = pcb(1.5, 1.2, { base: '#16181c', seed: 47, traces: 5, holes: false }); b.position.y = 0.08; g.add(b);
      g.add(B(0.5, 0.45, 0.45, M.black, 0, 0.38, 0.1));
      const d = Sph(0.22, M.gloss, 0, 0.6, 0.33); d.scale.set(1, 1, 0.6); g.add(d);
      g.add(led(0x22ff66, 0.5, 0.19, -0.4));
      const h = header(3, 1, -1, 0.6); h.position.set(0, 0, -0.45); g.add(h);
      g.position.y = 0; return new T.Group().add(g.translateY(0.6));
    } });

  add({ id: 'camera', name: 'Модуль камеры OV7670', cat: 'sensor', tag: 'mos-emas', mass: 4, size: '3,4 × 3,4 см', price: '≈ 3 $', volt: '3,3 V',
    desc: "Компактная VGA-камера для получения изображения и распознавания цветов.",
    why: "Arduino Nano недостаточно производителен для обработки изображения. Для мини-сумо такая система избыточно сложна.",
    pins: ['SIOC, SIOD — настройка', 'D0–D7 — данные пикселей', 'VSYNC, HREF, PCLK, XCLK'],
    build() {
      const g = new T.Group();
      const b = pcb(3.4, 3.4, { base: '#16181c', seed: 53, ink: 'rgba(255,255,255,0.6)' }); b.position.y = 0.08; g.add(b);
      g.add(B(1.4, 1.0, 1.4, M.black, 0, 0.66, 0.2));
      g.add(C(0.6, 1.0, M.black, 0, 1.6, 0.2, 'y', 32), C(0.42, 0.02, M.lens, 0, 2.11, 0.2, 'y', 32));
      const h = header(9, 2, 1, 0.6); h.position.set(0, 0.16, -1.45); g.add(h);
      return g;
    } });

  /* ===== Harakat ===== */
  add({ id: 'n20', name: 'Мотор-редуктор N20', cat: 'harakat', tag: 'требуетсяli', mass: 10, size: '1,2 × 1,0 × 2,4 см', price: '≈ 3–5 $', volt: '6 V (или 12 V)',
    desc: "Компактный двигатель постоянного тока с металлическим редуктором: снижает скорость вращения и увеличивает крутящий момент.",
    why: "Один из основных типов привода для мини-сумо. Передаточное отношение влияет на характер движения: 1:100 — медленнее, но тяговитее; 1:30 — быстрее, но с меньшим моментом.",
    pins: ['(+) va (−) — drayverning AO1/AO2 или BO1/BO2 ga'],
    build() {
      const g = new T.Group(), y = 0.5;
      const gb = new T.Group();
      gb.add(B(1.2, 1.0, 0.12, M.brass, 0, 0, 0.0), B(1.2, 1.0, 0.12, M.steel, 0, 0, 0.8));
      for (const [x, yy] of [[-0.45, -0.35], [0.45, -0.35], [-0.45, 0.35], [0.45, 0.35]]) gb.add(C(0.06, 0.8, M.steel, x, yy, 0.4, 'z', 10));
      gb.add(C(0.38, 0.7, M.dark, 0, 0, 0.4, 'z', 20));
      gb.add(C(0.15, 1.0, M.steel, 0, 0, 1.3, 'z', 16));
      g.add(gb.translateY(y));
      const can = mk(new T.CylinderGeometry(0.5, 0.5, 1.5, 32), M.steel); can.rotation.x = Math.PI / 2; can.position.set(0, y, -0.8); can.scale.x = 1.2; g.add(can);
      g.add(B(1.0, 0.75, 0.15, M.black, 0, y, -1.6));
      g.add(B(0.15, 0.2, 0.25, M.copper, -0.3, y + 0.2, -1.75), B(0.15, 0.2, 0.25, M.copper, 0.3, y + 0.2, -1.75));
      g.add(wire([[-0.3, y + 0.2, -1.8], [-0.3, y + 0.5, -2.3], [-0.5, y + 0.1, -2.9]], 0xd8322f, 0.05));
      g.add(wire([[0.3, y + 0.2, -1.8], [0.3, y + 0.5, -2.3], [0.5, y + 0.1, -2.9]], 0x1a1a1a, 0.05));
      return g;
    } });

  add({ id: 'wheel', name: "Силиконовое колесо 30 мм", cat: 'harakat', tag: 'требуетсяli', mass: 8, size: 'Ø 3,0 × 1,0 см', price: '≈ 2 $', volt: '—',
    desc: "Мягкая силиконовая шина обеспечивает хорошее сцепление с поверхностью ринга.",
    why: "Толкающее усилие kuchi tutishga bog'liq: F = μ · m · g. Yaxshi shina — kuchli robot. Регулярно очищайте шины от пыли и загрязнений.",
    pins: ['Надевается на D-образную ось мотора N20'],
    build() {
      const g = new T.Group(), y = 1.5;
      g.add(C(1.5, 1.0, M.rubber, 0, y, 0, 'z', 48));
      const im = new T.InstancedMesh(new T.BoxGeometry(0.06, 0.04, 0.95), M.black, 36), mm = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1);
      for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; q.setFromAxisAngle(new T.Vector3(0, 0, 1), a); mm.compose(new T.Vector3(Math.cos(a) * 1.505, y + Math.sin(a) * 1.505, 0), q, s); im.setMatrixAt(i, mm); }
      g.add(im);
      g.add(C(0.95, 1.06, M.white, 0, y, 0, 'z', 40), C(0.3, 1.12, M.black, 0, y, 0, 'z', 20));
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(C(0.16, 1.08, M.cream, Math.cos(a) * 0.6, y + Math.sin(a) * 0.6, 0, 'z', 16)); }
      return g;
    } });

  add({ id: 'track', name: 'Комплект гусениц', cat: 'harakat', tag: 'foydali', mass: 25, size: '6 × 2 × 1 см', price: '≈ 6 $', volt: '—',
    desc: "Резиновая лента и два колеса-звёздочки образуют большую площадь контакта с поверхностью.",
    why: "Сцепление может быть хорошим, но гусеницы тяжелее и медленнее разворачиваются на месте. В мини-сумо применяются реже.",
    pins: ['Ведущая звёздочка надевается на ось мотора'],
    build() {
      const g = new T.Group(), rr = 0.95, a = 3 - rr, P = 4 * a + 2 * Math.PI * rr;
      const pt = (s) => { s = ((s % P) + P) % P; if (s < 2 * a) return [a - s, 0]; s -= 2 * a; if (s < Math.PI * rr) { const f = s / rr; return [-a - rr * Math.sin(f), rr - rr * Math.cos(f)]; } s -= Math.PI * rr; if (s < 2 * a) return [-a + s, 2 * rr]; s -= 2 * a; const f = s / rr; return [a + rr * Math.sin(f), rr + rr * Math.cos(f)]; };
      const n = 30;
      for (let i = 0; i < n; i++) { const s = P * i / n, [x, y] = pt(s), [x2, y2] = pt(s + 0.05); const p = B(P / n * 0.8, 0.14, 1.0, M.rubber, x, y + 0.07, 0); p.rotation.z = Math.atan2(y2 - y, x2 - x); g.add(p); }
      for (const x of [-a, a]) { g.add(C(rr * 0.82, 0.8, M.dark, x, rr, 0, 'z', 14)); g.add(C(0.2, 1.1, M.steel, x, rr, 0, 'z')); }
      for (const x of [-a / 3, a / 3]) g.add(C(rr * 0.6, 0.7, M.black, x, rr, 0, 'z', 18));
      return g;
    } });

  add({ id: 'caster', name: 'Шаровая опора', cat: 'harakat', tag: 'foydali', mass: 5, size: 'Ø 1,2 см', price: '≈ 1 $', volt: '—',
    desc: "Стальной шар, свободно вращающийся во всех направлениях: третья точка опоры робота.",
    why: "Обычно переднюю часть поддерживает клин. Шаровая опора пригодится в конструкциях без клина.",
    pins: ['Крепится к корпусу двумя винтами'],
    build() {
      const g = new T.Group();
      g.add(Sph(0.42, M.steel, 0, 0.42, 0));
      g.add(C(0.6, 0.5, M.black, 0, 0.85, 0, 'y', 28));
      g.add(rbox(2.2, 0.15, 0.9, 0.4, M.black).translateY(1.05));
      for (const x of [-0.8, 0.8]) g.add(C(0.13, 0.17, M.steel, x, 1.12, 0));
      return g;
    } });

  add({ id: 'coreless', name: 'Микродвигатель без сердечника', cat: 'harakat', tag: 'foydali', mass: 2, size: 'Ø 0,7 × 2,0 см', price: '≈ 1 $', volt: '3,7 V',
    desc: "Очень маленький и лёгкий высокооборотный двигатель, который также используется в дронах.",
    why: "Подходит для микро- и нано-сумо, но для мини-сумо обычно недостаточно тяговит.",
    pins: ['Красный (+), синий/чёрный (−)'],
    build() {
      const g = new T.Group();
      g.add(C(0.35, 2.0, M.steel, 0, 0.35, 0, 'z', 28));
      g.add(C(0.36, 0.08, M.black, 0, 0.35, -1.0, 'z'));
      g.add(C(0.05, 0.5, M.steel, 0, 0.35, 1.2, 'z', 8));
      const gear = C(0.3, 0.18, M.brass, 0, 0.35, 1.35, 'z', 12); g.add(gear);
      g.add(wire([[-0.1, 0.35, -1.05], [-0.15, 0.6, -1.6], [-0.3, 0.2, -2.3]], 0xd8322f, 0.035), wire([[0.1, 0.35, -1.05], [0.15, 0.6, -1.6], [0.3, 0.2, -2.3]], 0x2c6fd1, 0.035));
      return g;
    } });

  add({ id: 'servo', name: 'Сервомотор SG90', cat: 'harakat', tag: 'foydali', mass: 9, size: '2,3 × 2,2 × 1,2 см', price: '≈ 2 $', volt: '5 V',
    desc: "Сервомотор точно устанавливает угол поворота в диапазоне от 0° до 180°.",
    why: "Полезен для поворота датчика и создания сканирующего радара. Не предназначен для привода колёс.",
    pins: ['Коричневый — GND', 'Красный — 5V', 'Оранжевый — сигнал (PWM)'],
    build() {
      const g = new T.Group();
      g.add(B(2.3, 2.2, 1.2, M.blueP, 0, 1.1, 0));
      g.add(B(3.2, 0.2, 1.2, M.blueP, 0, 1.6, 0));
      g.add(C(0.55, 0.4, M.blueP, 0.55, 2.4, 0, 'y', 24));
      g.add(C(0.25, 0.3, M.white, 0.55, 2.7, 0, 'y', 16));
      const horn = rbox(2.6, 0.15, 0.5, 0.25, M.white); horn.position.set(0.55, 2.78, 0); g.add(horn);
      for (const [z, c] of [[-0.12, 0x7a4a2a], [0, 0xd8322f], [0.12, 0xf08a1c]]) g.add(wire([[-1.15, 0.4, z], [-1.8, 0.3, z], [-2.6, 0.1, z * 2]], c, 0.05));
      return g;
    } });

  add({ id: 'propeller', name: 'Воздушный винт (пропеллер)', cat: 'boshqa', tag: 'mos-emas', mass: 3, size: 'Ø 7,6 см', price: '≈ 1 $', volt: '—',
    desc: "Двухлопастной пропеллер для моделей дронов и самолётов.",
    why: "В сумо полёт и воздушная тяга не дают практического преимущества. Для обычного мини-сумо эта деталь не подходит.",
    pins: ['Надевается на ось мотора'],
    build() {
      const g = new T.Group();
      g.add(C(0.35, 0.5, M.black, 0, 0.25, 0, 'y', 20));
      const bm = new T.MeshStandardMaterial({ color: 0xff7a45, roughness: 0.35, side: T.DoubleSide });
      for (const s of [1, -1]) {
        const sh = new T.Shape(); sh.moveTo(0.2, -0.25); sh.quadraticCurveTo(2.2, -0.55, 3.8, -0.1); sh.quadraticCurveTo(3.9, 0.15, 3.6, 0.2); sh.quadraticCurveTo(2.0, 0.35, 0.2, 0.25); sh.closePath();
        const geo = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); geo.rotateX(Math.PI / 2);
        const m = mk(geo, bm); m.position.y = 0.35; m.rotation.y = s > 0 ? 0 : Math.PI; m.rotation.x = 0.18 * s; g.add(m);
      }
      return g;
    } });

  add({ id: 'fan', name: 'Вентилятор охлаждения 30 мм', cat: 'boshqa', tag: 'mos-emas', mass: 6, size: '3 × 3 × 1 см', price: '≈ 1 $', volt: '5 V',
    desc: "Небольшой компьютерный вентилятор охлаждает нагревающиеся компоненты.",
    why: "В мини-сумо поединок длится недолго, поэтому вентилятор обычно не нужен и только увеличивает массу.",
    pins: ['Красный — 5V, qora — GND'],
    build() {
      const g = new T.Group();
      const sh = new T.Shape(), a = 1.5, r = 0.32;
      sh.moveTo(-a + r, -a); sh.lineTo(a - r, -a); sh.quadraticCurveTo(a, -a, a, -a + r); sh.lineTo(a, a - r); sh.quadraticCurveTo(a, a, a - r, a);
      sh.lineTo(-a + r, a); sh.quadraticCurveTo(-a, a, -a, a - r); sh.lineTo(-a, -a + r); sh.quadraticCurveTo(-a, -a, -a + r, -a);
      const hole = new T.Path(); hole.absarc(0, 0, 1.36, 0, Math.PI * 2, true); sh.holes.push(hole);
      for (const [hx, hz] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) { const h2 = new T.Path(); h2.absarc(hx, hz, 0.16, 0, Math.PI * 2, true); sh.holes.push(h2); }
      const frame = mk(new T.ExtrudeGeometry(sh, { depth: 1.0, bevelEnabled: false, curveSegments: 24 }), M.black);
      frame.rotation.x = -Math.PI / 2; g.add(frame);
      for (let i = 0; i < 4; i++) { const st = B(1.0, 0.1, 0.12, M.black, 0, 0.06, 0); const an = i * Math.PI / 2 + 0.5; st.position.x = Math.cos(an) * 0.92; st.position.z = Math.sin(an) * 0.92; st.rotation.y = -an; g.add(st); }   /* orqa tirgaklar */
      const lc = canvas(128, 128), lx = lc.getContext('2d');
      lx.fillStyle = '#c9ced6'; lx.beginPath(); lx.arc(64, 64, 64, 0, 7); lx.fill(); lx.fillStyle = '#1d4fa8'; lx.beginPath(); lx.arc(64, 64, 50, 0, 7); lx.fill();
      lx.fillStyle = '#fff'; lx.textAlign = 'center'; lx.font = 'bold 20px Arial, sans-serif'; lx.fillText('DC 5V', 64, 60); lx.font = '15px Arial, sans-serif'; lx.fillText('0.12A', 64, 82);
      const rotor = new T.Group(); const bladeM = new T.MeshStandardMaterial({ color: 0x33373f, roughness: 0.35 });
      const hub = mk(new T.CylinderGeometry(0.56, 0.56, 0.62, 32), [M.gloss, new T.MeshStandardMaterial({ map: tex(lc), roughness: 0.4 }), M.gloss]); hub.position.y = 0.53; rotor.add(hub);
      const blade = new T.Shape(); blade.moveTo(0, -0.2); blade.quadraticCurveTo(0.45, -0.34, 0.78, -0.12); blade.lineTo(0.8, 0.3); blade.quadraticCurveTo(0.4, 0.3, 0, 0.2); blade.closePath();
      const bg = new T.ExtrudeGeometry(blade, { depth: 0.04, bevelEnabled: false, curveSegments: 8 }); bg.rotateX(-Math.PI / 2);
      for (let i = 0; i < 7; i++) { const piv = new T.Group(); piv.rotation.y = i / 7 * Math.PI * 2; const bl = mk(bg, bladeM); bl.position.set(0.5, 0.5, 0); bl.rotation.x = 0.55; piv.add(bl); rotor.add(piv); }
      g.add(rotor);
      g.add(wire([[1.35, 0.25, 1.5], [1.5, 0.2, 1.9], [1.9, 0.1, 2.2]], 0xd8322f, 0.045), wire([[1.2, 0.25, 1.5], [1.3, 0.2, 1.95], [1.65, 0.1, 2.3]], 0x15171c, 0.045));
      return g;
    } });

  /* ===== Quvvat ===== */
  add({ id: 'lipo', name: 'LiPo-аккумулятор 2S 450 мА·ч', cat: 'quvvat', tag: 'требуетсяli', mass: 28, size: '5,5 × 3,0 × 1,4 см', price: '≈ 6–9 $', volt: '7,4 V, 45C',
    desc: "Литий-полимерный аккумулятор из двух последовательно соединённых элементов (2 × 3,7 В). При небольших размерах способен отдавать высокий ток.",
    why: "Моторы могут кратковременно потреблять большой ток — аккумулятор LiPo способен его обеспечить. Заряжайте только специальным зарядным устройством для LiPo и под наблюдением.",
    pins: ['Красный (+), чёрный (−) — XT30 ulagich', 'Белый разъём — балансировочный, для зарядки'],
    build() {
      const g = new T.Group();
      const lab = labelPlane(5.5, 3.0, (x, w, h) => {
        const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#d9dde3'); gr.addColorStop(1, '#aeb4bd'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.fillStyle = '#f97316'; x.fillRect(0, h * 0.62, w, h * 0.38);
        x.fillStyle = '#16181c'; x.textAlign = 'left'; fitText(x, 'LiPo 2S', w * 0.5, h * 0.22); x.fillText('LiPo 2S', w * 0.06, h * 0.3);
        fitText(x, '7.4V  450mAh  45C', w * 0.6, h * 0.1, 600); x.fillText('7.4V  450mAh  45C', w * 0.06, h * 0.48);
        x.fillStyle = '#fff'; fitText(x, 'Используйте только зарядное устройство для LiPo', w * 0.85, h * 0.08, 500); x.fillText('Используйте только зарядное устройство для LiPo', w * 0.06, h * 0.82);
      });
      const body = mk(new T.BoxGeometry(5.5, 1.4, 3.0), [M.alu, M.alu, lab, M.alu, M.alu, M.alu]); body.position.y = 0.7; g.add(body);
      g.add(wire([[2.75, 0.8, 0.3], [3.5, 0.9, 0.3], [4.3, 0.6, 0.15]], 0xd8322f, 0.1), wire([[2.75, 0.6, -0.3], [3.5, 0.6, -0.3], [4.3, 0.6, -0.15]], 0x1a1a1a, 0.1));
      g.add(B(0.9, 0.6, 1.0, new T.MeshStandardMaterial({ color: 0xF2C230, roughness: 0.4 }), 4.75, 0.6, 0));
      for (const [z, c] of [[-0.2, 0xd8322f], [0, 0x1a1a1a], [0.2, 0x1a1a1a]]) g.add(wire([[2.75, 1.0, -1.0 + z], [3.3, 1.2, -1.2 + z], [3.8, 0.4, -1.6 + z]], c, 0.04));
      g.add(B(0.6, 0.3, 0.8, M.white, 3.95, 0.35, -1.6));
      return g;
    } });

  add({ id: 'bat9v', name: 'Аккумулятор 9 V (Krona)', cat: 'quvvat', tag: 'mos-emas', mass: 45, size: '4,8 × 2,6 × 1,7 см', price: '≈ 2 $', volt: '9 V',
    desc: "Обычная батарея на 9 В.",
    why: "Не способен стабильно отдавать большой ток: под нагрузкой напряжение проседает, и робот замедляется. Кроме того, он довольно тяжёлый.",
    pins: ['Маленький круглый — (+)', 'Большой шестигранный — (−)'],
    build() {
      const g = new T.Group();
      const lab = labelPlane(2.6, 4.8, (x, w, h) => { x.fillStyle = '#16181c'; x.fillRect(0, 0, w, h); x.fillStyle = '#f2c230'; x.fillRect(0, h * 0.55, w, h * 0.45); x.fillStyle = '#f2c230'; x.textAlign = 'center'; fitText(x, '9V', w * 0.6, h * 0.22); x.fillText('9V', w / 2, h * 0.35); x.fillStyle = '#16181c'; fitText(x, 'ALKALINE', w * 0.8, h * 0.08, 600); x.fillText('ALKALINE', w / 2, h * 0.75); });
      const b = mk(new T.BoxGeometry(2.6, 4.8, 1.7), [M.black, M.black, M.black, M.black, lab, M.black]); b.position.y = 2.4; g.add(b);
      g.add(C(0.3, 0.3, M.steel, -0.6, 4.95, 0, 'y', 24), C(0.4, 0.3, M.steel, 0.6, 4.95, 0, 'y', 6));
      return g;
    } });

  add({ id: 'aapack', name: 'Блок из 4 батареек AA', cat: 'quvvat', tag: 'mos-emas', mass: 110, size: '6,2 × 5,8 × 1,6 см', price: '≈ 3 $', volt: '6 V',
    desc: "Блок из четырёх стандартных батареек AA с держателем.",
    why: "110 г — более одной пятой допустимой массы мини-сумо (500 г). Ток, который может отдать такой блок, также ограничен.",
    pins: ['Красный провод (+), чёрный провод (−)'],
    build() {
      const g = new T.Group();
      g.add(B(6.2, 0.2, 5.8, M.black, 0, 0.1, 0));
      for (const x of [-3.0, 3.0]) g.add(B(0.2, 1.6, 5.8, M.black, x, 0.8, 0));
      const lab = new T.MeshStandardMaterial({ color: 0x2b59c3, roughness: 0.4 });
      for (let i = 0; i < 4; i++) {
        const x = -2.2 + i * 1.47, c = mk(new T.CylinderGeometry(0.7, 0.7, 5.0, 32), lab); c.rotation.x = Math.PI / 2; c.position.set(x, 0.9, 0); g.add(c);
        g.add(C(0.72, 0.6, M.copper, x, 0.9, 2.2, 'z', 32));
        g.add(C(0.2, 0.15, M.steel, x, 0.9, i % 2 ? 2.55 : -2.55, 'z', 16));
      }
      g.add(wire([[-3.1, 0.3, 2.6], [-3.6, 0.6, 3.2], [-3.8, 0.2, 4.0]], 0xd8322f, 0.06), wire([[3.1, 0.3, 2.6], [3.6, 0.6, 3.2], [3.8, 0.2, 4.0]], 0x1a1a1a, 0.06));
      return g;
    } });

  add({ id: 'solar', name: 'Солнечная панель 6 В', cat: 'quvvat', tag: 'mos-emas', mass: 20, size: '6 × 4 см', price: '≈ 3 $', volt: '6 V, 100 mA',
    desc: "Превращает свет в электрическую энергию.",
    why: "Ток 100 мА слишком мал: моторам может потребоваться 1–2 А. В помещении солнечная панель практически бесполезна.",
    pins: ['выводы (+), (−)'],
    build() {
      const c = canvas(600, 400), x = c.getContext('2d');
      x.fillStyle = '#c9ced5'; x.fillRect(0, 0, 600, 400);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        const px = 12 + i * 96, py = 12 + j * 94; const gr = x.createLinearGradient(px, py, px + 90, py + 90); gr.addColorStop(0, '#1b2f6b'); gr.addColorStop(1, '#0d1838'); x.fillStyle = gr; x.fillRect(px, py, 90, 88);
        x.strokeStyle = 'rgba(200,210,230,0.55)'; x.lineWidth = 2; for (let k = 1; k < 3; k++) { x.beginPath(); x.moveTo(px + k * 30, py); x.lineTo(px + k * 30, py + 88); x.stroke(); }
      }
      const top = new T.MeshStandardMaterial({ map: tex(c), roughness: 0.15, metalness: 0.3 });
      return new T.Group().add(mk(new T.BoxGeometry(6, 0.25, 4), [M.alu, M.alu, top, M.white, M.alu, M.alu]).translateY(0.125));
    } });

  add({ id: 'switch', name: 'Выключатель питания', cat: 'quvvat', tag: 'требуетсяli', mass: 2, size: '1,3 × 1,0 × 0,8 см', price: '≈ 0,3 $', volt: '12 V, 3 A',
    desc: "Аккумуляторni butun sxemadan uzib-ulaydi.",
    why: "По правилам выключатель должен быть установлен так, чтобы судья мог легко добраться до него снаружи.",
    pins: ['Средний контакт — батарея (+)', 'Крайний контакт — к схеме'],
    build() {
      const g = new T.Group();
      g.add(B(1.3, 0.8, 1.0, M.black, 0, 0.7, 0));
      g.add(B(1.5, 0.12, 1.2, M.black, 0, 1.12, 0));
      const r = B(0.9, 0.3, 0.75, M.red, 0, 1.3, 0); r.rotation.z = 0.25; g.add(r);
      for (const x of [-0.4, 0, 0.4]) g.add(B(0.1, 0.35, 0.3, M.steel, x, 0.17, 0));
      return g;
    } });

  /* ===== Корпус и основание ===== */
  add({ id: 'plate', name: 'Пластина шасси (алюминий)', cat: 'asos', tag: 'требуетсяli', mass: 75, size: '9,6 × 9,6 × 0,3 см', price: '≈ 5 $', volt: '—',
    desc: "Основание, на котором крепятся остальные компоненты. Отверстия предназначены для винтов.",
    why: "Прочная основа помогает опустить центр тяжести. Низкий центр тяжести повышает устойчивость робота.",
    pins: ['Отверстия для винтов M3'],
    build() {
      const c = canvas(600, 600), x = c.getContext('2d');
      x.fillStyle = '#b9c0c8'; x.fillRect(0, 0, 600, 600);
      for (let i = 0; i < 600; i += 2) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`; x.fillRect(0, i, 600, 1); }
      x.fillStyle = '#2a2d33';
      for (const [px, py] of [[60, 60], [540, 60], [60, 540], [540, 540], [300, 120], [300, 480], [180, 300], [420, 300]]) { x.beginPath(); x.arc(px, py, 14, 0, 7); x.fill(); }
      x.fillRect(250, 250, 100, 100);
      const top = new T.MeshStandardMaterial({ map: tex(c), metalness: 0.8, roughness: 0.4 });
      return new T.Group().add(mk(new T.BoxGeometry(9.6, 0.3, 9.6), [M.alu, M.alu, top, M.alu, M.alu, M.alu]).translateY(0.15));
    } });

  add({ id: 'shell', name: 'Корпус, напечатанный на 3D-принтере (PLA)', cat: 'asos', tag: 'foydali', mass: 40, size: '9,8 × 3,0 × 9,8 см', price: '≈ 2 $ (plastik)', volt: '—',
    desc: "Корпус, напечатанный на 3D-принтере: защищает внутренние компоненты от ударов.",
    why: "На эту поверхность можно наклеивать декоративные элементы. Материал лёгкий и позволяет создавать детали разной формы.",
    pins: ['Крепится к шасси четырьмя винтами'],
    build() {
      return new T.Group().add(shellBody('shell', 0xFF6A3D));
    } });

  add({ id: 'wedge', name: "Стальной клин", cat: 'asos', tag: 'требуетсяli', mass: 45, size: '10 × 2,6 × 2 см', price: '≈ 4 $', volt: '—',
    desc: "Наклонная стальная пластина спереди заходит под соперника и приподнимает его.",
    why: "Колёса соперника частично теряют нагрузку и сцепление. Нижняя кромка клина должна располагаться близко к поверхности ринга.",
    pins: ['Крепится винтами к передней части шасси'],
    build() {
      /* yupqa po'lat list: orqa-yuqoridan (x=-1.1, y=2.6) old-pastga (x=1.1, y=0) */
      const c = canvas(512, 256), x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 512, 256);
      gr.addColorStop(0, '#9aa1ab'); gr.addColorStop(0.45, '#eef1f4'); gr.addColorStop(0.6, '#b8bec7'); gr.addColorStop(1, '#dfe3e8'); x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 512; i += 2) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; x.fillRect(i, 0, 1, 256); }
      const m = new T.MeshStandardMaterial({ map: tex(c), metalness: 0.9, roughness: 0.25 });
      const g = new T.Group(), len = Math.hypot(2.2, 2.6), ang = Math.atan2(2.6, 2.2);
      const sheet = mk(new T.BoxGeometry(len, 0.15, 10), m); sheet.position.set(0, 1.3, 0); sheet.rotation.z = -ang; g.add(sheet);
      const tri = new T.Shape(); tri.moveTo(-1.1, 0.05); tri.lineTo(1.0, 0.05); tri.lineTo(-1.1, 2.6); tri.closePath();
      for (const z of [-4.92, 4.77]) { const geo = new T.ExtrudeGeometry(tri, { depth: 0.15, bevelEnabled: false }); const s = mk(geo, M.steel); s.position.z = z; g.add(s); }
      g.add(B(0.15, 2.6, 10, M.steel, -1.1, 1.3, 0));
      return g;
    } });

  add({ id: 'blade', name: 'Плоский отвал', cat: 'asos', tag: 'foydali', mass: 30, size: '10 × 2,4 × 0,25 см', price: '≈ 3 $', volt: '—',
    desc: "Почти вертикально расположенная стальная пластина.",
    why: "Отвал толкает соперника, но не приподнимает его. Клин обычно эффективнее.",
    pins: ['К передней части шасси'],
    build() { const g = new T.Group(); const p = B(0.25, 2.4, 10, M.steel, 0, 1.2, 0); p.rotation.z = 0.12; g.add(p); return g; } });

  add({ id: 'magnet', name: 'Неодимовый магнит', cat: 'asos', tag: 'foydali', mass: 6, size: 'Ø 2,0 × 0,4 см', price: '≈ 1 $', volt: '—',
    desc: "Мощный постоянный магнит.",
    why: "На металлическом ринге магнит может притягивать робота к поверхности и увеличивать сцепление. Проверьте регламент конкретного соревнования: правила могут различаться.",
    pins: ['Крепится под шасси'],
    build() { const g = new T.Group(); for (let i = 0; i < 3; i++) g.add(C(1.0, 0.38, M.steel, i * 0.4 - 0.4, 0.19 + i * 0.0, i * 1.3 - 1.3, 'y', 40)); return g; } });

  add({ id: 'screws', name: "Винты, гайки и стойки (M3)", cat: 'asos', tag: 'требуетсяli', mass: 5, size: 'M3', price: '≈ 1 $', volt: '—',
    desc: "Набор для крепления компонентов: винты, гайки и латунные стойки.",
    why: "Платы следует крепить винтами: клеевое соединение может не выдержать столкновений.",
    pins: ['M3 — винт диаметром 3 мм'],
    build() {
      const g = new T.Group();
      for (let i = 0; i < 3; i++) { const x = -1.6 + i * 0.9; g.add(C(0.28, 0.18, M.black, x, 1.3, 0, 'y', 24), C(0.15, 1.2, M.dark, x, 0.6, 0, 'y', 12)); }
      for (let i = 0; i < 2; i++) g.add(C(0.32, 0.24, M.steel, 1.2 + i * 0.8, 0.12, 0.9, 'y', 6));
      g.add(C(0.28, 1.5, M.brass, 1.6, 0.75, -0.6, 'y', 6));
      return g;
    } });

  add({ id: 'jumpers', name: 'Соединительные провода (Dupont)', cat: 'asos', tag: 'требуетсяli', mass: 3, size: '10 см', price: '≈ 1 $', volt: '—',
    desc: "Цветные провода для соединения плат между собой.",
    why: "Стандартная цветовая маркировка: красный — (+), чёрный — GND, остальные цвета — сигнальные линии. Аккуратная проводка помогает избежать ошибок.",
    pins: ['Разъёмы типа «мама» и «папа»'],
    build() {
      const g = new T.Group(), cols = [0xd8322f, 0x1a1a1a, 0xf2c230, 0x2c6fd1, 0x22a35a, 0xf08a1c];
      cols.forEach((c, i) => { const z = -0.75 + i * 0.3; g.add(wire([[-3, 0.3, z], [-1.5, 1.4 + i * 0.1, z], [1.5, 0.6, z * 1.3], [3, 0.3, z]], c, 0.06)); g.add(B(0.5, 0.25, 0.25, M.black, -3.2, 0.3, z), B(0.5, 0.25, 0.25, M.black, 3.2, 0.3, z)); });
      return g;
    } });

  /* ===== Boshqa (chalg'ituvchi) ===== */
  add({ id: 'speaker', name: 'Динамик', cat: 'boshqa', tag: 'mos-emas', mass: 25, size: 'Ø 4 см', price: '≈ 1 $', volt: '8 Ω',
    desc: "Tovush chiqaradi: musiqa или signal.",
    why: "Не влияет на поведение соперника и решение судьи — только добавляет массу.",
    pins: ['Два контакта (+/−)'],
    build() {
      const g = new T.Group();
      g.add(C(0.9, 0.7, M.steel, 0, 0.35, 0, 'y', 32));
      const cone = mk(new T.CylinderGeometry(1.9, 0.55, 0.9, 40, 1, true), M.paper); cone.position.y = 1.15; g.add(cone);
      g.add(mk(new T.TorusGeometry(1.95, 0.12, 10, 48), M.black).rotateX(Math.PI / 2).translateZ(-1.6));
      const cap = Sph(0.5, M.black, 0, 0.95, 0); cap.scale.y = 0.5; g.add(cap);
      return g;
    } });

  add({ id: 'buzzer', name: 'Пьезоизлучатель', cat: 'boshqa', tag: 'foydali', mass: 2, size: 'Ø 1,2 см', price: '≈ 0,3 $', volt: '5 V',
    desc: "Маленький излучатель сигнала: звук «бип».",
    why: "Звуковой сигнал удобен для отсчёта пяти секунд перед стартом. Необязательная деталь.",
    pins: ['Длинная ножка (+), короткая (−)'],
    build() {
      const g = new T.Group();
      const c = canvas(256, 256), x = c.getContext('2d');
      x.fillStyle = '#16181c'; x.fillRect(0, 0, 256, 256);
      x.fillStyle = '#050607'; x.beginPath(); x.arc(128, 128, 26, 0, 7); x.fill(); x.strokeStyle = '#2b2f36'; x.lineWidth = 4; x.beginPath(); x.arc(128, 128, 30, 0, 7); x.stroke();
      x.fillStyle = '#e8ebf0'; x.fillRect(196, 120, 34, 8); x.fillRect(209, 107, 8, 34);            /* "+" */
      x.strokeStyle = '#24272d'; x.lineWidth = 3; x.beginPath(); x.arc(128, 128, 112, 0, 7); x.stroke();
      const side = new T.MeshStandardMaterial({ color: 0x16181c, roughness: 0.42 });
      const body = mk(new T.CylinderGeometry(0.6, 0.6, 0.78, 40), [side, side, side]); body.position.y = 0.72; g.add(body);
      const lid = mk(new T.CylinderGeometry(0.56, 0.6, 0.07, 40), [side, new T.MeshStandardMaterial({ map: tex(c), roughness: 0.45 }), side]); lid.position.y = 1.145; g.add(lid);
      g.add(C(0.55, 0.04, new T.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.8 }), 0, 0.31, 0, 'y', 32));      /* epoksid tub */
      g.add(C(0.03, 0.32, M.steel, -0.325, 0.16, 0, 'y', 10), C(0.03, 0.24, M.steel, 0.325, 0.2, 0, 'y', 10));
      return g;
    } });

  add({ id: 'ledstrip', name: 'Светодиодная лента RGB', cat: 'boshqa', tag: 'foydali', mass: 4, size: '8 × 1 см', price: '≈ 2 $', volt: '5 V',
    desc: "Цветная светодиодная лента (WS2812).",
    why: "Показывает состояние робота: синий — поиск, красный — атака. Также может использоваться для оформления.",
    pins: ['5V, GND', 'DIN — данные (один вывод)'],
    build() {
      const g = new T.Group();
      const c = canvas(1024, 128), x = c.getContext('2d');
      x.fillStyle = '#f3f4f6'; x.fillRect(0, 0, 1024, 128);
      x.strokeStyle = '#d4d7dd'; x.lineWidth = 6; for (const yy of [22, 64, 106]) { x.beginPath(); x.moveTo(0, yy); x.lineTo(1024, yy); x.stroke(); }
      x.fillStyle = '#4b5563'; x.font = 'bold 15px Arial, sans-serif';
      for (let i = 0; i <= 6; i++) { const cx = 4 + i * 169; x.strokeStyle = '#9aa1ad'; x.lineWidth = 2; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx, 128); x.stroke(); x.setLineDash([]);
        if (i < 6) { x.fillText('+5V', cx + 30, 17); x.fillText('DIN ▸', cx + 30, 122); } }
      const strip = mk(new T.BoxGeometry(8, 0.04, 1.0), [M.white, M.white, new T.MeshStandardMaterial({ map: tex(c), roughness: 0.55 }), M.white, M.white, M.white]); strip.position.y = 0.02; g.add(strip);
      const cols = [0xff3b30, 0xff9f0a, 0x34c759, 0x0a84ff, 0xbf5af2, 0xff375f];
      cols.forEach((col, i) => {
        const px = -3.3 + i * 1.32;
        g.add(B(0.5, 0.15, 0.5, M.white, px, 0.115, 0));
        g.add(C(0.2, 0.02, new T.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 1.5, roughness: 0.15 }), px, 0.195, 0, 'y', 20));
        g.add(B(0.07, 0.02, 0.07, M.dark, px + 0.19, 0.195, -0.19));                                               /* 1-oyoq burchagi */
        g.add(B(0.16, 0.07, 0.09, new T.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.6 }), px + 0.52, 0.075, 0.27));   /* kondensator */
        for (const pz of [-0.33, 0, 0.33]) g.add(B(0.1, 0.012, 0.2, M.copper, px - 0.66, 0.046, pz));               /* kesish joyidagi maydonchalar */
      });
      for (const pz of [-0.33, 0, 0.33]) g.add(B(0.1, 0.012, 0.2, M.copper, 3.94, 0.046, pz));
      g.add(wire([[-3.96, 0.06, -0.33], [-4.3, 0.12, -0.36], [-4.9, 0.06, -0.5]], 0xd8322f, 0.05), wire([[-3.96, 0.06, 0], [-4.35, 0.12, 0], [-4.95, 0.06, 0]], 0x2aa84a, 0.05), wire([[-3.96, 0.06, 0.33], [-4.3, 0.12, 0.36], [-4.9, 0.06, 0.5]], 0xe8ebf0, 0.05));
      return g;
    } });

  add({ id: 'bt', name: 'Bluetooth-модуль HC-05', cat: 'boshqa', tag: 'taqiqlangan', mass: 3, size: '4,0 × 1,6 см', price: '≈ 3 $', volt: '3,6–6 V',
    desc: "Предназначен для беспроводного управления через телефон.",
    why: "В автономном сумо управлять роботом дистанционно ЗАПРЕЩЕНО. Разрешено только в классе «сумо с пультом».",
    pins: ['VCC, GND', 'TXD, RXD — последовательный порт', 'EN, STATE'],
    build() {
      const g = new T.Group();
      const b = pcb(4.0, 1.6, { base: '#1d4fa8', label: 'HC-05', seed: 59, lx: 0.2, ly: 0.5, labelSize: 0.22 }); b.position.y = 0.08; g.add(b);
      const m = pcb(2.7, 1.3, { base: '#1a6b3a', seed: 61, traces: 10, holes: false, draw: (x, p) => { x.strokeStyle = '#d9b15a'; x.lineWidth = 4; x.beginPath(); x.moveTo(p * 0.2, p * 0.2); for (let i = 0; i < 6; i++) x.lineTo(p * (0.2 + (i % 2) * 0.4), p * (0.2 + i * 0.15)); x.stroke(); } });
      m.position.set(0.55, 0.24, 0); g.add(m);
      g.add(chip(0.6, 0.6, 0.08, 'BC417').translateX(0.9).translateY(0.32));
      const h = header(6, 1, 1, 0.6); h.rotation.y = Math.PI / 2; h.position.set(-1.85, 0.16, 0); g.add(h);
      g.add(led(0xff2a2a, -1.1, 0.19, 0.5));
      return g;
    } });

  add({ id: 'pump', name: 'Мини-водяной насос', cat: 'boshqa', tag: 'taqiqlangan', mass: 30, size: '4,5 × 2,4 см', price: '≈ 2 $', volt: '3–6 V',
    desc: "Небольшой насос для перекачивания жидкости.",
    why: "Выбрасывать на ринг жидкость, порошок или газ запрещено правилами. Робот может быть дисквалифицирован.",
    pins: ['Красный (+), чёрный (−)'],
    build() {
      const g = new T.Group();
      g.add(C(1.2, 2.2, new T.MeshStandardMaterial({ color: 0x9aa3ae, roughness: 0.5 }), 0, 1.2, 0, 'x', 32));
      g.add(C(1.0, 1.6, M.black, -1.9, 1.2, 0, 'x', 32));
      g.add(C(0.25, 1.0, M.white, 1.5, 1.2, 0, 'x', 16), C(0.25, 1.0, M.white, 0.3, 2.6, 0, 'y', 16));
      const tb = mk(new T.TorusGeometry(1.2, 0.18, 12, 32, Math.PI), M.tube); tb.position.set(1.95, 2.4, 0); tb.rotation.z = -Math.PI / 2; g.add(tb);
      return g;
    } });

  /* ===== Дополнительные детали (har turkumga +5) ===== */
  /* umumiy pla шт.: o = {w, d, base, label, sub, chip:[w,d,label], pins:[n, rows, dir], seed} */
  function board(o) {
    const g = new T.Group(), up = o.pins && o.pins[2] === 1, H = up ? 0 : 0.85;
    const b = pcb(o.w, o.d, { base: o.base, label: o.label, sub: o.sub, seed: o.seed || 5, ly: o.ly ?? 0.8, labelSize: o.ls || 0.18, traces: o.traces ?? 14 }); b.position.y = H + 0.08; g.add(b);
    const top = H + 0.16;
    if (o.chip) { const c = chip(o.chip[0], o.chip[1], 0.1, o.chip[2]); c.position.set(o.chip[3] || 0, top, o.chip[4] || 0); g.add(c); }
    smd(g, [o.w * 0.7, o.d * 0.6], o.smd ?? 6, o.seed || 5, top);
    if (o.pins) for (let r = 0; r < (o.pins[1] || 1); r++) { const hd = header(o.pins[0], 1, up ? 1 : -1, up ? 0.6 : H); hd.position.set(0, up ? top : H, (o.pins[1] > 1 ? (r ? 1 : -1) * (o.d / 2 - 0.13) : o.d / 2 - 0.15)); g.add(hd); }
    if (o.extra) o.extra(g, top);
    return g;
  }
  const extra5 = [
    /* Корпус и основание */
    { id: 'carbon', name: 'Карбоновая пластина', cat: 'asos', tag: 'foydali', mass: 32, size: '9,6 × 9,6 × 0,25 см', price: '≈ 12 $', volt: '—',
      desc: "Лёгкая и очень жёсткая пластина из углеродного волокна.", why: "В 2 раза легче алюминия — но в сумо вес полезен! Освободившуюся массу потратьте на батарею или балласт.", pins: ['Отверстия для винтов M3'],
      build() { const c = canvas(512, 512), x = c.getContext('2d'); for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { x.fillStyle = (i + j) % 2 ? '#1b1d21' : '#2a2d33'; x.fillRect(i * 16, j * 16, 16, 16); } return new T.Group().add(mk(new T.BoxGeometry(9.6, 0.25, 9.6), [M.black, M.black, new T.MeshStandardMaterial({ map: tex(c), roughness: 0.35, metalness: 0.2 }), M.black, M.black, M.black]).translateY(0.125)); } },
    { id: 'shellStealth', name: 'Наклонный корпус (стелс)', cat: 'asos', tag: 'foydali', mass: 45, size: '9,8 × 3,2 × 9,8 см', price: '≈ 3 $', volt: '—',
      desc: "Корпус со скошенными гранями отражает ультразвуковые волны в стороны.", why: "Наклонные поверхности могут отражать ультразвук в сторону, поэтому соперник иногда обнаруживает такой корпус только с близкого расстояния. На корпус можно наклеить стикер.", pins: ['Крепится к шасси четырьмя винтами'],
      build: () => new T.Group().add(shellBody('shellStealth', 0xB8C4D6)) },
    { id: 'wedge2', name: 'Двухслойный клин', cat: 'asos', tag: 'требуетсяli', mass: 60, size: '10 × 2,4 × 2,6 см', price: '≈ 6 $', volt: '—',
      desc: "Две стальные пластины одна над другой: нижняя тонкая и острая, верхняя — более толстая.", why: "Нижняя кромка легче заходит под соперника. Такая конструкция тяжелее обычного клина, но эффективнее приподнимает противника.", pins: ['К передней части шасси'],
      build() { const g = new T.Group(); const len = Math.hypot(2.2, 2.6), ang = Math.atan2(2.6, 2.2); for (const [t, dy] of [[0.12, 0], [0.2, 0.35]]) { const s = mk(new T.BoxGeometry(len, t, 10), M.steel); s.position.set(0, 1.3 + dy, 0); s.rotation.z = -ang; g.add(s); } g.add(B(0.15, 2.9, 10, M.dark, -1.1, 1.45, 0)); return g; } },
    { id: 'bumper', name: 'Резиновый бампер', cat: 'asos', tag: 'mos-emas', mass: 25, size: '10 × 1,5 × 1 см', price: '≈ 1 $', volt: '—',
      desc: "Мягкий резиновый бампер в передней части робота.", why: "Смягчает столкновения, но не приподнимает соперника и поглощает часть усилия толкания.", pins: ['Крепится спереди'],
      build() { const g = new T.Group(); g.add(C(0.75, 10, M.rubber, 0, 0.9, 0, 'z', 24)); return g; } },
    { id: 'ballast', name: "Балласт (свинцовая пластина)", cat: 'asos', tag: 'foydali', mass: 80, size: '6 × 0,4 × 4 см', price: '≈ 2 $', volt: '—',
      desc: "Металлическая пластина-балласт для увеличения массы робота до допустимого предела 500 г.", why: "Более тяжёлый робот может лучше сцепляться с поверхностью и сильнее толкать соперника. Не превышайте допустимую массу!", pins: ['Крепится винтами под шасси'],
      build() { return new T.Group().add(B(6, 0.4, 4, M.dark, 0, 0.2, 0)); } },
    /* Harakat */
    { id: 'n20fast', name: 'Мотор N20 1:50 (скоростной)', cat: 'harakat', tag: 'foydali', mass: 10, size: '1,2 × 1,0 × 2,4 см', price: '≈ 4 $', volt: '6 V',
      desc: 'Низкое передаточное отношение: высокая скорость вращения, но небольшой крутящий момент.', why: "Быстро находит соперника и может атаковать первым, но уступает в силовом противостоянии.", pins: ['(+), (−) — к драйверу'],
      build() { const g = byId('n20').build(); g.children[0].children[0].material = M.steel; return g; } },
    { id: 'n20power', name: 'Мотор N20 1:150 (тяговый)', cat: 'harakat', tag: 'требуетсяli', mass: 11, size: '1,2 × 1,0 × 2,6 см', price: '≈ 4 $', volt: '6 V',
      desc: 'Высокое передаточное отношение: ниже скорость, но выше тяговое усилие.', why: "Преимущество в силовом противостоянии. На поиск соперника может уходить больше времени.", pins: ['(+), (−) — к драйверу'],
      build() { const g = byId('n20').build(); g.children[0].children[1].material = M.brass; return g; } },
    { id: 'wheel40', name: "Большое колесо 40 mm", cat: 'harakat', tag: 'foydali', mass: 12, size: 'Ø 4,0 × 1,0 см', price: '≈ 2 $', volt: '—',
      desc: "Колесо большего диаметра проходит большее расстояние за один оборот.", why: "Скорость увеличивается, но эффективный крутящий момент на поверхности уменьшается — толкать соперника становится сложнее.", pins: ["На ось мотора"],
      build() { const g = new T.Group(); g.add(C(2.0, 1.0, M.rubber, 0, 2.0, 0, 'z', 48), C(1.3, 1.06, M.white, 0, 2.0, 0, 'z', 40), C(0.3, 1.12, M.black, 0, 2.0, 0, 'z', 20)); return g; } },
    { id: 'wheelPU', name: 'Полиуретановая шина 30 мм', cat: 'harakat', tag: 'требуетсяli', mass: 9, size: 'Ø 3,0 × 1,2 см', price: '≈ 5 $', volt: '—',
      desc: "Липкая полиуретановая шина — популярный выбор для соревнований.", why: "Обеспечивает высокое сцепление (μ ≈ 1,25), но быстро собирает пыль — регулярно очищайте поверхность.", pins: ["На ось мотора"],
      build() { const g = new T.Group(); g.add(C(1.5, 1.2, new T.MeshStandardMaterial({ color: 0xC2410C, roughness: 0.7 }), 0, 1.5, 0, 'z', 48), C(0.95, 1.26, M.dark, 0, 1.5, 0, 'z', 32), C(0.28, 1.3, M.black, 0, 1.5, 0, 'z', 16)); return g; } },
    { id: 'mecanum', name: "Колесо mecanum", cat: 'harakat', tag: 'mos-emas', mass: 20, size: 'Ø 4,8 × 2,0 см', price: '≈ 8 $', volt: '—',
      desc: "Колесо с наклонными роликами: робот может ехать и боком.", why: "Ролики свободно вращаются — при толкании колесо проскальзывает. Для сумо слабое.", pins: ["На ось мотора"],
      build() { const g = new T.Group(); g.add(C(1.6, 2.0, M.alu, 0, 2.4, 0, 'z', 20)); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = C(0.45, 2.1, M.rubber, Math.cos(a) * 1.95, 2.4 + Math.sin(a) * 1.95, 0, 'z', 12); r.rotation.y = 0.78; g.add(r); } return g; } },
    /* Boshqaruv */
    { id: 'promini', name: 'Arduino Pro Mini', cat: 'miya', tag: 'требуетсяli', mass: 2, size: '3,3 × 1,8 см', price: '≈ 3 $', volt: '5 V / 3,3 V',
      desc: "Уменьшенная версия Nano: USB-разъёма нет, для программирования нужен отдельный адаптер.", why: "Очень лёгкий и компактный контроллер, подходит даже для микро-сумо.", pins: ['D2–D13', 'A0–A7', 'VCC, GND, RAW'],
      build() { return board({ w: 3.3, d: 1.8, base: '#1d4fa8', label: 'PRO MINI', chip: [0.7, 0.7, 'ATMEGA328P'], pins: [12, 2, -1], seed: 71 }); } },
    { id: 'stm32', name: 'STM32 "Blue Pill"', cat: 'miya', tag: 'foydali', mass: 6, size: '5,3 × 2,2 см', price: '≈ 4 $', volt: '3,3 V',
      desc: "Мощный 32-битный микроконтроллер с частотой 72 МГц.", why: "В 4–5 раз быстрее Arduino, но использует логику 3,3 В и сложнее в программировании.", pins: ['PA0–PA15, PB0–PB15', 'PWM, I2C, SPI, UART'],
      build() { return board({ w: 5.3, d: 2.2, base: '#1d4fa8', label: 'STM32F103', chip: [0.9, 0.9, 'STM32'], pins: [20, 2, -1], seed: 73 }); } },
    { id: 'drv8833', name: 'Драйвер моторов DRV8833', cat: 'miya', tag: 'требуетсяli', mass: 1, size: '1,8 × 1,6 см', price: '≈ 2 $', volt: '2,7–10,8 V, 1,5 A',
      desc: "Очень компактный двухканальный драйвер моторов.", why: "Лёгкий и недорогой, но может выйти из строя при напряжении выше 10,8 В (аккумулятор 3S LiPo).", pins: ['AIN1, AIN2, BIN1, BIN2', 'AOUT1/2, BOUT1/2', 'VM, GND'],
      build() { return board({ w: 1.8, d: 1.6, base: '#6b2bb6', label: 'DRV8833', chip: [0.5, 0.5, 'DRV8833'], pins: [6, 2, -1], seed: 79, ly: 0.82 }); } },
    { id: 'rpi', name: 'Raspberry Pi', cat: 'miya', tag: 'mos-emas', mass: 46, size: '8,5 × 5,6 см', price: '≈ 40 $', volt: '5 V, 3 A',
      desc: "Полноценный одноплатный компьютер с Linux, камерой и Wi-Fi.", why: "Для мини-сумо слишком велик и тяжёл: запускается около 30 секунд и не помещается в габарит 15 × 15 см.", pins: ['40 pinli GPIO'],
      build() { return board({ w: 8.5, d: 5.6, base: '#1a7f37', label: 'Raspberry Pi', ls: 0.3, chip: [1.4, 1.4, 'BCM2711'], pins: [20, 2, 1], seed: 83, extra: (g, top) => { for (const z of [-1.6, 0, 1.6]) g.add(B(1.8, 1.4, 1.4, M.steel, 3.6, top + 0.7, z)); g.add(B(2.1, 1.3, 1.6, M.steel, 3.5, top + 0.65, 2.6 - 4.3)); } }); } },
    { id: 'sdcard', name: 'Модуль карты microSD', cat: 'miya', tag: 'mos-emas', mass: 3, size: '4,2 × 2,4 см', price: '≈ 1 $', volt: '5 V, SPI',
      desc: "Записывает данные на карту памяти, например журнал показаний датчиков.", why: "Полезен для анализа тренировок, но не даёт преимущества во время боя.", pins: ['CS, MOSI, MISO, SCK', 'VCC, GND'],
      build() { return board({ w: 4.2, d: 2.4, base: '#1d4fa8', label: 'MicroSD', pins: [6, 1, 1], seed: 89, extra: (g, top) => g.add(B(1.5, 0.2, 1.6, M.steel, -0.8, top + 0.1, 0)) }); } },
    /* Датчики */
    { id: 'vl53l1', name: 'Лазерный датчик VL53L1X', cat: 'sensor', tag: 'требуетсяli', mass: 1, size: '1,3 × 1,8 см', price: '≈ 8 $', volt: '2,8–5 V, I2C',
      desc: "Усовершенствованная версия VL53L0X с дальностью измерения до 4 м.", why: "Позволяет охватывать большую часть ринга и надёжнее обнаруживать тёмные объекты.", pins: ['VIN, GND', 'SCL, SDA'],
      build() { const g = byId('vl53').build(); return g; } },
    { id: 'qre', name: 'Датчик линии QRE1113', cat: 'sensor', tag: 'требуетсяli', mass: 1, size: '1,0 × 0,8 см', price: '≈ 2 $', volt: '5 V',
      desc: "Очень компактный инфракрасный датчик линии.", why: "Легче TCRT5000 и может устанавливаться ближе к поверхности ринга, поэтому быстрее реагирует.", pins: ['VCC, GND, OUT'],
      build() { return board({ w: 1.0, d: 0.8, base: '#16181c', pins: [3, 1, 1], seed: 97, traces: 3, extra: (g, top) => g.add(B(0.35, 0.2, 0.3, M.black, 0, top + 0.1, -0.1)) }); } },
    { id: 'microsw', name: 'Контактный датчик удара (бампер)', cat: 'sensor', tag: 'foydali', mass: 2, size: '2,0 × 1,0 × 0,6 см', price: '≈ 0,3 $', volt: '—',
      desc: "Механический выключатель срабатывает при нажатии на него препятствием или соперником.", why: "Недорогой способ обнаружить контакт или атаку сзади.", pins: ['COM, NO, NC'],
      build() { const g = new T.Group(); g.add(B(2.0, 0.6, 1.0, M.black, 0, 0.3, 0)); const lev = B(2.2, 0.06, 0.5, M.steel, 0.3, 0.75, 0); lev.rotation.z = 0.15; g.add(lev); return g; } },
    { id: 'tcs', name: 'Датчик цвета TCS3200', cat: 'sensor', tag: 'mos-emas', mass: 3, size: '2,8 × 2,8 см', price: '≈ 3 $', volt: '5 V',
      desc: "Определяет цвет поверхности: красный, зелёный и синий.", why: "На ринге нужно различать чёрную поверхность и белую границу, поэтому обычного датчика линии достаточно.", pins: ['S0–S3, OUT, OE', 'VCC, GND'],
      build() { return board({ w: 2.8, d: 2.8, base: '#1d4fa8', label: 'TCS3200', pins: [5, 2, 1], seed: 101, extra: (g, top) => { for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) g.add(led(0xffffff, x, top + 0.04, z)); g.add(B(0.4, 0.15, 0.4, M.lens, 0, top + 0.08, 0)); } }); } },
    { id: 'dht', name: 'Датчик температуры DHT11', cat: 'sensor', tag: 'mos-emas', mass: 2, size: '1,5 × 1,2 × 0,6 см', price: '≈ 1 $', volt: '3,3–5 V',
      desc: "Измеряет температуру и влажность воздуха.", why: "Может использоваться для поправки скорости звука с учётом температуры, но в сумо эта разница обычно несущественна.", pins: ['VCC, DATA, GND'],
      build() {
      const g = new T.Group();
      const c = canvas(192, 256), x = c.getContext('2d');
      x.fillStyle = '#3d8fe0'; x.fillRect(0, 0, 192, 256); x.fillStyle = '#0f2d55';
      for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) { if (r === 5 && (k === 0 || k === 3)) continue; x.fillRect(26 + k * 37, 22 + r * 37, 27, 27); }
      const blue = new T.MeshStandardMaterial({ color: 0x3d8fe0, roughness: 0.42 });
      const body = mk(new T.BoxGeometry(1.2, 1.55, 0.55), [blue, blue, blue, blue, new T.MeshStandardMaterial({ map: tex(c), roughness: 0.45 }), blue]); body.position.y = 1.2; g.add(body);
      g.add(B(0.56, 0.3, 0.14, blue, 0, 2.1, -0.2));                                                               /* quloqcha */
      g.add(C(0.1, 0.16, M.gloss, 0, 2.12, -0.2, 'z', 16));
      g.add(B(1.0, 0.06, 0.4, new T.MeshStandardMaterial({ color: 0x2a6fc0, roughness: 0.5 }), 0, 0.42, 0));
      for (let i = 0; i < 4; i++) g.add(B(0.05, 0.42, 0.03, M.steel, -0.381 + i * 0.254, 0.21, 0));
      return g;
    } },
    /* Quvvat */
    { id: 'lipo3', name: 'LiPo-аккумулятор 3S 650 мА·ч', cat: 'quvvat', tag: 'foydali', mass: 55, size: '6,0 × 3,0 × 2,0 см', price: '≈ 10 $', volt: '11,1 V',
      desc: 'Три последовательно соединённых элемента повышают напряжение. Перед использованием проверьте допустимые параметры моторов и драйвера.', why: "6 V li N20 моторы qiziydi va tez eskiradi. DRV8833 10,8 V dan yuqorida kuyadi!", pins: ['XT30 (+/−)', 'Балансировочный разъём (4 контакта)'],
      build() { const g = byId('lipo').build(); g.scale.set(1.09, 1.43, 1); return new T.Group().add(g); } },
    { id: 'lipo1', name: 'LiPo-аккумулятор 1S 500 мА·ч', cat: 'quvvat', tag: 'mos-emas', mass: 12, size: '4,5 × 2,5 × 0,8 см', price: '≈ 4 $', volt: '3,7 V',
      desc: 'Один элемент LiPo.', why: "Напряжения 3,7 В может быть недостаточно для Arduino и моторов: робот будет двигаться медленно. Понадобится повышающий преобразователь.", pins: ['(+), (−)'],
      build() { const g = byId('lipo').build(); g.scale.set(0.82, 0.57, 0.83); return new T.Group().add(g); } },
    { id: 'cell18650', name: 'Элемент Li-ion 18650', cat: 'quvvat', tag: 'mos-emas', mass: 46, size: 'Ø 1,8 × 6,5 см', price: '≈ 4 $', volt: '3,7 V',
      desc: "Цилиндрический аккумулятор, используемый, например, в ноутбуках и фонарях.", why: "Обладает большой ёмкостью, но тяжёлый; напряжение составляет 3,7 В, а допустимый ток обычно ниже, чем у LiPo.", pins: ['(+) выступ, (−) плоская сторона'],
      build() { const g = new T.Group(); const c = mk(new T.CylinderGeometry(0.9, 0.9, 6.5, 32), new T.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 })); c.rotation.z = Math.PI / 2; c.position.y = 0.9; g.add(c); g.add(C(0.35, 0.15, M.steel, 3.3, 0.9, 0, 'x')); return g; } },
    { id: 'powerbank', name: 'Пауэрбанк', cat: 'quvvat', tag: 'mos-emas', mass: 120, size: '9 × 6 × 1,5 см', price: '≈ 10 $', volt: '5 V, 2 A',
      desc: "Внешний аккумулятор для зарядки телефонов.", why: "Слишком тяжёлый, выдаёт только 5 В и может отключаться при низком потреблении тока. Для сумо не подходит.", pins: ['Выход USB'],
      build() { const g = new T.Group(); g.add(rbox(9, 1.5, 6, 0.6, new T.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 }))); g.add(B(0.2, 0.4, 1.2, M.dark, 4.5, 0.75, 0)); for (let i = 0; i < 4; i++) g.add(led(0x22d3ee, -3 + i * 0.4, 1.52, 2.4)); return g; } },
    { id: 'boost', name: 'Повышающий преобразователь DC-DC', cat: 'quvvat', tag: 'foydali', mass: 4, size: '3,0 × 1,7 см', price: '≈ 1 $', volt: '2–24 V → 5–28 V',
      desc: "Повышает входное напряжение, например с 3,7 В до 6 В.", why: "Позволяет использовать аккумулятор 1S, но выходной ток ограничен, а преобразователь может нагреваться.", pins: ['IN+, IN−', 'OUT+, OUT−'],
      build() { return board({ w: 3.0, d: 1.7, base: '#1d4fa8', pins: [2, 1, 1], seed: 107, extra: (g, top) => { g.add(C(0.45, 0.4, M.dark, -0.5, top + 0.2, 0, 'y', 16)); g.add(B(0.5, 0.5, 0.9, M.termBlue, 1.0, top + 0.25, 0)); g.add(C(0.3, 0.7, M.black, 0.3, top + 0.35, -0.4)); } }); } },
    /* Boshqa */
    { id: 'laser', name: "Лазер ko'rsatkich", cat: 'boshqa', tag: 'taqiqlangan', mass: 3, size: 'Ø 0,6 × 1,5 см', price: '≈ 1 $', volt: '5 V',
      desc: "Модуль, излучающий красный лазерный луч.", why: "Может повредить зрение или мешать оптическим датчикам. Не используйте такой компонент в роботе.", pins: ['S, (+), (−)'],
      build() { const g = new T.Group(); g.add(C(0.3, 1.5, M.steel, 0, 0.3, 0, 'x', 16), led(0xff0000, 0.78, 0.3, 0)); return g; } },
    { id: 'eyes8x8', name: "Светодиодные дисплеи-глаза (8×8)", cat: 'boshqa', tag: 'foydali', mass: 8, size: '2 × 3,2 × 3,2 см', price: '≈ 4 $', volt: '5 V',
      desc: "Две светодиодные матрицы 8×8: рисуют роботу «глаза».", why: "Может показывать состояние робота — поиск или атаку, но не влияет на результат боя.", pins: ['DIN, CS, CLK', 'VCC, GND'],
      build() { const g = new T.Group(); for (const z of [-1.7, 1.7]) { g.add(B(3.2, 3.2, 0.4, M.black, 0, 1.6, z)); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const on = (i - 3.5) ** 2 + (j - 3.5) ** 2 < 10 && !((i - 4) ** 2 + (j - 4.5) ** 2 < 2); if (on) g.add(B(0.28, 0.28, 0.05, new T.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff3b30, emissiveIntensity: 1.2 }), -1.4 + i * 0.4, 0.2 + j * 0.4, z + 0.22)); } } return g; } },
    { id: 'antenna', name: 'Антенна Wi-Fi', cat: 'boshqa', tag: 'mos-emas', mass: 6, size: '10 см', price: '≈ 2 $', volt: '—',
      desc: "Внешняя антенна для увеличения дальности беспроводной связи.", why: "Avtonom sumoda aloqa требуется emas, uzun antenna esa raqibga tutqich bo'ladi.", pins: ['Разъём SMA'],
      build() { const g = new T.Group(); g.add(C(0.35, 0.8, M.brass, 0, 0.4, 0, 'y', 16), C(0.22, 9, M.black, 0, 5.2, 0, 'y', 16)); return g; } },
    { id: 'flash', name: 'Вспышка камеры', cat: 'boshqa', tag: 'mos-emas', mass: 15, size: '3 × 2 × 1 см', price: '≈ 3 $', volt: '3–5 V',
      desc: "Даёт яркую вспышку белого света.", why: "Может мешать инфракрасным датчикам соперника и обычно не допускается правилами. Практической пользы мало.", pins: ['(+), (−), trigger'],
      build() { const g = new T.Group(); g.add(rbox(3, 1, 2, 0.3, M.black)); g.add(B(2, 0.05, 1.3, new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7d6, emissiveIntensity: 0.6, roughness: 0.2 }), 0, 1.02, 0)); return g; } },
    { id: 'aqpump', name: 'Аквариумный насос', cat: 'boshqa', tag: 'taqiqlangan', mass: 40, size: '4 × 3 × 3 см', price: '≈ 3 $', volt: '5 V',
      desc: "Насос для подачи воздуха или воды.", why: "Выпускать на ринг жидкость или направленный поток воздуха запрещено — это может привести к дисквалификации.", pins: ['(+), (−)'],
      build() { const g = new T.Group(); g.add(rbox(4, 3, 3, 0.6, new T.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 }))); g.add(C(0.25, 1.5, M.tube, 1.5, 3.5, 0, 'y', 12)); return g; } },
  ];
  extra5.forEach(add);

  /* ---------- Новые детали ---------- */
  const extra6 = [
    { id: 'wedgeRubber', name: 'Клин с резиновой кромкой', cat: 'asos', tag: 'foydali', mass: 52, size: '10 × 2,4 × 2,6 см', price: '≈ 5 $', volt: '—',
      desc: "Стальной клин с мягкой резиновой полосой по нижней кромке.", why: "Резина плотно прилегает к рингу и не оставляет щели под клином, поэтому соперник хуже заходит под вас. Немного тяжелее обычного клина.", pins: ['К передней части шасси'],
      build() { const g = new T.Group(); const len = Math.hypot(2.2, 2.6), ang = Math.atan2(2.6, 2.2); const s = mk(new T.BoxGeometry(len, 0.2, 10), M.steel); s.position.set(0, 1.3, 0); s.rotation.z = -ang; g.add(s); g.add(B(0.45, 0.22, 10, M.black, 1.15, 0.11, 0)); g.add(B(0.15, 2.9, 10, M.dark, -1.15, 1.45, 0)); return g; } },
    { id: 'plow', name: 'V-образный отвал', cat: 'asos', tag: 'foydali', mass: 58, size: '10 × 2,6 × 4 см', price: '≈ 6 $', volt: '—',
      desc: "Две наклонные пластины, сходящиеся впереди буквой V.", why: "Отводит соперника в стороны и не даёт ему зайти сбоку. Хорошо для тактики «ждать и контратаковать».", pins: ['К передней части шасси'],
      build() { const g = new T.Group(); for (const k of [-1, 1]) { const p = mk(new T.BoxGeometry(3.2, 0.2, 5.4), M.steel); p.position.set(0.2, 1.1, k * 2.4); p.rotation.set(0, -k * 0.45, 0); p.rotation.z = -0.75; g.add(p); } g.add(B(0.2, 2.2, 10, M.dark, -1.3, 1.1, 0)); return g; } },
    { id: 'heatsink', name: 'Радиатор для драйвера', cat: 'miya', tag: 'foydali', mass: 3, size: '1,4 × 1,4 × 0,6 см', price: '≈ 0,5 $', volt: '—',
      desc: "Небольшой алюминиевый радиатор с рёбрами.", why: "Отводит тепло от драйвера моторов при длинных схватках. Лёгкий и дешёвый способ избежать перегрева.", pins: ['Приклеивается теплопроводящим скотчем'],
      build() { const g = new T.Group(); g.add(B(1.4, 0.2, 1.4, M.steel, 0, 0.3, 0)); for (let i = 0; i < 5; i++) g.add(B(0.1, 0.5, 1.4, M.steel, -0.56 + i * 0.28, 0.65, 0)); return g; } },
    { id: 'fuse', name: 'Предохранитель (самовосстанавливающийся)', cat: 'quvvat', tag: 'foydali', mass: 1, size: '0,8 × 0,5 см', price: '≈ 0,3 $', volt: 'до 3 А',
      desc: "Маленький жёлтый элемент в цепи питания.", why: "Размыкает цепь при коротком замыкании и сам восстанавливается после остывания. Защищает батарею и провода.", pins: ['Последовательно с плюсом батареи'],
      build() { const g = new T.Group(); g.add(rbox(0.9, 0.5, 0.6, 0.15, new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }))); g.add(B(0.4, 0.05, 0.05, M.steel, -0.65, 0.2, 0)); g.add(B(0.4, 0.05, 0.05, M.steel, 0.65, 0.2, 0)); return g; } },
    { id: 'encoder', name: 'Энкодер для мотора', cat: 'harakat', tag: 'foydali', mass: 2, size: 'Ø 1,0 × 0,6 см', price: '≈ 2 $', volt: '3–5 V',
      desc: "Магнитный диск и датчик Холла на задней оси мотора.", why: "Считает обороты колеса, поэтому робот ровно едет прямо и знает пройденное расстояние.", pins: ['VCC, GND', 'A, B — сигналы'],
      build() {
      const g = new T.Group();
      const pcbM = new T.MeshStandardMaterial({ color: 0x14161a, roughness: 0.55 });
      g.add(B(1.2, 0.08, 1.0, pcbM, 0, 0.34, 0));
      for (const [px, pz] of [[-0.48, -0.38], [0.48, -0.38], [-0.48, 0.38], [0.48, 0.38]]) g.add(C(0.05, 0.085, M.gold, px, 0.34, pz, 'y', 12));   /* kavsharlash nuqtalari */
      g.add(C(0.07, 0.7, M.steel, -0.15, 0.55, 0.05, 'y', 12));                                                    /* motor o'qi */
      const mg = mk(new T.CylinderGeometry(0.36, 0.36, 0.2, 32), [new T.MeshStandardMaterial({ color: 0x2b2e35, roughness: 0.35, metalness: 0.6 }), M.gloss, M.gloss]); mg.position.set(-0.15, 0.62, 0.05); g.add(mg);
      g.add(B(0.05, 0.02, 0.6, M.red, -0.15, 0.725, 0.05));                                                         /* magnit qutblari belgisi */
      g.add(B(0.16, 0.07, 0.12, M.black, 0.32, 0.415, 0.3), B(0.16, 0.07, 0.12, M.black, 0.4, 0.415, -0.05));      /* Xoll datchiklari */
      g.add(B(0.3, 0.3, 0.84, M.white, 0.42, 0.15, 0));                                                            /* JST ulagich (plata ostida) */
      for (let i = 0; i < 6; i++) g.add(B(0.2, 0.03, 0.04, M.gold, 0.62, 0.13, -0.3125 + i * 0.125));
      g.add(B(0.14, 0.012, 0.3, M.white, -0.42, 0.386, -0.25));                                                    /* ipak bosma yozuv o'rni */
      return g;
    } },
    { id: 'sideSkirt', name: 'Боковые юбки', cat: 'asos', tag: 'foydali', mass: 18, size: '9 × 0,6 × 0,2 см', price: '≈ 1 $', volt: '—',
      desc: "Две тонкие пластины по бокам, почти касающиеся ринга.", why: "Не дают сопернику подцепить робота сбоку. Должны быть тонкими и не мешать колёсам.", pins: ['Крепятся к бокам шасси'],
      build() { const g = new T.Group(); for (const k of [-1, 1]) g.add(B(8.6, 0.6, 0.12, M.steel, 0, 0.4, k * 4.9)); return g; } },
  ];
  extra6.forEach(add);

  /* ---------- Ещё детали: передние модули, корпуса, батареи, колёса, моторы ---------- */
  /* ---------- Korpuslar: qora karbon gavda; robot rangi faqat chiziq va belgilarda ----------
     Bitta tekstura-atlas: yuqori 512 qator — korpus tomi (old tomon o'ngda), pastki 256 qator — yon devor tasmasi.
     sx, sy — korpus robotga qo'yilganda cho'ziladigan masshtab: naqsh shu nisbatda buzilmasdan chiziladi.
     Tashqi o'lchamlar o'zgarmagan — saqlangan robotlardagi stikerlar o'z joyida qoladi.
     [balandlik, burchak radiusi, metallik, shaffoflik, naqsh] */
  const SHELLS = { shell: [3.0, 0.8, 0.15, 1, 'bar'], shellRound: [3.0, 2.2, 0.15, 1, 'ring'], shellArmor: [3.0, 0.3, 0.3, 1, 'chev'], shellLite: [2.2, 0.8, 0.1, 0.5, 'bar'], shellRam: [3.4, 0.5, 0.32, 1, 'chev'],
    shellSpike: [3.0, 0.4, 0.3, 1, 'chev'], shellDome: [3.6, 3.2, 0.25, 1, 'ring'], shellCage: [3.0, 0.5, 0.25, 0.45, 'bar'], shellStealth: [3.0, 0, 0.2, 1, 'bar'] };
  function shellBody(kind, color, sx = 1, sy = 1) {
    if (!SHELLS[kind]) kind = 'shell';
    const [h, rad, met, op, style] = SHELLS[kind], W = 9.8, ICE = '#F2F4F8';
    const css = typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : (color || '#FF6A3D');
    const stealth = kind === 'shellStealth', tx0 = stealth ? -3.6 : -W / 2, tx1 = stealth ? 3.2 : W / 2;
    const c = canvas(512, 768), x = c.getContext('2d'), L = (tx1 - tx0) * sx, D = W, H = h * sy;
    x.fillStyle = '#14161b'; x.fillRect(0, 0, 512, 768);
    x.strokeStyle = 'rgba(255,255,255,0.03)'; x.lineWidth = 1; x.beginPath(); for (let i = -768; i < 512; i += 7) { x.moveTo(i, 0); x.lineTo(i + 768, 768); } x.stroke();
    /* tom: o'lchov birligi — santimetr */
    x.save(); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); x.scale(512 / L, 512 / D);
    if (style === 'ring') {
      const R = Math.min(L, D) / 2 - 0.9;
      x.strokeStyle = css; x.lineWidth = 0.3; x.beginPath(); x.arc(L / 2, D / 2, R, 0, 7); x.stroke();
      x.strokeStyle = 'rgba(242,244,248,0.55)'; x.lineWidth = 0.05; x.beginPath(); x.arc(L / 2, D / 2, R - 0.42, 0, 7); x.stroke();
      x.fillStyle = css; x.fillRect(L / 2 + R + 0.1, D / 2 - 0.4, 0.5, 0.8);
      x.fillStyle = '#14161b'; x.fillRect(L / 2 - R - 0.2, D / 2 - 0.22, 0.4, 0.44);
    } else {
      x.strokeStyle = 'rgba(255,255,255,0.1)'; x.lineWidth = 0.05; x.strokeRect(0.4, 0.4, L - 0.8, D - 0.8);
      if (style === 'chev') {
        x.save(); x.beginPath(); x.rect(L - 1.7, 0.4, 1.3, D - 0.8); x.clip(); x.fillStyle = '#0c0e12'; x.fillRect(L - 1.7, 0, 1.3, D); x.fillStyle = css;
        for (let k = -2; k < D + 2; k += 1.0) { x.beginPath(); x.moveTo(L - 1.7, k); x.lineTo(L - 0.4, k + 1.3); x.lineTo(L - 0.4, k + 1.8); x.lineTo(L - 1.7, k + 0.5); x.closePath(); x.fill(); }
        x.restore(); x.fillStyle = ICE; x.fillRect(L - 2.0, 0.4, 0.1, D - 0.8);
      } else {
        x.fillStyle = css; x.fillRect(L - 1.2, 0.4, 0.8, D - 0.8);
        x.fillStyle = ICE; x.fillRect(L - 1.52, 0.4, 0.1, D - 0.8);
      }
      x.fillStyle = css; for (let i = 0; i < 3; i++) x.fillRect(0.75 + i * 0.3, D - 2.4, 0.15, 1.6);
      x.fillStyle = 'rgba(255,255,255,0.32)'; for (const [px, pz] of [[0.75, 0.75], [L - 1.95 - (style === 'chev' ? 0.45 : 0), 0.75], [0.75, D - 0.75 + 0.0], [L - 1.95 - (style === 'chev' ? 0.45 : 0), D - 0.75]]) { if (pz > D - 1 && px < 2) continue; x.beginPath(); x.arc(px, pz, 0.11, 0, 7); x.fill(); }
    }
    x.restore();
    /* yon devor: pastdan yuqoriga — karbon, rangli tasma, ingichka oq chiziq */
    const k = 256 / H; x.fillStyle = css; x.fillRect(0, 768 - 1.3 * k, 512, 0.42 * k); x.fillStyle = 'rgba(242,244,248,0.7)'; x.fillRect(0, 768 - 1.52 * k, 512, 0.07 * k);
    const m = new T.MeshStandardMaterial({ map: tex(c), roughness: 0.6, metalness: met, envMapIntensity: 0.5, transparent: op < 1, opacity: op });
    let mesh;
    if (stealth) {
      const sh = new T.Shape(); sh.moveTo(-4.9, 0); sh.lineTo(4.9, 0); sh.lineTo(3.2, 3.0); sh.lineTo(-3.6, 3.0); sh.closePath();
      const geo = new T.ExtrudeGeometry(sh, { depth: 9.8, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 }); geo.translate(0, 0, -4.9); mesh = mk(geo, m);
    } else mesh = rbox(W, h, W, rad, m);
    const geo = mesh.geometry, P = geo.attributes.position, N = geo.attributes.normal, uv = new Float32Array(P.count * 2), cl = (v, a, b) => Math.max(a, Math.min(b, v));
    for (let i = 0; i < P.count; i++) {
      const ny = N.getY(i); let cu, cv;
      if (ny > 0.7) { cu = (P.getX(i) - tx0) / (tx1 - tx0); cv = cl(P.getZ(i) / W + 0.5, 0.006, 0.994) * 512 / 768; }
      else if (ny < -0.7) { cu = 0.5; cv = 764 / 768; }
      else { cu = (Math.abs(N.getX(i)) > Math.abs(N.getZ(i)) ? P.getZ(i) : P.getX(i)) / W + 0.5; cv = (512 + cl(1 - P.getY(i) / h, 0.012, 0.988) * 256) / 768; }
      uv[i * 2] = cl(cu, 0.006, 0.994); uv[i * 2 + 1] = 1 - cv;
    }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return decorShell(kind, mesh, h);
  }
  const batt = (w, h, d, col, label) => { const g = new T.Group(); g.add(rbox(w, h, d, 0.25, new T.MeshStandardMaterial({ color: col, roughness: 0.45 }))); g.add(B(0.9, 0.12, 0.5, M.black, w / 2 + 0.2, h * 0.6, 0)); g.add(B(0.35, 0.1, 0.9, 0xdc2626 ? new T.MeshStandardMaterial({ color: 0xdc2626 }) : M.dark, 0, h / 2 + 0.05, 0)); return g; };
  const wheelBuild = (r0, wd, tire, rim) => () => { const g = new T.Group(); g.add(C(r0, wd, new T.MeshStandardMaterial({ color: tire, roughness: 0.9 }), 0, r0, 0, 'z', 36)); g.add(C(r0 * 0.55, wd * 1.04, M[rim], 0, r0, 0, 'z', 20)); g.add(C(r0 * 0.15, wd * 1.1, M.steel, 0, r0, 0, 'z', 12)); return g; };
  const motorLike = (sc, col) => () => { const g = byId('n20').build(); g.scale.set(sc, sc, sc); if (col) g.traverse(m => { if (m.isMesh && m.material && m.material.color && m.material.metalness > 0.5) { m.material = m.material.clone(); m.material.color.setHex(col); } }); return g; };
  const extra7 = [
    { id: 'flipper', name: 'Подкидыватель', cat: 'asos', tag: 'foydali', mass: 55, size: '9 × 3,5 × 2,5 см', price: '≈ 6 $', volt: '5 V (серво)',
      desc: "Откидная пластина на шарнире и серво-привод, который быстро поднимает её вверх.", why: "Подбрасывает переднюю часть соперника и лишает его колёса сцепления с рингом. Нужен мощный серво, и по регламенту конструкция не должна иметь острых кромок.", pins: ['Серво: VCC, GND, сигнал (PWM)'],
      build() { const g = new T.Group(); g.add(C(0.18, 8, M.steel, -1.6, 0.7, 0, 'z', 16)); const p = B(3.6, 0.22, 8, M.steel, 0.2, 0.95, 0); p.rotation.z = 0.35; g.add(p); g.add(B(1.2, 1.0, 2.2, M.black, -2.4, 0.9, 0)); g.add(B(0.2, 1.1, 0.3, M.dark, -1.2, 0.9, 2.5)); g.add(B(0.2, 1.1, 0.3, M.dark, -1.2, 0.9, -2.5)); return g; } },
    { id: 'drumFront', name: 'Барабан (вращающийся)', cat: 'asos', tag: 'foydali', mass: 48, size: '8 × 2,2 × 2,2 см', price: '≈ 7 $', volt: '3–6 V (мотор)',
      desc: "Цилиндр с резиновыми рёбрами, вращающийся вокруг горизонтальной оси спереди робота.", why: "Подтягивает соперника и затягивает его под себя, повышая давление на ринг. Нужен отдельный мотор и защитный кожух; проверьте допустимость по регламенту.", pins: ['Мотор барабана: (+), (−)'],
      build() { const g = new T.Group(), roll = new T.Group(); const dm = C(0.92, 7.4, M.dark, 0, 1.12, 0, 'z', 40); roll.add(dm); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, f = B(0.3, 0.7, 7.4, M.black, Math.cos(a) * 1.0, 1.12 + Math.sin(a) * 1.0, 0); f.rotation.z = a; roll.add(f); } dm.onBeforeRender = () => { roll.rotation.z += 0.02; }; g.add(roll); g.add(C(0.2, 8.4, M.steel, 0, 1.12, 0, 'z', 16)); g.add(B(1.0, 1.6, 0.3, M.steel, 0, 1.0, 3.9)); g.add(B(1.0, 1.6, 0.3, M.steel, 0, 1.0, -3.9)); return g; } },
    { id: 'shellRound', name: 'Круглый корпус', cat: 'asos', tag: 'foydali', mass: 38, size: '9,8 × 2,8 × 9,8 см', price: '≈ 3 $', volt: '—',
      desc: "Корпус со сглаженными углами, напечатанный на 3D-принтере.", why: "Скруглённые бока скользят по клину соперника и труднее цепляются. Лёгкий, но менее прочный, чем металлический.", pins: ['Крепится к шасси четырьмя винтами'],
      build: () => shellBody('shellRound', 0xFF6A3D) },
    { id: 'shellArmor', name: 'Бронированный корпус', cat: 'asos', tag: 'foydali', mass: 85, size: '9,8 × 3,2 × 9,8 см', price: '≈ 9 $', volt: '—',
      desc: "Стальной корпус с толстыми стенками и острыми гранями.", why: "Хорошо защищает электронику и добавляет массу для сцепления, но съедает бюджет массы и не оставляет запаса на батарею.", pins: ['Крепится к шасси шестью винтами M3'],
      build: () => shellBody('shellArmor', 0xE8EEF7) },
    { id: 'shellLite', name: 'Лёгкий прозрачный корпус', cat: 'asos', tag: 'foydali', mass: 20, size: '9,8 × 2,6 × 9,8 см', price: '≈ 2 $', volt: '—',
      desc: "Тонкий корпус из прозрачного пластика PETG.", why: "Почти не прибавляет массу и позволяет видеть начинку, но слабо защищает от ударов. Подходит для лёгких быстрых роботов.", pins: ['Крепится к шасси четырьмя винтами'],
      build: () => shellBody('shellLite', 0xE8EEF7) },
    { id: 'lipo2s1000', name: 'LiPo 2S 1000 мА·ч', cat: 'quvvat', tag: 'foydali', mass: 62, size: '6,5 × 2,2 × 1,8 см', price: '≈ 9 $', volt: '7,4 V',
      desc: "Ёмкий литий-полимерный аккумулятор из двух ячеек.", why: "Держит напряжение под нагрузкой и даёт запас по времени работы, но тяжелее маленьких LiPo. Заряжайте только балансным зарядным.", pins: ['(+), (−)', 'Балансировочный разъём'],
      build: () => batt(6.5, 1.8, 2.2, 0x2563eb) },
    { id: 'lifepo4', name: 'LiFePO4 2S 600 мА·ч', cat: 'quvvat', tag: 'foydali', mass: 48, size: '5,5 × 2,0 × 1,6 см', price: '≈ 11 $', volt: '6,6 V',
      desc: "Железо-фосфатный аккумулятор: безопаснее LiPo.", why: "Не загорается при проколе и выдерживает много циклов, но напряжение ниже (6,6 В), поэтому моторы чуть слабее.", pins: ['(+), (−)'],
      build: () => batt(5.5, 1.6, 2.0, 0x16a34a) },
    { id: 'nimh', name: 'NiMH 6×AAA (7,2 В)', cat: 'quvvat', tag: 'foydali', mass: 85, size: '6 × 4,4 × 1,1 см', price: '≈ 8 $', volt: '7,2 V',
      desc: "Никель-металлогидридная сборка из шести аккумуляторов AAA.", why: "Простая и безопасная в обращении, но тяжёлая и с большим внутренним сопротивлением — мощность ниже, чем у LiPo.", pins: ['(+), (−)'],
      build: () => batt(6, 1.1, 4.4, 0xfacc15) },
    { id: 'n20mid', name: 'Мотор N20 1:100', cat: 'harakat', tag: 'foydali', mass: 11, size: '1,2 × 1,0 × 2,5 см', price: '≈ 3 $', volt: '6 V',
      desc: "Компромисс между скоростью и силой: средний редуктор 1:100.", why: "Сильнее быстрого N20 и быстрее мощного: хороший выбор для универсального робота.", pins: ['Красный (+), синий/чёрный (−)'],
      build: motorLike(1, 0xb45309) },
    { id: 'tt', name: 'TT-мотор с редуктором', cat: 'harakat', tag: 'foydali', mass: 42, size: '7 × 2,2 × 1,9 см', price: '≈ 2 $', volt: '3–6 V',
      desc: "Жёлтый редукторный мотор для учебных роботов.", why: "Очень дешёвый и сильный, но тяжёлый и габаритный: в мини-сумо он съедает всю массу и место.", pins: ['(+), (−)'],
      build: motorLike(1.6, 0xfacc15) },
    { id: 'wheelFoam', name: 'Поролоновые колёса', cat: 'harakat', tag: 'foydali', mass: 6, size: 'Ø 3,2 × 1,0 см', price: '≈ 2 $', volt: '—',
      desc: "Мягкая губчатая шина на лёгком диске.", why: "Очень хорошо цепляется за ринг, но быстро изнашивается и собирает пыль, поэтому её нужно протирать перед боем.", pins: ['Надевается на ось мотора'],
      build: wheelBuild(1.6, 1.0, 0x1f2937, 'dark') },
    { id: 'wheelSil', name: 'Силиконовые колёса 32 мм', cat: 'harakat', tag: 'foydali', mass: 8, size: 'Ø 3,2 × 0,9 см', price: '≈ 3 $', volt: '—',
      desc: "Колёса с силиконовой шиной и пластиковым диском.", why: "Хорошее сцепление и долгий срок службы, меньше собирают пыль, чем поролон.", pins: ['Надевается на ось мотора'],
      build: wheelBuild(1.6, 0.9, 0xd1d5db, 'steel') },
  ];
  extra7.forEach(add);

  /* ---------- Оружие для режима «Бой роботов» + прочность деталей ---------- */
  const extra8 = [
    { id: 'discSpinner', name: 'Горизонтальный диск-спиннер', cat: 'asos', tag: 'foydali', mass: 70, size: 'Ø 7 × 0,6 см', price: '≈ 14 $', volt: '7–11 V (отдельный мотор)', hp: 55, dmgTxt: '≈ 34 урона/с, отдача 5 урона/с',
      desc: "Стальной диск с зубьями на быстром бесколлекторном моторе.", why: "Самое разрушительное оружие: быстро снимает прочность, но даёт отдачу и ломается при ударах. В сумо запрещено.", pins: ['Мотор диска: ESC, питание'],
      build() { const g = new T.Group(), d = new T.Group(); const dm = C(3.4, 0.35, M.steel, 0, 0.3, 0, 'y', 40); d.add(dm); for (let i = 0; i < 3; i++) { const b = B(1.2, 0.35, 1.0, M.steel, 0, 0.3, 0); b.position.set(Math.cos(i * 2.094) * 3.6, 0.3, Math.sin(i * 2.094) * 3.6); b.rotation.y = -i * 2.094; d.add(b); } dm.onBeforeRender = () => { d.rotation.y += 0.25; }; g.add(d); g.add(C(0.8, 1.2, M.dark, 0, 0.0, 0, 'y', 16)); return g; } },
    { id: 'hammer', name: 'Молот', cat: 'asos', tag: 'foydali', mass: 65, size: '8 × 3 × 4 см', price: '≈ 9 $', volt: '5 V (мощный серво)', hp: 60, dmgTxt: '30 урона за удар, перезарядка 3 с, оглушает на 0,5 с',
      desc: "Тяжёлая головка на рычаге с мощным серво, бьёт сверху вниз.", why: "Редкие, но сильные удары по верху соперника. Надёжнее диска, но слабее при частых контактах. В сумо запрещён.", pins: ['Серво: VCC, GND, сигнал'],
      build() { const g = new T.Group(); g.add(B(0.6, 1.4, 1.4, M.dark, 0, 0.6, 0)); const arm = B(5.6, 0.4, 0.6, M.steel, 2.8, 1.5, 0); arm.rotation.z = -0.25; g.add(arm); g.add(B(1.6, 1.4, 1.8, M.steel, 5.6, 0.8, 0)); return g; } },
    { id: 'forks', name: 'Вилы-подъёмник', cat: 'asos', tag: 'foydali', mass: 40, size: '5 × 5 × 1,5 см', price: '≈ 4 $', volt: '—', hp: 70, dmgTxt: '≈ 5 урона/с, соперник теряет 70% сцепления',
      desc: "Две низкие стальные вилы, заходящие под соперника.", why: "Приподнимают противника и лишают его сцепления, после чего его легко вытолкнуть или добить другим оружием. Не повреждают ринг. В сумо запрещены.", pins: ['Крепятся к передней части шасси'],
      build() { const g = new T.Group(); for (const k of [-1, 1]) { const f = B(4.8, 0.25, 0.7, M.steel, 2.4, 0.2, k * 2.2); f.rotation.z = 0.08; g.add(f); } g.add(B(0.3, 1.0, 5.6, M.dark, 0, 0.6, 0)); return g; } },
  ];
  extra8.forEach(add);

  /* ---------- Ещё оружие, привод и корпуса для «Боя роботов» ---------- */
  const legBuild = () => {
    const g = new T.Group();
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const leg = new T.Group(); leg.position.set(-3.3 + i * 3.3, 2.3, side * 4.3);
      const ph = ((i + (side > 0 ? 1 : 0)) % 2) * Math.PI;
      const hip = C(0.45, 0.7, M.steel, 0, 0, 0, 'x', 14); leg.add(hip);
      const th = B(0.4, 0.4, 2.4, M.steel, 0, 0.45, side * 1.1); th.rotation.x = -side * 0.39; leg.add(th);
      leg.add(C(0.35, 0.6, M.dark, 0, 0.9, side * 2.2, 'x', 12));
      const sh = B(0.35, 3.3, 0.35, M.dark, 0, -0.7, side * 2.6); sh.rotation.x = -side * 0.245; leg.add(sh);
      leg.add(C(0.4, 0.25, M.black, 0, -2.2, side * 3.0, 'y', 12));
      hip.onBeforeRender = () => { const t0 = performance.now() * 0.008; leg.rotation.y = Math.sin(t0 + ph) * 0.4; leg.position.y = 2.3 + Math.max(0, Math.cos(t0 + ph)) * 0.35; };
      g.add(leg);
    }
    return g;
  };
  const extra9 = [
    { id: 'flamethrower', name: 'Огнемёт', cat: 'asos', tag: 'foydali', mass: 80, size: '8 × 4 × 4 см', price: '≈ 25 $', volt: '5 V (клапан)', hp: 35, dmgTxt: '≈ 11 урона/с на дистанции до 9 см и горение 3 с (4 урона/с)',
      desc: "Баллон с газом, форсунка и электроподжиг, струя бьёт вперёд.", why: "Бьёт на расстоянии и поджигает соперника, но узкий конус и хрупкий баллон. Только для боёв роботов: в сумо огонь запрещён.", pins: ['Клапан: сигнал', 'Поджиг: 5 V'],
      build() { const g = new T.Group(); g.add(C(0.9, 3.4, M.steel, -0.5, 0.9, 0, 'x', 20)); g.add(C(0.35, 3, M.dark, 1.9, 0.9, 0, 'x', 12)); g.add(B(0.5, 0.5, 0.5, M.brass || M.steel, 3.5, 0.9, 0)); const fl = mk(new T.ConeGeometry(0.6, 2.2, 10), new T.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.9, transparent: true, opacity: 0.8 })); fl.rotation.z = -Math.PI / 2; fl.position.set(4.8, 0.9, 0); g.add(fl); return g; } },
    { id: 'vertSpinner', name: 'Вертикальный спиннер', cat: 'asos', tag: 'foydali', mass: 90, size: 'Ø 5,5 × 1 см', price: '≈ 16 $', volt: '7–11 V (бесколлекторный)', hp: 50, dmgTxt: '≈ 42 урона/с, подбрасывает соперника каждые 1,5 с, отдача 8/с',
      desc: "Тяжёлый диск, вращающийся вертикально и бьющий снизу вверх.", why: "Самое мощное оружие: сильно бьёт и подбрасывает соперника, но даёт большую отдачу и требует прочного корпуса.", pins: ['Мотор диска: ESC, питание'],
      build() { const g = new T.Group(), d = new T.Group(); const dm = C(2.7, 0.7, M.steel, 0, 0, 0, 'z', 40); d.add(dm); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const b = B(1.1, 0.8, 0.8, M.dark, Math.cos(a) * 2.8, Math.sin(a) * 2.8, 0); b.rotation.z = a; d.add(b); } dm.onBeforeRender = () => { d.rotation.z -= 0.3; }; d.position.set(0, 1.9, 0); g.add(d); g.add(B(0.4, 2.0, 1.6, M.dark, -0.6, 1.0, 0)); return g; } },
    { id: 'spike', name: 'Шип-таран', cat: 'asos', tag: 'foydali', mass: 45, size: '3,5 × 1,5 × 1,5 см', price: '≈ 3 $', volt: '—', hp: 90, dmgTxt: '7 урона + бонус от скорости удара, перезарядка 0,6 с',
      desc: "Закалённый стальной шип на толстой штанге.", why: "Простое и надёжное оружие: чем быстрее разгон, тем больнее. Нужны ровные атаки по прямой. В сумо запрещён.", pins: ['Крепится к передней части шасси'],
      build() { const g = new T.Group(); g.add(B(1.2, 1.4, 1.4, M.dark, 0, 0.8, 0)); const c = mk(new T.ConeGeometry(0.75, 3.4, 12), M.steel); c.rotation.z = -Math.PI / 2; c.position.set(2.2, 0.8, 0); g.add(c); return g; } },
    { id: 'shocker', name: 'Электрошокер', cat: 'asos', tag: 'foydali', mass: 35, size: '4 × 4 × 2 см', price: '≈ 7 $', volt: '12 V → 20 kV (импульс)', hp: 25, dmgTxt: '≈ 6 урона/с, оглушение 0,4 с каждые 2,5 с',
      desc: "Два латунных электрода и повышающий модуль.", why: "Ненадолго отключает управление соперника в упор. Урона мало, зато даёт время добить. В сумо запрещён: электромагнитные помехи и разряд.", pins: ['Питание 12 V'],
      build() { const g = new T.Group(); g.add(B(1.6, 1.0, 2.4, new T.MeshStandardMaterial({ color: 0xfacc15 }), 0, 0.7, 0)); for (const k of [-1, 1]) { g.add(B(3, 0.18, 0.18, M.brass || M.steel, 2.2, 0.7, k * 0.9)); } return g; } },
    { id: 'legs6', name: 'Шестиногий ходок', cat: 'harakat', tag: 'foydali', mass: 70, size: '9 × 9 × 3 см', price: '≈ 18 $', volt: '6 V (два мотора)', hp: 60,
      desc: "Шесть ног на кривошипно-шатунном механизме, работающих трёхопорной походкой.", why: "Очень хорошее сцепление и проходимость, но медленно разворачивается и ходит в 2 раза медленнее колёсного. Для боёв роботов.", pins: ['Через редуктор от двух моторов'],
      build: legBuild },
    { id: 'wheelBig60', name: 'Большие колёса 60 мм', cat: 'harakat', tag: 'foydali', mass: 22, size: 'Ø 6,0 × 1,2 см', price: '≈ 5 $', volt: '—', hp: 25,
      desc: "Крупные колёса с протектором.", why: "Быстрее обычных колёс и легче проходят неровности, но выше центр масс и меньше толкающего усилия.", pins: ['Надевается на ось мотора'],
      build: wheelBuild(3.0, 1.2, 0x111827, 'steel') },
    { id: 'trackHeavy', name: 'Бронированные гусеницы', cat: 'harakat', tag: 'foydali', mass: 60, size: '8 × 2,6 × 1,4 см', price: '≈ 14 $', volt: '—', hp: 70,
      desc: "Широкие гусеницы со стальными траками.", why: "Самое сильное сцепление и высокая прочность, но тяжёлые и медленные при повороте.", pins: ['Надеваются на ведущие звёздочки'],
      build() { const g = byId('track').build(); g.scale.set(1.15, 1.3, 1.25); return g; } },
    { id: 'shellRam', name: 'Таранный бронекорпус', cat: 'asos', tag: 'foydali', mass: 70, size: '9,8 × 3,4 × 9,8 см', price: '≈ 10 $', volt: '—', hp: 120,
      desc: "Угловатый корпус из закалённой стали с наклонными гранями.", why: "Отлично держит удары и отводит их по скосам, но тяжёлый.", pins: ['Крепится к шасси шестью винтами'], build: () => shellBody('shellRam', 0xFF6A3D) },
    { id: 'shellSpike', name: 'Шипастый корпус', cat: 'asos', tag: 'foydali', mass: 75, size: '9,8 × 3,0 × 9,8 см', price: '≈ 11 $', volt: '—', hp: 110,
      desc: "Бронекорпус с рядом шипов по бокам.", why: "Не даёт сопернику зайти сбоку, но не защищает от подкидывателей.", pins: ['Крепится к шасси шестью винтами'], build: () => shellBody('shellSpike', 0xD9482B) },
    { id: 'shellDome', name: 'Куполообразный корпус', cat: 'asos', tag: 'foydali', mass: 60, size: '9,8 × 3,6 × 9,8 см', price: '≈ 8 $', volt: '—', hp: 130,
      desc: "Гладкий купол из толстого алюминия.", why: "Оружие соперника скользит по куполу и часто соскальзывает, но внутренний объём небольшой.", pins: ['Крепится к шасси четырьмя винтами'], build: () => shellBody('shellDome', 0xE8EEF7) },
    { id: 'shellCage', name: 'Каркасный корпус', cat: 'asos', tag: 'foydali', mass: 35, size: '9,8 × 3,0 × 9,8 см', price: '≈ 6 $', volt: '—', hp: 75,
      desc: "Рама из стальных профилей с прозрачными вставками.", why: "Лёгкий, держит удары и не закрывает обзор датчикам, но уязвим к острым концам.", pins: ['Крепится к шасси четырьмя винтами'], build: () => shellBody('shellCage', 0xFF6A3D) },
  ];
  extra9.forEach(add);

  /* ---------- Эффекты и детализация моделей ---------- */
  const isFiring = o => { let p = o; while (p) { if (p.userData && p.userData.firing !== undefined) return p.userData.firing; p = p.parent; } return true; };
  const glow = (c, op) => new T.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op == null ? 1 : op, depthWrite: false });
  function decorShell(kind, m, h) {
    const bolt = (x, z) => m.add(C(0.28, 0.22, M.dark, x, h + 0.05, z, 'y', 10));
    if (kind === 'shellSpike') {
      const sp = (x, z, ax) => { const c = mk(new T.ConeGeometry(0.38, 1.5, 10), M.steel); c.position.set(x, h * 0.62, z); if (ax === 'z+') c.rotation.x = Math.PI / 2; if (ax === 'z-') c.rotation.x = -Math.PI / 2; if (ax === 'x+') c.rotation.z = -Math.PI / 2; if (ax === 'x-') c.rotation.z = Math.PI / 2; m.add(c); };
      for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) { sp(x, 5.2, 'z+'); sp(x, -5.2, 'z-'); }
      for (const z of [-2.4, 0, 2.4]) { sp(-5.2, z, 'x-'); sp(5.2, z, 'x+'); }
      for (const x of [-3.6, 3.6]) for (const z of [-3.6, 3.6]) bolt(x, z);
    } else if (kind === 'shellRam') {
      for (const x of [-4.2, 4.2]) for (const z of [-4.2, 4.2]) bolt(x, z);
      m.add(B(0.5, h * 0.7, 9.4, M.dark, 4.95, h * 0.45, 0)); m.add(B(9.0, 0.25, 0.25, M.dark, 0, h + 0.1, 0));
    } else if (kind === 'shellArmor') {
      for (const x of [-4, -2, 0, 2, 4]) { bolt(x, 4.2); bolt(x, -4.2); } m.add(B(4, 0.2, 4, M.dark, 0, h + 0.08, 0));
    } else if (kind === 'shellDome') {
      m.add(C(1.3, 0.2, M.steel, 0, h + 0.05, 0, 'y', 24)); m.add(C(0.5, 0.3, M.dark, 0, h + 0.2, 0, 'y', 14));
    } else if (kind === 'shellCage') {
      for (const x of [-4.7, 0, 4.7]) for (const z of [-4.7, 4.7]) m.add(B(0.35, h, 0.35, M.steel, x, h / 2, z));
      for (const z of [-4.7, 4.7]) m.add(B(9.8, 0.3, 0.3, M.steel, 0, h, z));
      for (const x of [-4.7, 4.7]) m.add(B(0.3, 0.3, 9.8, M.steel, x, h, 0)); m.add(B(0.3, 0.3, 9.8, M.steel, 0, h, 0));
    }
    return m;
  }
  const ovr = (id, o) => Object.assign(PARTS.find(p => p.id === id), o);
  const sparksFor = (g, n, spot) => { const a = []; for (let i = 0; i < n; i++) { const s = mk(new T.BoxGeometry(0.22, 0.08, 0.08), glow(0xffb347)); s.visible = false; g.add(s); a.push(s); } return a; };
  const tickSparks = (a, spot, on) => { for (const s of a) { s.visible = on && Math.random() > 0.35; if (s.visible) { s.position.set(spot[0] + Math.random() * 1.2, spot[1] + (Math.random() - 0.5) * 1.4, spot[2] + (Math.random() - 0.5) * 2.6); s.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); } } };
  ovr('flamethrower', { desc: "Два баллона с газом, коллектор, длинный ствол и форсунка с дежурным огоньком.", build() {
    const g = new T.Group(), red = new T.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    for (const k of [-1, 1]) { g.add(C(0.75, 3.0, M.steel, -1.0, 1.0, k * 1.1, 'x', 20)); g.add(C(0.8, 0.35, red, -0.2, 1.0, k * 1.1, 'x', 20)); g.add(C(0.3, 0.45, M.brass || M.steel, 0.65, 1.0, k * 1.1, 'x', 10)); }
    g.add(B(1.2, 0.9, 2.8, M.dark, 1.0, 1.0, 0)); g.add(C(0.28, 3.2, M.dark, 3.0, 1.0, 0, 'x', 14)); g.add(C(0.5, 0.9, M.steel, 4.6, 1.0, 0, 'x', 14));
    const fl = new T.Group(); fl.position.set(5.1, 1.0, 0); fl.userData.fx = true; /* olov — effekt: robot o'lchamiga kirmaydi */
    [[0xf97316, 0.7, 1.0], [0xfacc15, 0.8, 0.7], [0xfff7ed, 0.9, 0.42]].forEach(([c, o, s]) => { const m = mk(new T.ConeGeometry(0.8 * s, 5.8 * s, 12), glow(c, o)); m.rotation.z = -Math.PI / 2; m.position.x = 2.9 * s; fl.add(m); }); g.add(fl);
    const pilot = mk(new T.SphereGeometry(0.17, 8, 6), glow(0x60a5fa)); pilot.position.set(5.0, 1.0, 0.55); g.add(pilot);
    pilot.onBeforeRender = () => { const on = isFiring(fl), tt = performance.now() * 0.02; fl.visible = on; if (on) fl.scale.set(1 + Math.sin(tt) * 0.12 + Math.random() * 0.12, 1 + Math.sin(tt * 1.7) * 0.18, 1 + Math.cos(tt * 1.3) * 0.18); pilot.scale.setScalar(0.8 + Math.random() * 0.5); };
    return g; } });
  ovr('discSpinner', { build() {
    const g = new T.Group(), d = new T.Group(), dm = C(3.4, 0.35, M.steel, 0, 0.3, 0, 'y', 40); d.add(dm);
    for (let i = 0; i < 3; i++) { const b = B(1.2, 0.35, 1.0, M.steel, Math.cos(i * 2.094) * 3.6, 0.3, Math.sin(i * 2.094) * 3.6); b.rotation.y = -i * 2.094; d.add(b); d.add(B(0.5, 0.36, 0.5, M.brass || M.dark, Math.cos(i * 2.094) * 4.05, 0.3, Math.sin(i * 2.094) * 4.05)); }
    d.add(C(4.3, 0.06, glow(0xe5e7eb, 0.18), 0, 0.3, 0, 'y', 40));
    g.add(d); g.add(C(0.8, 1.2, M.dark, 0, 0.0, 0, 'y', 16)); const sp = sparksFor(g, 6);
    dm.onBeforeRender = () => { const on = isFiring(g); d.rotation.y += on ? 0.45 : 0.18; tickSparks(sp, [3.6, 0.5, 0], on); };
    return g; } });
  ovr('vertSpinner', { build() {
    const g = new T.Group(), d = new T.Group(), dm = C(2.7, 0.7, M.steel, 0, 0, 0, 'z', 40); d.add(dm);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = B(1.1, 0.8, 0.8, M.dark, Math.cos(a) * 2.8, Math.sin(a) * 2.8, 0); b.rotation.z = a; d.add(b); }
    d.add(C(3.5, 0.1, glow(0xe5e7eb, 0.18), 0, 0, 0, 'z', 40)); d.position.set(0, 1.9, 0); g.add(d); g.add(B(0.4, 2.0, 1.6, M.dark, -0.6, 1.0, 0)); const sp = sparksFor(g, 6);
    dm.onBeforeRender = () => { const on = isFiring(g); d.rotation.z -= on ? 0.5 : 0.2; tickSparks(sp, [2.6, 0.3, 0], on); };
    return g; } });
  ovr('drumFront', { build() {
    const g = new T.Group(), roll = new T.Group(), steel = M.steel;
    roll.position.set(0, 1.12, 0);                                         /* вращение вокруг оси барабана, а не вокруг начала детали */
    const half = z0 => { const hh = new T.Group(), body = C(0.92, 3.4, M.dark, 0, 0, z0, 'z', 40); hh.add(body); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, f = B(0.3, 0.7, 3.4, M.black, Math.cos(a) * 1.0, Math.sin(a) * 1.0, z0); f.rotation.z = a; hh.add(f); } hh.add(C(1.08, 3.0, glow(0xe5e7eb, 0.1), 0, 0, z0, 'z', 32)); hh.userData.body = body; return hh; };
    const left = half(-2.2), right = half(2.2); roll.add(left); roll.add(right); g.add(roll);
    g.add(C(0.2, 8.4, steel, 0, 1.12, 0, 'z', 16));                       /* ось барабана */
    g.add(B(1.1, 1.5, 1.1, M.dark, 0, 1.12, 0));                          /* ступица: центр барабана */
    g.add(B(4.2, 0.6, 0.7, steel, -2.1, 1.12, 0));                        /* балка от шасси к ступице */
    g.add(B(0.6, 1.6, 2.2, steel, -4.0, 1.0, 0));                         /* крепление к корпусу */
    left.userData.body.onBeforeRender = () => { roll.rotation.z += isFiring(g) ? 0.5 : 0.2; };
    return g; } });
  ovr('shocker', { build() {
    const g = new T.Group(); g.add(B(1.6, 1.0, 2.4, new T.MeshStandardMaterial({ color: 0xfacc15 }), 0, 0.7, 0)); g.add(B(1.0, 0.1, 1.4, M.black, 0, 1.25, 0));
    const tips = []; for (const k of [-1, 1]) { g.add(B(3, 0.18, 0.18, M.brass || M.steel, 2.2, 0.7, k * 0.9)); const tp = mk(new T.SphereGeometry(0.2, 8, 6), glow(0x7dd3fc)); tp.position.set(3.8, 0.7, k * 0.9); g.add(tp); tips.push(tp); }
    const arcs = []; for (let i = 0; i < 3; i++) { const a = mk(new T.BoxGeometry(0.9, 0.06, 0.06), glow(0xbae6fd)); a.visible = false; g.add(a); arcs.push(a); }
    tips[0].onBeforeRender = () => { const on = isFiring(g); tips.forEach(tp => tp.scale.setScalar(on ? 1 + Math.random() * 1.2 : 0.7)); arcs.forEach((a, i) => { a.visible = on && Math.random() > 0.3; if (a.visible) { a.position.set(3.8, 0.7 + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.5); a.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 1.5); a.scale.set(1 + Math.random(), 1, 1); } }); };
    return g; } });
  ovr('hammer', { build() {
    const g = new T.Group(); g.add(B(0.6, 1.4, 1.4, M.dark, 0, 0.6, 0)); g.add(C(0.4, 1.8, M.steel, 0, 1.5, 0, 'z', 14));
    const pivot = new T.Group(); pivot.position.set(0, 1.5, 0); const arm = B(5.6, 0.4, 0.6, M.steel, 2.8, 0, 0); pivot.add(arm);
    const head = B(1.6, 1.4, 1.8, new T.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.4 }), 5.6, -0.6, 0); pivot.add(head);
    pivot.add(B(0.2, 1.42, 1.82, M.black, 5.6, -0.6, 0)); pivot.rotation.z = 0.3; g.add(pivot);
    head.onBeforeRender = () => { const on = isFiring(g); pivot.rotation.z = on ? 0.3 - Math.max(0, Math.sin(performance.now() * 0.009)) * 1.3 : 0.3; };
    return g; } });
  ovr('flipper', { build() {
    const g = new T.Group(); g.add(C(0.18, 8, M.steel, -1.6, 0.7, 0, 'z', 16)); const pl = new T.Group(); pl.position.set(-1.6, 0.7, 0); const p = B(3.8, 0.22, 8, M.steel, 1.9, 0.1, 0); pl.add(p); pl.add(B(0.3, 0.3, 8, M.dark, 3.7, 0.1, 0)); g.add(pl);
    const servo = B(1.2, 1.0, 2.2, M.black, -2.4, 0.9, 0); g.add(servo); g.add(C(0.15, 2.0, M.steel, -0.7, 0.55, 2.7, 'x', 10)); g.add(C(0.15, 2.0, M.steel, -0.7, 0.55, -2.7, 'x', 10));
    servo.onBeforeRender = () => { pl.rotation.z = isFiring(g) ? 0.2 + Math.max(0, Math.sin(performance.now() * 0.008)) * 0.9 : 0.2; };
    return g; } });
  ovr('spike', { build() {
    const g = new T.Group(); g.add(B(1.2, 1.4, 1.4, M.dark, 0, 0.8, 0)); g.add(C(0.62, 0.3, M.steel, 1.0, 0.8, 0, 'x', 16)); g.add(C(0.5, 0.25, M.dark, 1.6, 0.8, 0, 'x', 16));
    const c = mk(new T.ConeGeometry(0.75, 3.4, 12), new T.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 1, roughness: 0.18 })); c.rotation.z = -Math.PI / 2; c.position.set(2.9, 0.8, 0); g.add(c); return g; } });
  Object.assign(PARTS.find(p => p.id === 'flipper'), { hp: 40, dmgTxt: '8 урона и сильный отброс, перезарядка 2,2 с', cat: 'asos' });
  Object.assign(PARTS.find(p => p.id === 'drumFront'), { hp: 50, dmgTxt: '≈ 20 урона/с, тянет соперника на себя' });
  { const HPC = { asos: 30, miya: 6, sensor: 5, harakat: 14, quvvat: 10, boshqa: 6 }, HPX = { plate: 80, carbon: 70, shell: 60, shellRound: 55, shellArmor: 160, shellRam: 120, shellSpike: 110, shellDome: 130, shellCage: 75, trackHeavy: 70, legs6: 60, shellLite: 28, shellStealth: 85, wedge: 70, wedge2: 90, wedgeRubber: 80, plow: 80, bumper: 40, blade: 45, ballast: 100, sideSkirt: 20, magnet: 12, n20: 14, tt: 30 };
    PARTS.forEach(p => { if (p.hp == null) p.hp = HPX[p.id] != null ? HPX[p.id] : Math.max(4, Math.round((HPC[p.cat] || 10) + p.mass * 0.3)); else if (HPX[p.id] != null && !p.dmgTxt) p.hp = HPX[p.id]; }); }

  /* ---------- Наклейкаlar ---------- */
  const STICKER_PACKS = { mem: 'Мемы', raqam: 'Номера', hayvon: 'Животные', bayroq: 'Флаги', naqsh: 'Национальные узоры', kosmik: 'Космос и огонь', yuz: 'Лица', texnik: 'Технические знаки' };
  const STICKERS = [
    { id: 'eyes', name: "Глаза", pack: 'yuz' }, { id: 'bolt', name: 'Молния', pack: 'kosmik' }, { id: 'flame', name: 'Olov', pack: 'kosmik' }, { id: 'star', name: 'Yulduz', pack: 'kosmik' },
    { id: 'teeth', name: 'Зубья акулы', pack: 'yuz' }, { id: 'num', name: 'Номер 07', pack: 'raqam' }, { id: 'flag', name: "Узбекистан", pack: 'bayroq' }, { id: 'checker', name: "Финишный флаг", pack: 'texnik' },
    { id: 'tiger', name: "Тигровые полосы", pack: 'hayvon' }, { id: 'sumo', name: 'Знак SUMO', pack: 'texnik' }, { id: 'heart', name: 'Yurak', pack: 'yuz' }, { id: 'rocket', name: 'Raketa', pack: 'kosmik' },
  ];
  /* memlar va raqamlar — matnli nishonlar */
  const MEMES = [['m67', '67', '#F97316'], ['bro', 'BRO', '#3B82F6'], ['gg', 'GG', '#22C55E'], ['ez', 'EZ', '#EAB308'], ['skill', 'SKILL ISSUE', '#EF4444'], ['sigma', 'SIGMA', '#111827'], ['npc', 'NPC', '#6B7280'],
    ['aura', '+1000 AURA', '#A855F7'], ['lag', 'LAG…', '#0EA5E9'], ['chill', 'CHILL', '#14B8A6'], ['haha', 'HA-HA', '#F59E0B'], ['w', 'W', '#16A34A'], ['l', 'L', '#DC2626'], ['rizz', 'RIZZ', '#EC4899'], ['bruh', 'BRUH', '#78350F']];
  MEMES.forEach(([id, t]) => STICKERS.push({ id, name: id === 'm67' ? '67 (six-seven)' : t, pack: 'mem' }));
  const NUMS = ['00', '01', '10', '13', '21', '42', '77', '88', '99', '100', '101', '404', '777', '999'];
  NUMS.forEach(n => STICKERS.push({ id: 'n' + n, name: 'Номер ' + n, pack: 'raqam' }));
  const FLAGS = { kz: "Казахстан", kg: "Кыргызстан", tj: 'Tojikiston', tm: 'Turkmaniston', az: 'Ozarbayjon', tr: 'Turkiya', jp: 'Yaponiya', de: 'Germaniya', fr: 'Fransiya', it: 'Italiya', br: 'Braziliya' };
  Object.entries(FLAGS).forEach(([id, n]) => STICKERS.push({ id: 'f-' + id, name: n, pack: 'bayroq' }));
  [['owl', 'Сова'], ['shark', 'Акула'], ['eagle', 'Орёл'], ['snake', 'Змея'], ['bear', 'Медведь'], ['fox', 'Лиса'], ['bull', "Бык"], ['wolf', 'Волк'], ['panda', 'Панда'], ['frog', 'Qurbaqa'], ['bee', 'Ari']].forEach(([id, n]) => STICKERS.push({ id: 'a-' + id, name: n, pack: 'hayvon' }));
  [['atlas', 'Атлас (узор)'], ['suzani', "Сюзане"], ['islimi', 'Исламский узор'], ['paxta', 'Цветок хлопка'], ['gumbaz', 'Купол'], ['anor', 'Гранат'], ['non', 'Лепёшка'], ['chopon', 'Чапан'], ['lagan', 'Lagan'], ['minor', 'Minora']].forEach(([id, n]) => STICKERS.push({ id: 'u-' + id, name: n, pack: 'naqsh' }));
  [['saturn', 'Сатурн'], ['moon', 'Луна'], ['sun', 'Солнце'], ['comet', 'Комета'], ['ufo', 'НЛО'], ['galaxy', 'Галактика'], ['meteor', 'Метеор'], ['sat', "Спутник"]].forEach(([id, n]) => STICKERS.push({ id: 'k-' + id, name: n, pack: 'kosmik' }));
  [['angry', "Сердитый глаз"], ['shades', "Чёрные очки"], ['must', "Усы"], ['wink', "Подмигивание"], ['cyc', "Один глаз"], ['rface', 'Лицо робота'], ['smile', 'Улыбка'], ['tongue', 'Язык'], ['zip', 'Рот на молнии']].forEach(([id, n]) => STICKERS.push({ id: 'y-' + id, name: n, pack: 'yuz' }));
  [['volt', 'Высокое напряжение'], ['rad', 'Радиация'], ['bar', 'Штрихкод'], ['qr', 'QR-узор'], ['v10', 'V1.0'], ['haz', 'Предупреждающие полосы'], ['warn', 'Внимание'], ['pwr', 'Кнопка питания'], ['gear', 'Шестерня'], ['bat', 'Аккумулятор']].forEach(([id, n]) => STICKERS.push({ id: 't-' + id, name: n, pack: 'texnik' }));

  /* yangi stikerlarni chizish (88 ta) */
  function drawGen(id, x, s) {
    const m = s * 0.06, P = Math.PI;
    const circle = () => { x.beginPath(); x.arc(s / 2, s / 2, s / 2 - m, 0, 7); };
    const rrect = (k = 0.16) => () => { const r = s * k; x.beginPath(); x.moveTo(m + r, m); x.arcTo(s - m, m, s - m, s - m, r); x.arcTo(s - m, s - m, m, s - m, r); x.arcTo(m, s - m, m, m, r); x.arcTo(m, m, s - m, m, r); x.closePath(); };
    const burst = () => { x.beginPath(); for (let i = 0; i < 32; i++) { const r = i % 2 ? s * 0.4 : s * 0.47, a = i * P / 16; x.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); } x.closePath(); };
    const die = (path) => { x.save(); x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = s * 0.03; x.fillStyle = '#fff'; path(); x.fill(); x.restore(); };
    const clip = (path, k = 0.9) => { x.save(); x.translate(s / 2, s / 2); x.scale(k, k); x.translate(-s / 2, -s / 2); path(); x.clip(); };
    const T_ = (t, size, color, y = 0.5, w = 800, maxW = 0.78) => { x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; fitText(x, t, s * maxW, s * size, w); x.fillText(t, s / 2, s * y); };
    const dot = (cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(s * cx, s * cy, s * r, 0, 7); x.fill(); };
    const poly = (pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(s * a, s * b) : x.moveTo(s * a, s * b)); x.closePath(); x.fill(); };
    const starAt = (cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = -P / 2 + i * P / 5; x.lineTo(s * cx + Math.cos(a) * s * rr, s * cy + Math.sin(a) * s * rr); } x.closePath(); x.fill(); };
    const stripes = (cols, vertical) => cols.forEach((c, i) => { x.fillStyle = c; if (vertical) x.fillRect(i * s / cols.length, 0, s / cols.length + 1, s); else x.fillRect(0, i * s / cols.length, s, s / cols.length + 1); });
    const bg = (c, path) => { die(path); clip(path); x.fillStyle = c; x.fillRect(0, 0, s, s); };
    const end = () => x.restore();
    const meme = MEMES.find(q => q[0] === id);
    if (meme) {
      if (id === 'm67') { bg('#F97316', burst);
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${s * 0.4}px Manrope, Segoe UI, sans-serif`; x.fillText('6', s * 0.34, s * 0.42); x.fillText('7', s * 0.66, s * 0.6);
        x.strokeStyle = '#fff'; x.lineWidth = s * 0.03; x.lineCap = 'round'; x.beginPath(); x.moveTo(s * 0.22, s * 0.78); x.lineTo(s * 0.44, s * 0.7); x.moveTo(s * 0.56, s * 0.3); x.lineTo(s * 0.78, s * 0.22); x.stroke(); end(); return; }
      bg(meme[2], meme[1].length > 4 ? rrect(0.2) : circle); T_(meme[1], meme[1].length > 6 ? 0.18 : meme[1].length > 3 ? 0.26 : 0.42, '#fff', 0.52); end(); return;
    }
    if (id[0] === 'n' && NUMS.includes(id.slice(1))) { die(circle); dot(0.5, 0.5, 0.36, '#0b0c0e'); T_(id.slice(1), id.length > 3 ? 0.26 : 0.36, '#fff', 0.52, 800, 0.6); return; }
    if (id.startsWith('f-')) {
      const f = id.slice(2); die(rrect()); clip(rrect());
      if (f === 'kz') { x.fillStyle = '#00AFCA'; x.fillRect(0, 0, s, s); dot(0.55, 0.45, 0.14, '#FEC50C'); x.fillStyle = '#FEC50C'; x.fillRect(s * 0.12, s * 0.2, s * 0.05, s * 0.6); }
      else if (f === 'kg') { x.fillStyle = '#E8112D'; x.fillRect(0, 0, s, s); dot(0.5, 0.5, 0.2, '#FFEF00'); dot(0.5, 0.5, 0.1, '#E8112D'); }
      else if (f === 'tj') { stripes(['#CC0000', '#fff', '#fff', '#006600']); starAt(0.5, 0.48, 0.08, '#F8C300'); }
      else if (f === 'tm') { x.fillStyle = '#00843D'; x.fillRect(0, 0, s, s); x.fillStyle = '#D22630'; x.fillRect(s * 0.18, 0, s * 0.16, s); dot(0.62, 0.3, 0.1, '#fff'); dot(0.66, 0.28, 0.09, '#00843D'); }
      else if (f === 'az') { stripes(['#00B5E2', '#EF3340', '#509E2F']); dot(0.47, 0.5, 0.1, '#fff'); dot(0.5, 0.5, 0.085, '#EF3340'); starAt(0.6, 0.5, 0.05, '#fff'); }
      else if (f === 'tr') { x.fillStyle = '#E30A17'; x.fillRect(0, 0, s, s); dot(0.42, 0.5, 0.2, '#fff'); dot(0.47, 0.5, 0.16, '#E30A17'); starAt(0.66, 0.5, 0.09, '#fff'); }
      else if (f === 'jp') { x.fillStyle = '#fff'; x.fillRect(0, 0, s, s); dot(0.5, 0.5, 0.22, '#BC002D'); }
      else if (f === 'de') stripes(['#000', '#DD0000', '#FFCE00']);
      else if (f === 'fr') stripes(['#0055A4', '#fff', '#EF4135'], true);
      else if (f === 'it') stripes(['#009246', '#fff', '#CE2B37'], true);
      else if (f === 'br') { x.fillStyle = '#009C3B'; x.fillRect(0, 0, s, s); poly([[0.5, 0.15], [0.88, 0.5], [0.5, 0.85], [0.12, 0.5]], '#FFDF00'); dot(0.5, 0.5, 0.17, '#002776'); }
      end(); return;
    }
    if (id.startsWith('a-')) {
      const a = id.slice(2); die(circle); clip(circle);
      const B_ = { owl: '#7C5C3B', shark: '#0EA5E9', eagle: '#92400E', snake: '#15803D', bear: '#78350F', fox: '#EA580C', bull: '#7F1D1D', wolf: '#475569', panda: '#E5E7EB', frog: '#22C55E', bee: '#FACC15' }[a];
      x.fillStyle = B_; x.fillRect(0, 0, s, s);
      if (a === 'owl') { dot(0.36, 0.45, 0.13, '#fff'); dot(0.64, 0.45, 0.13, '#fff'); dot(0.36, 0.45, 0.06, '#111'); dot(0.64, 0.45, 0.06, '#111'); poly([[0.46, 0.58], [0.54, 0.58], [0.5, 0.7]], '#F59E0B'); poly([[0.2, 0.2], [0.34, 0.32], [0.24, 0.36]], '#5b4027'); poly([[0.8, 0.2], [0.66, 0.32], [0.76, 0.36]], '#5b4027'); }
      if (a === 'shark') { x.fillStyle = '#0369A1'; x.fillRect(0, s * 0.62, s, s); poly([[0.3, 0.64], [0.58, 0.2], [0.7, 0.64]], '#e2e8f0'); }
      if (a === 'eagle') { for (let i = 0; i < 3; i++) poly([[0.15, 0.3 + i * 0.14], [0.5, 0.5 + i * 0.14], [0.85, 0.3 + i * 0.14], [0.85, 0.4 + i * 0.14], [0.5, 0.6 + i * 0.14], [0.15, 0.4 + i * 0.14]], i ? '#fbbf24' : '#fff'); }
      if (a === 'snake') { x.strokeStyle = '#a3e635'; x.lineWidth = s * 0.1; x.lineCap = 'round'; x.beginPath(); x.moveTo(s * 0.25, s * 0.8); x.bezierCurveTo(s * 0.9, s * 0.7, s * 0.1, s * 0.35, s * 0.7, s * 0.25); x.stroke(); dot(0.72, 0.24, 0.07, '#a3e635'); dot(0.74, 0.22, 0.015, '#111'); }
      if (a === 'bear' || a === 'panda') { const c = a === 'bear' ? '#a16207' : '#fff', d = a === 'bear' ? '#422006' : '#111'; dot(0.3, 0.3, 0.1, d); dot(0.7, 0.3, 0.1, d); dot(0.5, 0.55, 0.28, c); if (a === 'panda') { dot(0.4, 0.5, 0.07, d); dot(0.6, 0.5, 0.07, d); } else { dot(0.4, 0.5, 0.03, d); dot(0.6, 0.5, 0.03, d); } dot(0.5, 0.64, 0.05, d); }
      if (a === 'fox' || a === 'wolf') { const c = a === 'fox' ? '#fb923c' : '#94a3b8'; poly([[0.2, 0.2], [0.42, 0.38], [0.5, 0.82], [0.58, 0.38], [0.8, 0.2], [0.78, 0.5], [0.5, 0.85], [0.22, 0.5]], c); poly([[0.32, 0.55], [0.5, 0.85], [0.68, 0.55]], '#fff'); dot(0.4, 0.5, 0.03, '#111'); dot(0.6, 0.5, 0.03, '#111'); dot(0.5, 0.82, 0.03, '#111'); }
      if (a === 'bull') { x.strokeStyle = '#fef3c7'; x.lineWidth = s * 0.07; x.beginPath(); x.arc(s * 0.5, s * 0.45, s * 0.28, P * 1.05, P * 1.95); x.stroke(); dot(0.5, 0.58, 0.2, '#991b1b'); dot(0.43, 0.65, 0.025, '#111'); dot(0.57, 0.65, 0.025, '#111'); }
      if (a === 'frog') { dot(0.34, 0.32, 0.12, '#22c55e'); dot(0.66, 0.32, 0.12, '#22c55e'); dot(0.34, 0.32, 0.06, '#fff'); dot(0.66, 0.32, 0.06, '#fff'); dot(0.34, 0.32, 0.03, '#111'); dot(0.66, 0.32, 0.03, '#111'); x.strokeStyle = '#14532d'; x.lineWidth = s * 0.03; x.beginPath(); x.arc(s * 0.5, s * 0.55, s * 0.18, 0.2, P - 0.2); x.stroke(); }
      if (a === 'bee') { for (let i = 0; i < 3; i++) { x.fillStyle = '#111'; x.fillRect(s * (0.3 + i * 0.16), s * 0.3, s * 0.07, s * 0.42); } dot(0.3, 0.25, 0.1, 'rgba(255,255,255,0.8)'); dot(0.7, 0.25, 0.1, 'rgba(255,255,255,0.8)'); }
      end(); return;
    }
    if (id.startsWith('u-')) {
      const u = id.slice(2); die(rrect()); clip(rrect());
      if (u === 'atlas') { const cs = ['#dc2626', '#facc15', '#16a34a', '#2563eb', '#a21caf']; for (let i = 0; i < 10; i++) { x.fillStyle = cs[i % 5]; x.beginPath(); for (let y = 0; y <= s; y += 8) x.lineTo(i * s / 10 + Math.sin(y / 14 + i) * 8, y); for (let y = s; y >= 0; y -= 8) x.lineTo((i + 1) * s / 10 + Math.sin(y / 14 + i) * 8, y); x.fill(); } }
      if (u === 'suzani' || u === 'lagan') { x.fillStyle = u === 'lagan' ? '#1e3a8a' : '#f5f0e1'; x.fillRect(0, 0, s, s); for (let k = 3; k >= 1; k--) { dot(0.5, 0.5, 0.13 * k, [0, '#b91c1c', u === 'lagan' ? '#fff' : '#1e3a8a', '#b91c1c'][k]); } for (let i = 0; i < 8; i++) { const a = i * P / 4; dot(0.5 + Math.cos(a) * 0.32, 0.5 + Math.sin(a) * 0.32, 0.05, '#ca8a04'); } }
      if (u === 'islimi') { x.fillStyle = '#0f766e'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fcd34d'; x.lineWidth = s * 0.03; for (const [cx, cy] of [[0.3, 0.3], [0.7, 0.7], [0.7, 0.3], [0.3, 0.7]]) { x.beginPath(); for (let t = 0; t < 12; t += 0.2) x.lineTo(s * cx + Math.cos(t) * t * s * 0.012, s * cy + Math.sin(t) * t * s * 0.012); x.stroke(); } }
      if (u === 'paxta') { x.fillStyle = '#15803d'; x.fillRect(0, 0, s, s); for (let i = 0; i < 5; i++) { const a = i * P * 2 / 5 - P / 2; dot(0.5 + Math.cos(a) * 0.16, 0.48 + Math.sin(a) * 0.16, 0.13, '#fff'); } dot(0.5, 0.48, 0.1, '#f8fafc'); poly([[0.5, 0.62], [0.47, 0.9], [0.53, 0.9]], '#4d7c0f'); }
      if (u === 'gumbaz' || u === 'minor') { x.fillStyle = '#0c4a6e'; x.fillRect(0, 0, s, s); if (u === 'gumbaz') { x.fillStyle = '#22d3ee'; x.beginPath(); x.ellipse(s / 2, s * 0.5, s * 0.22, s * 0.28, 0, P, 0); x.fill(); x.fillStyle = '#fde68a'; x.fillRect(s * 0.25, s * 0.5, s * 0.5, s * 0.32); } else { x.fillStyle = '#fde68a'; x.fillRect(s * 0.42, s * 0.25, s * 0.16, s * 0.6); x.fillStyle = '#22d3ee'; x.fillRect(s * 0.38, s * 0.22, s * 0.24, s * 0.08); for (let i = 0; i < 4; i++) { x.fillStyle = '#0e7490'; x.fillRect(s * 0.42, s * (0.36 + i * 0.12), s * 0.16, s * 0.025); } } }
      if (u === 'anor') { x.fillStyle = '#fef3c7'; x.fillRect(0, 0, s, s); dot(0.5, 0.55, 0.28, '#b91c1c'); poly([[0.42, 0.28], [0.5, 0.18], [0.58, 0.28]], '#7f1d1d'); for (let i = 0; i < 9; i++) dot(0.38 + (i % 3) * 0.12, 0.46 + Math.floor(i / 3) * 0.1, 0.035, '#fecaca'); }
      if (u === 'non') { x.fillStyle = '#fef3c7'; x.fillRect(0, 0, s, s); dot(0.5, 0.5, 0.36, '#b45309'); dot(0.5, 0.5, 0.22, '#d97706'); for (let i = 0; i < 16; i++) { const a = i * P / 8; dot(0.5 + Math.cos(a) * 0.12, 0.5 + Math.sin(a) * 0.12, 0.012, '#78350f'); } dot(0.5, 0.5, 0.012, '#78350f'); }
      if (u === 'chopon') stripes(['#1e3a8a', '#16a34a', '#dc2626', '#facc15', '#1e3a8a', '#16a34a', '#dc2626', '#facc15'], true);
      end(); return;
    }
    if (id.startsWith('k-')) {
      const k = id.slice(2); die(circle); clip(circle); x.fillStyle = '#0b1027'; x.fillRect(0, 0, s, s); for (let i = 0; i < 14; i++) dot(((i * 37) % 100) / 100, ((i * 61) % 100) / 100, 0.008, '#fff');
      if (k === 'saturn') { dot(0.5, 0.5, 0.2, '#f59e0b'); x.strokeStyle = '#fde68a'; x.lineWidth = s * 0.03; x.beginPath(); x.ellipse(s / 2, s / 2, s * 0.36, s * 0.1, -0.35, 0, 7); x.stroke(); }
      if (k === 'moon') { dot(0.5, 0.5, 0.26, '#f1f5f9'); dot(0.6, 0.44, 0.24, '#0b1027'); }
      if (k === 'sun') { x.fillStyle = '#f97316'; x.fillRect(0, 0, s, s); for (let i = 0; i < 12; i++) { const a = i * P / 6; poly([[0.5 + Math.cos(a - 0.12) * 0.24, 0.5 + Math.sin(a - 0.12) * 0.24], [0.5 + Math.cos(a) * 0.44, 0.5 + Math.sin(a) * 0.44], [0.5 + Math.cos(a + 0.12) * 0.24, 0.5 + Math.sin(a + 0.12) * 0.24]], '#facc15'); } dot(0.5, 0.5, 0.22, '#fde047'); }
      if (k === 'comet' || k === 'meteor') { const c = k === 'comet' ? '#7dd3fc' : '#f97316'; poly([[0.2, 0.2], [0.62, 0.52], [0.52, 0.62]], c); dot(0.62, 0.62, 0.11, k === 'comet' ? '#e0f2fe' : '#78350f'); }
      if (k === 'ufo') { x.fillStyle = '#a5f3fc'; x.beginPath(); x.ellipse(s / 2, s * 0.44, s * 0.14, s * 0.12, 0, P, 0); x.fill(); x.fillStyle = '#94a3b8'; x.beginPath(); x.ellipse(s / 2, s * 0.5, s * 0.32, s * 0.08, 0, 0, 7); x.fill(); poly([[0.42, 0.56], [0.58, 0.56], [0.7, 0.9], [0.3, 0.9]], 'rgba(253,224,71,0.45)'); }
      if (k === 'galaxy') { x.strokeStyle = '#c4b5fd'; x.lineWidth = s * 0.03; for (const o of [0, P]) { x.beginPath(); for (let t = 0; t < 9; t += 0.2) x.lineTo(s / 2 + Math.cos(t + o) * t * s * 0.04, s / 2 + Math.sin(t + o) * t * s * 0.04); x.stroke(); } dot(0.5, 0.5, 0.05, '#fff'); }
      if (k === 'sat') { x.fillStyle = '#cbd5e1'; x.fillRect(s * 0.43, s * 0.43, s * 0.14, s * 0.14); x.fillStyle = '#2563eb'; x.fillRect(s * 0.14, s * 0.45, s * 0.26, s * 0.1); x.fillRect(s * 0.6, s * 0.45, s * 0.26, s * 0.1); }
      end(); return;
    }
    if (id.startsWith('y-')) {
      const y = id.slice(2); die(circle); clip(circle); x.fillStyle = y === 'rface' ? '#475569' : '#facc15'; x.fillRect(0, 0, s, s); const ink = '#111';
      if (y === 'angry') { dot(0.36, 0.48, 0.07, ink); dot(0.64, 0.48, 0.07, ink); poly([[0.22, 0.3], [0.44, 0.4], [0.44, 0.44], [0.22, 0.35]], ink); poly([[0.78, 0.3], [0.56, 0.4], [0.56, 0.44], [0.78, 0.35]], ink); x.fillRect(s * 0.38, s * 0.68, s * 0.24, s * 0.04); }
      if (y === 'shades') { x.fillStyle = ink; x.fillRect(s * 0.18, s * 0.38, s * 0.64, s * 0.06); x.beginPath(); x.ellipse(s * 0.35, s * 0.46, s * 0.13, s * 0.08, 0, 0, P); x.ellipse(s * 0.65, s * 0.46, s * 0.13, s * 0.08, 0, 0, P); x.fill(); x.strokeStyle = ink; x.lineWidth = s * 0.03; x.beginPath(); x.arc(s / 2, s * 0.6, s * 0.14, 0.3, P - 0.3); x.stroke(); }
      if (y === 'must') { dot(0.38, 0.4, 0.04, ink); dot(0.62, 0.4, 0.04, ink); x.fillStyle = ink; x.beginPath(); x.ellipse(s * 0.4, s * 0.62, s * 0.12, s * 0.05, -0.3, 0, 7); x.ellipse(s * 0.6, s * 0.62, s * 0.12, s * 0.05, 0.3, 0, 7); x.fill(); }
      if (y === 'wink') { dot(0.36, 0.42, 0.05, ink); x.fillStyle = ink; x.fillRect(s * 0.56, s * 0.41, s * 0.14, s * 0.035); x.strokeStyle = ink; x.lineWidth = s * 0.035; x.beginPath(); x.arc(s / 2, s * 0.56, s * 0.18, 0.3, P - 0.3); x.stroke(); }
      if (y === 'cyc') { dot(0.5, 0.45, 0.2, '#fff'); dot(0.5, 0.47, 0.1, '#2563eb'); dot(0.5, 0.47, 0.05, ink); x.fillRect(s * 0.4, s * 0.74, s * 0.2, s * 0.03); }
      if (y === 'rface') { x.fillStyle = '#22d3ee'; x.fillRect(s * 0.26, s * 0.36, s * 0.16, s * 0.12); x.fillRect(s * 0.58, s * 0.36, s * 0.16, s * 0.12); for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#22d3ee' : '#0f172a'; x.fillRect(s * (0.3 + i * 0.08), s * 0.62, s * 0.08, s * 0.08); } }
      if (y === 'smile' || y === 'tongue') { dot(0.36, 0.42, 0.05, ink); dot(0.64, 0.42, 0.05, ink); x.fillStyle = ink; x.beginPath(); x.arc(s / 2, s * 0.56, s * 0.2, 0, P); x.fill(); if (y === 'tongue') dot(0.55, 0.7, 0.07, '#ef4444'); }
      if (y === 'zip') { dot(0.36, 0.42, 0.05, ink); dot(0.64, 0.42, 0.05, ink); x.fillStyle = ink; x.fillRect(s * 0.28, s * 0.63, s * 0.44, s * 0.03); for (let i = 0; i < 7; i++) x.fillRect(s * (0.3 + i * 0.06), s * 0.6, s * 0.02, s * 0.09); }
      end(); return;
    }
    if (id.startsWith('t-')) {
      const t = id.slice(2);
      if (t === 'volt' || t === 'warn' || t === 'rad') {
        const tri = () => { x.beginPath(); x.moveTo(s / 2, s * 0.08); x.lineTo(s * 0.94, s * 0.88); x.lineTo(s * 0.06, s * 0.88); x.closePath(); };
        if (t === 'rad') { die(circle); dot(0.5, 0.5, 0.42, '#facc15'); for (let i = 0; i < 3; i++) { const a = -P / 2 + i * P * 2 / 3; x.fillStyle = '#111'; x.beginPath(); x.moveTo(s / 2, s / 2); x.arc(s / 2, s / 2, s * 0.34, a - 0.5, a + 0.5); x.closePath(); x.fill(); } dot(0.5, 0.5, 0.08, '#facc15'); dot(0.5, 0.5, 0.05, '#111'); return; }
        x.save(); x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = s * 0.08; tri(); x.stroke(); x.restore(); x.fillStyle = '#facc15'; tri(); x.fill(); x.strokeStyle = '#111'; x.lineWidth = s * 0.025; tri(); x.stroke();
        if (t === 'volt') poly([[0.54, 0.3], [0.38, 0.6], [0.5, 0.6], [0.44, 0.8], [0.62, 0.5], [0.5, 0.5]], '#111'); else T_('!', 0.4, '#111', 0.6, 900);
        return;
      }
      die(rrect()); clip(rrect());
      if (t === 'bar') { x.fillStyle = '#fff'; x.fillRect(0, 0, s, s); for (let i = 0, px = s * 0.14; px < s * 0.86; i++) { const w = ((i * 7) % 3 + 1) * s * 0.012; x.fillStyle = '#111'; x.fillRect(px, s * 0.2, w, s * 0.5); px += w + s * 0.012 * ((i * 5) % 2 + 1); } T_('SUMO-LAB-001', 0.08, '#111', 0.8, 600); }
      if (t === 'qr') { x.fillStyle = '#fff'; x.fillRect(0, 0, s, s); const n = 13, c = s * 0.76 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const corner = (i < 4 && j < 4) || (i > 8 && j < 4) || (i < 4 && j > 8); const on = corner ? (i % 9 === 0 || i % 9 === 3 || j % 9 === 0 || j % 9 === 3 || ((i % 9 === 1 || i % 9 === 2) && (j % 9 === 1 || j % 9 === 2))) : ((i * 7 + j * 13 + i * j) % 3 === 0); if (on) { x.fillStyle = '#111'; x.fillRect(s * 0.12 + i * c, s * 0.12 + j * c, c, c); } } }
      if (t === 'v10') { x.fillStyle = '#111827'; x.fillRect(0, 0, s, s); T_('V1.0', 0.3, '#5FD49A', 0.5, 700); }
      if (t === 'haz') { x.fillStyle = '#facc15'; x.fillRect(0, 0, s, s); x.fillStyle = '#111'; for (let i = -4; i < 8; i++) { x.beginPath(); x.moveTo(i * s / 5, 0); x.lineTo(i * s / 5 + s * 0.1, 0); x.lineTo(i * s / 5 + s * 0.1 + s, s); x.lineTo(i * s / 5 + s, s); x.fill(); } }
      if (t === 'pwr') { x.fillStyle = '#111827'; x.fillRect(0, 0, s, s); x.strokeStyle = '#5FD49A'; x.lineWidth = s * 0.07; x.lineCap = 'round'; x.beginPath(); x.arc(s / 2, s * 0.54, s * 0.24, -P / 2 + 0.6, P * 1.5 - 0.6); x.stroke(); x.beginPath(); x.moveTo(s / 2, s * 0.22); x.lineTo(s / 2, s * 0.52); x.stroke(); }
      if (t === 'gear') { x.fillStyle = '#334155'; x.fillRect(0, 0, s, s); x.fillStyle = '#cbd5e1'; x.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? s * 0.26 : s * 0.34, a = i * P / 12; x.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); } x.closePath(); x.fill(); dot(0.5, 0.5, 0.1, '#334155'); }
      if (t === 'bat') { x.fillStyle = '#111827'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fff'; x.lineWidth = s * 0.04; x.strokeRect(s * 0.2, s * 0.32, s * 0.54, s * 0.36); x.fillStyle = '#fff'; x.fillRect(s * 0.74, s * 0.43, s * 0.06, s * 0.14); for (let i = 0; i < 3; i++) { x.fillStyle = '#5FD49A'; x.fillRect(s * (0.25 + i * 0.16), s * 0.37, s * 0.13, s * 0.26); } }
      end(); return;
    }
  }
  const CUSTOM = {}, CKEY = 'sumolab.customStickers';
  STICKER_PACKS.custom = 'Мои стикеры';
  const saveCustom = () => { try { localStorage.setItem(CKEY, JSON.stringify(Object.keys(CUSTOM).map(k => ({ id: k, name: CUSTOM[k].name, data: CUSTOM[k].data })))); } catch (e) { } };
  const regCustom = (id, name, data) => { const img = new Image(); img.src = data; CUSTOM[id] = { img, name, data }; if (!STICKERS.some(x => x.id === id)) STICKERS.push({ id, name, pack: 'custom' }); };
  try { (JSON.parse(localStorage.getItem(CKEY)) || []).slice(0, 12).forEach(c => c && c.id && /^data:image\//.test(c.data) && regCustom(c.id, c.name, c.data)); } catch (e) { }
  function addCustomSticker(data, name) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const id = 'u-' + Date.now().toString(36); regCustom(id, String(name || 'Мой стикер').replace(/\.[a-z0-9]+$/i, '').slice(0, 24), data); const ks = Object.keys(CUSTOM); while (ks.length > 12) { const old = ks.shift(); delete CUSTOM[old]; const si = STICKERS.findIndex(x => x.id === old); if (si >= 0) STICKERS.splice(si, 1); } saveCustom(); ok(id); }; im.onerror = () => no(new Error('Не удалось открыть изображение')); im.src = data; }); }
  function stickerCanvas(id, size = 256) {
    if (!CUSTOM[id]) return stickerCanvasBase(id, size);
    const c = canvas(size, size), x = c.getContext('2d'), s = size, m = s * 0.06, im = CUSTOM[id].img;
    x.save(); x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = s * 0.03; x.fillStyle = '#fff'; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - m, 0, 7); x.fill(); x.restore();
    x.save(); x.beginPath(); x.arc(s / 2, s / 2, s / 2 - m * 1.8, 0, 7); x.clip(); if (im.complete && im.naturalWidth) x.drawImage(im, 0, 0, s, s); x.restore(); return c;
  }
  function stickerCanvasBase(id, size = 256) {
    const c = canvas(size, size), x = c.getContext('2d'), s = size, m = s * 0.06;
    const die = (path) => { x.save(); x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = s * 0.03; x.fillStyle = '#ffffff'; path(); x.fill(); x.restore(); };
    const circle = () => { x.beginPath(); x.arc(s / 2, s / 2, s / 2 - m, 0, 7); };
    const rrect = () => { const r = s * 0.16; x.beginPath(); x.moveTo(m + r, m); x.arcTo(s - m, m, s - m, s - m, r); x.arcTo(s - m, s - m, m, s - m, r); x.arcTo(m, s - m, m, m, r); x.arcTo(m, m, s - m, m, r); x.closePath(); };
    const clipIn = (path, inset) => { x.save(); x.translate(s / 2, s / 2); x.scale(inset, inset); x.translate(-s / 2, -s / 2); path(); x.clip(); };
    switch (id) {
      case 'eyes': die(rrect); clipIn(rrect, 0.9); x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, s, s);
        for (const cx of [0.32, 0.68]) { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(s * cx, s * 0.52, s * 0.15, s * 0.19, 0, 0, 7); x.fill(); x.fillStyle = '#0b0c0e'; x.beginPath(); x.arc(s * (cx + 0.04), s * 0.56, s * 0.07, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(s * (cx + 0.06), s * 0.53, s * 0.02, 0, 7); x.fill(); }
        x.strokeStyle = '#fff'; x.lineWidth = s * 0.03; x.lineCap = 'round'; for (const [a, b] of [[0.2, 0.26], [0.8, 0.26]]) { x.beginPath(); x.moveTo(s * a, s * 0.24); x.lineTo(s * (a < 0.5 ? 0.42 : 0.58), s * 0.3); x.stroke(); } x.restore(); break;
      case 'bolt': { const p = () => { x.beginPath(); [[0.58, 0.06], [0.22, 0.56], [0.46, 0.56], [0.38, 0.94], [0.8, 0.4], [0.54, 0.4]].forEach(([a, b], i) => i ? x.lineTo(s * a, s * b) : x.moveTo(s * a, s * b)); x.closePath(); };
        x.save(); x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = s * 0.08; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = s * 0.03; p(); x.stroke(); x.restore(); x.fillStyle = '#facc15'; p(); x.fill(); x.strokeStyle = '#a16207'; x.lineWidth = s * 0.012; x.stroke(); break; }
      case 'flame': { const p = () => { x.beginPath(); x.moveTo(s * 0.5, s * 0.06); x.bezierCurveTo(s * 0.62, s * 0.3, s * 0.86, s * 0.42, s * 0.8, s * 0.68); x.bezierCurveTo(s * 0.75, s * 0.9, s * 0.25, s * 0.95, s * 0.2, s * 0.66); x.bezierCurveTo(s * 0.17, s * 0.45, s * 0.36, s * 0.38, s * 0.5, s * 0.06); x.closePath(); };
        x.save(); x.strokeStyle = '#fff'; x.lineWidth = s * 0.08; x.lineJoin = 'round'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = s * 0.03; p(); x.stroke(); x.restore();
        const gr = x.createLinearGradient(0, s * 0.1, 0, s * 0.9); gr.addColorStop(0, '#facc15'); gr.addColorStop(0.5, '#f97316'); gr.addColorStop(1, '#dc2626'); x.fillStyle = gr; p(); x.fill();
        x.fillStyle = '#fde68a'; x.beginPath(); x.ellipse(s * 0.5, s * 0.7, s * 0.12, s * 0.18, 0, 0, 7); x.fill(); break; }
      case 'star': { const p = () => { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.2 : s * 0.42, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(s / 2 + Math.cos(a) * r, s * 0.53 + Math.sin(a) * r); } x.closePath(); };
        x.save(); x.strokeStyle = '#fff'; x.lineWidth = s * 0.08; x.lineJoin = 'round'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = s * 0.03; p(); x.stroke(); x.restore(); x.fillStyle = '#3b82f6'; p(); x.fill(); break; }
      case 'teeth': die(rrect); clipIn(rrect, 0.9); x.fillStyle = '#b91c1c'; x.fillRect(0, 0, s, s); x.fillStyle = '#fff';
        for (const [y, d] of [[0.2, 1], [0.8, -1]]) { x.beginPath(); for (let i = 0; i <= 6; i++) { x.lineTo(s * (i / 6), s * y); if (i < 6) x.lineTo(s * ((i + 0.5) / 6), s * (y + d * 0.22)); } x.lineTo(s, s * (y - d * 0.3)); x.lineTo(0, s * (y - d * 0.3)); x.closePath(); x.fill(); } x.restore(); break;
      case 'num': die(circle); x.fillStyle = '#0b0c0e'; x.beginPath(); x.arc(s / 2, s / 2, s * 0.36, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = `800 ${s * 0.36}px Manrope, Segoe UI, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('07', s / 2, s * 0.52); break;
      case 'flag': die(rrect); clipIn(rrect, 0.9);
        x.fillStyle = '#1eb3e5'; x.fillRect(0, 0, s, s / 3); x.fillStyle = '#fff'; x.fillRect(0, s / 3, s, s / 3); x.fillStyle = '#1eb53a'; x.fillRect(0, s * 2 / 3, s, s / 3);
        x.fillStyle = '#ce1126'; x.fillRect(0, s / 3 - s * 0.012, s, s * 0.024); x.fillRect(0, s * 2 / 3 - s * 0.012, s, s * 0.024);
        x.fillStyle = '#fff'; x.beginPath(); x.arc(s * 0.2, s * 0.17, s * 0.1, 0, 7); x.fill(); x.fillStyle = '#1eb3e5'; x.beginPath(); x.arc(s * 0.24, s * 0.17, s * 0.09, 0, 7); x.fill();
        x.fillStyle = '#fff'; for (let r = 0; r < 3; r++) for (let k = 0; k < 3 + r; k++) { if (r === 0 && k > 2) continue; x.beginPath(); x.arc(s * (0.56 - (r) * 0.05 + k * 0.085 + (r === 0 ? 0.085 : 0)), s * (0.08 + r * 0.08), s * 0.018, 0, 7); x.fill(); } x.restore(); break;
      case 'checker': die(rrect); clipIn(rrect, 0.9); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.fillStyle = (i + j) % 2 ? '#0b0c0e' : '#fff'; x.fillRect(i * s / 6, j * s / 6, s / 6 + 1, s / 6 + 1); } x.restore(); break;
      case 'tiger': die(rrect); clipIn(rrect, 0.9); x.fillStyle = '#f59e0b'; x.fillRect(0, 0, s, s); x.fillStyle = '#0b0c0e';
        for (let i = 0; i < 6; i++) { const y = s * (0.08 + i * 0.17); x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(s * 0.35, y + s * 0.06, s * 0.55, y + s * 0.01); x.lineTo(s * 0.2, y + s * 0.08); x.closePath(); x.fill(); x.beginPath(); x.moveTo(s, y + s * 0.05); x.quadraticCurveTo(s * 0.65, y + s * 0.11, s * 0.45, y + s * 0.06); x.lineTo(s * 0.8, y + s * 0.13); x.closePath(); x.fill(); } x.restore(); break;
      case 'sumo': die(rrect); clipIn(rrect, 0.9); x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, s, s); x.strokeStyle = '#fff'; x.lineWidth = s * 0.05; x.beginPath(); x.arc(s / 2, s / 2, s * 0.34, 0, 7); x.stroke();
        x.fillStyle = '#8a5a34'; x.fillRect(s * 0.4, s * 0.38, s * 0.04, s * 0.24); x.fillRect(s * 0.56, s * 0.38, s * 0.04, s * 0.24);
        x.fillStyle = '#fff'; x.font = `800 ${s * 0.13}px Manrope, Segoe UI, sans-serif`; x.textAlign = 'center'; x.fillText('SUMO', s / 2, s * 0.92); x.restore(); break;
      case 'heart': { const p = () => { x.beginPath(); x.moveTo(s / 2, s * 0.84); x.bezierCurveTo(s * 0.1, s * 0.58, s * 0.12, s * 0.18, s * 0.5, s * 0.32); x.bezierCurveTo(s * 0.88, s * 0.18, s * 0.9, s * 0.58, s / 2, s * 0.84); x.closePath(); };
        x.save(); x.strokeStyle = '#fff'; x.lineWidth = s * 0.08; x.lineJoin = 'round'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = s * 0.03; p(); x.stroke(); x.restore(); x.fillStyle = '#ef4444'; p(); x.fill(); break; }
      case 'rocket': die(circle); x.save(); x.translate(s / 2, s / 2); x.rotate(Math.PI / 4);
        x.fillStyle = '#e5e7eb'; x.beginPath(); x.moveTo(0, -s * 0.32); x.quadraticCurveTo(s * 0.13, -s * 0.12, s * 0.1, s * 0.16); x.lineTo(-s * 0.1, s * 0.16); x.quadraticCurveTo(-s * 0.13, -s * 0.12, 0, -s * 0.32); x.fill();
        x.fillStyle = '#ef4444'; x.beginPath(); x.moveTo(-s * 0.1, s * 0.05); x.lineTo(-s * 0.2, s * 0.22); x.lineTo(-s * 0.1, s * 0.16); x.fill(); x.beginPath(); x.moveTo(s * 0.1, s * 0.05); x.lineTo(s * 0.2, s * 0.22); x.lineTo(s * 0.1, s * 0.16); x.fill();
        x.fillStyle = '#3b82f6'; x.beginPath(); x.arc(0, -s * 0.08, s * 0.05, 0, 7); x.fill(); x.fillStyle = '#f97316'; x.beginPath(); x.moveTo(-s * 0.06, s * 0.17); x.lineTo(0, s * 0.33); x.lineTo(s * 0.06, s * 0.17); x.fill(); x.restore(); break;
      default: drawGen(id, x, s);
    }
    return c;
  }
  function stickerMesh(id, w = 2.4) {
    const t = tex(stickerCanvas(id, 256));
    /* o'z stikeri rasmi hali yuklanmagan bo'lsa (sahifa endi ochilgan), yuklangach qayta chiziladi — oq doira bo'lib qolmasin */
    const ci = CUSTOM[id] && CUSTOM[id].img; if (ci && !(ci.complete && ci.naturalWidth)) ci.addEventListener('load', () => { t.image = stickerCanvas(id, 256); t.needsUpdate = true; }, { once: true });
    const m = new T.Mesh(new T.PlaneGeometry(w, w), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 }));
    return m;
  }

  /* ---------- Сборка первого робота ---------- */
  /* Har bir detal: joyi, portlatilgan holatdagi siljishi va ulanishlari */
  /* Робот koordinatasi: old tomoni +x, chap tomoni +z. Plita ustki yuzasi y=1,0; ikkinchi qavat (akril) ustki yuzasi y=2,95. */
  const ASSEMBLY = [
    { key: 'plate', part: 'plate', pos: [0, 0.7, 0], ex: [0, 0, 0] },
    { key: 'wedge', part: 'wedge', pos: [3.9, 0, 0], ex: [3.0, 0, 0] },
    { key: 'motorL', part: 'n20', pos: [-2.0, 1.0, 2.0], ex: [0, 0, 2.0], label: 'Мотор N20 (левый)' },
    { key: 'motorR', part: 'n20', pos: [-2.0, 1.0, -2.0], rotY: Math.PI, ex: [0, 0, -2.0], label: "Мотор N20 (правый)" },
    { key: 'wheelL', part: 'wheel', pos: [-2.0, 0, 4.4], ex: [0, 0, 4.0], label: "Колесо (левое)" },
    { key: 'wheelR', part: 'wheel', pos: [-2.0, 0, -4.4], ex: [0, 0, -4.0], label: "Колесо (правое)" },
    { key: 'lipo', part: 'lipo', pos: [0.2, 1.0, 0], rotY: Math.PI / 2, ex: [0, 1.0, 0] },
    { key: 'tcrtL', part: 'tcrt', pos: [2.0, 1.0, 3.4], rotY: Math.PI / 2, ex: [1.6, 0, 1.2], label: 'Датчик линии (chap)' },
    { key: 'tcrtR', part: 'tcrt', pos: [2.0, 1.0, -3.4], rotY: Math.PI / 2, ex: [1.6, 0, -1.2], label: "Датчик линии (o'ng)" },
    { key: 'deck', part: null, pos: [0, 2.95, 0], ex: [0, 4.2, 0], label: 'Верхняя площадка (акрил)' },
    { key: 'nano', part: 'nano', pos: [-1.6, 2.1, 0], rotY: Math.PI / 2, ex: [0, 5.4, 0] },
    { key: 'tb6612', part: 'tb6612', pos: [1.3, 2.1, -2.3], ex: [0, 5.4, -0.6] },
    { key: 'cap', part: 'cap', pos: [1.3, 2.75, -0.6], ex: [0, 5.4, 0.2] },
    { key: 'switch', part: 'switch', pos: [-4.0, 2.95, 3.3], ex: [-0.8, 5.4, 0.6] },
    { key: 'startmod', part: 'startmod', pos: [-4.0, 2.35, -3.4], ex: [-0.8, 5.4, -0.6] },
    { key: 'hcsr04', part: 'hcsr04', pos: [3.1, 2.95, 0], rotY: Math.PI / 2, ex: [1.8, 5.4, 0] },
    { key: 'shell', part: 'shell', pos: [-1.1, 1.0, 0], scale: [0.776, 1.4, 1], ex: [0, 8.5, 0] },
  ];
  /* Simlar: uchlari robot koordinatasida (a — birinchi detal, b — ikkinchi detal) */
  const WIRES = [
    { from: 'lipo', to: 'switch', color: 0xd8322f, name: 'Аккумулятор (+) → kalit', a: [0.5, 2.3, -2.6], b: [-4.0, 3.5, 3.3] },
    { from: 'switch', to: 'tb6612', color: 0xd8322f, name: 'Выключатель → VM (питание моторов драйвера)', a: [-3.7, 3.5, 3.3], b: [1.3, 3.15, -3.0] },
    { from: 'switch', to: 'nano', color: 0xd8322f, name: 'Выключатель → VIN (питание Arduino)', a: [-3.9, 3.5, 3.0], b: [-1.6, 3.15, 1.8] },
    { from: 'lipo', to: 'nano', color: 0x1a1a1a, name: 'Аккумулятор (−) → GND (umumiy yer)', a: [-0.1, 2.3, -2.6], b: [-1.6, 3.15, -1.8] },
    { from: 'nano', to: 'tb6612', color: 0xf2c230, name: 'D5, D6 → PWMA, PWMB (скорость)', a: [-1.0, 3.15, -0.6], b: [0.9, 3.15, -1.7] },
    { from: 'nano', to: 'tb6612', color: 0x22a35a, name: 'D7, D8, D4, D2 → AIN1/2, BIN1/2 (направление)', a: [-0.9, 3.15, -1.1], b: [1.7, 3.15, -1.7] },
    { from: 'tb6612', to: 'motorL', color: 0xf08a1c, name: 'AO1, AO2 → левый мотор', a: [1.9, 3.15, -2.3], b: [-2.0, 1.9, 0.4] },
    { from: 'tb6612', to: 'motorR', color: 0xeceef1, name: "BO1, BO2 → правый мотор", a: [0.7, 3.15, -3.0], b: [-2.0, 1.9, -0.4] },
    { from: 'nano', to: 'hcsr04', color: 0x2c6fd1, name: 'D11 → TRIG, D12 → ECHO (ультразвук)', a: [-1.2, 3.15, 1.0], b: [3.0, 3.2, 0.4] },
    { from: 'nano', to: 'tcrtL', color: 0xa855f7, name: 'A0 → левый датчик линии', a: [-0.8, 3.15, 1.4], b: [0.6, 1.4, 3.4] },
    { from: 'nano', to: 'tcrtR', color: 0xa855f7, name: "A1 → правый датчик линии", a: [-0.8, 3.15, -1.4], b: [0.6, 1.4, -3.4] },
    { from: 'nano', to: 'startmod', color: 0x8a8f98, name: 'D3 → модуль старта', a: [-2.2, 3.15, -1.2], b: [-4.0, 3.3, -3.4] },
  ];

  /* Наклейка joylari korpus (holder) koordinatasida: [x, y, z, rotX, rotY] */
  const STICKER_SLOTS = [
    [1.3, 4.23, 0, -Math.PI / 2, 0], [-1.7, 4.23, 2.3, -Math.PI / 2, 0], [-1.7, 4.23, -2.3, -Math.PI / 2, 0],
    [-1.0, 2.1, 4.92, 0, 0], [-1.0, 2.1, -4.92, 0, Math.PI], [-3.82, 2.1, 0, 0, -Math.PI / 2],
  ];
  function byId(id) { return PARTS.find(p => p.id === id); }
  /* Katalog uchun: detal poldan pastga tushib ketmasin (pinlar va h.k.) */
  function build(id) {
    init(); const g = byId(id).build(), b = new T.Box3().setFromObject(g);
    if (isFinite(b.min.y) && b.min.y < 0) { const w = new T.Group(); g.position.y -= b.min.y; w.add(g); return w; }
    return g;
  }

  function assemble() {
    init();
    const root = new T.Group(), items = {};
    for (const a of ASSEMBLY) {
      let obj;
      if (a.part) obj = byId(a.part).build();
      else { obj = new T.Group(); const d = B(9.4, 0.2, 9.4, new T.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.28, roughness: 0.05 }), 0, -0.1, 0); obj.add(d); for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) obj.add(C(0.25, 1.85, M.brass, x, -1.0, z, 'y', 6)); }
      const holder = new T.Group(); holder.add(obj); obj.rotation.y = a.rotY || 0;
      if (a.scale) obj.scale.set(...a.scale);
      holder.position.set(...a.pos); holder.userData = { key: a.key, base: a.pos.slice(), ex: a.ex, part: a.part };
      obj.traverse(o => { o.userData.key = a.key; });
      root.add(holder); items[a.key] = holder;
    }
    const shell = items.shell.children[0];
    shell.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.22; o.material.depthWrite = false; o.castShadow = false; } });
    const wireGroup = new T.Group(); root.add(wireGroup);
    const api = {
      root, items, wireGroup,
      explode: 0,
      /* wires = false — animatsiya davomida simlar yashiriladi va faqat oxirida bir marta qayta quriladi (har kadrda 12 ta quvur yasash sahifani to'xtatardi) */
      setExplode(t, wires = true) {
        this.explode = t;
        for (const k in items) { const h = items[k], u = h.userData; h.position.set(u.base[0] + u.ex[0] * t, u.base[1] + u.ex[1] * t, u.base[2] + u.ex[2] * t); }
        if (wires) this.rebuildWires(); else wireGroup.visible = false;
      },
      setShell(mode) { // 'solid' | 'glass' | 'hidden'
        items.shell.visible = mode !== 'hidden';
        /* three.js da "transparent" o'zgarsa, material qayta tayyorlanishi kerak (needsUpdate) — aks holda korpus shaffof bo'lmay qoladi */
        shell.traverse(o => { if (o.isMesh) { const tr = mode !== 'solid'; o.material.opacity = tr ? 0.22 : 1; if (o.material.transparent !== tr) { o.material.transparent = tr; o.material.needsUpdate = true; } o.material.depthWrite = !tr; } });
      },
      showWires: true,
      rebuildWires() {
        while (wireGroup.children.length) { const w = wireGroup.children.pop(); w.geometry.dispose(); if (w.material) w.material.dispose(); }
        wireGroup.visible = true;
        if (!this.showWires) return;
        for (const wd of WIRES) {
          const fa = items[wd.from].userData, fb = items[wd.to].userData, t = this.explode;
          const pa = [wd.a[0] + fa.ex[0] * t, wd.a[1] + fa.ex[1] * t, wd.a[2] + fa.ex[2] * t];
          const pb = [wd.b[0] + fb.ex[0] * t, wd.b[1] + fb.ex[1] * t, wd.b[2] + fb.ex[2] * t];
          const mid = [(pa[0] + pb[0]) / 2, Math.max(pa[1], pb[1]) + 0.9 + t * 0.5, (pa[2] + pb[2]) / 2];
          const w = wire([pa, [pa[0], pa[1] + 0.4, pa[2]], mid, [pb[0], pb[1] + 0.4, pb[2]], pb], wd.color, 0.07);
          w.userData = { wire: wd }; wireGroup.add(w);
        }
      },
      addSticker(id, slot) {
        const s = stickerMesh(id, 2.4); const sh = items.shell;
        const p = STICKER_SLOTS[slot % STICKER_SLOTS.length]; s.position.set(p[0], p[1], p[2]); s.rotation.set(p[3], p[4], 0);
        sh.add(s); return s;
      },
    };
    api.setExplode(0);
    return api;
  }

  /* ---------- Studiya: yorug'lik va muhit ---------- */
  function studio(renderer, scene) {
    /* avval rang rejimi, keyin materiallar: aks holda detal ranglari qaysi sahifa birinchi ochilganiga bog'liq bo'lib qoladi */
    window.THREE && THREE.ColorManagement && (THREE.ColorManagement.legacyMode = false);
    init();
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !SumoPerf.low; renderer.shadowMap.type = T.PCFSoftShadowMap;
    /* Muhit: tepadan katta yumshoq panel, o'ngdan iliq asosiy yorug'lik, chap-orqadan sovuq kontur yorug'ligi */
    const env = new T.Scene(); env.background = new T.Color(0x0a0c11);
    const room = new T.Mesh(new T.BoxGeometry(60, 30, 60), new T.MeshBasicMaterial({ color: 0x12151b, side: T.BackSide })); env.add(room);
    const panel = (w, h, c, x, y, z, rx, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    panel(26, 12, new T.Color(4.4, 4.3, 4.2), 0, 14.5, 0, Math.PI / 2, 0);
    panel(14, 9, new T.Color(3.4, 2.7, 2.2), 26, 6, 8, 0, -Math.PI / 2);
    panel(10, 10, new T.Color(1.4, 1.75, 2.6), -24, 6, -12, 0, Math.PI / 2);
    panel(20, 3, new T.Color(1.7, 1.7, 1.8), 0, 2, -29, 0, 0);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.04).texture; pm.dispose();
    env.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    const key = new T.DirectionalLight(0xfff4e8, 1.5); key.position.set(14, 22, 12); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.bias = -0.0004; key.shadow.radius = 4;
    scene.add(key);
    const rim = new T.DirectionalLight(0xbcd0f0, 0.45); rim.position.set(-16, 10, -14); scene.add(rim);
    scene.add(new T.HemisphereLight(0xdde6ff, 0x101216, 0.3));
    const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: 0.46 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    return { key, ground, rim };
  }

  const CATS = { asos: 'Корпус и основание', harakat: 'Движение', miya: 'Управление', sensor: 'Датчики', quvvat: 'Питание', boshqa: 'Другие детали' };
  const TAGS = { требуетсяli: 'Обязательная деталь', foydali: 'Полезная деталь', 'mos-emas': 'Не подходит', taqiqlangan: 'Запрещено правилами' };

  const util = { rbox: (...a) => rbox(...a), wire: (...a) => wire(...a), B: (...a) => B(...a), C: (...a) => C(...a), tex: (c) => tex(c), canvas, mats: () => M };
  return { init, addCustomSticker, decorShell, shellBody, PARTS, STICKERS, STICKER_PACKS, CATS, TAGS, ASSEMBLY, WIRES, byId, build, assemble, studio, stickerCanvas, stickerMesh, util };
})();

