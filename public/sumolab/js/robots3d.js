/* js/robots3d.js */
/* Раздел 1: типы сумо-роботов (3D, Three.js). Единицы измерения — сантиметры. Передняя часть робота направлена по +X. */
(() => {
  const { h, slider, seg, check, card, bar, stat, layout, clamp, fmt } = UI;
  const hasThree = () => typeof window.THREE !== 'undefined';
  const noThree = (body) => { body.append(h('div', { class: 'warn' }, "3D kutubxona (Three.js) yuklanmadi. Internet aloqasini tekshirib, sahifani yangilang.")); return null; };

  /* ---------- Обнаружение oynasi (sahna + kamera + aylantirish) ---------- */
  function Viewer(el, { onFrame, view = [0.7, 1.05, 40], target = [0, 0, 0], grid = 80 } = {}) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ antialias: !SumoPerf.low });
    renderer.setPixelRatio(SumoPerf.ratio());
    if (T.ColorManagement) T.ColorManagement.legacyMode = false;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !SumoPerf.low;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    el.prepend(renderer.domElement);
    const scene = new T.Scene();
    scene.background = new T.Color(0x0B0E15);
    scene.fog = new T.Fog(0x0B0E15, 180, 420);
    const camera = new T.PerspectiveCamera(36, 1, 0.1, 1200);    scene.add(new T.HemisphereLight(0xe8f0ff, 0x1a2233, 0.8));
    const sun = new T.DirectionalLight(0xffffff, 0.9);
    sun.position.set(40, 90, 55); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 300 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const fill = new T.DirectionalLight(0x88aaff, 0.25); fill.position.set(-50, 30, -40); scene.add(fill);
    const ground = new T.Mesh(new T.PlaneGeometry(800, 800), new T.MeshStandardMaterial({ color: 0x161A24, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    if (grid) { const g = new T.GridHelper(grid, grid / 2, 0x2c3038, 0x191c21); g.position.y = 0.01; scene.add(g); }

    const orb = { theta: view[0], phi: view[1], r: view[2], target: new T.Vector3(...target) };
    const goal = { theta: orb.theta, phi: orb.phi, r: orb.r, target: orb.target.clone() };
    function apply() {
      orb.phi = clamp(orb.phi, 0.12, 1.52);
      const { theta, phi, r, target: t } = orb;
      camera.position.set(t.x + r * Math.sin(phi) * Math.sin(theta), t.y + r * Math.cos(phi), t.z + r * Math.sin(phi) * Math.cos(theta));
      camera.lookAt(t);
    }
    apply();
    let drag = null, tweening = false;
    const cv = renderer.domElement;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; tweening = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      orb.theta -= (e.clientX - drag.x) * 0.008; orb.phi -= (e.clientY - drag.y) * 0.008;
      drag = { x: e.clientX, y: e.clientY }; apply();
    });
    cv.addEventListener('pointerup', () => drag = null);
    cv.addEventListener('wheel', e => { e.preventDefault(); tweening = false; orb.r = clamp(orb.r * Math.exp(e.deltaY * 0.001), 4, 320); apply(); }, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, hh = el.clientHeight; if (!w || !hh) return;
      renderer.setSize(w, hh); camera.aspect = w / hh; camera.updateProjectionMatrix();
    });
    ro.observe(el);

    const gov = SumoPerf.governor(renderer, scene);
    const stop = UI.loop((dt, t) => {
      if (tweening) {
        const k = 1 - Math.exp(-dt * 5);
        orb.theta += (goal.theta - orb.theta) * k; orb.phi += (goal.phi - orb.phi) * k; orb.r += (goal.r - orb.r) * k;
        orb.target.lerp(goal.target, k); apply();
        if (Math.abs(goal.r - orb.r) < 0.01 && orb.target.distanceTo(goal.target) < 0.01) tweening = false;
      }
      onFrame && onFrame(dt, t);
      renderer.render(scene, camera); gov();
    });

    return {
      scene, camera, renderer,
      snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
      focus(tg, r, theta = orb.theta, phi = orb.phi) {
        goal.target.set(...tg); goal.r = r; goal.theta = theta; goal.phi = phi; tweening = true;
      },
      dispose() {
        stop(); ro.disconnect();
        scene.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
        });
        renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
      },
    };
  }

  /* ---------- Materiallar va yordamchilar ---------- */
  const M = {};
  function mat(color, o = {}) {
    const T = window.THREE;
    return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.1 }, o));
  }
  function mesh(geo, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
  }
  const box = (w, hh, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, hh, d), m, x, y, z);

  function label(text, { color = '#e6edf7', bg = 'rgba(10,12,15,0.88)', size = 1.6, border = '#f97316' } = {}) {
    const T = window.THREE;
    const c = document.createElement('canvas'); const ctx = c.getContext('2d');
    const fs = 44; ctx.font = `600 ${fs}px Segoe UI, system-ui, sans-serif`;
    const w = Math.ceil(ctx.measureText(text).width) + 44; c.width = w; c.height = fs + 30;
    ctx.font = `600 ${fs}px Segoe UI, system-ui, sans-serif`;
    ctx.fillStyle = bg; UI.roundRect(ctx, 2, 2, w - 4, c.height - 4, 16); ctx.fill();
    ctx.strokeStyle = border; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(text, 22, c.height / 2 + 2);
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(size * w / c.height, size, 1); sp.renderOrder = 10;
    return sp;
  }

  /* ---------- Робот konstruktori ---------- */
  function buildРобот(o = {}) {
    const T = window.THREE;
    const L = o.l || 10, W = o.w || L, H = o.h || L * 0.36;
    const color = o.color ?? 0xf97316;
    const g = new T.Group();
    const ud = { wheels: [], treads: [], spin: null, wheelR: 0, L, W, H, parts: {} };
    const bodyM = mat(color, { roughness: 0.45 });
    const darkM = mat(0x1a1f29, { roughness: 0.9 });
    const tireM = mat(0x111318, { roughness: 0.95 });
    const steelM = mat(0xc4ccd6, { metalness: 0.85, roughness: 0.28 });
    const shellM = new T.MeshStandardMaterial({ color, transparent: true, opacity: 0.18, roughness: 0.15, depthWrite: false });

    const drive = o.drive || '2wd';
    const ww = W * (drive === 'tracks' ? 0.2 : 0.16);
    const wr = H * 0.42; ud.wheelR = wr;
    let frontL = 0;
    if (o.blade === 'wedge') frontL = L * 0.3;
    else if (o.blade === 'flat') frontL = 0.5;
    const chL = L - frontL;
    const chX = -L / 2 + chL / 2;
    const innerW = W - 2 * ww - W * 0.03;

    // asosiy plita va korpus
    g.add(box(chL, H * 0.1, innerW, darkM, chX, H * 0.18, 0));
    if (o.shell) {
      const sh = box(chL, H * 0.8, W, shellM, chX, H * 0.55, 0); sh.castShadow = false; g.add(sh); ud.parts.shell = sh;
      const edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(chL, H * 0.8, W)), new T.LineBasicMaterial({ color, transparent: true, opacity: 0.7 }));
      edges.position.copy(sh.position); g.add(edges); ud.parts.shellEdges = edges;
    } else {
      g.add(box(chL * 0.96, H * 0.55, innerW, bodyM, chX, H * 0.5, 0));
      g.add(box(chL, H * 0.1, W, bodyM, chX, H * 0.92, 0));
    }

    // g'ildiraklar или gusenitsa
    const sideZ = W / 2 - ww / 2;
    if (drive === 'tracks') {
      const lt = chL * 0.95, rr = wr, a = lt / 2 - rr;
      const P = 4 * a + 2 * Math.PI * rr;
      const pt = (s) => {
        s = ((s % P) + P) % P;
        if (s < 2 * a) return [a - s, 0];
        s -= 2 * a;
        if (s < Math.PI * rr) { const f = s / rr; return [-a - rr * Math.sin(f), rr - rr * Math.cos(f)]; }
        s -= Math.PI * rr;
        if (s < 2 * a) return [-a + s, 2 * rr];
        s -= 2 * a; const f = s / rr; return [a + rr * Math.sin(f), rr + rr * Math.cos(f)];
      };
      const n = Math.max(16, Math.round(P / (L * 0.07)));
      const padM = mat(0x22262e, { roughness: 0.9 });
      for (const sz of [-1, 1]) {
        for (const x of [-a, a]) {
          const sp = mesh(new T.CylinderGeometry(rr * 0.85, rr * 0.85, ww * 0.8, 18), steelM, chX + x, rr, sz * sideZ);
          sp.rotation.x = Math.PI / 2; g.add(sp);
        }
        for (let k = 1; k <= 2; k++) {
          const x = -a + (2 * a) * k / 3;
          const rw = mesh(new T.CylinderGeometry(rr * 0.7, rr * 0.7, ww * 0.7, 14), darkM, chX + x, rr, sz * sideZ);
          rw.rotation.x = Math.PI / 2; g.add(rw);
        }
        for (let i = 0; i < n; i++) {
          const pad = box(P / n * 0.72, rr * 0.22, ww, padM, 0, 0, sz * sideZ);
          pad.position.x = chX; g.add(pad);
          ud.treads.push({ m: pad, s0: P * i / n, pt, cx: chX, off: rr * 0.11 });
        }
      }
      ud.trackP = P;
      updateTreads(ud, 0);
    } else {
      const xs = drive === '4wd' ? [-L / 2 + chL * 0.22, -L / 2 + chL * 0.78] : [-L / 2 + chL * 0.32];
      for (const x of xs) for (const sz of [-1, 1]) {
        const wg = new T.Group(); wg.position.set(x, wr, sz * sideZ);
        const tire = mesh(new T.CylinderGeometry(wr, wr, ww, 28), tireM); tire.rotation.x = Math.PI / 2;
        const rim = mesh(new T.CylinderGeometry(wr * 0.58, wr * 0.58, ww * 1.04, 20), steelM); rim.rotation.x = Math.PI / 2;
        const spoke = box(wr * 1.5, wr * 0.22, ww * 1.08, darkM);
        wg.add(tire, rim, spoke); g.add(wg); ud.wheels.push(wg);
      }
    }

    // old qismi
    const fx = -L / 2 + chL;
    if (o.blade === 'wedge') {
      const shp = new T.Shape(); shp.moveTo(0, 0); shp.lineTo(frontL, 0); shp.lineTo(0, H * 0.88); shp.closePath();
      const geo = new T.ExtrudeGeometry(shp, { depth: W, bevelEnabled: false });
      const wedge = mesh(geo, steelM, fx, 0.04, -W / 2); g.add(wedge); ud.parts.blade = wedge;
    } else if (o.blade === 'flat') {
      const plate = box(0.4, H * 0.9, W, steelM, L / 2 - 0.25, H * 0.47, 0); plate.rotation.z = 0.1; g.add(plate); ud.parts.blade = plate;
    }

    // sensor
    const topY = o.shell ? H * 0.95 : H * 0.97;
    if (o.sensor === 'hcsr04') {
      const sg = new T.Group(); sg.position.set(fx - 0.4, topY + 1.05, 0);
      sg.add(box(0.15, 2.0, 4.5, mat(0x1e66c9)));
      for (const sz of [-1, 1]) {
        const eye = mesh(new T.CylinderGeometry(0.8, 0.8, 1.2, 22), steelM, 0.65, 0, sz * 1.3); eye.rotation.z = Math.PI / 2; sg.add(eye);
        const mesh2 = mesh(new T.CylinderGeometry(0.62, 0.62, 0.05, 22), mat(0x2b2f38), 1.27, 0, sz * 1.3); mesh2.rotation.z = Math.PI / 2; sg.add(mesh2);
      }
      g.add(sg); ud.parts.sensor = sg;
    } else if (o.sensor === 'tof') {
      const s = Math.min(1, L * 0.12);
      const sg = new T.Group(); sg.position.set(fx - 0.06, topY + s * 0.5, 0);
      sg.add(box(0.08, s, s * 1.3, mat(0x7c3aed)));
      sg.add(box(0.05, s * 0.3, s * 0.45, mat(0x0a0a0a), 0.06, 0, 0));
      g.add(sg); ud.parts.sensor = sg;
    }

    // og'ir robot ichki qismlari
    if (o.internals) {
      const motorM = mat(0x9aa4b2, { metalness: 0.7, roughness: 0.35 });
      const xs = drive === '4wd' ? [-L / 2 + chL * 0.22, -L / 2 + chL * 0.78] : [-L / 2 + chL * 0.32];
      ud.parts.motors = [];
      for (const x of xs) for (const sz of [-1, 1]) {
        const mtr = mesh(new T.CylinderGeometry(H * 0.2, H * 0.2, W * 0.28, 20), motorM, x, wr, sz * (W / 2 - ww - W * 0.15));
        mtr.rotation.x = Math.PI / 2; g.add(mtr); ud.parts.motors.push(mtr);
      }
      const bat = box(chL * 0.32, H * 0.28, W * 0.32, mat(0x2563eb, { roughness: 0.4 }), chX, H * 0.38, 0);
      g.add(bat); ud.parts.battery = bat;
      const bl = box(chL * 0.3, H * 0.02, W * 0.3, mat(0xfacc15), chX, H * 0.53, 0); g.add(bl);
      const drv = box(chL * 0.22, H * 0.05, W * 0.22, mat(0x15803d), chX + chL * 0.3, H * 0.3, 0); g.add(drv); ud.parts.driver = drv;
      for (let i = 0; i < 5; i++) g.add(box(chL * 0.2, H * 0.12, W * 0.012, mat(0x94a3b8, { metalness: 0.8 }), chX + chL * 0.3, H * 0.39, -W * 0.09 + i * W * 0.045));
      const mcu = box(chL * 0.16, H * 0.04, W * 0.1, mat(0x0e7490), chX - chL * 0.3, H * 0.3, 0); g.add(mcu); ud.parts.mcu = mcu;
    }

    g.traverse(m => { if (m.isMesh && m.material !== shellM) m.castShadow = true; });
    g.userData = ud;
    return g;
  }

  function updateTreads(ud, dist) {
    for (const t of ud.treads) {
      const s = t.s0 + dist;
      const [x, y] = t.pt(s), [x2, y2] = t.pt(s + 0.05);
      t.m.position.x = t.cx + x; t.m.position.y = y + (y < 0.01 ? t.off : (y > ud.wheelR * 1.99 ? -t.off : 0)) + t.off * 0.0;
      t.m.rotation.z = Math.atan2(y2 - y, x2 - x);
    }
  }

  /* robot g'ildiraklarini dist (sm) ga aylantirish; chap/o'ng alohida bo'lishi mumkin */
  function roll(robot, dist, distR = dist) {
    const ud = robot.userData; ud.dist = (ud.dist || 0) + dist; ud.distR = (ud.distR || 0) + distR;
    for (const w of ud.wheels) w.rotation.z = -(w.position.z > 0 ? ud.distR : ud.dist) / ud.wheelR;
    if (ud.treads.length) {
      for (const t of ud.treads) {
        const d = t.m.position.z > 0 ? ud.distR : ud.dist;
        const s = t.s0 + d; const [x, y] = t.pt(s), [x2, y2] = t.pt(s + 0.05);
        t.m.position.x = t.cx + x; t.m.position.y = y; t.m.rotation.z = Math.atan2(y2 - y, x2 - x);
      }
    }
  }

  function footprint(size, height, color) {
    const T = window.THREE;
    const geo = height ? new T.BoxGeometry(size, height, size) : new T.PlaneGeometry(size, size);
    const e = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineDashedMaterial({ color, dashSize: 0.4, gapSize: 0.25, transparent: true, opacity: 0.9 }));
    if (!height) e.rotation.x = -Math.PI / 2;
    e.computeLineDistances();
    e.position.y = height ? height / 2 : 0.05;
    return e;
  }

  /* ===================== 1. Mini / Mikro / Nano ===================== */
  Lessons.add({
    section: 'robots', id: 'sizes', title: 'Мини-, микро- и нано-сумо', short: "Один робот — три размера (10 / 5 / 2,5 см)",
    intro: "Одна и та же базовая конструкция представлена в трёх размерных классах. Сравните ограничения каждого класса: какие детали помещаются внутри, а какие нет. Вращайте модели мышью и приближайте их колёсиком.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      const { viz, side, below } = layout(body, { hint: "Sudrang — aylantirish · G'ildirakcha — masshtab" });
      const classes = [
        { key: 'mini', name: 'Мини-сумо', L: 10, H: 3.6, sensor: 'hcsr04', color: 0xf97316, x: -10, box: [10, 0], mass: '500 g', size: '10 × 10 см, balandlik cheklanmagan', ring: '77 см' },
        { key: 'micro', name: 'Mikro-sumo', L: 5, H: 2.2, sensor: 'tof', color: 0x3b82f6, x: 4, box: [5, 5], mass: '100 g', size: '5 × 5 × 5 см', ring: '38,5 см' },
        { key: 'nano', name: 'Nano-sumo', L: 2.5, H: 1.3, sensor: 'tof', color: 0x22c55e, x: 11.5, box: [2.5, 2.5], mass: '25 g', size: '2,5 × 2,5 × 2,5 см', ring: '19,25 см' },
      ];
      const robots = [];
      let showBox = true;
      const boxes = [];
      const v = Viewer(viz, {
        view: [0.55, 1.02, 42], target: [1, 2, 0], grid: 60,
        onFrame(dt, t) {
          robots.forEach((r, i) => {
            const sp = 2 * Math.cos(t * 1.4 + i);
            r.position.z = Math.sin(t * 1.4 + i) * (classes[i].L * 0.15);
            roll(r, sp * dt * classes[i].L * 0.2);
          });
        },
      });
      classes.forEach(c => {
        const r = buildРобот({ l: c.L, h: c.H, color: c.color, blade: 'wedge', sensor: c.sensor });
        r.rotation.y = -Math.PI / 2; r.position.x = c.x; v.scene.add(r); robots.push(r);
        const lb = label(c.name + ' · ' + c.mass, { border: '#' + c.color.toString(16).padStart(6, '0'), size: 1.3 });
        lb.position.set(c.x, c.L * 0.55 + 4.5, 0); v.scene.add(lb);
        const fp = footprint(c.box[0], c.box[1], c.color); fp.position.x = c.x; v.scene.add(fp); boxes.push(fp);
      });

      side.append(
        card("Kamerani yo'naltirish", h('div', { class: 'btns' },
          UI.btn('Все', () => v.focus([1, 2, 0], 42, 0.55, 1.02)),
          ...classes.map(c => UI.btn(c.name, () => v.focus([c.x, c.H * 0.6, 0], c.L * 3.2 + 4, 0.6, 1.1)))),
          check({ label: "Размер chegarasini ko'rsatish", value: true, onChange: on => { showBox = on; boxes.forEach(b => b.visible = on); } }).el),
        card('Sinflar cheklovlari', h('div', { class: 'tbl-wrap' }, h('table', { class: 't' },
          h('tr', null, h('th', null, 'Категория'), h('th', null, "Размер"), h('th', null, 'Масса'), h('th', null, 'Ring')),
          classes.map(c => h('tr', null, h('td', null, h('b', null, c.name)), h('td', null, c.size), h('td', null, c.mass), h('td', null, c.ring)))))),
        h('div', { class: 'note' }, "Внимание: o'lcham 2 marta kichraysa, hajm 8 marta kichrayadi, lekin massa chegarasi faqat 4–5 marta kamayadi. Kichik robotni chegaragacha og'ir qilish qiyinroq.")
      );

      const ok = h('span', { class: 'pill ok' }, '✓'), no = h('span', { class: 'pill no' }, '✗'), mid = h('span', { class: 'pill mid' }, '~');
      const P = (k) => (k === 1 ? ok : k === 0 ? no : mid).cloneNode(true);
      const parts = [
        ['HC-SR04 ultratovush sensor (4,5 × 2 см)', 1, 0, 0],
        ['VL53L0X lazer sensor (1 × 1,3 см)', 1, 1, 1],
        ['N20 reduktorli motor (1,2 × 2,4 см)', 1, 1, 0],
        ['Arduino Nano (1,8 × 4,5 см)', 1, 0, 0],
        ['2S LiPo batareya 300 mAh', 1, 2, 0],
        ['Koreless (6 mm) motor', 2, 1, 1],
      ];
      below.append(
        card("Nima sig'adi?", h('div', { class: 'tbl-wrap' }, h('table', { class: 't' },
          h('tr', null, h('th', null, 'Detal'), h('th', { class: 'c' }, 'Mini'), h('th', { class: 'c' }, 'Mikro'), h('th', { class: 'c' }, 'Nano')),
          parts.map(([n, a, b, c]) => h('tr', null, h('td', null, n), h('td', { class: 'c' }, P(a)), h('td', { class: 'c' }, P(b)), h('td', { class: 'c' }, P(c)))))),
          h('p', null, '✓ — bemalol sig\'adi, ~ — qiyin, lekin mumkin, ✗ — sig\'maydi или логикаsiz.')),
        card('Asosiy farqlar', h('ul', null,
          h('li', null, h('b', null, 'Mini: '), "maktab darslari uchun eng qulay — tayyor modullar (Arduino, HC-SR04, N20) bemalol joylashadi."),
          h('li', null, h('b', null, 'Mikro: '), "maxsus plata требуется bo'ladi, ultratovush sensor sig'maydi — lazer (ToF) или IR sensor ishlatiladi."),
          h('li', null, h('b', null, 'Nano: '), "Компактная плата объединяет микроконтроллер, драйвер моторов и датчики."))),
        card("O'quvchilar uchun savollar", h('div', { class: 'q' }, h('b', null, '1. '), "Nega nano-sumoda HC-SR04 ishlatib bo'lmaydi?"),
          h('div', { class: 'q', style: 'margin-top:6px' }, h('b', null, '2. '), "Mikro-sumo robotining 1 sm³ hajmiga mini-sumoga qaraganda ko'proq massa to'g'ri keladimi?"),
          h('div', { class: 'q', style: 'margin-top:6px' }, h('b', null, '3. '), "Диаметр ринга robot o'lchamiga nisbatan qanday o'zgaradi?"))
      );
      return () => v.dispose();
    },
  });

  /* ===================== 2. Гусеничный робот ===================== */
  Lessons.add({
    section: 'battle', id: 'battle', title: '1. Оружие и прочность', short: "Чем бой с оружием отличается от сумо",
    intro: "В боях роботов (как BattleBots) победа — это нокаут: нужно снять прочность соперника до нуля. Разрешены оружие, броня и ловушки арены, а масса робота до 750 г. В классическом сумо всё это запрещено.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      Parts3D.init();
      const { viz, side, below } = layout(body, { hint: "Вращайте мышью, колесо — масштаб" });
      const W = [
        ['flipper', 'Подбрасыватель', 3.6, 0, 'Бьёт 8 урона раз в 2,2 с, но подбрасывает и лишает сцепления на 1,2 с.', 'Лучший помощник для вытеснения: после подброса соперник не может сопротивляться толчку.'],
        ['drumFront', 'Барабан', 20, 0, 'Постоянно бьёт 20 урона/с и снижает сцепление у соперника.', 'Надёжный урон без отдачи, но нужно держать барабан у соперника.'],
        ['discSpinner', 'Диск-спиннер', 34, 5, 'Горизонтальный диск: 34 урона/с, но 5 урона/с отдачи себе.', 'Быстро убивает, но сам быстро ломается. Нужен крепкий корпус.'],
        ['vertSpinner', 'Вертикальный спиннер', 42, 8, 'Самый сильный урон (42/с) и подброс каждые 1,5 с, отдача 8/с.', 'Лучше всего против клиньев и низких роботов. Самый хрупкий для хозяина.'],
        ['hammer', 'Молот', 10, 0, 'Удар 30 урона раз в 3 с и оглушение на 0,5 с.', 'Редкие, но сильные удары. Хорош против роботов с тонкой верхней бронёй.'],
        ['spike', 'Шип-таран', 12, 0, '7 урона плюс бонус от скорости удара, перезарядка 0,6 с.', 'Сначала разгон, потом удар. Хорошо работает со стратегиями рывка.'],
        ['flamethrower', 'Огнемёт', 15, 0, '11 урона/с на дистанции до 9 см и горение (4 урона/с) ещё 3 с.', 'Бьёт издалека и по движущимся целям. Хрупкие баллоны: прячьте их под корпус.'],
        ['shocker', 'Электрошокер', 6, 0, '6 урона/с и оглушение на 0,4 с каждые 2,5 с.', 'Мало урона, но оглушение даёт время союзнику или другому оружию.'],
        ['forks', 'Вилы-подъёмник', 5, 0, '5 урона/с и потеря 70% сцепления у соперника.', 'Не убивает, а обездвиживает: идеален в паре с огнём или спиннером.'],
      ];
      let cur = null, idx = 0;
      const v = Viewer(viz, { view: [0.8, 0.9, 20], target: [0, 1.4, 0], grid: 30, onFrame(dt) { if (cur) cur.rotation.y += dt * 0.7; } });
      const sDps = bar('Урон в секунду', '#ef4444'), sSelf = bar('Отдача по себе', '#f59e0b'), sHp = bar('Прочность детали', '#22c55e'), sMass = bar('Масса', '#60a5fa');
      const desc = h('p', null, ''), tip = h('p', { style: 'color:var(--muted)' }, '');
      const show = (i) => {
        idx = i; const w = W[i], p = Parts3D.byId(w[0]); if (cur) v.scene.remove(cur);
        cur = p.build(); cur.position.set(-2, 0, 0); cur.scale.setScalar(2.2); v.scene.add(cur);
        sDps.set(Math.min(1, w[2] / 42), '≈ ' + w[2] + '/с'); sSelf.set(Math.min(1, w[3] / 8), w[3] ? w[3] + '/с' : 'нет');
        sHp.set(Math.min(1, p.hp / 160), p.hp + ' ед.'); sMass.set(Math.min(1, p.mass / 100), p.mass + ' г');
        desc.textContent = w[4]; tip.textContent = 'Совет: ' + w[5];
      };
      side.append(card('Оружие', seg({ options: W.map((w, i) => [String(i), w[1]]), value: '0', onChange: x => show(+x) }).el, h('div', { style: 'margin-top:10px' }, sDps.el, sSelf.el, sHp.el, sMass.el), desc, tip));
      show(0);
      const calc = { hp: 400, dps: 25 }, out = h('div', { class: 'mono', style: 'font-size:22px;margin-top:6px' }, '');
      const upd = () => { out.textContent = 'Время нокаута ≈ ' + (calc.hp / calc.dps).toFixed(1) + ' с'; };
      upd();
      below.append(
        card('Сумо или бой роботов', h('ul', null,
          h('li', null, "Сумо: победа — вытолкнуть соперника за линию. Оружие и огонь запрещены, масса до 500 г, ринг 77 см."),
          h('li', null, "Бой роботов: победа — нокаут (прочность 0) или решение судей по остатку прочности через 90 секунд. Масса до 750 г."),
          h('li', null, "Ринг в бою больше (радиус 140 см) и огорожен стеной, поэтому вылет за край не считается."),
          h('li', null, "В арене есть колонны, рампы (подбрасывают робота) и огненные форсунки (8 урона/с и горение)."))),
        card('Прочность робота', h('p', null, "Прочность робота равна сумме прочностей всех деталей × 0,9. Корпус даёт больше всего: у бронированного 160 ед., а у электроники лишь 5–15."),
          h('pre', { class: 'code' }, 'HP = 0,9 · Σ(прочность деталей)\n\nНиже 50% — сцепление падает на 15%\nНиже 25% — сцепление падает на 40%\nПри 0 — нокаут: детали разлетаются')),
        card('Калькулятор нокаута',
          slider({ label: 'Прочность соперника', min: 100, max: 800, step: 10, value: calc.hp, unit: 'ед.', onInput: x => { calc.hp = x; upd(); } }).el,
          slider({ label: 'Ваш урон в секунду', min: 3, max: 50, step: 1, value: calc.dps, unit: '/с', onInput: x => { calc.dps = x; upd(); } }).el, out),
        card('Тактика боя', h('ul', null,
          h('li', null, "Подбрасыватель: ударить и сразу отъехать (стратегия «Подбрасыватель: удар и отход»)."),
          h('li', null, "Спиннеры: держите корпус прочным, а после удара не стойте рядом: отдача ломает и вашего робота."),
          h('li', null, "Рампы подбрасывают всех: не заезжайте на них на высокой скорости, если не хотите потерять сцепление."),
          h('li', null, "Не стойте на огненных форсунках: за пять секунд они могут снять до 50 единиц прочности."))),
        card('Вопрос', h('div', { class: 'q' }, "Какой комбо из двух видов оружия вы бы собрали на 750 г и почему? Подсказка: сочетайте оружие для обездвиживания с оружием большого урона."))
      );
      return () => v.dispose();
    },
  });
  Lessons.add({
    section: 'battle', id: 'battle-arena', title: '2. Арена: колонны, рампы, огонь', short: "Из чего состоит арена боя роботов",
    intro: "Арена боя роботов намного больше сумо-ринга: радиус 140 см, вокруг стена, а внутри колонны, рампы и огненные форсунки. Вылет за край не считается — побеждает нокаут или решение судей.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: "Схема арены сверху" });
      const cv = document.createElement('canvas'); cv.width = cv.height = 640; cv.style.cssText = 'width:100%;max-width:560px;display:block;margin:auto'; viz.append(cv);
      const info = {
        all: ['Вся арена', 'Радиус 140 см, высокая стена по краю. Роботы стартуют у противоположных сторон.'],
        pillar: ['Колонны (5 штук)', 'Четыре колонны по углам и одна в центре. Отскок от колонны наносит до 6 урона. Колонна закрывает обзор датчикам: за ней можно спрятаться.'],
        ramp: ['Рампы (4 штуки)', 'Если въехать на рампу быстрее 12 см/с, робот подлетает на 0,7 с, а при приземлении теряет сцепление. Рампа срабатывает раз в 1,4 с. С «Разгоном для рампы» прыжок на 80% сильнее.'],
        vent: ['Огненные форсунки (2 штуки)', 'Каждые 5 секунд 2,2 с горит огонь: в зоне робот получает 8 урона/с и загорается (4 урона/с ещё 1,2 с). Перед выбросом кольцо мигает красным. Защищает «Огнеупорный экран».'],
      };
      let key = 'all', tick = 0;
      const draw = () => {
        const x = cv.getContext('2d'), N = 640, c = N / 2, k = (c - 14) / 140;
        x.clearRect(0, 0, N, N); x.fillStyle = '#1f2937'; x.beginPath(); x.arc(c, c, c - 6, 0, 7); x.fill();
        x.strokeStyle = '#facc15'; x.lineWidth = 6; x.setLineDash([10, 10]); x.beginPath(); x.arc(c, c, 140 * k, 0, 7); x.stroke(); x.setLineDash([]);
        const hi = n => key === 'all' || key === n, A = n => hi(n) ? 1 : 0.2;
        const P = [[-53, -53], [53, -53], [-53, 53], [53, 53], [0, 0]], PR = [7, 7, 7, 7, 9];
        x.globalAlpha = A('pillar'); P.forEach((p, i) => { x.fillStyle = '#374151'; x.strokeStyle = '#facc15'; x.lineWidth = 3; x.beginPath(); x.arc(c + p[0] * k, c + p[1] * k, PR[i] * k, 0, 7); x.fill(); x.stroke(); });
        x.globalAlpha = A('ramp'); for (const [rx, ry, dx, dy] of [[-95, 0, 1, 0], [95, 0, -1, 0], [0, -98, 0, 1], [0, 98, 0, -1]]) { x.save(); x.translate(c + rx * k, c + ry * k); x.rotate(Math.atan2(dy, dx)); x.fillStyle = '#f59e0b'; x.fillRect(-12.5 * k, -11 * k, 25 * k, 22 * k); x.fillStyle = '#7c2d12'; x.beginPath(); x.moveTo(-5 * k, 0); x.lineTo(6 * k, 0); x.lineTo(1 * k, -5 * k); x.moveTo(6 * k, 0); x.lineTo(1 * k, 5 * k); x.strokeStyle = '#7c2d12'; x.lineWidth = 3; x.stroke(); x.restore(); }
        const on = (tick % 5) < 2.2; x.globalAlpha = A('vent'); for (const vx of [-63, 63]) { x.fillStyle = on ? '#fb923c' : '#111827'; x.strokeStyle = '#ef4444'; x.lineWidth = 4; x.beginPath(); x.arc(c + vx * k, c, 11 * k, 0, 7); x.fill(); x.stroke(); }
        x.globalAlpha = 1; x.fillStyle = '#60a5fa'; x.beginPath(); x.arc(c - 34 * k, c - 14 * k, 6, 0, 7); x.arc(c - 34 * k, c + 14 * k, 6, 0, 7); x.fill(); x.fillStyle = '#fb923c'; x.beginPath(); x.arc(c + 34 * k, c - 14 * k, 6, 0, 7); x.arc(c + 34 * k, c + 14 * k, 6, 0, 7); x.fill();
      };
      const iv = setInterval(() => { if (!cv.isConnected) { clearInterval(iv); return; } tick = (tick + 0.25) % 5; draw(); }, 250); draw();
      const ttl = h('h4', null, info.all[0]), txt = h('p', null, info.all[1]);
      side.append(card('Что на карте', seg({ options: [['all', 'Всё'], ['pillar', 'Колонны'], ['ramp', 'Рампы'], ['vent', 'Огонь']], value: 'all', onChange: v => { key = v; ttl.textContent = info[v][0]; txt.textContent = info[v][1]; draw(); } }).el, ttl, txt,
        h('p', { style: 'color:var(--muted);font-size:12px' }, 'Синие точки — старт первой команды, оранжевые — второй.')));
      below.append(
        card('Как роботы ведут себя на арене', h('ul', null,
          h('li', null, "Если колонна стоит между роботом и целью, датчик её не видит. Робот объезжает препятствие, а не бьётся в него."),
          h('li', null, "Рампу выгодно использовать, чтобы быстро пересечь арену или заскочить на соперника."),
          h('li', null, "Форсунки опасны для всех, поэтому хорошая стратегия — загнать соперника в огонь."))),
        card('Вопрос', h('div', { class: 'q' }, "Почему колонны в центре и по углам делают бой интереснее, чем пустой ринг? Что изменится для робота с датчиком, который видит только вперёд?"))
      );
    },
  });
  Lessons.add({
    section: 'battle', id: 'battle-tactics', title: '3. Тактики и способности арены', short: "Как использовать арену в свою пользу",
    intro: "Для арены есть отдельные стратегии и способности: рампа, огонь, ремонт и дымовая завеса. Хороший конструктор выбирает их под оружие и броню робота.",
    mount(body) {
      const { viz, side, below } = layout(body, { hint: "Выберите стратегию" });
      const S = [
        ['flipper', 'Подбрасыватель', "Заходит на соперника, бьёт подбрасывателем и сразу отъезжает назад на секунду, затем заходит снова. Уходит от ответного удара."],
        ['ramper', 'Атака с рампы', "Едет к ближайшей рампе, въезжает на неё на полной скорости и обрушивается на соперника сверху. Хорошо с «Разгоном для рампы»."],
        ['pillar', 'Круг у колонны', "Кружит вокруг колонны, прячась от обзора, и атакует, когда соперник подошёл ближе 40 см. Лучше всего с дымовой завесой."],
        ['ventTrap', 'Загнать в огонь', "Заходит за спину так, чтобы соперник был между роботом и форсункой, и толкает его в огонь. Нужны сцепление и клин."],
        ['hunter', 'Охотник', "Запоминает сторону, где видел соперника, и разворачивается туда. Полезно после потери цели за колонной."],
      ];
      const t1 = h('h4', null, S[0][1]), p1 = h('p', null, S[0][2]);
      viz.append(card('Стратегия', seg({ options: S.map(s => [s[0], s[1]]), value: S[0][0], onChange: v => { const s = S.find(q => q[0] === v); t1.textContent = s[1]; p1.textContent = s[2]; } }).el, t1, p1));
      side.append(card('Способности арены', h('ul', null,
        h('li', null, "Огнеупорный экран: 6 с без урона от форсунок и горения."),
        h('li', null, "Разгон для рампы: 2 с скорость ×1,4 и прыжок на 80% сильнее."),
        h('li', null, "Экстренный ремонт: восстанавливает 18% прочности, один раз за бой."),
        h('li', null, "Дымовая завеса: 3,5 с соперник вас не видит, два раза за бой."))));
      below.append(
        card('Готовые комбинации', h('ul', null,
          h('li', null, "Огнемёт + Огнеупорный экран: можно стоять в форсунке и жечь соперника."),
          h('li', null, "Вертикальный спиннер + Атака с рампы: сверху по сопернику, но следите за отдачей."),
          h('li', null, "Вилы + Загнать в огонь: вилы лишают сцепления, огонь доделывает работу."),
          h('li', null, "Шокер + Дымовая завеса: оглушили, скрылись и зашли с другой стороны."))),
        card('Что учесть', h('ul', null,
          h('li', null, "У каждой способности есть перезарядка, поэтому не тратьте её впустую."),
          h('li', null, "Максимум две способности на робота: выбирайте те, что дополняют оружие."),
          h('li', null, "В обычном сумо оружие и арена не действуют."))),
        card('Вопрос', h('div', { class: 'q' }, "Какую стратегию и две способности вы выберете для робота с огнемётом и почему?"))
      );
    },
  });
  Lessons.add({
    section: 'robots', id: 'tracks', title: 'Гусеничный сумо-робот', short: "Больше сцепления, но медленнее поворот",
    intro: "Вместо колёс используются гусеницы. Площадь контакта с поверхностью больше, поэтому сцепление может быть выше. Однако для разворота на месте гусеницам приходится проскальзывать в стороны, что требует дополнительного усилия и времени.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      const { viz, side, below } = layout(body, { hint: "Sudrang — aylantirish · G'ildirakcha — masshtab" });
      let mode = 'turn';
      const tr = buildРобот({ l: 10, h: 3.8, color: 0xa855f7, drive: 'tracks', blade: 'wedge', sensor: 'hcsr04' });
      const wh = buildРобот({ l: 10, h: 3.6, color: 0xf97316, drive: '2wd', blade: 'wedge', sensor: 'hcsr04' });
      const turnRate = { tr: 2 * Math.PI / 2.1, wh: 2 * Math.PI / 0.9 };
      const speed = { tr: 70, wh: 95 };
      let angTr = 0, angWh = 0, tPh = 0;
      const sTr = stat('Gusenitsa: 1 aylanish'), sWh = stat("G'ildirak: 1 aylanish");
      const v = Viewer(viz, {
        view: [0.9, 0.95, 46], target: [0, 2, 0], grid: 80,
        onFrame(dt) {
          if (mode === 'turn') {
            const k = 0.35;
            const dTr = turnRate.tr * dt * k, dWh = turnRate.wh * dt * k;
            angTr += dTr; angWh += dWh;
            tr.position.set(-11, 0, 0); wh.position.set(11, 0, 0);
            tr.rotation.y = angTr; wh.rotation.y = angWh;
            roll(tr, -dTr * 4.5, dTr * 4.5); roll(wh, -dWh * 4, dWh * 4);
          } else {
            tPh += dt * 0.35;
            const pos = (sp) => { const span = 30; const p = (tPh * sp / span) % 2; return p < 1 ? -span / 2 + span * p : span / 2 - span * (p - 1); };
            const pT = pos(speed.tr), pW = pos(speed.wh);
            const dTp = pT - (tr.userData.px ?? pT), dWp = pW - (wh.userData.px ?? pW);
            tr.userData.px = pT; wh.userData.px = pW;
            tr.position.set(pT, 0, -9); wh.position.set(pW, 0, 9);
            tr.rotation.y = 0; wh.rotation.y = 0;
            roll(tr, dTp); roll(wh, dWp);
          }
        },
      });
      v.scene.add(tr, wh);
      const lt = label('Gusenitsa', { border: '#a855f7' }); lt.position.set(-11, 9, 0); v.scene.add(lt);
      const lw = label("G'ildirak (2WD)", { border: '#f97316' }); lw.position.set(11, 9, 0); v.scene.add(lw);
      const setMode = (m) => {
        mode = m;
        if (m === 'turn') { lt.position.set(-11, 9, 0); lw.position.set(11, 9, 0); v.focus([0, 2, 0], 46, 0.9, 0.95); }
        else { lt.position.set(0, 9, -9); lw.position.set(0, 9, 9); tr.userData.px = undefined; wh.userData.px = undefined; v.focus([0, 2, 0], 58, 0.25, 0.85); }
      };
      sTr.set(fmt(2.1, 1) + ' s', '#c084fc'); sWh.set(fmt(0.9, 1) + ' s', '#fb923c');

      const bars = [
        ['Tutish (grip)', 0.9, 0.65], ["Толкающее усилие kuchi (bir xil motor)", 0.85, 0.7], ['Joyida burilish tezligi', 0.4, 0.95],
        ["To'g'ri yurish tezligi", 0.7, 0.9], ["Notekis yuzada barqarorlik", 0.9, 0.55], ['Yasash soddaligi', 0.35, 0.9],
      ];
      const barCard = card('Solishtirish', h('div', { class: 'k', style: 'font-size:12px;color:var(--muted)' }, '■ binafsha — gusenitsa, ■ to\'q sariq — g\'ildirak'));
      bars.forEach(([n, a, b]) => {
        const b1 = bar(n, '#a855f7'); b1.set(a, Math.round(a * 10) + '/10');
        const b2 = bar('', '#f97316'); b2.set(b, Math.round(b * 10) + '/10'); b2.el.style.marginTop = '-4px';
        barCard.append(b1.el, b2.el);
      });
      side.append(
        card('Режим', seg({ options: [['turn', 'Joyida burilish'], ['line', "To'g'ri yurish"]], value: 'turn', onChange: setMode }).el,
          h('div', { class: 'stats', style: 'margin-top:10px' }, sTr.el, sWh.el)),
        barCard
      );
      below.append(
        card('Nega gusenitsa sekin buriladi?', h('p', null, "Joyida burilganda gusenitsaning old va orqa uchlari yon tomonga sirpanishi требуется. Tegish chizig'i qancha uzun bo'lsa, ishqalanish momenti shuncha katta bo'ladi:"),
          h('pre', { class: 'code' }, 'M_ishq ≈ μ · m · g · L / 4\n\nL — gusenitsaning yerga tegish uzunligi\nL katta → burilish qiyin, lekin to\'g\'ri itarish kuchli')),
        card('Sumo uchun xulosa', h('ul', null,
          h('li', null, "Gusenitsa raqibni to'g'ri itarishda yaxshi: tutish yuqori, yuzaning changiga kamroq sezgir."),
          h('li', null, "Lekin raqibni qidirish va chetlab o'tishda sekin — tez buriluvchi raqib yon tomondan hujum qiladi."),
          h('li', null, "Mini-sumoda gusenitsa massasi va murakkabligi ko'pincha foydasini нетqa chiqaradi — shuning uchun ko'p robotlar g'ildirakli."))),
        card('Вопрос', h('div', { class: 'q' }, "Gusenitsani qisqaroq qilsak burilish tezlashadimi? Bunda tutish qanday o'zgaradi?"))
      );
      return () => v.dispose();
    },
  });

  /* ===================== 3. 4WD va 2WD ===================== */
  Lessons.add({
    section: 'robots', id: 'awd', title: "Сумо-робот с четырьмя колёсами (4WD)", short: "Сила толчка: 4WD и 2WD",
    intro: "Силу толчка ограничивают два фактора: сцепление колёс с покрытием и крутящий момент моторов. У 2WD часть веса может приходиться на клин или опору, а у 4WD нагрузка распределяется между четырьмя ведущими колёсами.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      const { viz, side, below } = layout(body, { hint: "Ikki robot bir-birini itaryapti — slayderlarni o'zgartiring" });
      const p = { m: 500, mu: 0.9, share: 65, tq: 0.6, r: 1.6 };
      const r2 = buildРобот({ l: 10, h: 3.6, color: 0xf97316, drive: '2wd', blade: 'wedge', sensor: 'hcsr04' });
      const r4 = buildРобот({ l: 10, h: 3.6, color: 0x3b82f6, drive: '4wd', blade: 'wedge', sensor: 'hcsr04' });
      r4.rotation.y = Math.PI;
      let F2 = 0, F4 = 0, pos = 0, hold = 0;
      const l2 = label('2WD', { border: '#f97316' }), l4 = label('4WD', { border: '#3b82f6' });
      const v = Viewer(viz, {
        view: [0.35, 1.0, 50], target: [0, 2, 0], grid: 80,
        onFrame(dt) {
          if (hold > 0) { hold -= dt; if (hold <= 0) pos = 0; }
          else {
            const net = (F4 - F2) / Math.max(F2, F4, 1);
            const vel = net * 18;
            pos -= vel * dt;
            if (Math.abs(pos) > 22) hold = 1.2;
            roll(r2, (40 - Math.max(0, vel)) * dt * 0.2);
            roll(r4, (40 + Math.min(0, vel)) * dt * 0.2);
          }
          r2.position.x = pos - 5.05; r4.position.x = pos + 5.05;
          l2.position.set(r2.position.x - 3, 9, 0); l4.position.set(r4.position.x + 3, 9, 0);
        },
      });
      v.scene.add(r2, r4, l2, l4);
      for (const s of [-1, 1]) { const ln = box(0.6, 0.05, 20, new THREE.MeshBasicMaterial({ color: 0xe5e7eb }), s * 23, 0.03, 0); ln.castShadow = false; v.scene.add(ln); }

      const b2 = bar('2WD itarish kuchi', '#f97316'), b4 = bar('4WD itarish kuchi', '#3b82f6');
      const why2 = h('div', { style: 'font-size:12px;color:var(--muted)' }), why4 = h('div', { style: 'font-size:12px;color:var(--muted)' });
      function calc() {
        const g = p.m / 1000;
        const trac2 = p.mu * g * (p.share / 100) * 1000, trac4 = p.mu * g * 1000; // gramm-kuch
        const mot2 = 2 * p.tq / p.r * 1000, mot4 = 4 * p.tq / p.r * 1000;
        F2 = Math.min(trac2, mot2); F4 = Math.min(trac4, mot4);
        const mx = Math.max(F2, F4, 1) * 1.15;
        b2.set(F2 / mx, Math.round(F2) + ' гс'); b4.set(F4 / mx, Math.round(F4) + ' гс');
        why2.textContent = trac2 <= mot2 ? "Chegara: g'ildirak sirpanadi (tutish yetmaydi)" : 'Chegara: motor kuchi yetmaydi';
        why4.textContent = trac4 <= mot4 ? "Chegara: g'ildirak sirpanadi (tutish yetmaydi)" : 'Chegara: motor kuchi yetmaydi';
      }
      side.append(
        card('Parametrlar',
          slider({ label: 'Робот massasi', min: 150, max: 500, step: 10, value: p.m, unit: 'g', onInput: x => { p.m = x; calc(); } }).el,
          slider({ label: 'Ishqalanish koeffitsienti μ', min: 0.3, max: 1.4, step: 0.05, value: p.mu, fmt: x => fmt(x, 2), onInput: x => { p.mu = x; calc(); } }).el,
          slider({ label: "2WD: og'irlikning yetakchi g'ildirakdagi ulushi", min: 40, max: 95, step: 5, value: p.share, unit: '%', onInput: x => { p.share = x; calc(); } }).el,
          slider({ label: 'Bitta motor momenti', min: 0.1, max: 2, step: 0.05, value: p.tq, unit: 'kg·sm', fmt: x => fmt(x, 2), onInput: x => { p.tq = x; calc(); } }).el),
        card('Natija', b2.el, why2, b4.el, why4,
          h('p', { style: 'font-size:12px;color:var(--muted)' }, 'gk — gramm-kuch (1 gk ≈ 0,0098 N)'))
      );
      calc();
      below.append(
        card('Настройка демонстрацииlar', h('pre', { class: 'code' },
          "F_tutish = μ · m · g · ulush\nF_motor  = моторы_soni · moment / g'ildirak_radiusi\nF_itarish = min(F_tutish, F_motor)\n\n2WD: ulush ≈ 50–80 %  (qolgani pona/tayanchda)\n4WD: ulush ≈ 100 %")),
        card('Tajriba', h('ul', null,
          h('li', null, "Motor momentini kamaytiring (0,2 kg·sm). 2WD da qaysi chegara ishlayapti? 4WD da-chi?"),
          h('li', null, "μ ni oshiring (yaxshi silikon shina). Endi farq qayerdan kelyapti?"),
          h('li', null, "2WD ulushini 95% ga chiqaring. 4WD ning afzalligi qoladimi?"))),
        card('Недостатки', h('ul', null,
          h('li', null, "4 ta motor — ko'proq massa, tok va narx."),
          h('li', null, "Joyida burilish 2WD ga qaraganda sekinroq va ko'proq energiya oladi."),
          h('li', null, "Ponani yerga zich bosish qiyinlashadi — og'irlik g'ildiraklarga ketadi.")))
      );
      return () => v.dispose();
    },
  });

  /* ===================== 5. Клин и плоский отвал ===================== */
  Lessons.add({
    section: 'robots', id: 'blade', title: 'Клин и плоский отвал', short: "Какая форма легче заходит под соперника?",
    intro: "Роботы одинаковы, отличается только передняя часть: у верхней модели — наклонный клин, у нижней — вертикальный плоский отвал. Клин может заходить под соперника и частично разгружать его передние колёса, уменьшая сцепление.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      const { viz, side, below } = layout(body, { hint: "Ikki yo'lak: pona va tekis pichoq" });
      const T = window.THREE;
      const mk = (blade, color) => buildРобот({ l: 10, h: 3.6, color, drive: '2wd', blade, sensor: 'hcsr04' });
      const lanes = [
        { a: mk('wedge', 0xf97316), o: mk('flat', 0x64748b), z: -9, kind: 'wedge' },
        { a: mk('flat', 0x3b82f6), o: mk('flat', 0x64748b), z: 9, kind: 'flat' },
      ];
      let ang = 20;
      const lanesState = lanes.map(() => ({ x: -18, ox: 6, lift: 0, ph: 'go', t: 0 }));
      const v = Viewer(viz, {
        view: [0.95, 1.05, 52], target: [4, 2, 0], grid: 80,
        onFrame(dt) {
          lanes.forEach((ln, i) => {
            const s = lanesState[i]; s.t += dt;
            const contact = s.ox - 10;
            if (s.ph === 'go') {
              s.x += 14 * dt; roll(ln.a, 14 * dt); roll(ln.o, 3 * dt);
              if (s.x >= contact) { s.x = contact; s.ph = 'push'; s.t = 0; }
            } else if (s.ph === 'push') {
              let vx;
              if (ln.kind === 'wedge') {
                const slide = Math.min(1, s.t / 0.5);
                const maxLift = 4 + (40 - ang) * 0.25;
                s.lift = slide * maxLift;
                vx = 8 * slide + 1;
                if (slide < 1) s.x += 6 * dt;
              } else { vx = 0.8 + Math.sin(s.t * 9) * 0.6; }
              s.x += vx * dt; s.ox += vx * dt; roll(ln.a, 12 * dt); roll(ln.o, -6 * dt);
              if (s.ox > 30 || s.t > 6) { s.ph = 'wait'; s.t = 0; }
            } else if (s.ph === 'wait' && s.t > 1) Object.assign(s, { x: -18, ox: 6, lift: 0, ph: 'go', t: 0 });
            ln.a.position.set(s.x, 0, ln.z);
            ln.o.position.set(s.ox, 0, ln.z);
            ln.o.rotation.set(0, Math.PI, ln.kind === 'wedge' ? 0 : 0);
            // ko'tarish: raqibning old tomoni (-x) ko'tariladi, orqa cheti atrofida aylanadi
            const pitch = Math.atan2(s.lift, 10);
            ln.o.rotation.z = -pitch;
            ln.o.position.x = s.ox + 5 - 5 * Math.cos(pitch);
            ln.o.position.y = 5 * Math.sin(pitch) * 0.98;
          });
        },
      });
      lanes.forEach(ln => { v.scene.add(ln.a, ln.o); });
      const la = label('Pona', { border: '#f97316' }); la.position.set(-24, 6, -9); v.scene.add(la);
      const lb = label('Плоский отвал', { border: '#3b82f6' }); lb.position.set(-25, 6, 9); v.scene.add(lb);
      const edge = new T.Mesh(new T.PlaneGeometry(1.2, 40), new T.MeshBasicMaterial({ color: 0xe5e7eb })); edge.rotation.x = -Math.PI / 2; edge.position.set(31, 0.02, 0); v.scene.add(edge);

      const dia = h('div', { class: 'viz short', style: 'height:200px;min-height:200px' });
      const cv = UI.canvas(dia);
      const sGrip = stat("Raqib tutishi"), sLift = stat("Ko'taruvchi kuch");
      function draw() {
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const gy = hh - 30, x0 = w * 0.2, len = w * 0.5, a = ang * Math.PI / 180;
        ctx.fillStyle = '#334155'; ctx.fillRect(0, gy, w, 2);
        ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + len, gy); ctx.lineTo(x0, gy - len * Math.tan(a)); ctx.closePath(); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
        const px = x0 + len * 0.55, py = gy - len * 0.45 * Math.tan(a);
        const F = 70;
        UI.arrow(ctx, px - F, py, px, py, '#f97316');
        ctx.fillStyle = '#fb923c'; ctx.font = '12px Segoe UI'; ctx.fillText('F (itarish)', px - F, py - 8);
        const nx = -Math.sin(a), ny = -Math.cos(a);
        const N = F * Math.sin(a) * 1.6 + 20;
        UI.arrow(ctx, px, py, px + nx * N * 0.3, py + ny * N, '#22c55e');
        ctx.fillStyle = '#4ade80'; ctx.fillText("ko'taruvchi qism", px + 8, py - N * 0.7);
        ctx.fillStyle = '#e2e8f0'; ctx.fillText(ang + '°', x0 + len - 44, gy - 6);
        const lift = Math.sin(a) * Math.cos(a) * 2;
        sLift.set(Math.round(lift * 100) + '% F');
        sGrip.set(Math.round(100 - lift * 55) + '%', lift > 0.5 ? '#4ade80' : '#facc15');
      }
      cv.onResize = draw;
      side.append(
        card('Pona burchagi', slider({ label: 'Угол', min: 10, max: 45, step: 1, value: ang, unit: '°', onInput: x => { ang = x; draw(); } }).el, dia, h('div', { class: 'stats', style: 'margin-top:8px' }, sLift.el, sGrip.el)),
        h('div', { class: 'note' }, "Kichik burchak — raqib ostiga osonroq kiradi, lekin qirrasi juda o'tkir va yerga zich tegishi требуется. Katta burchak — ko'proq ko'taradi, lekin qirraga osonroq to'qnashadi.")
      );
      below.append(
        card('Nega pona yutadi?', h('ul', null,
          h('li', null, "Толкающее усилие kuchining bir qismi raqibni yuqoriga ko'taradi — uning g'ildiraklariga tushadigan og'irlik kamayadi."),
          h('li', null, "Og'irlik kamaysa, tutish kuchi ham kamayadi: F = μ · N."),
          h('li', null, "Плоский отвал raqibni faqat gorizontal itaradi — ikki robot teng kuch bilan tiralib qoladi."))),
        card('Muhim detal: qirra', h('p', null, "Ponaning pastki qirrasi yerga qanchalik zich tegsa, shuncha yaxshi. 1 mm bo'shliq bo'lsa ham raqibning ponasi siznikidan pastga kirib oladi. Ko'p jamoalar qirrani po'lat plastinadan (masalan, eski arra tig'idan) yasaydi.")),
        card('Вопрос', h('div', { class: 'q' }, "Ikkala robotda ham pona bo'lsa nima bo'ladi? Kimning ponasi pastroq bo'lsa, o'sha yutadi — nega?"))
      );
      return () => { cv.dispose(); v.dispose(); };
    },
  });

  /* ===================== 6. Тяжёлое сумо (3 кг) ===================== */
  Lessons.add({
    section: 'robots', id: 'heavy', title: "Тяжёлое сумо (3 кг)", short: 'Тяжёлый класс: мощные моторы и аккумулятор',
    intro: "Стандартный тяжёлый класс сумо: до 20 × 20 см и до 3 кг. По сравнению с мини-сумо робот крупнее и значительно тяжелее. Сделайте корпус прозрачным, чтобы рассмотреть моторы, аккумулятор и драйвер.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      const { viz, side, below } = layout(body, { hint: "Sudrang — aylantirish · G'ildirakcha — masshtab" });
      const hv = buildРобот({ l: 20, h: 8, color: 0xeab308, drive: '4wd', blade: 'wedge', sensor: 'hcsr04', shell: true, internals: true });
      const mini = buildРобот({ l: 10, h: 3.6, color: 0xf97316, drive: '2wd', blade: 'wedge', sensor: 'hcsr04' });
      hv.position.set(-4, 0, 0); hv.rotation.y = -0.5; mini.position.set(16, 0, 6); mini.rotation.y = -0.5;
      const labels = [];
      const addL = (text, obj, dy, col) => { const l = label(text, { border: col, size: 1.2 }); l.userData.obj = obj; l.userData.dy = dy; v.scene.add(l); labels.push(l); };
      const tmp = new THREE.Vector3();
      const v = Viewer(viz, {
        view: [0.6, 1.0, 62], target: [2, 4, 0], grid: 100,
        onFrame(dt, t) {
          roll(hv, Math.sin(t) * dt * 4); roll(mini, Math.sin(t) * dt * 4);
          labels.forEach(l => { l.userData.obj.getWorldPosition(tmp); l.position.set(tmp.x, tmp.y + l.userData.dy, tmp.z); });
        },
      });
      v.scene.add(hv, mini);
      const P = hv.userData.parts;
      addL('LiPo 4S batareya', P.battery, 9, '#2563eb');
      addL('Драйвер моторов', P.driver, 6.5, '#15803d');
      addL('Motor (×4)', P.motors[0], 6, '#94a3b8');
      addL('Микроконтроллер', P.mcu, 5, '#0e7490');
      const ml = label('Mini-sumo (taqqoslash)', { border: '#f97316', size: 1.2 }); ml.position.set(16, 8, 6); v.scene.add(ml);
      let showLabels = true;
      side.append(
        card("Ko'rinish",
          check({ label: 'Shaffof korpus', value: true, onChange: on => { P.shell.material.opacity = on ? 0.18 : 0.95; P.shell.material.depthWrite = !on; } }).el,
          check({ label: 'Yorliqlar', value: true, onChange: on => { showLabels = on; labels.forEach(l => l.visible = on); } }).el,
          h('div', { class: 'btns' }, UI.btn('Umumiy', () => v.focus([2, 4, 0], 62, 0.6, 1.0)), UI.btn('Ichki qism', () => v.focus([-4, 3, 0], 30, 0.2, 0.55)))),
        card('Taqqoslash', h('div', { class: 'tbl-wrap' }, h('table', { class: 't' },
          h('tr', null, h('th', null, ''), h('th', null, 'Mini'), h('th', null, "Og'ir")),
          [['Масса', '500 g', '3 000 g'], ["Размер", '10 × 10 см', '20 × 20 см'], ['Ring', '77 см', '154 см'],
           ['Motor', 'N20, 6 V', '37 mm, 12–24 V'], ['Quvvat', '≈ 1–3 Vt', '≈ 30–100 Vt'], ['Аккумулятор', '2S 300 mAh', '3S–4S 1500+ mAh'], ['Tok', '1–2 A', '10–40 A']]
            .map(r => h('tr', null, r.map((c, i) => h(i ? 'td' : 'th', null, c))))))),
      );
      below.append(
        card('Nimalar o\'zgaradi?', h('ul', null,
          h('li', null, "Katta tok: qalin simlar, kuchli drayver (MOSFET), sug'urta (predoxranitel) требуется."),
          h('li', null, "Аккумулятор xavfsizligi: LiPo ni maxsus sumkada zaryadlash, kuchlanishni nazorat qilish."),
          h('li', null, "Mexanika: metall korpus, po'lat pona, mustahkam g'ildirak o'qlari."))),
        card('Magnitlar', h('p', null, "Ba'zi musobaqalarda (metall ringda) robot tagiga magnit o'rnatish ruxsat etiladi. Magnit robotni ringga tortadi: tutish kuchi massadan bir necha barobar ortiq bo'lishi mumkin. Qoidalarni tekshiring!")),
        card('Вопрос', h('div', { class: 'q' }, "Размер робота 2 marta oshdi, massa esa 6 marta. Bu моторыga qo'yiladigan talabni qanday o'zgartiradi?"))
      );
      return () => v.dispose();
    },
  });

  window.Роботs3D = { buildРобот, Viewer, roll, label };
})();

