/* js/robots3d.js */
/* 1-bo'lim: sumo-robot turlari (3D, Three.js). O'lchov birligi — santimetr. Robotning old tomoni +X ga qaragan.
   Sahna ko'rinishi: dumaloq aylanma stol (halqalar va shkala chiziqlari), yagona olovrang urg'u, ikkinchi robot — muzdek oq. */
(() => {
  const { h, slider, seg, check, card, bar, stat, layout, clamp, fmt } = UI;
  const hasThree = () => typeof window.THREE !== 'undefined';
  const noThree = (body) => { body.append(h('div', { class: 'warn' }, "3D kutubxona (Three.js) yuklanmadi. Internet aloqasini tekshirib, sahifani yangilang.")); return null; };

  /* Ranglar: bitta urg'u (olovrang), ikkinchi qator — muz/po'lat. Yon paneldagi ustunlar ham shu ranglarda. */
  const PAL = { accent: 0xF5400F, ice: 0xE8EEF7, steel: 0x8E9BB0, graphite: 0x2C323E };
  const CSS = { accent: '#FF6A3D', ice: '#E8EEF7', steel: '#9AA8BD', ok: '#3DDC97', bad: '#FF4D4D', text: '#F2F4F7', dim: 'rgba(242,244,247,.55)' };
  const FONT = 'Manrope, "Segoe UI", system-ui, sans-serif';
  /* Ranglar har doim sRGB deb o'qilsin. Aks holda sahna oynasidan OLDIN yaratilgan material sahifa yangi ochilganda
     oqarib ko'rinadi (three.js eski rejimi), boshqa darsdan o'tib kelinganda esa to'g'ri — ya'ni rang har xil chiqadi. */
  const srgb = () => { const T = window.THREE; if (T && T.ColorManagement) T.ColorManagement.legacyMode = false; };
  const easeOut = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
  const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  /* ---------- Aylanma stol ustki yuzasi: halqalar, radial chiziqlar, chetida shkala ---------- */
  function stageTexture(R) {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'), m = N / 2, k = m / R;
    const g = x.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, '#1D222E'); g.addColorStop(0.5, '#141821'); g.addColorStop(1, '#0C0F15');
    x.fillStyle = g; x.fillRect(0, 0, N, N);
    const step = R <= 20 ? 2.5 : 5;
    for (let r = step, i = 1; r < R - 1; r += step, i++) {
      x.strokeStyle = `rgba(255,255,255,${i % 2 ? 0.05 : 0.1})`; x.lineWidth = i % 2 ? 1 : 1.6;
      x.beginPath(); x.arc(m, m, r * k, 0, 7); x.stroke();
    }
    x.strokeStyle = 'rgba(255,255,255,0.055)'; x.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6; x.beginPath(); x.moveTo(m + Math.cos(a) * step * k, m + Math.sin(a) * step * k);
      x.lineTo(m + Math.cos(a) * m * 0.9, m + Math.sin(a) * m * 0.9); x.stroke();
    }
    for (let i = 0; i < 120; i++) {
      const a = i * Math.PI / 60, big = i % 10 === 0, midT = i % 5 === 0;
      x.strokeStyle = big ? 'rgba(255,255,255,0.6)' : midT ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.14)'; x.lineWidth = big ? 3 : 1.5;
      const r1 = m * (big ? 0.915 : midT ? 0.935 : 0.95), r2 = m * 0.968;
      x.beginPath(); x.moveTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1); x.lineTo(m + Math.cos(a) * r2, m + Math.sin(a) * r2); x.stroke();
    }
    x.fillStyle = 'rgba(255,255,255,0.22)'; x.beginPath(); x.arc(m, m, 3, 0, 7); x.fill();
    return c;
  }
  function blobTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
  }

  /* ---------- Sahna oynasi: studiya yorug'ligi + aylanma stol + kamera ---------- */
  /* grid — sahna diametri (sm); 0 bo'lsa stol chizilmaydi. turntable: stol (platter) o'zi sekin aylanadi. */
  function Viewer(el, { onFrame, view = [0.7, 1.05, 40], target = [0, 0, 0], grid = 80, turntable = false, sway = true, center = [0, 0] } = {}) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ antialias: !SumoPerf.low, alpha: true });
    renderer.setPixelRatio(SumoPerf.ratio());
    renderer.setClearColor(0x000000, 0);
    if (T.ColorManagement) T.ColorManagement.legacyMode = false;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = !SumoPerf.low;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    el.classList.add('v3-stage');
    el.prepend(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(35, 1, 0.1, 1200);

    /* muhit: metall va lak yuzalarda aks etadigan yumshoq yorug'lik panellari */
    const owned = [];
    {
      const env = new T.Scene();
      const add = (geo, m, x, y, z, rx, ry) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); env.add(o); owned.push(geo, m); };
      add(new T.BoxGeometry(60, 30, 60), new T.MeshBasicMaterial({ color: 0x0b0d12, side: T.BackSide }), 0, 0, 0);
      const pan = (w, hh, c, x, y, z, rx, ry) => add(new T.PlaneGeometry(w, hh), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }), x, y, z, rx, ry);
      pan(18, 18, new T.Color(1.35, 1.32, 1.28), 0, 14.6, 0, Math.PI / 2, 0);
      pan(14, 8, new T.Color(2.2, 1.6, 1.25), 28, 6, 8, 0, -Math.PI / 2);
      pan(12, 10, new T.Color(1.1, 1.35, 1.9), -28, 7, -10, 0, Math.PI / 2);
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.04).texture; pm.dispose();
    }
    const R = grid ? grid / 2 : 0, SR = Math.max(26, (R || 80) * 1.12);
    scene.add(new T.HemisphereLight(0xdfe7f5, 0x0d1017, 0.3));
    const sun = new T.DirectionalLight(0xfff1e2, 1.1);
    sun.position.set(center[0] + 36, 84, center[1] + 48); sun.target.position.set(center[0], 0, center[1]); scene.add(sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 320 });
    sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0005; sun.shadow.radius = 3;
    scene.add(sun);
    const rim = new T.DirectionalLight(0xbcd0f0, 0.55); rim.position.set(-52, 36, -48); scene.add(rim);

    /* aylanma stol */
    const platter = new T.Group(); platter.position.set(center[0], 0, center[1]); scene.add(platter);
    if (R) {
      const th = Math.max(0.5, R * 0.035), drop = turntable ? 0.3 : 0;
      const top = new T.CanvasTexture(stageTexture(R)); top.encoding = T.sRGBEncoding; top.anisotropy = 4;
      const sideM = new T.MeshStandardMaterial({ color: 0x0c0e13, metalness: 0.6, roughness: 0.42 });
      const disc = new T.Mesh(new T.CylinderGeometry(R, R * 1.012, th, 96), [sideM, new T.MeshStandardMaterial({ map: top, roughness: 0.78, metalness: 0.1, envMapIntensity: 0.25 }), sideM]);
      disc.position.y = -th / 2 - drop; disc.receiveShadow = true; platter.add(disc);
      const ring = new T.Mesh(new T.RingGeometry(R * 0.984, R, 128), new T.MeshBasicMaterial({ color: PAL.accent, toneMapped: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012 - drop; platter.add(ring);
      if (turntable) { /* markazdagi past supa: detal shu yerda turadi */
        const dais = new T.Mesh(new T.CylinderGeometry(R * 0.5, R * 0.52, drop, 72), new T.MeshStandardMaterial({ color: 0x171b24, metalness: 0.3, roughness: 0.6, envMapIntensity: 0.4 }));
        dais.position.y = -drop / 2; dais.receiveShadow = true; dais.castShadow = true; platter.add(dais);
        const mark = new T.Mesh(new T.RingGeometry(R * 0.455, R * 0.47, 96), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }));
        mark.rotation.x = -Math.PI / 2; mark.position.y = 0.01; platter.add(mark);
      }
      const blob = new T.Mesh(new T.PlaneGeometry(R * 3.3, R * 3.3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(blobTexture()), transparent: true, depthWrite: false, toneMapped: false }));
      blob.rotation.x = -Math.PI / 2; blob.position.set(center[0], -th - drop - 0.05, center[1]); scene.add(blob);
      const orbit = new T.Mesh(new T.RingGeometry(R * 1.2, R * 1.2 + Math.max(0.07, R * 0.004), 128), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, depthWrite: false }));
      orbit.rotation.x = -Math.PI / 2; orbit.position.set(center[0], -th - drop, center[1]); scene.add(orbit);
    } else {
      const ground = new T.Mesh(new T.PlaneGeometry(800, 800), new T.ShadowMaterial({ opacity: 0.4 }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
    }

    /* kamera: sahnaga silliq "uchib kirish", keyin sekin tebranish (sudralsa to'xtaydi) */
    const orb = { theta: view[0], phi: view[1], r: view[2], target: new T.Vector3(...target) };
    const goal = { theta: orb.theta, phi: orb.phi, r: orb.r, target: orb.target.clone() };
    let clock = 0, swayK = 0, idle = 0;
    function apply() {
      orb.phi = clamp(orb.phi, 0.12, 1.52);
      const { phi, target: t } = orb, theta = orb.theta + swayK * 0.085 * Math.sin(clock * 0.33);
      const r = orb.r * clamp(1.5 / (camera.aspect || 1.5), 1, 1.45); /* tor oynada sahna sig'ishi uchun */
      camera.position.set(t.x + r * Math.sin(phi) * Math.sin(theta), t.y + r * Math.cos(phi), t.z + r * Math.sin(phi) * Math.cos(theta));
      camera.lookAt(t);
    }
    const end = { theta: view[0], phi: view[1], r: view[2] };
    let intro = { k: 0, theta: view[0] - 0.75, phi: Math.max(0.3, view[1] - 0.38), r: view[2] * 1.75 };
    orb.theta = intro.theta; orb.phi = intro.phi; orb.r = intro.r;
    apply();
    let drag = null, tweening = false;
    const cv = renderer.domElement;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; tweening = false; intro = null; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      orb.theta -= (e.clientX - drag.x) * 0.008; orb.phi -= (e.clientY - drag.y) * 0.008;
      drag = { x: e.clientX, y: e.clientY };
    });
    const endDrag = () => { drag = null; idle = 0; };
    cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('wheel', e => { e.preventDefault(); tweening = false; intro = null; idle = 0; orb.r = clamp(orb.r * Math.exp(e.deltaY * 0.001), 4, 320); }, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, hh = el.clientHeight; if (!w || !hh) return;
      renderer.setSize(w, hh); camera.aspect = w / hh; camera.updateProjectionMatrix();
    });
    ro.observe(el);

    const gov = SumoPerf.governor(renderer, scene);
    const api = { scene, camera, renderer, platter, R, spin: true };
    /* sahna ekranda ko'rinmayotganda (pastdagi matn o'qilayotganda) chizilmaydi — kuchsiz videokartada sahifa aylantirish silliq qoladi */
    let visible = true; const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }); io.observe(el);
    const stop = UI.loop((dt, t) => {
      if (!visible) return;
      clock += dt;
      if (intro) {
        intro.k += dt / 1.25; const e = easeOut(intro.k);
        orb.theta = intro.theta + (end.theta - intro.theta) * e; orb.phi = intro.phi + (end.phi - intro.phi) * e; orb.r = intro.r + (end.r - intro.r) * e;
        if (intro.k >= 1) intro = null;
      } else if (tweening) {
        const k = 1 - Math.exp(-dt * 5);
        orb.theta += (goal.theta - orb.theta) * k; orb.phi += (goal.phi - orb.phi) * k; orb.r += (goal.r - orb.r) * k;
        orb.target.lerp(goal.target, k);
        if (Math.abs(goal.r - orb.r) < 0.01 && orb.target.distanceTo(goal.target) < 0.01) tweening = false;
      }
      if (drag) idle = 0; else idle += dt;
      const want = sway && !turntable && !intro && !tweening && idle > 2.5 ? 1 : 0;
      swayK += (want - swayK) * Math.min(1, dt * (want ? 0.5 : 6));
      if (turntable && api.spin && !drag) platter.rotation.y += dt * 0.42;
      apply();
      onFrame && onFrame(dt, t);
      renderer.render(scene, camera); gov();
    });

    return Object.assign(api, {
      /* PNG surat: shaffof sahna ostiga sayt foni chiziladi */
      snapshot() {
        renderer.render(scene, camera);
        const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const x = c.getContext('2d'), g = x.createRadialGradient(c.width / 2, c.height * 0.46, 0, c.width / 2, c.height * 0.46, Math.max(c.width, c.height) * 0.7);
        g.addColorStop(0, '#1C212E'); g.addColorStop(0.6, '#0D1017'); g.addColorStop(1, '#090B11');
        x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0);
        return c.toDataURL('image/png');
      },
      focus(tg, r, theta, phi) {
        if (intro && intro.k < 0.5) { /* kirish harakati hali boshida — uning tugash nuqtasini almashtiramiz */
          if (theta != null) end.theta = theta; if (phi != null) end.phi = phi; end.r = r;
          orb.target.set(...tg); goal.target.set(...tg); return;
        }
        intro = null;
        goal.target.set(...tg); goal.r = r; goal.theta = theta == null ? orb.theta : orb.theta + Math.atan2(Math.sin(theta - orb.theta), Math.cos(theta - orb.theta)); goal.phi = phi ?? orb.phi; tweening = true;
      },
      dispose() {
        io.disconnect();
        stop(); ro.disconnect(); el.classList.remove('v3-stage');
        scene.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
        });
        owned.forEach(o => o.dispose());
        if (scene.environment) scene.environment.dispose();
        renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
      },
    });
  }

  /* ---------- Materiallar va yordamchilar ---------- */
  function mat(color, o = {}) {
    const T = window.THREE; srgb();
    return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.1 }, o));
  }
  function mesh(geo, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
  }
  const box = (w, hh, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, hh, d), m, x, y, z);
  /* burchaklari yumaloq, qirralari faskali quti (w — X, hh — Y, d — Z bo'yicha) */
  function rbGeo(w, hh, d, r) {
    const T = THREE, b = Math.min(hh * 0.22, Math.min(w, d) * 0.06), ww = w - 2 * b, dd = d - 2 * b, x = -ww / 2, y = -dd / 2;
    r = Math.max(0.001, Math.min(r == null ? Math.min(w, d) * 0.1 : r, ww / 2, dd / 2));
    const s = new T.Shape();
    s.moveTo(x + r, y); s.lineTo(x + ww - r, y); s.quadraticCurveTo(x + ww, y, x + ww, y + r); s.lineTo(x + ww, y + dd - r);
    s.quadraticCurveTo(x + ww, y + dd, x + ww - r, y + dd); s.lineTo(x + r, y + dd); s.quadraticCurveTo(x, y + dd, x, y + dd - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new T.ExtrudeGeometry(s, { depth: hh - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5 });
    g.rotateX(-Math.PI / 2); g.translate(0, -(hh - 2 * b) / 2, 0);
    return g;
  }
  const rbox = (w, hh, d, m, x, y, z, r) => mesh(rbGeo(w, hh, d, r), m, x, y, z);

  /* Yorliq: yassi to'q plashka, chapda rangli kvadrat belgi, pastida ingichka ko'rsatkich chizig'i.
     Yorliq nuqtasi — chiziqning pastki uchi (obyektga "qadalgan"). */
  function label(text, { color = CSS.accent, border, size = 1.6, stem = true, anchor = 'c' } = {}) {
    const T = window.THREE, mark = border || color; srgb();
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    const fs = 40, pad = 20, mk = 15, H = fs + 30, stemH = stem === true ? 52 : stem ? Math.round(stem / size * H) : 0, font = `600 ${fs}px Manrope, "Segoe UI", system-ui, sans-serif`;
    const sp = new T.Sprite(new T.SpriteMaterial({ depthTest: false, transparent: true }));
    sp.center.set(0.5, 0); sp.renderOrder = 10;
    const draw = () => {
      ctx.font = font; const w = pad + mk + 14 + Math.ceil(ctx.measureText(text).width) + pad;
      c.width = w; c.height = H + stemH; ctx.font = font;
      const sx = anchor === 'l' ? 14 : anchor === 'r' ? w - 14 : w / 2; sp.center.set(sx / w, 0);
      ctx.fillStyle = 'rgba(13,16,23,0.95)'; UI.roundRect(ctx, 1, 1, w - 2, H - 2, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = mark; ctx.fillRect(pad, (H - mk) / 2, mk, mk);
      ctx.fillStyle = CSS.text; ctx.textBaseline = 'middle'; ctx.fillText(text, pad + mk + 14, H / 2 + 2);
      if (stem) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(sx - 1, H, 2, stemH - 9);
        ctx.fillStyle = mark; ctx.beginPath(); ctx.arc(sx, H + stemH - 7, 6, 0, 7); ctx.fill();
      }
      if (sp.material.map) sp.material.map.dispose();
      const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; sp.material.map = tex; sp.material.needsUpdate = true;
      sp.scale.set(size * w / H, size * (H + stemH) / H, 1); sp.userData.base = sp.scale.clone();
    };
    draw();
    /* shrift hali yuklanmagan bo'lsa — yuklangach qayta chizamiz */
    try {
      const shown = window.SumoI18n ? SumoI18n.tr(text) : text;
      if (document.fonts && !document.fonts.check(font, shown)) document.fonts.load(font, shown).then(() => { if (sp.material.map) draw(); }).catch(() => {});
    } catch (e) { /* e'tiborsiz */ }
    return sp;
  }

  /* Pol ustidagi chizma (yo'laklar, shkala, chegaralar): bitta tekstura — bitta chizish chaqiruvi.
     draw(ctx) santimetrlarda chizadi: (x, y) = sahnadagi (X, Z), markaz — (0, 0). */
  function decal(w, d, draw, y = 0.03) {
    srgb(); const T = THREE, k = Math.max(8, Math.min(24, Math.floor(2048 / Math.max(w, d))));
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(d * k);
    const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.scale(k, k); x.lineCap = 'butt';
    draw(x);
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1;
    return m;
  }
  /* yo'lak: chegaralari, har 5 sm da shkala, start/finish chiziqlari */
  function drawLane(x, x0, x1, z, wid, { start, finish, color = '#fff' } = {}) {
    x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 0.12;
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(x0, z + s * wid / 2); x.lineTo(x1, z + s * wid / 2); x.stroke(); }
    for (let p = Math.ceil(x0 / 5) * 5; p <= x1 + 0.01; p += 5) {
      const big = p % 10 === 0; x.strokeStyle = big ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.2)'; x.lineWidth = big ? 0.16 : 0.1;
      const t = big ? 1.4 : 0.8;
      for (const s of [-1, 1]) { x.beginPath(); x.moveTo(p, z + s * wid / 2); x.lineTo(p, z + s * (wid / 2 - t)); x.stroke(); }
    }
    x.lineWidth = 0.35;
    if (start != null) { x.strokeStyle = 'rgba(255,255,255,0.55)'; x.setLineDash([0.8, 0.6]); x.beginPath(); x.moveTo(start, z - wid / 2); x.lineTo(start, z + wid / 2); x.stroke(); x.setLineDash([]); }
    if (finish != null) { x.strokeStyle = color; x.beginPath(); x.moveTo(finish, z - wid / 2); x.lineTo(finish, z + wid / 2); x.stroke(); }
  }
  /* polda yotgan rangli tasma: scale.x orqali uzunligi o'zgaradi (iz, kuch ko'rsatkichi) */
  function strip(color, wid, opacity = 0.4, y = 0.05) {
    srgb(); const T = THREE, geo = new T.PlaneGeometry(1, wid); geo.translate(0.5, 0, 0);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.scale.x = 0.001; m.renderOrder = 2;
    return m;
  }
  /* polda yotgan o'q (kuch): uzunligi set(len) bilan beriladi, +X ga qaragan */
  function floorArrow(color, wid = 1.1) {
    const T = THREE, g = new T.Group(), shaft = strip(color, wid, 0.95, 0);
    const sh = new T.Shape(); sh.moveTo(0, -wid * 1.3); sh.lineTo(wid * 2.2, 0); sh.lineTo(0, wid * 1.3); sh.closePath();
    const head = new T.Mesh(new T.ShapeGeometry(sh), shaft.material); head.rotation.x = -Math.PI / 2; head.renderOrder = 2;
    g.add(shaft, head); g.position.y = 0.06;
    g.userData.set = (len) => { const l = Math.max(0.01, len - wid * 2.2); shaft.scale.x = l; head.position.x = l; g.visible = len > 0.3; };
    return g;
  }

  /* ---------- Robot konstruktori: karbon shassi, po'lat detallar, rangli qopqoq ---------- */
  function buildРобот(o = {}) {
    const T = window.THREE; srgb();
    const L = o.l || 10, W = o.w || L, H = o.h || L * 0.36;
    const color = o.color ?? PAL.accent;
    const g = new T.Group();
    const ud = { wheels: [], treads: [], spin: null, wheelR: 0, L, W, H, parts: {} };
    const bodyM = mat(color, { roughness: 0.55, metalness: 0.0, envMapIntensity: 0.4 });
    const carbonM = mat(0x12151c, { roughness: 0.7, metalness: 0.2, envMapIntensity: 0.5 });
    const darkM = mat(0x0d1015, { roughness: 0.85 });
    const tireM = mat(0x0b0d11, { roughness: 0.93 });
    const steelM = mat(0xcbd3de, { metalness: 0.9, roughness: 0.25 });
    const shellM = new T.MeshStandardMaterial({ color, transparent: true, opacity: 0.18, roughness: 0.12, metalness: 0.1, depthWrite: false });

    const drive = o.drive || '2wd';
    const ww = W * (drive === 'tracks' ? 0.2 : 0.16);
    const wr = H * 0.42; ud.wheelR = wr;
    let frontL = 0;
    if (o.blade === 'wedge') frontL = L * 0.3;
    else if (o.blade === 'flat') frontL = 0.5;
    const chL = L - frontL;
    const chX = -L / 2 + chL / 2;
    const innerW = W - 2 * ww - W * 0.03;

    // taglik plita va korpus
    g.add(rbox(chL, H * 0.1, innerW, carbonM, chX, H * 0.18, 0, innerW * 0.05));
    if (o.shell) {
      const sh = box(chL, H * 0.8, W, shellM, chX, H * 0.55, 0); sh.castShadow = false; g.add(sh); ud.parts.shell = sh;
      const edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(chL, H * 0.8, W)), new T.LineBasicMaterial({ color, transparent: true, opacity: 0.75 }));
      edges.position.copy(sh.position); g.add(edges); ud.parts.shellEdges = edges;
    } else {
      g.add(rbox(chL * 0.97, H * 0.4, innerW * 0.98, carbonM, chX, H * 0.42, 0, innerW * 0.07));
      g.add(rbox(chL * 0.9, H * 0.27, innerW * 0.94, bodyM, chX - chL * 0.02, H * 0.74, 0, innerW * 0.12));
      g.add(rbox(chL, H * 0.12, W, bodyM, chX, H * 0.92, 0, W * 0.09));
      const ty = H * 0.98;
      // ustki panel, shamollatish tirqishlari, vintlar, holat chirog'i
      g.add(box(chL * 0.4, H * 0.014, W * 0.46, carbonM, chX + chL * 0.04, ty + H * 0.004, 0));
      for (let i = 0; i < 3; i++) g.add(box(chL * 0.028, H * 0.014, W * 0.34, darkM, -L / 2 + chL * (0.08 + i * 0.055), ty + H * 0.004, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const sc = mesh(new T.CylinderGeometry(W * 0.022, W * 0.022, H * 0.03, 10), steelM, chX + sx * chL * 0.42, ty + H * 0.008, sz * W * 0.41); g.add(sc);
      }
      const led = new T.Mesh(new T.BoxGeometry(chL * 0.035, H * 0.02, W * 0.035), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
      led.position.set(chX + chL * 0.33, ty + H * 0.012, -W * 0.3); g.add(led);
    }

    // g'ildiraklar yoki gusenitsa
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
      const padM = mat(0x1d222b, { roughness: 0.88 });
      for (const sz of [-1, 1]) {
        for (const x of [-a, a]) {
          const sp = mesh(new T.CylinderGeometry(rr * 0.85, rr * 0.85, ww * 0.8, 18), steelM, chX + x, rr, sz * sideZ);
          sp.rotation.x = Math.PI / 2; g.add(sp);
          const cap = mesh(new T.CylinderGeometry(rr * 0.3, rr * 0.3, ww * 0.9, 12), bodyM, chX + x, rr, sz * sideZ);
          cap.rotation.x = Math.PI / 2; g.add(cap);
        }
        for (let k = 1; k <= 2; k++) {
          const x = -a + (2 * a) * k / 3;
          const rw = mesh(new T.CylinderGeometry(rr * 0.7, rr * 0.7, ww * 0.7, 14), carbonM, chX + x, rr, sz * sideZ);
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
        const tire = mesh(new T.CylinderGeometry(wr, wr, ww, 30), tireM); tire.rotation.x = Math.PI / 2;
        const rimM = mesh(new T.CylinderGeometry(wr * 0.62, wr * 0.62, ww * 1.03, 24), steelM); rimM.rotation.x = Math.PI / 2;
        const hub = mesh(new T.CylinderGeometry(wr * 0.2, wr * 0.2, ww * 1.1, 14), bodyM); hub.rotation.x = Math.PI / 2;
        wg.add(tire, rimM, hub);
        for (let k = 0; k < 3; k++) { const sp = box(wr * 1.16, wr * 0.14, ww * 1.06, darkM); sp.rotation.z = k * Math.PI / 3; wg.add(sp); }
        g.add(wg); ud.wheels.push(wg);
      }
    }

    // old qismi
    const fx = -L / 2 + chL;
    if (o.blade === 'wedge') {
      const shp = new T.Shape(); shp.moveTo(0, 0); shp.lineTo(frontL, 0); shp.lineTo(0, H * 0.88); shp.closePath();
      const geo = new T.ExtrudeGeometry(shp, { depth: W, bevelEnabled: false });
      const wedge = mesh(geo, steelM, fx, 0.04, -W / 2); g.add(wedge); ud.parts.blade = wedge;
      g.add(box(L * 0.03, H * 0.86, W * 0.98, carbonM, fx - L * 0.012, H * 0.47, 0));
    } else if (o.blade === 'flat') {
      const plate = box(0.4, H * 0.9, W, steelM, L / 2 - 0.25, H * 0.47, 0); plate.rotation.z = 0.1; g.add(plate); ud.parts.blade = plate;
    }

    // sensor
    const topY = o.shell ? H * 0.95 : H * 0.99;
    if (o.sensor === 'hcsr04') {
      const sg = new T.Group(); sg.position.set(fx - 0.4, topY + 1.05, 0);
      sg.add(box(0.15, 2.0, 4.5, mat(0x12161d, { roughness: 0.5, metalness: 0.2 })));
      for (const sz of [-1, 1]) {
        const eye = mesh(new T.CylinderGeometry(0.8, 0.8, 1.2, 22), steelM, 0.65, 0, sz * 1.3); eye.rotation.z = Math.PI / 2; sg.add(eye);
        const mesh2 = mesh(new T.CylinderGeometry(0.62, 0.62, 0.05, 22), darkM, 1.27, 0, sz * 1.3); mesh2.rotation.z = Math.PI / 2; sg.add(mesh2);
      }
      g.add(sg); ud.parts.sensor = sg;
    } else if (o.sensor === 'tof') {
      const s = Math.min(1, L * 0.12);
      const sg = new T.Group(); sg.position.set(fx - 0.06, topY + s * 0.5, 0);
      sg.add(box(0.08, s, s * 1.3, mat(0x1a1f29, { roughness: 0.5 })));
      sg.add(box(0.05, s * 0.3, s * 0.45, steelM, 0.06, 0, 0));
      g.add(sg); ud.parts.sensor = sg;
    }

    // og'ir robotning ichki qismlari
    if (o.internals) {
      const motorM = mat(0xaab4c2, { metalness: 0.85, roughness: 0.3 });
      const xs = drive === '4wd' ? [-L / 2 + chL * 0.22, -L / 2 + chL * 0.78] : [-L / 2 + chL * 0.32];
      ud.parts.motors = [];
      for (const x of xs) for (const sz of [-1, 1]) {
        const mtr = mesh(new T.CylinderGeometry(H * 0.2, H * 0.2, W * 0.28, 20), motorM, x, wr, sz * (W / 2 - ww - W * 0.15));
        mtr.rotation.x = Math.PI / 2; g.add(mtr); ud.parts.motors.push(mtr);
        const cap = mesh(new T.CylinderGeometry(H * 0.205, H * 0.205, W * 0.05, 20), darkM, x, wr, sz * (W / 2 - ww - W * 0.28)); cap.rotation.x = Math.PI / 2; g.add(cap);
      }
      const bat = rbox(chL * 0.32, H * 0.28, W * 0.32, mat(PAL.ice, { roughness: 0.42 }), chX, H * 0.38, 0, W * 0.02);
      g.add(bat); ud.parts.battery = bat;
      g.add(box(chL * 0.07, H * 0.285, W * 0.325, mat(PAL.accent, { roughness: 0.4 }), chX - chL * 0.08, H * 0.38, 0));
      const drv = box(chL * 0.22, H * 0.05, W * 0.22, mat(0x2a2f3a, { roughness: 0.5 }), chX + chL * 0.3, H * 0.3, 0); g.add(drv); ud.parts.driver = drv;
      for (let i = 0; i < 5; i++) g.add(box(chL * 0.2, H * 0.12, W * 0.012, steelM, chX + chL * 0.3, H * 0.39, -W * 0.09 + i * W * 0.045));
      const mcu = box(chL * 0.16, H * 0.04, W * 0.1, mat(0x1d2430, { roughness: 0.5 }), chX - chL * 0.3, H * 0.3, 0); g.add(mcu); ud.parts.mcu = mcu;
      g.add(box(chL * 0.06, H * 0.03, W * 0.05, mat(PAL.ice, { roughness: 0.3 }), chX - chL * 0.3, H * 0.335, 0));
    }

    g.traverse(m => { if (m.isMesh && m.material !== shellM) m.castShadow = true; });
    g.userData = ud;
    return g;
  }

  function updateTreads(ud, dist) {
    for (const t of ud.treads) {
      const s = t.s0 + dist;
      const [x, y] = t.pt(s), [x2, y2] = t.pt(s + 0.05);
      t.m.position.x = t.cx + x; t.m.position.y = y + (y < 0.01 ? t.off : (y > ud.wheelR * 1.99 ? -t.off : 0));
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

  /* O'lcham chegarasi: to'liq quti emas, faqat burchak "qavslari" (kvadrat yoki kub) */
  function footprint(size, height, color = PAL.ice) {
    const T = window.THREE; srgb();
    const src = new T.EdgesGeometry(height ? new T.BoxGeometry(size, height, size) : new T.PlaneGeometry(size, size)), p = src.attributes.position.array, out = [];
    for (let i = 0; i < p.length; i += 6) {
      const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], f = 0.24;
      out.push(...a, ...a.map((v, j) => v + (b[j] - v) * f), ...b, ...b.map((v, j) => v + (a[j] - v) * f));
    }
    src.dispose();
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    const e = new T.LineSegments(geo, new T.LineBasicMaterial({ color, transparent: true, opacity: 0.85 }));
    if (!height) e.rotation.x = -Math.PI / 2;
    e.position.y = height ? height / 2 + 0.04 : 0.06;
    return e;
  }
  /* yassi halqa (burchak ko'rsatkichi): set(k) — 0..1 qismi chiziladi */
  function sweepRing(r1, r2, color, opacity = 0.9) {
    srgb(); const T = THREE, N = 96, geo = new T.RingGeometry(r1, r2, N, 1);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.renderOrder = 2;
    m.userData.set = (k) => geo.setDrawRange(0, Math.round(clamp(k, 0, 1) * N) * 6);
    return m;
  }

  /* ===================== 1. Mini / Mikro / Nano ===================== */
  Lessons.add({
    section: 'robots', id: 'sizes', title: 'Мини-, микро- и нано-сумо', short: "Один робот — три размера (10 / 5 / 2,5 см)",
    intro: "Одна и та же базовая конструкция представлена в трёх размерных классах. Сравните ограничения каждого класса: какие детали помещаются внутри, а какие нет. Вращайте модели мышью и приближайте их колёсиком.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      const { viz, side, below } = layout(body, { hint: "Sudrang — aylantirish · G'ildirakcha — masshtab" });
      const classes = [
        { key: 'mini', name: 'Мини-сумо', L: 10, H: 3.6, sensor: 'hcsr04', color: PAL.accent, x: -10, box: [10, 0], mass: '500 g', size: '10 × 10 см, balandlik cheklanmagan', ring: '77 см' },
        { key: 'micro', name: 'Mikro-sumo', L: 5, H: 2.2, sensor: 'tof', color: PAL.ice, x: 4, box: [5, 5], mass: '100 g', size: '5 × 5 × 5 см', ring: '38,5 см' },
        { key: 'nano', name: 'Nano-sumo', L: 2.5, H: 1.3, sensor: 'tof', color: PAL.steel, x: 11.5, box: [2.5, 2.5], mass: '25 g', size: '2,5 × 2,5 × 2,5 см', ring: '19,25 см' },
      ];
      const pivots = [];
      let showBox = true;
      const boxes = [];
      const hex = (c) => '#' + c.toString(16).padStart(6, '0');
      const v = Viewer(viz, {
        view: [0.55, 1.02, 42], target: [1, 2, 0], grid: 60,
        onFrame(dt, t) {
          /* har bir robot o'z maydonchasida sekin buriladi: chap va o'ng g'ildirak qarama-qarshi aylanadi */
          pivots.forEach((p, i) => {
            const w = 0.34 * (0.55 + 0.45 * Math.sin(t * 0.45 + i * 2.1));
            p.rotation.y += w * dt;
            roll(p.userData.robot, -w * dt * classes[i].L * 0.42, w * dt * classes[i].L * 0.42);
          });
        },
      });
      /* polda: har bir sinf uchun dumaloq maydoncha va robot enini ko'rsatuvchi o'lcham chizig'i */
      v.scene.add(decal(60, 30, (x) => {
        classes.forEach(c => {
          const r = c.L * 0.8, z = r + 1.5;
          x.strokeStyle = 'rgba(255,255,255,0.32)'; x.lineWidth = 0.1; x.beginPath(); x.arc(c.x, 0, r, 0, 7); x.stroke();
          x.strokeStyle = 'rgba(255,255,255,0.16)'; x.setLineDash([0.4, 0.4]); x.beginPath(); x.arc(c.x, 0, r * 0.62, 0, 7); x.stroke(); x.setLineDash([]);
          x.strokeStyle = hex(c.color); x.lineWidth = 0.24; x.beginPath(); x.moveTo(c.x - c.L / 2, z); x.lineTo(c.x + c.L / 2, z); x.stroke();
          for (const s of [-1, 1]) { x.beginPath(); x.moveTo(c.x + s * c.L / 2, z - 0.7); x.lineTo(c.x + s * c.L / 2, z + 0.7); x.stroke(); }
        });
      }));
      classes.forEach((c, i) => {
        const r = buildРобот({ l: c.L, h: c.H, color: c.color, blade: 'wedge', sensor: c.sensor });
        const p = new THREE.Group(); p.position.x = c.x; p.rotation.y = -Math.PI / 2 + i * 0.6; p.userData.robot = r; p.add(r); v.scene.add(p); pivots.push(p);
        const lb = label(c.name + ' · ' + c.mass, { color: hex(c.color), size: 1.3 });
        lb.position.set(c.x, Math.max(c.H * 1.6, c.box[1]) + 0.5, 0); v.scene.add(lb);
        const fp = footprint(c.box[0], c.box[1]); p.add(fp); boxes.push(fp);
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
      srgb(); Parts3D.init();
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
      let pop = 1, baseY = 0;
      const v = Viewer(viz, {
        view: [0.8, 0.9, 20], target: [0, 1.6, 0], grid: 30, turntable: true,
        onFrame(dt) { if (cur && pop < 1) { pop = Math.min(1, pop + dt / 0.45); const e = easeOut(pop); cur.scale.setScalar(2.2 * (0.8 + 0.2 * e)); cur.position.y = baseY + (1 - e) * 1.4; } },
      });
      const sDps = bar('Урон в секунду', CSS.accent), sSelf = bar('Отдача по себе', CSS.bad), sHp = bar('Прочность детали', CSS.ok), sMass = bar('Масса', CSS.steel);
      const desc = h('p', null, ''), tip = h('p', { style: 'color:var(--muted)' }, '');
      const show = (i) => {
        idx = i; const w = W[i], p = Parts3D.byId(w[0]); if (cur) { v.platter.remove(cur); Garage.freeTree(cur); } /* oldingi qurol modeli xotiradan bo'shatiladi */
        /* detal stol markaziga qo'yiladi va yuqoridan "tushib" joylashadi */
        cur = p.build(); cur.scale.setScalar(2.2);
        const bb = new THREE.Box3().setFromObject(cur), cc = bb.getCenter(new THREE.Vector3());
        baseY = -bb.min.y; cur.position.set(-cc.x, baseY, -cc.z); pop = 0; v.platter.add(cur);
        { const sz = bb.getSize(new THREE.Vector3()); v.focus([0, sz.y * 0.45, 0], clamp(sz.length() * 1.75, 16, 80)); }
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
      viz.classList.add('v3-stage');
      const N = 1120, cv = document.createElement('canvas'); cv.width = cv.height = N; cv.style.cssText = 'width:100%;max-width:560px;display:block;margin:auto'; viz.append(cv);
      const info = {
        all: ['Вся арена', 'Радиус 140 см, высокая стена по краю. Роботы стартуют у противоположных сторон.'],
        pillar: ['Колонны (5 штук)', 'Четыре колонны по углам и одна в центре. Отскок от колонны наносит до 6 урона. Колонна закрывает обзор датчикам: за ней можно спрятаться.'],
        ramp: ['Рампы (4 штуки)', 'Если въехать на рампу быстрее 12 см/с, робот подлетает на 0,7 с, а при приземлении теряет сцепление. Рампа срабатывает раз в 1,4 с. С «Разгоном для рампы» прыжок на 80% сильнее.'],
        vent: ['Огненные форсунки (2 штуки)', 'Каждые 5 секунд 2,2 с горит огонь: в зоне робот получает 8 урона/с и загорается (4 урона/с ещё 1,2 с). Перед выбросом кольцо мигает красным. Защищает «Огнеупорный экран».'],
      };
      let key = 'all', tick = 0;
      const draw = () => {
        const x = cv.getContext('2d'), c = N / 2, k = (c - 46) / 140, RW = 140 * k;
        const circle = (px, py, r) => { x.beginPath(); x.arc(px, py, r, 0, 7); };
        x.clearRect(0, 0, N, N); x.setLineDash([]); x.globalAlpha = 1; x.lineCap = 'butt';
        /* pol: markazi yorug'roq, masofa halqalari (har 20 sm) va radial chiziqlar */
        const g = x.createRadialGradient(c, c, 0, c, c, RW); g.addColorStop(0, '#242A39'); g.addColorStop(1, '#131722');
        x.fillStyle = g; circle(c, c, RW); x.fill();
        for (let r = 20; r < 140; r += 20) { x.strokeStyle = `rgba(255,255,255,${r % 40 ? 0.05 : 0.1})`; x.lineWidth = 1.5; circle(c, c, r * k); x.stroke(); }
        x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 1.5;
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.beginPath(); x.moveTo(c + Math.cos(a) * 20 * k, c + Math.sin(a) * 20 * k); x.lineTo(c + Math.cos(a) * RW, c + Math.sin(a) * RW); x.stroke(); }
        /* devor: po'lat halqa, ichida urg'u chizig'i, tashqarisida shkala */
        x.strokeStyle = '#9AA8BD'; x.lineWidth = 8; circle(c, c, RW + 5); x.stroke();
        x.strokeStyle = '#FF5A3C'; x.lineWidth = 2.5; circle(c, c, RW - 5); x.stroke();
        for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, big = i % 6 === 0; x.strokeStyle = big ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)'; x.lineWidth = big ? 3 : 1.5; x.beginPath(); x.moveTo(c + Math.cos(a) * (RW + 16), c + Math.sin(a) * (RW + 16)); x.lineTo(c + Math.cos(a) * (RW + (big ? 32 : 24)), c + Math.sin(a) * (RW + (big ? 32 : 24))); x.stroke(); }
        const hi = n => key === 'all' || key === n, A = n => hi(n) ? 1 : 0.18;
        /* ustunlar */
        const P = [[-53, -53], [53, -53], [-53, 53], [53, 53], [0, 0]], PR = [7, 7, 7, 7, 9];
        x.globalAlpha = A('pillar'); P.forEach((p, i) => { const px = c + p[0] * k, py = c + p[1] * k, r = PR[i] * k; x.fillStyle = '#0D1017'; x.strokeStyle = '#E8EEF7'; x.lineWidth = 3.5; circle(px, py, r); x.fill(); x.stroke(); x.strokeStyle = 'rgba(232,238,247,0.35)'; x.lineWidth = 2; circle(px, py, r * 0.55); x.stroke(); x.fillStyle = '#E8EEF7'; circle(px, py, 3); x.fill(); });
        /* rampalar: ko'tarilish yo'nalishini uchta burchak belgisi ko'rsatadi */
        x.globalAlpha = A('ramp'); x.lineJoin = 'round';
        for (const [rx, ry, dx, dy] of [[-95, 0, 1, 0], [95, 0, -1, 0], [0, -98, 0, 1], [0, 98, 0, -1]]) {
          x.save(); x.translate(c + rx * k, c + ry * k); x.rotate(Math.atan2(dy, dx));
          x.fillStyle = 'rgba(255,90,60,0.16)'; x.strokeStyle = 'rgba(255,106,61,0.75)'; x.lineWidth = 2.5; UI.roundRect(x, -12.5 * k, -11 * k, 25 * k, 22 * k, 8); x.fill(); x.stroke();
          x.strokeStyle = '#FF6A3D'; x.lineWidth = 5; x.lineCap = 'round';
          for (const j of [-1, 0, 1]) { x.beginPath(); x.moveTo((j * 6.5 - 2.4) * k, -6 * k); x.lineTo((j * 6.5 + 2.4) * k, 0); x.lineTo((j * 6.5 - 2.4) * k, 6 * k); x.stroke(); }
          x.restore();
        }
        x.lineCap = 'butt';
        /* olov forsunkalari: yonayotganda — alanga, otilishdan oldin halqa miltillaydi */
        const ph = tick % 5, on = ph < 2.2, warn = !on && ph > 4.1 && Math.round(tick * 4) % 2 === 0;
        x.globalAlpha = A('vent');
        for (const vx of [-63, 63]) {
          const px = c + vx * k, r = 11 * k;
          if (on) { const fg = x.createRadialGradient(px, c, 0, px, c, r * 1.3); fg.addColorStop(0, '#FFE9CF'); fg.addColorStop(0.45, '#FF8A4A'); fg.addColorStop(1, 'rgba(255,77,77,0)'); x.fillStyle = fg; circle(px, c, r * 1.3); x.fill(); }
          else { x.fillStyle = '#0D1017'; circle(px, c, r); x.fill(); x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 2; for (const o of [-0.4, 0, 0.4]) { x.beginPath(); x.moveTo(px - r * 0.55, c + o * r); x.lineTo(px + r * 0.55, c + o * r); x.stroke(); } }
          x.strokeStyle = on || warn ? '#FF4D4D' : 'rgba(255,77,77,0.5)'; x.lineWidth = on ? 5 : 3.5; x.setLineDash(on ? [] : [9, 7]); circle(px, c, r); x.stroke(); x.setLineDash([]);
        }
        /* start joylari: robot belgisi (yo'nalish chizig'i bilan) */
        x.globalAlpha = 1;
        for (const [sx, col, dir] of [[-34, '#E8EEF7', 1], [34, '#FF6A3D', -1]]) for (const sy of [-14, 14]) {
          const px = c + sx * k, py = c + sy * k; x.fillStyle = col; UI.roundRect(x, px - 9, py - 9, 18, 18, 4); x.fill();
          x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.moveTo(px + dir * 12, py); x.lineTo(px + dir * 22, py); x.stroke();
        }
      };
      const iv = setInterval(() => { if (!cv.isConnected) { clearInterval(iv); return; } tick = (tick + 0.25) % 5; draw(); }, 250); draw();
      const ttl = h('h4', null, info.all[0]), txt = h('p', null, info.all[1]);
      side.append(card('Что на карте', seg({ options: [['all', 'Всё'], ['pillar', 'Колонны'], ['ramp', 'Рампы'], ['vent', 'Огонь']], value: 'all', onChange: v => { key = v; ttl.textContent = info[v][0]; txt.textContent = info[v][1]; draw(); } }).el, ttl, txt,
        h('p', { style: 'color:var(--muted);font-size:12px' }, 'Белые метки — старт первой команды, оранжевые — второй.')));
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
      /* Sahna: tanlangan strategiyaning jonli namoyishi — jang arenasida (ustunlar, rampalar, olov) yuqoridan ko'rinish.
         Olovrang robot tanlangan strategiya bilan, oq raqib to'g'ridan hujum bilan harakat qiladi; jang tugagach, yangisi boshlanadi */
      const cv = UI.canvas(viz), P = UI.viz.P, trn = (x) => (window.SumoI18n && SumoI18n.tr ? SumoI18n.tr(x) : x);
      const MAP = { obst: [{ x: -53, y: -53, r: 7 }, { x: 53, y: -53, r: 7 }, { x: -53, y: 53, r: 7 }, { x: 53, y: 53, r: 7 }, { x: 0, y: 0, r: 9 }],
        ramps: [{ x: -95, y: 0, dx: 1, dy: 0, len: 25, wid: 22 }, { x: 95, y: 0, dx: -1, dy: 0, len: 25, wid: 22 }, { x: 0, y: -98, dx: 0, dy: 1, len: 25, wid: 22 }, { x: 0, y: 98, dx: 0, dy: -1, len: 25, wid: 22 }],
        vents: [{ x: -63, y: 0, r: 11 }, { x: 63, y: 0, r: 11 }] };
      const tpl = (key, n) => { const t = Garage.TEMPLATES.find(x => x.key === key); return JSON.parse(JSON.stringify(t ? t.make() : Garage.BOTS[n % Garage.BOTS.length])); };
      let pick = S[0][0], run = null, seed = 11, live = true, timer = 0;
      function drawMap(ctx, v) {
        const X = (x) => v.cx + x * v.sc, Y = (y) => v.cy + y * v.sc;
        for (const o of MAP.vents) { ctx.fillStyle = UI.viz.rgba(P.accent, 0.16); ctx.strokeStyle = UI.viz.rgba(P.accent, 0.7); ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(X(o.x), Y(o.y), o.r * v.sc, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); }
        for (const o of MAP.ramps) { ctx.save(); ctx.translate(X(o.x), Y(o.y)); ctx.rotate(Math.atan2(o.dy, o.dx)); const L = o.len * v.sc, W = o.wid * v.sc; ctx.fillStyle = UI.viz.rgba(P.steel, 0.16); ctx.strokeStyle = UI.viz.rgba(P.steel, 0.75); ctx.lineWidth = 1.2; ctx.fillRect(-L / 2, -W / 2, L, W); ctx.strokeRect(-L / 2, -W / 2, L, W);
          ctx.beginPath(); for (const k of [-0.18, 0.12]) { ctx.moveTo(L * k - 4, -W * 0.22); ctx.lineTo(L * k + 4, 0); ctx.lineTo(L * k - 4, W * 0.22); } ctx.stroke(); ctx.restore(); }
        for (const o of MAP.obst) { ctx.fillStyle = P.panel2; ctx.strokeStyle = P.ice; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(o.x), Y(o.y), o.r * v.sc, 0, 7); ctx.fill(); ctx.stroke(); }
      }
      function start() {
        if (run) run.stop();
        const w = Sim.world({ seed: seed++, limit: 40, battle: true, arcade: true, R: 140, trails: true }); Object.assign(w, JSON.parse(JSON.stringify(MAP))); w.spread = true;
        const sa = tpl('flipperbot', 0); sa.brain = { strategy: pick, attack: 60 };
        const A = Garage.simConfig(sa, { name: trn(S.find(q => q[0] === pick)[1]), color: P.accent }), B = Garage.simConfig(tpl('bulldozer', 1), { name: trn('Соперник'), color: P.ice });
        w.robots = [A, B]; Sim.place(w, A, B, 'face'); for (const rb of w.robots) { rb.x *= 3; rb.y *= 2; }
        run = Sim.runner(cv, w, { speed: 1.5, opt: { cone: true, labels: true, trail: true, lineSensors: false }, extra: { after: drawMap }, onEnd() { clearTimeout(timer); timer = setTimeout(() => { if (live) start(); }, 1800); } });
      }
      start();
      side.append(card('Стратегия', seg({ options: S.map(s => [s[0], s[1]]), value: S[0][0], onChange: v => { const s = S.find(q => q[0] === v); t1.textContent = s[1]; p1.textContent = s[2]; pick = v; start(); } }).el, t1, p1));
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
      return () => { live = false; clearTimeout(timer); if (run) run.stop(); cv.dispose(); };
    },
  });
  Lessons.add({
    section: 'robots', id: 'tracks', title: 'Гусеничный сумо-робот', short: "Больше сцепления, но медленнее поворот",
    intro: "Вместо колёс используются гусеницы. Площадь контакта с поверхностью больше, поэтому сцепление может быть выше. Однако для разворота на месте гусеницам приходится проскальзывать в стороны, что требует дополнительного усилия и времени.",
    mount(body) {
      if (!hasThree()) return noThree(body);
      const { viz, side, below } = layout(body, { hint: "Sudrang — aylantirish · G'ildirakcha — masshtab" });
      let mode = 'turn';
      const tr = buildРобот({ l: 10, h: 3.8, color: PAL.accent, drive: 'tracks', blade: 'wedge', sensor: 'hcsr04' });
      const wh = buildРобот({ l: 10, h: 3.6, color: PAL.ice, drive: '2wd', blade: 'wedge', sensor: 'hcsr04' });
      const turnRate = { tr: 2 * Math.PI / 2.1, wh: 2 * Math.PI / 0.9 };
      const speed = { tr: 70, wh: 95 };
      const SLOW = 0.35, SPAN = 30, TAU = 2 * Math.PI;
      let clockT = 0, hold = 0, back = 0, angTr = 0, angWh = 0, pT = 0, pW = 0;
      const sTr = stat('Gusenitsa: 1 aylanish'), sWh = stat("G'ildirak: 1 aylanish");
      const lt = label('Gusenitsa', { color: CSS.accent }), lw = label("G'ildirak (2WD)", { color: CSS.ice });
      /* burilish rejimi: har bir robot ostida 360° shkala va bosib o'tilgan burchakni ko'rsatuvchi halqa */
      const dialTr = sweepRing(8.2, 8.9, PAL.accent), dialWh = sweepRing(8.2, 8.9, PAL.ice);
      dialTr.position.x = -11; dialWh.position.x = 11;
      const dials = decal(60, 30, (x) => {
        for (const cx of [-11, 11]) {
          x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 0.7; x.beginPath(); x.arc(cx, 0, 8.55, 0, 7); x.stroke();
          for (let i = 0; i < 36; i++) {
            const a = i * Math.PI / 18, big = i % 9 === 0, r1 = 9.5, r2 = big ? 11.2 : i % 3 === 0 ? 10.4 : 10;
            x.strokeStyle = big ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.24)'; x.lineWidth = big ? 0.2 : 0.11;
            x.beginPath(); x.moveTo(cx + Math.cos(a) * r1, Math.sin(a) * r1); x.lineTo(cx + Math.cos(a) * r2, Math.sin(a) * r2); x.stroke();
          }
        }
      });
      /* to'g'ri yurish rejimi: ikki yo'lak, start va finish chiziqlari, robot ortidagi iz */
      const lanesD = decal(60, 40, (x) => {
        drawLane(x, -24, 24, -9, 13, { start: -SPAN / 2, finish: SPAN / 2, color: CSS.accent });
        drawLane(x, -24, 24, 9, 13, { start: -SPAN / 2, finish: SPAN / 2, color: CSS.ice });
      });
      const trailTr = strip(PAL.accent, 5.6, 0.3), trailWh = strip(PAL.ice, 5.6, 0.22);
      trailTr.position.set(-SPAN / 2, 0.05, -9); trailWh.position.set(-SPAN / 2, 0.05, 9);
      const v = Viewer(viz, {
        view: [0.5, 0.84, 50], target: [0, 1.5, 0], grid: 80,
        onFrame(dt) {
          clockT += dt;
          const t = Math.max(0, clockT - 0.7);
          if (mode === 'turn') {
            /* ikkala robot 360° burilishni bir vaqtda boshlaydi; tez tugatgani ikkinchisini kutadi */
            const aT = Math.min(TAU, turnRate.tr * SLOW * t), aW = Math.min(TAU, turnRate.wh * SLOW * t);
            const dTr = aT - angTr, dWh = aW - angWh; angTr = aT; angWh = aW;
            tr.position.set(-11, 0, 0); wh.position.set(11, 0, 0);
            tr.rotation.y = angTr; wh.rotation.y = angWh;
            roll(tr, -dTr * 4.5, dTr * 4.5); roll(wh, -dWh * 4, dWh * 4);
            dialTr.userData.set(aT / TAU); dialWh.userData.set(aW / TAU);
            if (aT >= TAU && aW >= TAU) { hold += dt; if (hold > 1.2) { hold = 0; clockT = 0; angTr = angWh = 0; } }
            lt.position.set(-11, 6.4, 0); lw.position.set(11, 6.2, 0);
          } else {
            /* poyga: startdan finishgacha; ikkalasi yetib borgach — orqaga qaytadi */
            let nT, nW;
            if (back > 0) { back += dt / 1.1; const k = 1 - smooth(back); nT = SPAN * k; nW = SPAN * k; if (back >= 1) { back = 0; clockT = 0; nT = nW = 0; } }
            else {
              const run = (sp) => Math.min(SPAN, sp * SLOW * Math.max(0, t - 0.2 * (1 - Math.exp(-t / 0.2))));
              nT = run(speed.tr); nW = run(speed.wh);
              if (nT >= SPAN && nW >= SPAN) { hold += dt; if (hold > 1.1) { hold = 0; back = 0.001; } }
            }
            roll(tr, nT - pT); roll(wh, nW - pW); pT = nT; pW = nW;
            tr.position.set(-SPAN / 2 + pT, 0, -9); wh.position.set(-SPAN / 2 + pW, 0, 9);
            tr.rotation.y = 0; wh.rotation.y = 0;
            trailTr.scale.x = Math.max(0.001, pT - 4); trailWh.scale.x = Math.max(0.001, pW - 4);
            lt.position.set(tr.position.x, 6.4, -9); lw.position.set(wh.position.x, 6.2, 9);
          }
        },
      });
      v.scene.add(tr, wh, lt, lw, dials, dialTr, dialWh, lanesD, trailTr, trailWh);
      const setMode = (m) => {
        mode = m; clockT = 0; hold = 0; back = 0; angTr = angWh = 0; pT = pW = 0;
        const turn = m === 'turn';
        dials.visible = dialTr.visible = dialWh.visible = turn; lanesD.visible = trailTr.visible = trailWh.visible = !turn;
        if (turn) v.focus([0, 1.5, 0], 50, 0.5, 0.84); else v.focus([0, 1, 0], 64, 0.25, 0.85);
      };
      dials.visible = dialTr.visible = dialWh.visible = true; lanesD.visible = trailTr.visible = trailWh.visible = false;
      sTr.set(fmt(2.1, 1) + ' s', CSS.accent); sWh.set(fmt(0.9, 1) + ' s', CSS.ice);

      const bars = [
        ['Tutish (grip)', 0.9, 0.65], ["Толкающее усилие kuchi (bir xil motor)", 0.85, 0.7], ['Joyida burilish tezligi', 0.4, 0.95],
        ["To'g'ri yurish tezligi", 0.7, 0.9], ["Notekis yuzada barqarorlik", 0.9, 0.55], ['Yasash soddaligi', 0.35, 0.9],
      ];
      const barCard = card('Solishtirish', h('div', { class: 'v3-legend' }, h('span', null, h('i', { style: 'background:' + CSS.accent }), 'Gusenitsa'), h('span', null, h('i', { style: 'background:' + CSS.ice }), "G'ildirak (2WD)")));
      bars.forEach(([n, a, b]) => {
        const b1 = bar(n, CSS.accent); b1.set(a, Math.round(a * 10) + '/10');
        const b2 = bar('', CSS.ice); b2.set(b, Math.round(b * 10) + '/10'); b2.el.style.marginTop = '-4px';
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
      const r2 = buildРобот({ l: 10, h: 3.6, color: PAL.accent, drive: '2wd', blade: 'wedge', sensor: 'hcsr04' });
      const r4 = buildРобот({ l: 10, h: 3.6, color: PAL.ice, drive: '4wd', blade: 'wedge', sensor: 'hcsr04' });
      r4.rotation.y = Math.PI;
      let F2 = 0, F4 = 0, pos = 0, hold = 0, back = 0, backFrom = 0;
      const l2 = label('2WD', { color: CSS.accent }), l4 = label('4WD', { color: CSS.ice });
      /* har bir robot yonida polda itarish kuchi o'qi: uzunligi kuchga mutanosib */
      const a2 = floorArrow(PAL.accent), a4 = floorArrow(PAL.ice); a4.rotation.y = Math.PI;
      const v = Viewer(viz, {
        view: [0.3, 0.92, 70], target: [0, 1, 0], grid: 80,
        onFrame(dt) {
          if (hold > 0) { hold -= dt; if (hold <= 0) { back = 0.001; backFrom = pos; } }
          else if (back > 0) {
            /* markazga silliq qaytish */
            back += dt / 0.9; const np = backFrom * (1 - smooth(back)), d = np - pos; pos = np;
            roll(r2, d); roll(r4, -d);
            if (back >= 1) { back = 0; pos = 0; }
          } else {
            const net = (F4 - F2) / Math.max(F2, F4, 1);
            const vel = net * 18;
            pos -= vel * dt;
            if (Math.abs(pos) > 22) hold = 1.2;
            roll(r2, (40 - Math.max(0, vel)) * dt * 0.2);
            roll(r4, (40 + Math.min(0, vel)) * dt * 0.2);
          }
          r2.position.x = pos - 5.05; r4.position.x = pos + 5.05;
          l2.position.set(r2.position.x - 1, 6.3, 0); l4.position.set(r4.position.x + 1, 6.3, 0);
          const mx = Math.max(F2, F4, 1);
          a2.position.set(r2.position.x - 5, 0.06, 8.2); a2.userData.set(F2 / mx * 15);
          a4.position.set(r4.position.x + 5, 0.06, -8.2); a4.userData.set(F4 / mx * 15);
        },
      });
      v.scene.add(r2, r4, l2, l4, a2, a4);
      /* itarish yo'lagi: shkala, markaz belgisi, chetlarida "tashqari" hududi */
      v.scene.add(decal(68, 26, (x) => {
        drawLane(x, -32, 32, 0, 14, {});
        x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 0.14; x.setLineDash([0.7, 0.5]); x.beginPath(); x.moveTo(0, -7); x.lineTo(0, 7); x.stroke(); x.setLineDash([]);
        for (const s of [-1, 1]) {
          x.save(); x.beginPath(); x.rect(s > 0 ? 23 : -32, -7, 9, 14); x.clip();
          x.strokeStyle = 'rgba(255,90,60,0.5)'; x.lineWidth = 0.35;
          for (let i = -40; i < 40; i += 1.6) { x.beginPath(); x.moveTo(i, -7); x.lineTo(i + 14, 7); x.stroke(); }
          x.restore();
          x.fillStyle = '#F2F4F7'; x.fillRect(s * 23 - 0.3, -7, 0.6, 14);
        }
      }));

      const b2 = bar('2WD itarish kuchi', CSS.accent), b4 = bar('4WD itarish kuchi', CSS.ice);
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
        { a: mk('wedge', PAL.accent), o: mk('flat', PAL.graphite), z: -9, kind: 'wedge' },
        { a: mk('flat', PAL.ice), o: mk('flat', PAL.graphite), z: 9, kind: 'flat' },
      ];
      let ang = 20;
      const X0 = -18, O0 = 6;
      const lanesState = lanes.map(() => ({ x: X0, ox: O0, lift: 0, ph: 'go', t: 0 }));
      /* raqib qancha surilgani — yo'lakda rangli iz bo'lib qoladi */
      const trails = lanes.map((ln, i) => { const s = strip(i ? PAL.ice : PAL.accent, 6.4, i ? 0.22 : 0.3); s.position.set(O0, 0.05, ln.z); return s; });
      const la = label('Pona', { color: CSS.accent }), lb = label('Плоский отвал', { color: CSS.ice });
      const v = Viewer(viz, {
        view: [0.6, 0.95, 74], target: [6, 1, 0], grid: 88, center: [6, 0],
        onFrame(dt) {
          lanes.forEach((ln, i) => {
            const s = lanesState[i]; s.t += dt;
            const contact = s.ox - 10;
            if (s.ph === 'go') {
              const sp = 14 * smooth(0.12 + s.t / 0.6);
              s.x += sp * dt; roll(ln.a, sp * dt);
              if (s.x >= contact) { s.x = contact; s.ph = 'push'; s.t = 0; }
            } else if (s.ph === 'push') {
              let vx;
              if (ln.kind === 'wedge') {
                const slide = Math.min(1, s.t / 0.5);
                /* ko'tarish yon paneldagi hisob bilan bir xil qonun bo'yicha: sin(2a) — 45° da eng katta (avval sahna va raqamlar bir-biriga zid edi) */
                const maxLift = 3 + 8.5 * Math.sin(2 * ang * Math.PI / 180);
                s.lift = slide * maxLift;
                vx = 8 * slide + 1;
                if (slide < 1) s.x += 6 * dt;
              } else { vx = 0.8 + Math.sin(s.t * 9) * 0.6; }
              s.x += vx * dt; s.ox += vx * dt; roll(ln.a, 12 * dt); roll(ln.o, -6 * dt);
              if (s.ox > 30 || s.t > 6) { s.ph = 'wait'; s.t = 0; }
            } else if (s.ph === 'wait' && s.t > 1) { s.ph = 'back'; s.t = 0; s.fx = s.x; s.fo = s.ox; s.fl = s.lift; }
            else if (s.ph === 'back') {
              /* boshlang'ich holatga silliq qaytish */
              const k = smooth(s.t / 0.9), nx = s.fx + (X0 - s.fx) * k;
              roll(ln.a, nx - s.x); s.x = nx; s.ox = s.fo + (O0 - s.fo) * k; s.lift = s.fl * (1 - k);
              if (s.t >= 0.9) Object.assign(s, { x: X0, ox: O0, lift: 0, ph: 'go', t: 0 });
            }
            ln.a.position.set(s.x, 0, ln.z);
            ln.o.position.set(s.ox, 0, ln.z);
            ln.o.rotation.set(0, Math.PI, 0);
            // ko'tarish: raqibning old tomoni (-x) ko'tariladi, orqa cheti atrofida aylanadi
            const pitch = Math.atan2(s.lift, 10);
            ln.o.rotation.z = -pitch;
            ln.o.position.x = s.ox + 5 - 5 * Math.cos(pitch);
            ln.o.position.y = 5 * Math.sin(pitch) * 0.98;
            trails[i].scale.x = Math.max(0.001, s.ox - O0);
            (i ? lb : la).position.set(s.x - 1, 6.3, ln.z);
          });
        },
      });
      lanes.forEach(ln => { v.scene.add(ln.a, ln.o); });
      v.scene.add(la, lb, ...trails);
      /* ikki yo'lak: shkala, ring cheti (oq chiziq, x = 31) va undan tashqaridagi hudud */
      const lanesD = decal(70, 36, (x) => {
        x.translate(-6, 0);
        for (const z of [-9, 9]) {
          drawLane(x, -27, 39, z, 13, { finish: 31, color: '#F2F4F7' });
          x.save(); x.beginPath(); x.rect(31.2, z - 6.5, 7.8, 13); x.clip();
          x.strokeStyle = 'rgba(255,90,60,0.5)'; x.lineWidth = 0.35;
          for (let j = 20; j < 46; j += 1.6) { x.beginPath(); x.moveTo(j, z - 6.5); x.lineTo(j + 13, z + 6.5); x.stroke(); }
          x.restore();
        }
      });
      lanesD.position.x = 6; v.scene.add(lanesD);

      const dia = h('div', { class: 'viz short', style: 'height:200px;min-height:200px' });
      const cv = UI.canvas(dia);
      const sGrip = stat("Raqib tutishi"), sLift = stat("Ko'taruvchi kuch");
      function draw() {
        const { ctx, w, h: hh } = cv; ctx.clearRect(0, 0, w, hh);
        const gy = hh - 30, x0 = w * 0.2, len = w * 0.5, a = ang * Math.PI / 180;
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, gy, w, 1.5);
        /* pona kesimi */
        ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + len, gy); ctx.lineTo(x0, gy - len * Math.tan(a)); ctx.closePath();
        ctx.fillStyle = 'rgba(154,168,189,0.3)'; ctx.fill(); ctx.strokeStyle = CSS.steel; ctx.lineWidth = 1.5; ctx.stroke();
        /* burchak yoyi */
        ctx.strokeStyle = CSS.dim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x0 + len, gy, 34, Math.PI, Math.PI + a); ctx.stroke();
        const px = x0 + len * 0.55, py = gy - len * 0.45 * Math.tan(a);
        const F = 70;
        ctx.font = `600 12px ${FONT}`;
        UI.arrow(ctx, px - F, py, px, py, CSS.accent);
        ctx.fillStyle = CSS.accent; ctx.fillText('F (itarish)', px - F, py - 8);
        const nx = -Math.sin(a), ny = -Math.cos(a);
        const N = F * Math.sin(a) * 1.6 + 20;
        UI.arrow(ctx, px, py, px + nx * N * 0.3, py + ny * N, CSS.ice);
        ctx.fillStyle = CSS.ice; ctx.fillText("ko'taruvchi qism", px + 8, py - N * 0.7);
        ctx.fillStyle = CSS.text; ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillText(ang + '°', x0 + len - 74, gy - 7);
        const lift = Math.sin(a) * Math.cos(a) * 2;
        sLift.set(Math.round(lift * 100) + '% F');
        sGrip.set(Math.round(100 - lift * 55) + '%', lift > 0.5 ? CSS.ok : CSS.accent);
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
      const hv = buildРобот({ l: 20, h: 8, color: PAL.accent, drive: '4wd', blade: 'wedge', sensor: 'hcsr04', shell: true, internals: true });
      const mini = buildРобот({ l: 10, h: 3.6, color: PAL.ice, drive: '2wd', blade: 'wedge', sensor: 'hcsr04' });
      hv.position.set(-4, 0, 0); hv.rotation.y = -0.5; mini.position.set(17, 0, 7); mini.rotation.y = -0.5;
      /* maydon o'lchamlari: 20 × 20 va 10 × 10 sm burchak belgilari */
      hv.add(footprint(20, 0)); mini.add(footprint(10, 0));
      const labels = [];
      /* yorliq chizig'i detalning o'zigacha tushadi (korpus shaffof bo'lganda ichki qism ko'rinadi) */
      const addL = (text, obj, len, col, anchor) => { const l = label(text, { color: col, size: 1.9, stem: len, anchor }); l.userData.obj = obj; v.scene.add(l); labels.push(l); };
      const tmp = new THREE.Vector3();
      let shellOp = 0.18, shellGoal = 0.18;
      const v = Viewer(viz, {
        view: [0.6, 1.0, 62], target: [2, 4, 0], grid: 100, center: [3, 2],
        onFrame(dt, t) {
          roll(hv, Math.sin(t) * dt * 4); roll(mini, Math.sin(t) * dt * 4);
          /* kamera yaqinlashsa yorliqlar (chizig'i bilan birga) kichrayadi — kadrdan chiqib ketmaydi */
          labels.forEach(l => { l.userData.obj.getWorldPosition(tmp); l.position.set(tmp.x, tmp.y + 0.3, tmp.z); l.scale.copy(l.userData.base).multiplyScalar(clamp(v.camera.position.distanceTo(tmp) / 68, 0.42, 1)); });
          if (Math.abs(shellGoal - shellOp) > 0.002) { shellOp += (shellGoal - shellOp) * Math.min(1, dt * 5); P.shell.material.opacity = shellOp; P.shell.material.depthWrite = shellOp > 0.9; }
        },
      });
      v.scene.add(hv, mini);
      const P = hv.userData.parts;
      /* yorliqlar ustma-ust tushmasligi uchun: balandligi har xil, chap/o'ng tomonga navbat bilan */
      addL('LiPo 4S batareya', P.battery, 13.4, CSS.accent);
      addL('Драйвер моторов', P.driver, 8.6, CSS.ice, 'l');
      addL('Motor (×4)', P.motors[0], 7.9, CSS.steel, 'r');
      addL('Микроконтроллер', P.mcu, 6.4, CSS.ice, 'r');
      const ml = label('Mini-sumo (taqqoslash)', { color: CSS.ice, size: 1.6 }); ml.position.set(17, 6.0, 7); v.scene.add(ml);
      let showLabels = true;
      side.append(
        card("Ko'rinish",
          check({ label: 'Shaffof korpus', value: true, onChange: on => { shellGoal = on ? 0.18 : 0.95; } }).el,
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

