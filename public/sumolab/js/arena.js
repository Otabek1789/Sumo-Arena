/* js/arena.js */
/* 4-bo'lim: 3D arena — yasalgan robotlar jangi. Fizika: Sim (2D), tasvir: Three.js (sm birlikda).
   Sahna — qorong'i zal o'rtasidagi yoritilgan doira-podium. Burchaklar: Sharq (olovrang) va G'arb (oq).
   Ma'lumotlar (qoidalar, o'lchamlar, hisob-kitob) o'zgarmagan; ko'rinish, kamera va panel butunlay o'ziga xos. */
(() => {
  const { h, seg } = UI;
  const RING_Y = 2.5, R = 38.5;
  const EAST = '#FF6A3D', WEST = '#E8EEF7', EAST2 = '#FFA37A', WEST2 = '#9AA8BD';
  const tr = (s) => (window.SumoI18n && SumoI18n.tr ? SumoI18n.tr(s) : s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function noiseCanvas(size, base, amp, seed) {
    const c = Parts3D.util.canvas(size, size), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, size, size);
    let s = seed || 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < size * size / 22; i++) { const v = rnd(); x.fillStyle = `rgba(${v > 0.5 ? 255 : 0},${v > 0.5 ? 255 : 0},${v > 0.5 ? 255 : 0},${(rnd() * amp / 1000).toFixed(3)})`; x.fillRect(rnd() * size, rnd() * size, 1.5, 1.5); }
    return { c, x, rnd };
  }
  /* Yoy bo'ylab yozuv: harflarning tepasi markazga qaragan (polda turgan tomoshabin o'qiydi) */
  function arcText(x, text, cx, cy, radius, mid, px, font) {
    x.save(); x.font = `${font} ${px}px Unbounded, Manrope, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const chars = [...text], ws = chars.map(ch => x.measureText(ch).width + px * 0.06), total = ws.reduce((a, b) => a + b, 0);
    let th = mid + total / radius / 2;
    chars.forEach((ch, i) => { th -= ws[i] / radius / 2; x.save(); x.translate(cx + Math.cos(th) * radius, cy + Math.sin(th) * radius); x.rotate(th - Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); th -= ws[i] / radius / 2; });
    x.restore();
  }

  /* ---------- Zal: podium, pol, yoritgichlar, uzoqdagi chiroqlar ---------- */
  function buildVenue(scene) {
    const T = THREE, U = Parts3D.util;
    const dohyo = new T.Group(), env = new T.Group(), floorG = new T.Group();

    /* doira ustki yuzasi: qora mat, oq chegara chizig'i, ikkita start chizig'i */
    const S = 2048, { c, x } = noiseCanvas(S, '#0b0c0f', 26, 11), k = S / (2 * R), m0 = S / 2;
    x.lineWidth = 1.2; for (let r = 3.85; r < R - 3; r += 3.85) { x.strokeStyle = 'rgba(255,255,255,0.028)'; x.beginPath(); x.arc(m0, m0, r * k, 0, 7); x.stroke(); }
    x.strokeStyle = '#F4F5F7'; x.lineWidth = 2.5 * k; x.beginPath(); x.arc(m0, m0, (R - 1.25) * k, 0, 7); x.stroke();
    x.fillStyle = '#E8703A'; for (const sx of [-1, 1]) x.fillRect(m0 + (sx < 0 ? -6 : 5) * k, m0 - 5 * k, 1 * k, 10 * k);
    x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 2; x.beginPath(); x.arc(m0, m0, 1.4 * k, 0, 7); x.stroke();
    const topTex = U.tex(c); topTex.anisotropy = 8;
    const top = new T.Mesh(new T.CircleGeometry(R, 128), new T.MeshStandardMaterial({ map: topTex, roughness: 0.78, metalness: 0.02, envMapIntensity: 0.22 }));
    top.rotation.x = -Math.PI / 2; top.position.y = RING_Y + 0.001; top.receiveShadow = true; dohyo.add(top);
    const side = new T.Mesh(new T.CylinderGeometry(R, R, RING_Y, 128, 1, true), new T.MeshStandardMaterial({ color: 0x101216, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.4 }));
    side.position.y = RING_Y / 2; side.castShadow = true; dohyo.add(side);
    const foot = new T.Mesh(new T.CylinderGeometry(R + 0.5, R + 0.9, 0.5, 128, 1, true), new T.MeshStandardMaterial({ color: 0x2a2e37, roughness: 0.35, metalness: 0.8 }));
    foot.position.y = 0.25; dohyo.add(foot);
    /* podium ostidagi nur (polga tushgan halqa) */
    const GS = 512, gc = U.canvas(GS, GS), gx = gc.getContext('2d'), GR = R + 13;
    const gg = gx.createRadialGradient(GS / 2, GS / 2, (R + 0.6) / GR * GS / 2, GS / 2, GS / 2, GS / 2);
    gg.addColorStop(0, 'rgba(255,255,255,0.75)'); gg.addColorStop(0.25, 'rgba(255,255,255,0.2)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = gg; gx.beginPath(); gx.arc(GS / 2, GS / 2, GS / 2, 0, 7); gx.arc(GS / 2, GS / 2, (R + 0.6) / GR * GS / 2, 0, 7, true); gx.fill();
    const glowMat = new T.MeshBasicMaterial({ map: U.tex(gc), color: 0xFF6A3D, transparent: true, opacity: 0.42, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    const glow = new T.Mesh(new T.CircleGeometry(GR, 96), glowMat); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; dohyo.add(glow);

    /* pol: masofa halqalari, belgilar va burchak yoylari (ishtirokchi nomlari bilan) */
    const FS = 2048, FR = 132, fk = FS / (2 * FR), fc = U.canvas(FS, FS), fx = fc.getContext('2d'), ftex = U.tex(fc); ftex.anisotropy = 8;
    function drawFloor(na, nb) {
      const c0 = FS / 2; fx.fillStyle = '#08090d'; fx.fillRect(0, 0, FS, FS);
      const g = fx.createRadialGradient(c0, c0, R * fk, c0, c0, FR * fk); g.addColorStop(0, '#181c26'); g.addColorStop(0.5, '#0e1117'); g.addColorStop(1, '#08090d');
      fx.fillStyle = g; fx.beginPath(); fx.arc(c0, c0, FR * fk, 0, 7); fx.fill();
      for (let r = 50; r <= 120; r += 10) { fx.lineWidth = 1.6; fx.strokeStyle = `rgba(255,255,255,${r % 20 ? 0.05 : 0.1})`; fx.beginPath(); fx.arc(c0, c0, r * fk, 0, 7); fx.stroke(); }
      for (let i = 0; i < 120; i++) {
        const a = i * Math.PI / 60, big = i % 5 === 0, r0 = (R + 3.2) * fk, r1 = (R + (big ? 6.6 : 4.8)) * fk;
        fx.strokeStyle = `rgba(255,255,255,${big ? 0.34 : 0.15})`; fx.lineWidth = big ? 2.6 : 1.5; fx.beginPath(); fx.moveTo(c0 + Math.cos(a) * r0, c0 + Math.sin(a) * r0); fx.lineTo(c0 + Math.cos(a) * r1, c0 + Math.sin(a) * r1); fx.stroke();
      }
      fx.fillStyle = 'rgba(255,255,255,0.24)';
      for (const r of [80, 100, 120]) for (let q = 0; q < 4; q++) arcText(fx, String(r), c0, c0, (r + 2.4) * fk, Math.PI / 4 + q * Math.PI / 2, 2.4 * fk, '500');
      /* burchak yoylari */
      const band = (mid, col, name) => {
        const rb = (R + 17) * fk, half = 0.6, w = 7.2 * fk;
        fx.lineCap = 'butt'; fx.strokeStyle = 'rgba(8,9,13,0.9)'; fx.lineWidth = w; fx.beginPath(); fx.arc(c0, c0, rb, mid - half, mid + half); fx.stroke();
        fx.strokeStyle = col; fx.lineWidth = 0.55 * fk;
        for (const rr of [rb - w / 2, rb + w / 2]) { fx.globalAlpha = rr < rb ? 0.95 : 0.4; fx.beginPath(); fx.arc(c0, c0, rr, mid - half, mid + half); fx.stroke(); }
        fx.globalAlpha = 1; fx.fillStyle = col;
        let px = 3.5 * fk; const txt = tr(name).toUpperCase(); fx.font = `700 ${px}px Unbounded, Manrope, sans-serif`;
        const wd = fx.measureText(txt).width * 1.08; if (wd > rb * 1.05) px *= rb * 1.05 / wd;
        arcText(fx, txt, c0, c0, rb, mid, px, '700');
      };
      band(Math.PI, EAST, na); band(0, WEST, nb);
      ftex.needsUpdate = true;
    }
    drawFloor('', '');
    const inner = new T.Mesh(new T.CircleGeometry(FR, 96), new T.MeshStandardMaterial({ map: ftex, roughness: 0.9, envMapIntensity: 0.12 }));
    inner.rotation.x = -Math.PI / 2; inner.receiveShadow = true; floorG.add(inner);
    const outer = new T.Mesh(new T.RingGeometry(FR, 3200, 96, 1), new T.MeshStandardMaterial({ color: 0x08090d, roughness: 0.95, envMapIntensity: 0.1 }));
    outer.rotation.x = -Math.PI / 2; outer.receiveShadow = true; floorG.add(outer);

    /* tepada osilgan yoritgich halqasi va nur dastalari */
    const dark = new T.MeshStandardMaterial({ color: 0x15171c, metalness: 0.7, roughness: 0.45 });
    const truss = new T.Mesh(new T.TorusGeometry(66, 1.1, 8, 72), dark); truss.rotation.x = Math.PI / 2; truss.position.y = 126; env.add(truss);
    const bc = U.canvas(8, 256), bx = bc.getContext('2d'), bg = bx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, 'rgba(255,255,255,1)'); bg.addColorStop(0.35, 'rgba(255,255,255,0.3)'); bg.addColorStop(0.72, 'rgba(255,255,255,0)'); bg.addColorStop(1, 'rgba(255,255,255,0)'); bx.fillStyle = bg; bx.fillRect(0, 0, 8, 256);
    const beamTex = U.tex(bc), down = new T.Vector3(0, -1, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 6, p = new T.Vector3(Math.cos(a) * 66, 122, Math.sin(a) * 66), dir = new T.Vector3(0, RING_Y, 0).sub(p).normalize();
      const head = new T.Mesh(new T.CylinderGeometry(3, 4.4, 7, 16), dark); head.position.copy(p); head.quaternion.setFromUnitVectors(down, dir); env.add(head);
      const lens = new T.Mesh(new T.CircleGeometry(4, 20), new T.MeshBasicMaterial({ color: 0xfff1dc, toneMapped: false, fog: false })); lens.position.copy(p).addScaledVector(dir, 3.6); lens.lookAt(0, RING_Y, 0); env.add(lens);
      if (i % 2 === 0 && !SumoPerf.low) {
        const len = p.length() - 6, geo = new T.CylinderGeometry(4, 26, len, 28, 1, true); geo.translate(0, -len / 2, 0);
        const beam = new T.Mesh(geo, new T.MeshBasicMaterial({ map: beamTex, color: 0xf2f5ff, transparent: true, opacity: 0.06, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        beam.position.copy(p); beam.quaternion.setFromUnitVectors(down, dir); beam.renderOrder = 5; env.add(beam);
      }
    }
    /* tomoshabinlar zinasi va undagi mayda chiroqlar */
    const stands = new T.Mesh(new T.CylinderGeometry(600, 300, 130, 72, 1, true), new T.MeshBasicMaterial({ color: 0x0a0c11, side: T.BackSide, fog: false }));
    stands.position.y = 65; env.add(stands);
    const N = 460, pos = new Float32Array(N * 3), col = new Float32Array(N * 3); let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      const a = rnd() * Math.PI * 2, u = rnd(), rr = 312 + u * 270; pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = 6 + u * 118; pos[i * 3 + 2] = Math.sin(a) * rr;
      const hot = rnd() < 0.14, b = 0.25 + rnd() * 0.6; col[i * 3] = b; col[i * 3 + 1] = hot ? b * 0.45 : b * 0.95; col[i * 3 + 2] = hot ? b * 0.25 : b;
    }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('color', new T.BufferAttribute(col, 3));
    const crowd = new T.Points(pg, new T.PointsMaterial({ size: 3.2, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, fog: false })); env.add(crowd);

    scene.add(floorG, dohyo, env);
    scene.background = new T.Color(0x06070B); scene.fog = new T.Fog(0x06070B, 240, 760);
    let flashT = 0; const base = new T.Color(0xFF6A3D), flashC = new T.Color(0xffffff);
    return {
      dohyo, env, drawFloor,
      scale(kc) { env.scale.setScalar(kc); scene.fog.near = 240 * kc; scene.fog.far = 760 * kc; },
      flash(color) { flashC.set(color); flashT = 1; },
      tick(dt) { if (flashT > 0) flashT = Math.max(0, flashT - dt * 1.1); glowMat.color.copy(base).lerp(flashC, flashT); glowMat.opacity = 0.42 + flashT * 0.55; },
    };
  }

  /* ---------- Effektlar: uchqunlar, zarba to'lqini, konfetti, g'ildirak izlari ---------- */
  function sparks(scene, color = 0xffd9b0, size = 0.55) {
    const T = THREE, N = 400, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pts = new T.Points(geo, new T.PointsMaterial({ color, size, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    pts.frustumCulled = false; scene.add(pts); let ptr = 0;
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
    return {
      emit(p, n, power) { for (let k = 0; k < n; k++) { const i = ptr++ % N; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2, v = (30 + Math.random() * 90) * power; vel[i * 3] = Math.cos(a) * Math.cos(e) * v; vel[i * 3 + 1] = Math.sin(e) * v + 20; vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * v; life[i] = 0.3 + Math.random() * 0.5; } },
      update(dt) { for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt; vel[i * 3 + 1] -= 300 * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; if (life[i] <= 0) pos[i * 3 + 1] = -999; } geo.attributes.position.needsUpdate = true; },
    };
  }
  function shockwaves(scene) {
    const T = THREE, pool = []; let ptr = 0;
    for (let i = 0; i < 6; i++) {
      const m = new T.Mesh(new T.RingGeometry(0.88, 1, 56), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); pool.push({ m, t: 0, dur: 1, max: 1 });
    }
    return {
      emit(x, y, z, color, max = 14, dur = 0.5) { const p = pool[ptr++ % pool.length]; p.m.position.set(x, y, z); p.m.material.color.set(color); p.t = 0; p.dur = dur; p.max = max; p.m.visible = true; },
      update(dt) { for (const p of pool) { if (!p.m.visible) continue; p.t += dt; const u = p.t / p.dur; if (u >= 1) { p.m.visible = false; continue; } const e = 1 - (1 - u) * (1 - u); p.m.scale.setScalar(1 + e * p.max); p.m.material.opacity = (1 - u) * 0.8; } },
    };
  }
  function confetti(scene) {
    const T = THREE, N = SumoPerf.low ? 70 : 150, im = new T.InstancedMesh(new T.PlaneGeometry(1.6, 0.8), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), N);
    im.frustumCulled = false; im.visible = false; scene.add(im);
    const P = [], d = new T.Object3D(), c = new T.Color(); let live = 0;
    return {
      burst(colors, cx, cz, spread) {
        P.length = 0;
        for (let i = 0; i < N; i++) { P.push({ x: cx + (Math.random() - 0.5) * 2 * spread, y: 46 + Math.random() * 46, z: cz + (Math.random() - 0.5) * 2 * spread, vy: -(10 + Math.random() * 14), ph: Math.random() * 6.28, rx: Math.random() * 6.28, ry: Math.random() * 6.28, wx: (Math.random() - 0.5) * 9, wy: (Math.random() - 0.5) * 9 }); im.setColorAt(i, c.set(colors[i % colors.length])); }
        if (im.instanceColor) im.instanceColor.needsUpdate = true; im.visible = true; live = 7;
      },
      stop() { im.visible = false; live = 0; },
      update(dt, t) {
        if (live <= 0) { im.visible = false; return; } live -= dt;
        for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.y > 0.25) { p.y += p.vy * dt; p.x += Math.sin(p.ph + t * 2.2) * 7 * dt; p.rx += p.wx * dt; p.ry += p.wy * dt; } else p.y = 0.25; d.position.set(p.x, p.y, p.z); d.rotation.set(p.y > 0.25 ? p.rx : -Math.PI / 2, p.ry, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
        im.instanceMatrix.needsUpdate = true;
      },
    };
  }
  function trail(scene, color) {
    const T = THREE, N = 46, pos = new Float32Array(N * 6), col = new Float32Array(N * 6), idx = [], c = new T.Color(color);
    for (let i = 0; i < N; i++) { const f = Math.pow(i / (N - 1), 1.7) * 0.5; for (let q = 0; q < 2; q++) { const o = (i * 2 + q) * 3; col[o] = c.r * f; col[o + 1] = c.g * f; col[o + 2] = c.b * f; } if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(idx);
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh); let lx = null, lz = 0;
    return {
      mesh,
      reset() { lx = null; },
      push(x, y, z, nx, nz, hw, force) {
        if (lx === null) { for (let i = 0; i < N * 2; i++) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; } lx = x; lz = z; }
        if (force || Math.hypot(x - lx, z - lz) > 0.7) { pos.copyWithin(0, 6); lx = x; lz = z; }
        const o = (N - 1) * 6; pos[o] = x + nx * hw; pos[o + 1] = y; pos[o + 2] = z + nz * hw; pos[o + 3] = x - nx * hw; pos[o + 4] = y; pos[o + 5] = z - nz * hw;
        geo.attributes.position.needsUpdate = true;
      },
    };
  }
  let scanTexC = null;
  function scanTex() {
    if (scanTexC) return scanTexC;
    const N = 512, c = Parts3D.util.canvas(N, N), x = c.getContext('2d'), m = N / 2;
    const g = x.createRadialGradient(m, m, 0, m, m, m); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(255,255,255,0.09)');
    x.fillStyle = g; x.beginPath(); x.arc(m, m, m, 0, 7); x.fill();
    for (const [f, a, w] of [[0.34, 0.5, 2], [0.67, 0.6, 2], [0.985, 1, 4]]) { x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; x.beginPath(); x.arc(m, m, m * f, 0, 7); x.stroke(); }
    return (scanTexC = Parts3D.util.tex(c));
  }

  /* "Ko'rinmaslik": korpus materiali shaffof holatga o'tadi va qaytadi. Asl shaffoflik (yengil va karkas korpuslar) saqlanadi;
     "transparent" o'zgarganda material qayta tayyorlanadi, aks holda three.js eski (shaffof bo'lmagan) shaderni ishlataveradi */
  function fadeMat(m, fade) {
    const op = m.userData.op == null ? 1 : m.userData.op, tr = fade || op < 1;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.opacity = fade ? 0.18 : op; m.depthWrite = !fade && op >= 1;
  }
  /* ---------- 3D robot (jang uchun) ---------- */
  function fighter(spec, scene, color) {
    const T = THREE, b = Garage.build3D(spec, { wires: true }); b.setShellMode('solid');
    const g = new T.Group(); g.add(b.root); scene.add(g);
    b.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const wheels = [];
    for (const k of ['driveL', 'driveR']) { const hh = b.items[k]; const WR = { wheel: 1.5, wheelPU: 1.5, wheel40: 2.0 }[hh && hh.userData.part]; if (!WR) continue; const obj = hh.children[0]; wheels.push({ obj, r: WR, side: k === 'driveL' ? -1 : 1 }); }
    /* sensor ko'rish maydoni: ring yuzasiga "proyeksiya" qilingan sektor.
       Rangi burchakka emas, holatga bog'liq: raqib ko'rinmasa — kulrang, ko'rinsa — olovrang (sensor laboratoriyasidagi kabi) */
    const scanIdle = new T.Color(0xB8C4D6), scanHit = new T.Color(0xFF6A3D);
    const scanMat = new T.MeshBasicMaterial({ map: scanTex(), color: scanIdle.clone(), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false, blending: T.AdditiveBlending });
    const scan = new T.Mesh(new T.BufferGeometry(), scanMat); scan.position.y = 0.09; scan.renderOrder = 4; scan.visible = false; g.add(scan);
    /* burchak rangidagi belgi (robot tagida) va "langar" halqasi */
    const mark = new T.Mesh(new T.RingGeometry(1.14, 1.24, 56), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false, toneMapped: false })); mark.rotation.x = -Math.PI / 2; mark.position.y = 0.06; mark.scale.setScalar(7.4); g.add(mark);
    const halo = new T.Mesh(new T.RingGeometry(7.6, 8.8, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.12; g.add(halo);
    const shellMats = []; if (b.shell) b.shell.children[0].traverse(o => { if (o.isMesh) shellMats.push(o.material); });
    const trails = [trail(scene, color), trail(scene, color)];
    return { g, b, wheels, scan, scanMat, scanIdle, scanHit, scanKey: 0, mark, halo, shellMats, trails, color, y: RING_Y, vy: 0, tilt: 0, faded: false };
  }
  function setScan(F, cone) {
    if (F.scanKey === cone) return; F.scanKey = cone;
    F.scan.geometry.dispose(); const geo = new THREE.CircleGeometry(1, 30, -cone, cone * 2); geo.rotateX(-Math.PI / 2); F.scan.geometry = geo;
  }

  /* ---------- Kegelring: kegllar. Rangi — kimniki ekanini bildiradi: kulrang — hech kimniki, olovrang — Sharq, oq — G'arb ---------- */
  const PIN_COL = [0x7C8696, 0xFF6A3D, 0xE8EEF7];
  function kegelPins(scene) {
    const T = THREE, g = new T.Group(); g.visible = false; scene.add(g);
    const prof = [[0, 0], [1.7, 0], [1.95, 0.45], [2.2, 2.3], [1.95, 4.0], [1.05, 5.5], [0.92, 6.1], [1.3, 7.0], [1.22, 7.8], [0.65, 8.35], [0, 8.5]].map(p => new T.Vector2(p[0], p[1]));
    const body = new T.LatheGeometry(prof, 28), band = new T.CylinderGeometry(1.06, 1.14, 0.62, 28, 1, true), foot = new T.CylinderGeometry(1.98, 1.98, 0.5, 28, 1, true);
    const dark = new T.MeshStandardMaterial({ color: 0x14161b, metalness: 0.5, roughness: 0.4 });
    const spotMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false, toneMapped: false }), spotGeo = new T.RingGeometry(2.55, 2.85, 36);
    const P = [], axis = new T.Vector3();
    for (let i = 0; i < 9; i++) {
      const mat = new T.MeshStandardMaterial({ color: PIN_COL[0], roughness: 0.34, metalness: 0.08, envMapIntensity: 0.7 });
      const pg = new T.Group(), b = new T.Mesh(body, mat); b.castShadow = true; b.receiveShadow = true; pg.add(b);
      const nb = new T.Mesh(band, dark); nb.position.y = 5.85; pg.add(nb);
      const ft = new T.Mesh(foot, dark); ft.position.y = 0.27; pg.add(ft);
      const spot = new T.Mesh(spotGeo, spotMat); spot.rotation.x = -Math.PI / 2; spot.position.y = RING_Y + 0.03;
      g.add(pg, spot); P.push({ g: pg, mat, spot, y: RING_Y, vy: 0, tilt: 0, own: 0, seen: false });
    }
    function paint(p, own) { p.own = own; p.mat.color.setHex(PIN_COL[own]); p.mat.emissive.setHex(own ? PIN_COL[own] : 0x000000); p.mat.emissiveIntensity = own === 1 ? 0.35 : own === 2 ? 0.22 : 0; }
    return {
      g, P, paint,
      /* kegllarni boshlang'ich joylariga qo'yadi (spots — Sim.kegelSpots natijasi); null — yashiradi */
      place(spots) {
        g.visible = !!spots; if (!spots) return;
        P.forEach((p, i) => { const q = spots[i]; p.y = RING_Y; p.vy = 0; p.tilt = 0; p.seen = false; paint(p, 0); p.g.position.set(q.x, RING_Y, q.y); p.g.quaternion.identity(); p.spot.position.x = q.x; p.spot.position.z = q.y; });
      },
      pose(p, x, z) {
        if (p.tilt > 0) { const d = Math.hypot(x, z) || 1; axis.set(z / d, 0, -x / d); p.g.quaternion.setFromAxisAngle(axis, p.tilt); } else p.g.quaternion.identity();
        p.g.position.set(x, p.y + Math.sin(p.tilt) * 2.1, z);
      },
    };
  }

  /* ---------- Nega победил? ---------- */
  function explain(win, lose, selfOut) {
    const a = win.analysis.stats, b = lose.analysis.stats, n = [];
    if (!b.canMove) n.push(`${lose.name} harakatlana olmadi — ${b.why[0]}.`);
    else if (selfOut && b.lineN < 2) n.push(`${lose.name} сам покинул ринг: unda ${b.lineN ? 'faqat bitta' : 'birorta ham'} chiziq sensori нет.`);
    else if (selfOut) n.push(`${lose.name} слишком быстро приблизился к краю и не успел остановиться.`);
    if (b.range === 0 && b.canMove) n.push(`${lose.name} не обнаружил соперника — датчик расстояния не работает.`);
    if (a.push > b.push * 1.15) n.push(`${win.name} kuchliroq itaradi: ≈ ${a.push} gk, raqibniki ≈ ${b.push} gk.`);
    if (a.wedge && !b.wedge) n.push(`${win.name}его клин зашёл под соперника и приподнял его.`);
    if (a.maxV > b.maxV * 1.2) n.push(`${win.name} tezroq: ${a.maxV} sm/s.`);
    if (a.range > b.range + 10 && b.range > 0) n.push(`${win.name} raqibni uzoqroqdan ko'radi (${a.range} см).`);
    if (!n.length) n.push("Kuchlar deyarli teng edi — strategiya va boshlang'ich holat hal qildi.");
    return n;
  }

  Lessons.add({
    section: 'build', id: 'arena', title: '3D-арена', short: 'Выведите созданных роботов на арену', full: true, noHead: true,
    mount(body, arg) {
      const T = THREE, G = Garage;
      const root = h('div', { class: 'page ar-page is-pre' }); body.append(root);
      const canvas = h('canvas', { 'aria-label': "3D sumo arenasi. Erkin kamera rejimida sudrab aylantiring." });
      const hud = h('div', { class: 'hud' });
      const ar = h('div', { class: 'arena ar2' }, canvas, hud);
      const deck = h('div', { class: 'ar-deck', hidden: true });
      const below = h('div', { class: 'below' }); root.append(ar, deck, below);

      /* --- renderer va sahna --- */
      const renderer = new T.WebGLRenderer({ canvas, antialias: !SumoPerf.low });
      renderer.setPixelRatio(SumoPerf.ratio());
      const scene = new T.Scene(); const studio = Parts3D.studio(renderer, scene);
      const gov = SumoPerf.governor(renderer, scene);
      studio.ground.visible = false; if (studio.rim) studio.rim.intensity = 0; studio.key.intensity = 1.2; studio.key.color.set(0xffffff); studio.key.position.set(50, 170, 70);
      const setShadow = (e) => { Object.assign(studio.key.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 600 }); studio.key.shadow.camera.updateProjectionMatrix(); };
      setShadow(60);
      const rimE = new T.DirectionalLight(0xFF7A45, 0.2); rimE.position.set(-150, 90, -50); scene.add(rimE);
      const rimW = new T.DirectionalLight(0xcfe0ff, 0.26); rimW.position.set(150, 90, 50); scene.add(rimW);
      const venue = buildVenue(scene); const fx = sparks(scene), fxCold = sparks(scene, 0xE8EEF7, 0.7), fxHot = sparks(scene, 0xFF6B35, 0.8);
      const waves = shockwaves(scene), party = confetti(scene), pins = kegelPins(scene);
      const cam = new T.PerspectiveCamera(36, 1, 0.5, 4000);
      const ro = new ResizeObserver(() => { const w = canvas.clientWidth, hh = canvas.clientHeight; if (!w || !hh) return; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }); ro.observe(canvas);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (alive) venue.drawFloor(names.a, names.b); });

      /* --- holat --- */
      const all = () => G.list().concat(G.BOTS);
      const pick = { a: arg && G.get(arg) ? arg : (G.list()[0] || G.BOTS[0]).id, b: G.BOTS[0].id };
      if (pick.a === pick.b) pick.b = G.BOTS[1].id;
      pick.a2 = (G.BOTS[2] || G.BOTS[0]).id; pick.b2 = (G.BOTS[3] || G.BOTS[1]).id;
      const pickMap = (() => { try { const m = localStorage.getItem('sumolab.pickMap'); localStorage.removeItem('sumolab.pickMap'); return m || ''; } catch (e) { return ''; } })();
      const opts = { map: pickMap, rules: pickMap ? 'battle' : 'sumo', mode: '1v1', realStart: true, rounds: 3, speed: 1, cam: 'tv', cones: true, arcade: true };
      const S = { phase: 'pre', t: 0, round: 0, a: 0, b: 0, w: null, A: null, B: null, FA: null, FB: null, seed: (Date.now() % 100000) | 0, log: [], paused: false, lastContact: { a: -9, b: -9 }, shake: 0, punch: 0, slow: 0, lastOut: null, champ: null, debris: [], fx: [] };
      const STARTS = ['face', 'side', 'back', 'face', 'side'];
      const isTwo = () => opts.mode === '2v2' && opts.rules !== 'kegel';
      const specOf = (id) => all().find(s => s.id === id);
      const names = { a: '', b: '' };
      const SIDES = { a: EAST, a2: EAST2, b: WEST, b2: WEST2 };

      /* --- jangchilar (bir marta quriladi, tanlov o'zgarganda almashtiriladi) --- */
      const cache = new Map();
      function getF(side, spec) {
        const key = side + '|' + spec.id; let F = cache.get(key);
        if (!F) { F = fighter(spec, scene, SIDES[side]); F.key = key; cache.set(key, F); if (cache.size > 10) { const old = [...cache.keys()].find(k => !active().includes(cache.get(k))); if (old) { dropF(cache.get(old)); cache.delete(old); } } }
        else if (!F.g.parent) { scene.add(F.g); F.trails.forEach(t => scene.add(t.mesh)); }
        return F;
      }
      const active = () => [S.FA, S.FB, S.FA2, S.FB2].filter(Boolean);
      function dropF(F) {
        scene.remove(F.g); F.trails.forEach(t => { scene.remove(t.mesh); t.mesh.geometry.dispose(); if (t.mesh.material) t.mesh.material.dispose(); });
        /* korpus va stiker teksturalari ham bo'shatiladi; sektor teksturasi (scanTex) hamma jangchilar uchun umumiy — unga tegilmaydi */
        F.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map && m.map !== scanTexC) m.map.dispose(); }); });
        for (const m of [F.scanMat, F.mark.material, F.halo.material]) m.dispose();
      }
      function useFighters() {
        restoreDebris();
        const two = isTwo(), want = { FA: ['a', pick.a], FB: ['b', pick.b], FA2: two ? ['a2', pick.a2] : null, FB2: two ? ['b2', pick.b2] : null }, keep = [];
        for (const k of Object.keys(want)) { S[k] = want[k] ? getF(want[k][0], specOf(want[k][1])) : null; if (S[k]) keep.push(S[k]); }
        for (const F of cache.values()) if (!keep.includes(F) && F.g.parent) { scene.remove(F.g); F.trails.forEach(t => scene.remove(t.mesh)); }
      }
      function resetPose(F, x, z, a) { F.y = RING_Y; F.vy = 0; F.tilt = 0; F.g.position.set(x, RING_Y, z); F.g.rotation.set(0, -a, 0); F.scan.visible = false; F.scanMat.color.copy(F.scanIdle); F.halo.material.opacity = 0; F.mark.visible = true; F.trails.forEach(t => { t.reset(); t.mesh.visible = false; }); if (F.faded) { F.faded = false; F.shellMats.forEach(m => fadeMat(m, false)); } }

      /* --- HUD --- */
      const ptsE = h('span', { class: 'ar-pts e', 'data-no-i18n': '' }), ptsW = h('span', { class: 'ar-pts w', 'data-no-i18n': '' }), clockNum = h('b', { 'data-no-i18n': '' }), roundEl = h('div', { class: 'ar-round' });
      const clock = h('div', { class: 'ar-clock', html: '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="p" cx="22" cy="22" r="19"/></svg>' }, clockNum);
      const clockArc = clock.querySelector('.p');
      const topEl = h('div', { class: 'ar-top', hidden: true }, ptsE, clock, ptsW, roundEl);
      const PL = { e: { el: h('div', { class: 'ar-plate e', hidden: true }), side: 'e', hp: [] }, w: { el: h('div', { class: 'ar-plate w', hidden: true }), side: 'w', hp: [] } };
      const callEl = h('div', { class: 'ar-call', 'aria-live': 'polite' });
      const pre = h('div', { class: 'prematch pm2' });
      hud.append(topEl, PL.e.el, PL.w.el, callEl, pre);

      const camSeg = seg({ options: [['tv', 'TV'], ['top', 'Сверху'], ['follow', 'Следить за роботом'], ['free', 'Свободная']], value: opts.cam, onChange: x => { opts.cam = x; } });
      const spdSeg = seg({ options: [['0.5', '0,5×'], ['1', '1×'], ['2', '2×']], value: '1', onChange: x => opts.speed = +x });
      const pauseBtn = UI.btn('Пауза', () => { S.paused = !S.paused; pauseBtn.textContent = S.paused ? 'Продолжить' : 'Пауза'; }, 'sm');
      const coneChk = h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => opts.cones = e.target.checked }), 'Лучи датчиков');
      deck.append(h('div', { class: 'dk-g' }, pauseBtn, UI.btn('Сменить участников', () => showPre(), 'sm')),
        h('div', { class: 'dk-g' }, h('span', { class: 'lbl' }, 'Скорость'), spdSeg.el),
        h('div', { class: 'dk-g' }, h('span', { class: 'lbl' }, 'Камера'), camSeg.el), coneChk);

      let callT = 0;
      function call(title, sub, ms) { clearTimeout(callT); callEl.innerHTML = ''; if (!title) { callEl.classList.remove('on'); return; } callEl.append(h('b', null, title), sub ? h('small', null, sub) : null); callEl.classList.add('on'); if (ms) callT = setTimeout(() => callEl.classList.remove('on'), ms); }
      let countKey = '';
      function count(n, sub, frac) {
        topEl.classList.toggle('count', !!n); if (n) clockArc.style.strokeDashoffset = (119.4 * frac).toFixed(1);
        const key = n + '|' + sub; if (key === countKey) return; countKey = key;
        if (n) { clockNum.textContent = n; clockNum.style.animation = 'none'; void clockNum.offsetWidth; clockNum.style.animation = ''; roundEl.textContent = sub; } else { roundEl.textContent = `${S.round}-RAUND`; updClock(); }
      }
      function renderTop() {
        const on = !!S.A && S.phase !== 'pre'; topEl.hidden = !on; if (!on) return;
        ptsE.textContent = S.a; ptsW.textContent = S.b; roundEl.textContent = `${S.round}-RAUND`;
      }
      function renderPlate(P, r, mate, pts) {
        const el = P.el; P.hp = []; P.lbl = null; P.lblSrc = null; P.r = r;
        if (!r || S.phase === 'pre') { el.hidden = true; return; } el.hidden = false; el.innerHTML = '';
        const st = r.analysis.stats, need = Math.ceil(opts.rounds / 2);
        P.lbl = h('div', { class: 'pl-state' });
        el.append(h('div', { class: 'pl-head' }, h('span', { class: 'lbl' }, P.side === 'e' ? 'Восточный угол' : 'Западный угол'), h('span', { class: 'pl-pips', 'aria-hidden': 'true' }, Array.from({ length: need }, (_, i) => h('i', { class: i < pts ? 'on' : '' })))),
          h('div', { class: 'pl-name' }, h('span', null, r.name), mate ? h('small', null, ' + ', h('span', null, mate.name)) : null), P.lbl);
        P.kg = null;
        if (S.w && S.w.kegel) { const num = h('b', { 'data-no-i18n': '' }, '0'), pp = Array.from({ length: 5 }, () => h('i')); el.append(h('div', { class: 'pl-kg' }, h('span', { class: 'lbl' }, 'Кегли'), h('span', { class: 'kg-pips', 'aria-hidden': 'true' }, pp), num)); P.kg = { num, pp, last: -1 }; }
        if (S.w && S.w.battle) for (const x of [r, mate]) if (x) { const fill = h('i'), num = h('span', { class: 'mono' }), nm = h('span', null, x.name); el.append(h('div', { class: 'pl-hp' }, h('div', { class: 'pl-hpt' }, nm, num), h('div', { class: 'pl-hpb' }, fill))); P.hp.push({ r: x, fill, num, nm, last: '' }); }
        el.append(h('div', { class: 'pl-stats mono' }, ['Масса', r.analysis.mass + ' г', 'Толкающее усилие', '≈ ' + st.push + ' гс', 'Скорость', st.maxV + ' см/с', "Обнаружение", st.range ? st.range + ' см' : "нет"].map(x => h('span', null, x))));
        if (S.w && S.w.arcade && r.abil && r.abil.length) el.append(h('div', { class: 'pl-abil' }, r.abil.map(a => h('span', { class: 'pill ' + (!a.revealed ? 'info' : a.uses > 0 ? 'mid' : 'no'), title: a.revealed ? a.def.desc : 'Sirli qobiliyat — hali ishlatilmagan' }, (a.revealed ? a.def.name : '?') + (a.ok ? '' : ' (ishlamaydi)') + ' · ' + a.uses))));
      }
      function renderPlates() { renderPlate(PL.e, S.A, S.A2, S.a); renderPlate(PL.w, S.B, S.B2, S.b); }
      function updHP() {
        for (const P of [PL.e, PL.w]) for (const x of P.hp) {
          const f = Math.max(0, x.r.hp / x.r.maxHp), key = Math.round(x.r.hp) + '|' + (x.r.ko ? 1 : 0); if (key === x.last) continue; x.last = key;
          x.fill.style.width = (f * 100).toFixed(0) + '%'; x.fill.style.background = f > 0.5 ? 'var(--ok)' : f > 0.25 ? 'var(--warnc)' : 'var(--bad)';
          x.num.textContent = Math.max(0, Math.round(x.r.hp)) + '/' + Math.round(x.r.maxHp) + ' ед.'; x.nm.textContent = x.r.name + (x.r.ko ? ' · нокаут' : '');
        }
      }
      function updKegl() {
        for (const P of [PL.e, PL.w]) { const k = P.kg; if (!k || !P.r) continue; const n = P.r.pins || 0; if (n === k.last) continue;
          if (k.last >= 0) { k.num.style.animation = 'none'; void k.num.offsetWidth; k.num.style.animation = ''; }
          k.last = n; k.num.textContent = n; k.pp.forEach((el, i) => el.classList.toggle('on', i < n)); }
      }
      function updClock() {
        if (!S.w || topEl.hidden || S.phase === 'count') return; const lim = S.w.limit || 30, left = Math.max(0, lim - S.w.t);
        const txt = String(Math.ceil(left)); if (clockNum.textContent !== txt) clockNum.textContent = txt;
        clockArc.style.strokeDashoffset = (119.4 * (1 - left / lim)).toFixed(1); clock.classList.toggle('low', left < 5 && S.phase === 'fight');
      }

      /* --- jang oldi: ishtirokchilar ringda turadi, yon panellarda tanlov --- */
      function corner(side) {
        const s = specOf(pick[side]), a = G.analyze(s), east = side[0] === 'a', main = side.length === 1;
        const sel = h('select', { id: 'pick' + side, 'aria-label': east ? 'Восточный угол — выбор робота' : 'Западный угол — выбор робота' });
        const mine = G.list(); if (mine.length) sel.append(h('optgroup', { label: 'Мои роботы' }, mine.map(r => h('option', { value: r.id }, r.name))));
        sel.append(h('optgroup', { label: 'Готовые соперники' }, G.BOTS.map(r => h('option', { value: r.id }, r.name))));
        sel.value = s.id; sel.addEventListener('change', () => { pick[side] = sel.value; showPre(); });
        const b = (n, f, t) => { const x = UI.bar(n, east ? EAST : WEST); x.set(f, t); return x.el; };
        return h('div', { class: 'pm-bot' + (main ? '' : ' mate') },
          h('div', { class: 'pm-row' }, h('span', { class: 'lbl' }, main ? (east ? 'Восточный угол' : 'Западный угол') : 'Напарник'), h('span', { class: 'pill ' + (a.ready ? 'ok' : a.stats.canMove ? 'mid' : 'no') }, a.ready ? 'Готов к бою' : a.stats.canMove ? 'Нарушение правил' : 'Не может двигаться')),
          sel,
          main ? [b('Толкающее усилие', a.stats.push / 650, '≈ ' + a.stats.push + ' гс'), b('Скорость', a.stats.maxV / 120, a.stats.maxV + ' см/с'), b("Обнаружение", a.stats.range / 70, a.stats.range ? a.stats.range + ' см' : "нет"), b('Масса', a.mass / 500, a.mass + ' г')]
            : h('div', { class: 'pm-mini mono' }, ['Толкающее усилие', '≈ ' + a.stats.push + ' гс', 'Скорость', a.stats.maxV + ' см/с'].map(x => h('span', null, x))));
      }
      function unpause() { S.paused = false; pauseBtn.textContent = 'Пауза'; }
      function showPre() {
        unpause(); S.phase = 'pre'; pre.hidden = false; pre.innerHTML = ''; call(''); count('', '', 0); party.stop(); S.slow = 0; S.champ = null; S.lastOut = null;
        root.classList.add('is-pre'); deck.hidden = true; renderTop(); renderPlates();
        dropDeco(); venue.dohyo.visible = true; venue.scale(1); setShadow(60);
        useFighters(); const two = isTwo(), kg = opts.rules === 'kegel';
        pins.place(kg ? Sim.kegelSpots(0) : null); fillInfo();
        if (kg) { resetPose(S.FA, -10, 0, Math.PI); resetPose(S.FB, 10, 0, 0); }
        else { resetPose(S.FA, two ? -13 : -12.5, two ? -7 : 0, 0); resetPose(S.FB, two ? 13 : 12.5, two ? -7 : 0, Math.PI); }
        if (two) { resetPose(S.FA2, -13, 7, 0); resetPose(S.FB2, 13, 7, Math.PI); }
        const real = h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: opts.realStart, onchange: e => opts.realStart = e.target.checked }), "Реальный старт: ожидание 5 секунд");
        const need = () => Math.ceil(opts.rounds / 2);
        const rNote = h('span', { class: 'mono pm-note' });
        const setRN = () => rNote.textContent = opts.rounds === 1 ? '1 raund — kim yutsa, o\'sha g\'olib' : `${opts.rounds} raund · birinchi bo'lib ${need()} побед первым одержал победу`;
        const grp = (label, ...kids) => h('div', { class: 'pm-g' }, h('span', { class: 'lbl' }, label), ...kids);
        const rounds = grp('Количество раундов', seg({ options: [['1', '1'], ['3', '3'], ['5', '5'], ['7', '7'], ['9', '9']], value: String(opts.rounds), onChange: x => { opts.rounds = +x; setRN(); } }).el, rNote); setRN();
        const modeSeg = grp('Режим', seg({ options: [['arcade', 'Аркада (с особыми способностями)'], ['real', 'Реальные правила']], value: opts.arcade ? 'arcade' : 'real', onChange: x => opts.arcade = x === 'arcade' }).el);
        const rules = grp('Правила', seg({ options: [['sumo', 'Сумо'], ['battle', 'Бой роботов (оружие)'], ['kegel', 'Кегельринг']], value: opts.rules, onChange: x => { opts.rules = x; showPre(); } }).el,
          kg ? h('span', { class: 'mono pm-note' }, '9 кеглей на ринге · кто выбьет больше — выигрывает раунд') : null);
        const maps = opts.rules === 'battle' && window.SumoMaps && SumoMaps.list().length ? h('div', { class: 'pm-g' }, seg({ options: [['', 'Карта: стандартная']].concat(SumoMaps.list().map(m => [m.id, m.name])), value: opts.map || '', onChange: x => { opts.map = x; } }).el) : null;
        const format = grp('Формат', seg({ options: [['1v1', '1 на 1'], ['2v2', '2 на 2']], value: opts.mode, onChange: x => { opts.mode = x; showPre(); } }).el);
        pre.append(
          h('div', { class: 'pm-head' }, h('h2', null, 'Выберите участников'), h('a', { href: '/build/workshop/new-empty', class: 'btn sm' }, 'Создать нового робота')),
          h('div', { class: 'pm-side e' }, corner('a'), two ? corner('a2') : null),
          h('div', { class: 'pm-side w' }, corner('b'), two ? corner('b2') : null),
          h('div', { class: 'pm-opts' }, rules, maps, kg ? null : format, kg ? null : modeSeg, rounds, real, UI.btn('Начать поединок', () => startMatch(), 'primary go'),
            !G.list().length ? h('p', { class: 'note pm-hint' }, "Sizda hali saqlangan robot нет — hozircha tayyor raqiblarni urishtirib ko'ring или \"Создать нового робота\" ni bosing.") : null));
      }

      /* --- jang oqimi --- */
      function startMatch() {
        unpause(); pre.hidden = true; root.classList.remove('is-pre'); deck.hidden = false; S.a = 0; S.b = 0; S.round = 0; S.log = []; S.champ = null; party.stop(); renderLog();
        const sa = specOf(pick.a), sb = specOf(pick.b);
        useFighters();
        S.team2 = isTwo(); if (S.team2) { S.specA2 = specOf(pick.a2); S.specB2 = specOf(pick.b2); }
        S.specA = sa; S.specB = sb;
        names.a = S.team2 ? tr(sa.name) + ' + ' + tr(S.specA2.name) : sa.name; names.b = S.team2 ? tr(sb.name) + ' + ' + tr(S.specB2.name) : sb.name; venue.drawFloor(names.a, names.b);
        startRound();
      }
      function startRound() {
        S.round++; S.seed = (S.seed * 48271 + 11) % 2147483647;
        restoreDebris(); S.battle = opts.rules === 'battle'; S.kegel = opts.rules === 'kegel'; const cm = S.battle && opts.map && window.SumoMaps ? SumoMaps.get(opts.map) : null; const w = Sim.world({ seed: S.seed, limit: S.battle ? 90 : S.kegel ? 45 : 30, started: false, arcade: opts.arcade && !S.kegel, battle: S.battle, R: S.battle ? (cm ? cm.R : 140) : 38.5 });
        venue.dohyo.visible = !S.battle; venue.scale(S.battle ? w.R / 38.5 : 1); setShadow(S.battle ? w.R * 1.15 : 60);
        const decoKey = S.battle ? (opts.map || '') + '|' + w.R : '';
        if (S.deco && S.deco.key !== decoKey) dropDeco();
        if (S.battle) {
          w.obst = [{ x: -53, y: -53, r: 7 }, { x: 53, y: -53, r: 7 }, { x: -53, y: 53, r: 7 }, { x: 53, y: 53, r: 7 }, { x: 0, y: 0, r: 9 }];
          w.ramps = [{ x: -95, y: 0, dx: 1, dy: 0, len: 25, wid: 22 }, { x: 95, y: 0, dx: -1, dy: 0, len: 25, wid: 22 }, { x: 0, y: -98, dx: 0, dy: 1, len: 25, wid: 22 }, { x: 0, y: 98, dx: 0, dy: -1, len: 25, wid: 22 }];
          w.vents = [{ x: -63, y: 0, r: 11 }, { x: 63, y: 0, r: 11 }];
          if (cm) { w.obst = cm.obst; w.ramps = cm.ramps; w.vents = cm.vents; }
          if (!S.deco) { S.deco = buildDeco(w); S.deco.key = decoKey; scene.add(S.deco.g); }
        }
        /* kegelring takror yozuviga kirmaydi: takror ko'rsatuvchi kegllarni robot deb chizgan bo'lardi */
        w.spread = S.battle; if (S.kegel) S.rec = null; else recStart(); S.evIdx = 0; S.roundEvents = []; S.kp = null;
        const A = G.simConfig(S.specA, { name: S.specA.name, color: S.specA.color === S.specB.color ? EAST : S.specA.color });
        const B = G.simConfig(S.specB, { name: S.specB.name, color: S.specA.color === S.specB.color ? WEST : S.specB.color });
        if (S.team2) {
          const A2 = G.simConfig(S.specA2, { name: S.specA2.name, color: EAST2 }), B2 = G.simConfig(S.specB2, { name: S.specB2.name, color: WEST2 });
          A.color = EAST; B.color = WEST; A.team = A2.team = 0; B.team = B2.team = 1;
          w.robots = [A, A2, B, B2]; Sim.place4(w, [A, A2], [B, B2]); S.A2 = A2; S.B2 = B2;
        } else if (S.kegel) {
          /* toq raundlarda kegl robotning ro'parasida turadi, juft raundlarda — orasida: avval qidirish kerak */
          const rot = S.round % 2 ? 0 : Math.PI / 8; S.A2 = S.B2 = null; A.brain = B.brain = Sim.BRAINS.sweep; S.kp = Sim.placeKegel(w, A, B, rot); pins.place(Sim.kegelSpots(rot));
        } else { S.A2 = S.B2 = null; w.robots = [A, B]; Sim.place(w, A, B, STARTS[(S.round - 1) % STARTS.length]); }
        if (!S.kegel) pins.place(null);
        if (S.battle) for (const rb of w.robots) { rb.x *= 3; rb.y *= 2; }
        S.w = w; S.A = A; S.B = B; S.t = 0; S.phase = 'count'; S.lastContact = { a: -9, b: -9 }; S.acc = 0; S.slow = 0; S.lastOut = null; S.outSeen = new Set();
        for (const [F, r] of pairs()) { resetPose(F, r.x, r.y, r.a); F.mark.scale.setScalar(r.rad || 7.4); F.trails.forEach(t => t.mesh.visible = true); }
        call(''); renderTop(); renderPlates(); updHP(); updKegl(); updClock(); syncFighters(0);
      }
      function dropDeco() {
        if (!S.deco) return; scene.remove(S.deco.g);
        S.deco.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
        S.deco = null;
      }
      const pairs = () => [[S.FA, S.A], [S.FB, S.B]].concat(S.team2 ? [[S.FA2, S.A2], [S.FB2, S.B2]] : []).filter(p => p[0] && p[1]);
      const teamName = (r) => (r === S.A ? 'Команда Востока' : 'Команда Запада');
      function endRound() {
        recStep(true); saveReplay();
        /* raund tugagach simulyatsiya to'xtaydi: ringda qolganlarning tezligi va qurol animatsiyasi nolga tushiriladi (g'ildiraklar aylanib turmasin) */
        for (const r of S.w.robots) if (!r.out) { r.vx = r.vy = r.w = 0; if (r.bw) r.bw.fire = 0; }
        const w = S.w, win = S.team2 ? (w.winnerTeam === 0 ? S.A : w.winnerTeam === 1 ? S.B : null) : w.winner, loser = win ? (win === S.A ? S.B : S.A) : null;
        if (win === S.A) S.a++; else if (win === S.B) S.b++;
        /* "o'zi ringdan chiqib ketdi" tahlili faqat sumoga tegishli: jang rejimida ringdan chiqib bo'lmaydi, u yerda nokaut yoki hakamlar qarori bo'ladi */
        const selfOut = loser && !w.battle ? (w.t - S.lastContact[loser === S.A ? 'a' : 'b'] > 1.2) : false;
        const pinNote = (r) => (r.out ? `${r.name}: выбито кеглей — ${r.pins || 0}, робот покинул ринг` : `${r.name}: выбито кеглей — ${r.pins || 0}`);
        const notes = w.kegel ? [pinNote(S.A), pinNote(S.B)] : win ? (S.team2 ? ['Командный бой: очко получает команда, у которой на ринге остался хотя бы один робот.'] : w.battle ? [loser.ko ? `${loser.name}: прочность закончилась — робот выведен из строя.` : w.reason] : explain(win, loser, selfOut))
          : [!w.battle && w.t >= w.limit ? "Время вышло — никто не покинул ринг." : w.reason];
        if (S.w.battle) S.w.robots.forEach(rb => notes.push(`${rb.name}: нанёс ${Math.round(rb.dmgDealt || 0)} урона, остаток прочности ${Math.max(0, Math.round(rb.hp))} из ${Math.round(rb.maxHp)}${rb.ko ? ' — выведен из строя' : ''}.`));
        S.roundEvents.forEach(e => notes.push(`${e.robot.name}: «${e.ability.name}» — способность применена${e.note ? ' — ' + e.note : ''}. ${e.ability.science}`));
        S.log.push({ round: S.round, winner: win ? win.name : null, reason: w.reason, t: w.t, notes });
        renderTop(); renderPlates(); updHP(); updKegl(); renderLog();
        const need = Math.ceil(opts.rounds / 2);
        const over = S.a >= need || S.b >= need || S.round >= opts.rounds + 2;
        if (w.kegel) { call(`${S.A.pins || 0} : ${S.B.pins || 0}`, win ? `${win.name} выиграл раунд` : 'Ничья'); if (win) { venue.flash(win === S.A ? EAST : WEST); S.slow = 0.6; } }
        else if (win) { call('Юко!', S.team2 ? `${teamName(win)} получил очко · ${w.t.toFixed(1)} с` : `${win.name} получил очко · ${w.t.toFixed(1)} с`); venue.flash(win === S.A ? EAST : WEST); S.slow = 1.1; } else call('Ничья', w.reason);
        S.phase = over ? 'matchEnd' : 'roundEnd'; S.t = 0;
        if (over) {
          const champ = S.a > S.b ? S.A : S.b > S.a ? S.B : null;
          setTimeout(() => {
            if (S.phase !== 'matchEnd') return; S.champ = champ;
            call(champ ? (S.team2 ? `${teamName(champ)} победил!` : champ.name + ' победил!') : 'Ничья', `Счёт ${S.a} : ${S.b}`);
            if (champ) { const cc = champ === S.A ? EAST : WEST; party.burst([cc, cc, '#ffffff', champ === S.A ? EAST2 : WEST2], 0, 0, (S.w.R || R) * 0.9); venue.flash(cc); }
          }, 1700);
          if (!S.specA.bot && window.Abilities && !w.kegel) { const aA = S.A.analysis, aB = S.B.analysis; const fresh = Abilities.recordMatch({ won: champ === S.A, mass: aA.mass, myPush: aA.stats.push, oppPush: aB.stats.push, oppPoints: S.b, rounds: S.round }); fresh.forEach((x, i) => setTimeout(() => G.toast(`Открыта новая секретная способность: ${x.name}!`), 2400 + i * 2600)); }
        }
      }
      function syncFighters(dt) {
        if (S.deco && S.w) S.deco.tick(S.w);
        stepDebris(dt); syncPins(dt);
        for (const [F, r] of pairs()) {
          const RR = S.w ? S.w.R : R; let d = Math.hypot(r.x, r.y);
          if (r.out && !S.outSeen.has(r)) { S.outSeen.add(r); S.lastOut = r; if (!S.w.battle) waves.emit(r.x, RING_Y + 0.2, r.y, F.color, 22, 0.7); }
          /* qulagan robot polda, ring yonida to'xtaydi */
          if (r.out && d > RR + 16) { r.x *= (RR + 16) / d; r.y *= (RR + 16) / d; r.vx = r.vy = 0; d = RR + 16; }
          if (r.out && F.y <= 0.03) { r.vx *= 0.8; r.vy *= 0.8; }
          if (d > RR - 0.5 && r.out && !r.ko) { F.vy -= 600 * dt; F.y = Math.max(0.02, F.y + F.vy * dt); F.tilt = Math.min(0.75, F.tilt + dt * 2.2); }
          const flyY = r.fly > 0 ? Math.sin(Math.PI * (1 - r.fly / (r.flyDur || 1))) * 32 : 0;
          if (r.ko && !F.blown) blow(F, r);
          if (F.b && F.b.items && F.b.items.weapon) F.b.items.weapon.userData.firing = !!(r.bw && r.bw.fire > 0);
          const flp = r.bw && r.bw.flip > 0 ? Math.sin(Math.PI * (1 - r.bw.flip / 0.8)) : 0;
          F.g.position.set(r.x, F.y + flyY + flp * 16, r.y); F.g.rotation.set(0, -r.a, 0); F.g.rotateZ(-F.tilt + (r.fly > 0 ? -0.25 : 0) - flp * 0.9);
          const fxr = r.fx || {}, grounded = !r.out && !r.ko && flyY < 0.5 && flp < 0.05;
          F.halo.material.opacity += ((fxr.anchor ? 0.9 : 0) - F.halo.material.opacity) * Math.min(1, dt * 8);
          const fade = !!fxr.stealth; if (fade !== F.faded) { F.faded = fade; F.shellMats.forEach(m => fadeMat(m, fade)); }
          if (fxr.stun && Math.random() < 0.5) fxCold.emit(new T.Vector3(r.x, RING_Y + 4, r.y), 2, 0.5);
          if ((fxr.force > 1.2 || fxr.speed > 1.3) && Math.random() < 0.6) fxHot.emit(new T.Vector3(r.x - Math.cos(r.a) * 5, RING_Y + 1, r.y - Math.sin(r.a) * 5), 2, 0.35);
          const c = Math.cos(r.a), s = Math.sin(r.a), vAl = r.vx * c + r.vy * s;
          for (const wh of F.wheels) wh.obj.rotation.z -= (vAl + wh.side * -r.w * 4.4) * dt / wh.r;
          /* g'ildirak izlari */
          const hw = (r.half || 5) * 0.82;
          F.trails.forEach((t, i) => { const sd = i ? 1 : -1; t.push(r.x - s * hw * sd - c * 1.5, RING_Y + 0.07, r.y + c * hw * sd - s * 1.5, -s, c, 0.42, !grounded || !S.w.started); });
          F.mark.visible = grounded;
          /* sensor maydoni */
          const seen = r.sensors && r.sensors.seen, range = Math.max(1, r.attackDist * (fxr.range || 1)) + (r.half || 5);
          F.scan.visible = opts.cones && r.attackDist > 0 && grounded && S.w.started;
          if (F.scan.visible) { setScan(F, Math.min(1.2, r.cone * (fxr.cone || 1))); F.scan.scale.set(range, 1, range); const k = Math.min(1, dt * 10); F.scanMat.opacity += ((seen ? 0.9 : 0.55) - F.scanMat.opacity) * k; F.scanMat.color.lerp(seen ? F.scanHit : F.scanIdle, k); }
        }
      }
      const pinPos = new T.Vector3();
      function syncPins(dt) {
        if (!S.kp || !S.w) return;
        S.kp.forEach((p, i) => {
          const P = pins.P[i]; let d = Math.hypot(p.x, p.y) || 1;
          const own = p.lastBy === S.A ? 1 : p.lastBy === S.B ? 2 : 0; if (own !== P.own) pins.paint(P, own);
          if (p.out) {
            if (!P.seen) { P.seen = true; pinPos.set(p.x, RING_Y + 2, p.y); waves.emit(p.x, RING_Y + 0.2, p.y, PIN_COL[own], 8, 0.5); (own === 1 ? fxHot : fxCold).emit(pinPos, 14, 0.45); }
            /* ringdan chiqqan kegl podium chetidan pastga qulaydi va polda yotib qoladi */
            if (d < R + 3.4) { const k = Math.min(R + 3.4, d + 34 * dt) / d; p.x *= k; p.y *= k; d *= k; }
            if (d > R + 15) { p.x *= (R + 15) / d; p.y *= (R + 15) / d; p.vx = p.vy = 0; }
            P.vy -= 600 * dt; P.y = Math.max(0.02, P.y + P.vy * dt); P.tilt = Math.min(1.5, P.tilt + dt * 5);
            if (P.y <= 0.03) { p.vx *= 0.8; p.vy *= 0.8; }
          }
          pins.pose(P, p.x, p.y);
        });
      }
      const infoCards = [], cardHow = h('div', { class: 'card read' }), cardRules = h('div', { class: 'card read' }); infoCards.push(cardHow, cardRules);
      function fillInfo() {
        const kg = opts.rules === 'kegel'; if (cardHow.dataset.kg === String(kg)) return; cardHow.dataset.kg = String(kg);
        const li = (t) => h('li', null, t);
        cardHow.replaceChildren(h('h3', null, kg ? 'Как устроен кегельринг?' : 'Как работает арена?'), h('p', null, kg
          ? "Кегельринг — настоящая дисциплина школьных соревнований роботов. Здесь все роботы работают по одной программе: найти кеглю датчиком расстояния, вытолкнуть её за белую линию и вернуться по сигналу датчика линии. Датчик не отличает кеглю от соперника, но кегля лёгкая: если препятствие не поддаётся, робот объезжает его."
          : "Масса, сила толкания, скорость и возможности датчиков рассчитываются по деталям, выбранным в мастерской. Робот без датчика линии не заметит край, без датчика расстояния — соперника, а без драйвера моторов вообще не сможет двигаться."));
        cardRules.replaceChildren(h('h3', null, kg ? 'Правила кегельринга' : 'Правила'), h('ul', null, kg
          ? [li("На ринге 9 кеглей: восемь по кругу и одна в центре. Роботы стартуют спиной друг к другу."), li("Кегля засчитывается роботу, который коснулся её последним перед тем, как она покинула ринг. Цвет кегли показывает, чья она сейчас."), li("Робот, покинувший ринг, выбывает до конца раунда, но выбитые им кегли остаются в счёте."), li("Раунд выигрывает тот, кто выбил больше кеглей. На раунд даётся 45 секунд; он заканчивается раньше, как только исход решён.")]
          : [li("После команды старта роботы выжидают 5 секунд."), li("Если робот покидает ринг, соперник получает очко (юко)."), li("Побеждает робот, выигравший два раунда из трёх. Если за 30 секунд никто не покинул ринг, объявляется ничья.")]));
      }
      function renderLog() {
        below.innerHTML = '';
        if (!S.log.length) { below.append(...infoCards); return; }
        const c = h('div', { class: 'card read', style: 'grid-column:1/-1' }, h('h3', null, 'Раунды и анализ'));
        S.log.forEach(l => c.append(h('div', { style: 'padding:8px 0;border-top:1px solid var(--line)' }, h('div', { style: 'display:flex;justify-content:space-between;gap:10px' }, h('b', null, `${l.round}-raund: ${l.winner ? l.winner + ' победил' : 'ничья'}`), h('span', { class: 'mono', style: 'color:var(--dim);font-size:12px' }, l.t.toFixed(1) + ' s · ' + l.reason)),
          h('ul', { style: 'margin:6px 0 0;padding-left:18px;color:var(--muted);font-size:14px' }, l.notes.map(n => h('li', null, n))))));
        c.append(h('div', { class: 'btns', style: 'margin-top:10px' }, h('a', { class: 'btn sm', href: '/build/workshop/' + S.specA.id, hidden: !!S.specA.bot }, S.specA.name + ' — редактировать'), UI.btn('Повторить бой', () => startMatch(), 'sm primary')));
        below.append(c, ...infoCards);
      }

      /* --- kamera: "rejissyor" (TV), tepadan, robot ortidan, erkin --- */
      const camPos = new T.Vector3(Math.sin(0.5) * 86, 35, Math.cos(0.5) * 86), camLook = new T.Vector3(0, RING_Y - 9, 0); cam.position.copy(camPos); cam.lookAt(camLook);
      const free = { th: 0.6, ph: 0.95, r: 140, drag: null };
      canvas.addEventListener('pointerdown', e => { if (opts.cam !== 'free') return; free.drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', e => { if (!free.drag) return; free.th -= (e.clientX - free.drag.x) * 0.006; free.ph = Math.max(0.2, Math.min(1.45, free.ph - (e.clientY - free.drag.y) * 0.006)); free.drag = { x: e.clientX, y: e.clientY }; });
      canvas.addEventListener('pointerup', () => free.drag = null);
      canvas.addEventListener('wheel', e => { if (opts.cam !== 'free') return; e.preventDefault(); free.r = Math.max(40, Math.min(520, free.r * Math.exp(e.deltaY * 0.001))); }, { passive: false });
      let tvA = 0.5; const tgtPos = new T.Vector3(), tgtLook = new T.Vector3(), mid = new T.Vector3();
      function director(dt, kc) {
        tvA += dt * 0.035;
        if (S.phase === 'count') {
          const total = opts.realStart ? 5 : 2, u = S.t / total;
          if (total >= 4 && u < 0.8) { const r = u < 0.4 ? S.A : S.B, sd = u < 0.4 ? 0.75 : -0.75; tgtPos.set(r.x + Math.cos(r.a + sd) * 31, RING_Y + 10, r.y + Math.sin(r.a + sd) * 31); tgtLook.set(r.x, RING_Y + 3, r.y); return 2.6; }
        }
        if (S.phase === 'roundEnd' && S.lastOut && S.t < 1.9 && !S.w.battle && !S.w.kegel) { const r = S.lastOut, d = Math.hypot(r.x, r.y) || 1, ux = r.x / d, uz = r.y / d; tgtPos.set(ux * (R + 62) - uz * 34, 24, uz * (R + 62) + ux * 34); tgtLook.set(r.x - ux * 12, RING_Y, r.y - uz * 12); return 4; }
        if (S.phase === 'matchEnd' && S.champ && !S.champ.out) { const r = S.champ; tgtPos.set(r.x + Math.sin(tvA * 5) * 36, RING_Y + 15, r.y + Math.cos(tvA * 5) * 36); tgtLook.set(r.x, RING_Y + 3, r.y); return 2.2; }
        const sep = S.A ? Math.hypot(S.A.x - S.B.x, S.A.y - S.B.y) : 30;
        if (S.w && S.w.battle) { const dist = clamp(96 + sep * 1.15, 130, 116 * kc) - S.punch * 12; tgtPos.set(mid.x * 0.8 + Math.sin(tvA) * dist, dist * 0.56, mid.z * 0.8 + Math.cos(tvA) * dist); tgtLook.lerp(mid, 0.85); return 2.4; }
        const dist = clamp(82 + sep * 0.75, 88, 122) - S.punch * 9;
        tgtPos.set(mid.x * 0.4 + Math.sin(tvA) * dist, dist * 0.5, mid.z * 0.4 + Math.cos(tvA) * dist); tgtLook.lerp(mid, 0.6);
        return 3;
      }
      function updateCam(dt) {
        const kc = S.w && S.w.battle && S.phase !== 'pre' ? 3.4 * S.w.R / 140 : 1; let rate = 3;
        tgtLook.set(0, RING_Y, 0);
        if (S.A && S.phase !== 'pre') {
          /* o'rta nuqta — ringda qolgan robotlar bo'yicha (2v2 da bittasi chiqib ketsa, kamera jang davom etayotgan joyga qaraydi) */
          let n = 0, sx = 0, sz = 0; for (const r of S.w.robots) if (!r.out) { n++; sx += r.x; sz += r.y; }
          if (n >= 2 && S.team2) mid.set(sx / n, RING_Y, sz / n); else mid.set((S.A.x + S.B.x) / 2, RING_Y, (S.A.y + S.B.y) / 2);
        } else mid.set(0, RING_Y, 0);
        if (S.phase === 'pre') { tvA += dt * 0.11; tgtPos.set(Math.sin(tvA) * 86, 35, Math.cos(tvA) * 86); tgtLook.set(0, RING_Y - 9, 0); }
        else if (opts.cam === 'tv') rate = director(dt, kc);
        else if (opts.cam === 'top') { tgtPos.set(mid.x * 0.3, 150 * kc, mid.z * 0.3 + 28); tgtLook.set(mid.x * 0.3, RING_Y, mid.z * 0.3); }
        else if (opts.cam === 'follow' && S.A) { const f = S.A.out && S.A2 && !S.A2.out ? S.A2 : S.A, a = f.a; tgtPos.set(f.x - Math.cos(a) * 38, 22, f.y - Math.sin(a) * 38); tgtLook.set(f.x + Math.cos(a) * 12, RING_Y + 3, f.y + Math.sin(a) * 12); }
        else { tgtPos.set(Math.sin(free.th) * Math.sin(free.ph) * free.r, Math.cos(free.ph) * free.r + RING_Y, Math.cos(free.th) * Math.sin(free.ph) * free.r); }
        const k = opts.cam === 'free' && S.phase !== 'pre' ? 1 : 1 - Math.exp(-dt * rate);
        camPos.lerp(tgtPos, k); camLook.lerp(tgtLook, k);
        cam.position.copy(camPos);
        if (S.shake > 0) { cam.position.x += (Math.random() - 0.5) * S.shake; cam.position.y += (Math.random() - 0.5) * S.shake; S.shake = Math.max(0, S.shake - dt * 6); }
        S.punch = Math.max(0, S.punch - dt * 1.6);
        cam.lookAt(camLook);
      }

      /* ---------- Запись боёв для «Повтора» ---------- */
      function recStart() { S.rec = { n: 0, frames: [], saved: false }; }
      /* force — raundning oxirgi holati albatta yoziladi (aks holda takrorda nokaut yoki ringdan chiqish ko'rinmay qolardi) */
      function recStep(force) {
        const Rc = S.rec; if (!Rc || !S.w || Rc.saved) return;
        if (force || (Rc.n++ & 7) === 0) Rc.frames.push([+S.w.t.toFixed(2), S.w.robots.map(r => [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.a * 100) / 100, Math.round(r.hp || 0), r.out ? 1 : 0, (r.bw && r.bw.flip > 0) ? 1 : 0, (r.bw && r.bw.fire > 0) ? 1 : 0])]);
      }
      function saveReplay() {
        const Rc = S.rec, w = S.w; if (!Rc || Rc.saved || !w || Rc.frames.length < 2) return; Rc.saved = true;
        const data = { id: 'r' + Date.now().toString(36), date: Date.now(), battle: !!w.battle, R: w.R || 38.5, obst: w.obst || [], ramps: w.ramps || [], vents: w.vents || [],
          robots: w.robots.map(r => ({ name: r.name, color: r.color || '#888888', team: r.team == null ? -1 : r.team, maxHp: Math.round(r.maxHp || 0) })), winner: w.winner ? w.winner.name : null, reason: w.reason || '', frames: Rc.frames };
        try { const l = JSON.parse(localStorage.getItem('sumolab.replays') || '[]'); l.unshift(data); while (l.length > 4) l.pop(); localStorage.setItem('sumolab.replays', JSON.stringify(l)); }
        catch (e) { try { localStorage.setItem('sumolab.replays', JSON.stringify([data])); } catch (e2) { } }
      }
      /* ---------- Разлёт деталей при нокауте (только «Бой роботов») ---------- */
      function restoreDebris() {
        for (const d of S.debris) { d.parent.add(d.o); d.o.position.copy(d.pos); d.o.rotation.copy(d.rot); d.o.scale.copy(d.sc); }
        S.debris = []; for (const f of S.fx) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); } S.fx = [];
        for (const F of cache.values()) F.blown = false;
      }
      function blow(F, rb) {
        F.blown = true;
        for (const k of Object.keys(F.b.items || {})) {
          if (/^(chassis|base|plate)$/.test(k)) continue; const o = F.b.items[k]; if (!o || !o.parent) continue;
          const d = { o, parent: o.parent, pos: o.position.clone(), rot: o.rotation.clone(), sc: o.scale.clone() };
          scene.attach(o); const a = Math.random() * 6.283, sp = 25 + Math.random() * 45;
          d.v = new T.Vector3(Math.cos(a) * sp, 60 + Math.random() * 60, Math.sin(a) * sp); d.w = new T.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12); S.debris.push(d);
        }
        const bm = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false });
        const fire = new T.Mesh(new T.SphereGeometry(3, 16, 12), bm(0xFF6A3D, 0.95)); fire.position.set(rb.x, RING_Y + 3, rb.y); scene.add(fire); S.fx.push({ m: fire, t: 0, kind: 'fire' });
        const core = new T.Mesh(new T.SphereGeometry(1.8, 12, 10), bm(0xfff7ed, 1)); core.position.copy(fire.position); scene.add(core); S.fx.push({ m: core, t: 0, kind: 'core' });
        for (let i = 0; i < 4; i++) { const sm = new T.Mesh(new T.SphereGeometry(2.4, 10, 8), bm(0x3a3f4a, 0.5)); sm.position.set(rb.x + (Math.random() - 0.5) * 6, RING_Y + 4, rb.y + (Math.random() - 0.5) * 6); scene.add(sm); S.fx.push({ m: sm, t: -i * 0.08, kind: 'smoke' }); }
        fxHot.emit(new T.Vector3(rb.x, RING_Y + 3, rb.y), 70, 1.3); waves.emit(rb.x, RING_Y + 0.3, rb.y, 0xFF8A4A, 34, 0.8); S.shake = 1.4;
      }
      function stepDebris(dt) {
        for (const d of S.debris) {
          if (!d.v) continue; d.o.position.addScaledVector(d.v, dt); d.v.y -= 300 * dt;
          if (d.o.position.y < RING_Y + 0.8) { d.o.position.y = RING_Y + 0.8; if (Math.abs(d.v.y) > 8) { d.v.y *= -0.35; d.v.x *= 0.7; d.v.z *= 0.7; d.w.multiplyScalar(0.6); } else { d.v.set(0, 0, 0); d.w.set(0, 0, 0); } }
          d.o.rotation.x += d.w.x * dt; d.o.rotation.y += d.w.y * dt; d.o.rotation.z += d.w.z * dt;
        }
        for (const f of S.fx) {
          f.t += dt; const u = f.t; if (u < 0) { f.m.visible = false; continue; }
          if (f.kind === 'fire') { f.m.scale.setScalar(1 + u * 14); f.m.material.opacity = Math.max(0, 0.95 * (1 - u / 0.55)); f.m.visible = u < 0.55; }
          else if (f.kind === 'core') { f.m.scale.setScalar(1 + u * 9); f.m.material.opacity = Math.max(0, 1 - u / 0.3); f.m.visible = u < 0.3; }
          else if (f.kind === 'smoke') { f.m.position.y += 14 * dt; f.m.scale.setScalar(1 + u * 3.5); f.m.material.opacity = Math.max(0, 0.5 * (1 - u / 1.3)); f.m.visible = u < 1.3; }
        }
      }
      /* ---------- Jang maydoni (qurolli janglar): ustunlar, pandus, olov ---------- */
      function buildDeco(w) {
        const g = new T.Group(); g.position.y = RING_Y;
        const std = (c, m, ro) => new T.MeshStandardMaterial({ color: c, metalness: m == null ? 0.5 : m, roughness: ro == null ? 0.5 : ro });
        const lit = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
        { const RF = w.R * 1.25, N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), c = N / 2, k = w.R / RF, ci = c * k;
          x.fillStyle = '#0b0d12'; x.beginPath(); x.arc(c, c, c, 0, 7); x.fill();
          const gr = x.createRadialGradient(c, c, 0, c, c, ci); gr.addColorStop(0, '#2b303b'); gr.addColorStop(1, '#1a1d25'); x.fillStyle = gr; x.beginPath(); x.arc(c, c, ci, 0, 7); x.fill();
          x.strokeStyle = 'rgba(255,255,255,0.09)'; x.lineWidth = 2; for (let f = 0.125; f < 1; f += 0.125) { x.beginPath(); x.arc(c, c, ci * f, 0, 7); x.stroke(); }
          for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, big = i % 5 === 0; x.strokeStyle = `rgba(255,255,255,${big ? 0.3 : 0.12})`; x.lineWidth = big ? 4 : 2; x.beginPath(); x.moveTo(c + Math.cos(a) * ci * (big ? 0.9 : 0.93), c + Math.sin(a) * ci * (big ? 0.9 : 0.93)); x.lineTo(c + Math.cos(a) * ci * 0.955, c + Math.sin(a) * ci * 0.955); x.stroke(); }
          x.strokeStyle = '#F4F5F7'; x.lineWidth = ci * 0.012; x.beginPath(); x.arc(c, c, ci * 0.975, 0, 7); x.stroke();
          x.strokeStyle = 'rgba(255,106,61,0.55)'; x.lineWidth = 5; x.beginPath(); x.arc(c, c, ci * 0.12, 0, 7); x.stroke();
          const ftx = Parts3D.util.tex(cv); ftx.anisotropy = 8;
          const floor = new T.Mesh(new T.CircleGeometry(RF, 96), new T.MeshStandardMaterial({ map: ftx, roughness: 0.8, metalness: 0.1, envMapIntensity: 0.25 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; floor.receiveShadow = true; g.add(floor);
          const wall = new T.Mesh(new T.CylinderGeometry(w.R + 1, w.R + 1, 7, 96, 1, true), new T.MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.45, metalness: 0.6, side: T.DoubleSide })); wall.position.y = 3.5; g.add(wall);
          const rim = new T.Mesh(new T.TorusGeometry(w.R + 1, 0.6, 8, 120), lit(0xFF6A3D)); rim.rotation.x = Math.PI / 2; rim.position.y = 7; g.add(rim); }
        const dark = std(0x171a20, 0.6, 0.45), plate = std(0x3a404c, 0.75, 0.4), steel = std(0xa9b3c2, 0.85, 0.3);
        for (const ob of w.obst || []) {
          const c = new T.Group(); c.position.set(ob.x, 0, ob.y);
          const body = new T.Mesh(new T.CylinderGeometry(ob.r * 0.94, ob.r, ob.r * 1.6, 8), dark); body.position.y = ob.r * 0.8; body.castShadow = true; c.add(body);
          for (const yy of [ob.r * 0.42, ob.r * 1.22]) { const st = new T.Mesh(new T.CylinderGeometry(ob.r * 1.0, ob.r * 1.0, 0.45, 8), lit(0xFF6A3D)); st.position.y = yy; c.add(st); }
          const cap = new T.Mesh(new T.CylinderGeometry(ob.r * 0.7, ob.r * 0.94, 0.9, 8), steel); cap.position.y = ob.r * 1.6 + 0.4; c.add(cap); g.add(c);
        }
        for (const rp of w.ramps || []) {
          const sh = new T.Shape(); sh.moveTo(-rp.len / 2, 0); sh.lineTo(rp.len / 2, 0); sh.lineTo(rp.len / 2, 3.4); sh.lineTo(-rp.len / 2, 0);
          const geo = new T.ExtrudeGeometry(sh, { depth: rp.wid, bevelEnabled: false }); geo.translate(0, 0, -rp.wid / 2);
          const m = new T.Mesh(geo, plate); m.position.set(rp.x, 0.05, rp.y); m.rotation.y = -Math.atan2(rp.dy, rp.dx); m.castShadow = true; m.receiveShadow = true; g.add(m);
          for (const k of [-1, 1]) { const side = new T.Mesh(new T.BoxGeometry(rp.len, 0.5, 0.6), dark); side.position.set(0, 1.7, k * (rp.wid / 2 + 0.3)); side.rotation.z = Math.atan2(3.4, rp.len); m.add(side); }
          for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const chev = new T.Mesh(new T.BoxGeometry(0.7, 0.1, rp.wid * 0.46), lit(i === 2 ? 0xFF6A3D : 0xE8EEF7)); const u = -rp.len / 2 + (i + 0.9) * rp.len / 3.6; chev.position.set(u + 1.6, (u + rp.len / 2) / rp.len * 3.4 + 0.12, k * rp.wid * 0.2); chev.rotation.z = Math.atan2(3.4, rp.len); chev.rotation.y = k * 0.5; m.add(chev); }
        }
        const vents = [];
        for (const v of w.vents || []) {
          const c = new T.Group(); c.position.set(v.x, 0.06, v.y);
          c.add(new T.Mesh(new T.CylinderGeometry(v.r, v.r, 0.25, 32), dark));
          for (let i = -2; i <= 2; i++) { const bar = new T.Mesh(new T.BoxGeometry(Math.sqrt(1 - (i * 0.36) ** 2) * v.r * 1.7, 0.2, 0.5), plate); bar.position.set(0, 0.2, i * v.r * 0.36); c.add(bar); }
          const ringMat = lit(0x5a2413); const ring = new T.Mesh(new T.TorusGeometry(v.r * 0.92, 0.3, 8, 40), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; c.add(ring);
          const fl = new T.Group(); [[0xFF5A3C, 0.7, 1], [0xFFB45E, 0.8, 0.7], [0xfff7ed, 0.85, 0.4]].forEach(([col, op, s]) => { const cone = new T.Mesh(new T.ConeGeometry(v.r * 0.7 * s, 16 * s, 14), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, toneMapped: false })); cone.position.y = 8 * s; fl.add(cone); }); c.add(fl);
          g.add(c); vents.push({ fl, ringMat });
        }
        return { g, tick(w) { const on = w.ventOn, warn = !on && (w.t % 5) > 4.1, tt = performance.now() * 0.02; for (const v of vents) { v.fl.visible = !!on; if (on) v.fl.scale.set(1 + Math.sin(tt) * 0.1, 1 + Math.sin(tt * 1.7) * 0.18 + Math.random() * 0.1, 1 + Math.cos(tt * 1.3) * 0.1); v.ringMat.color.setHex(on ? 0xfff7ed : warn && Math.sin(tt * 3) > 0 ? 0xFF4D4D : 0x5a2413); } } };
      }

      /* --- asosiy sikl --- */
      let alive = true, last = performance.now(), slowT = 0;
      function frame(now) {
        if (!alive) return; requestAnimationFrame(frame); gov();
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!S.paused) {
          if (S.phase === 'count') {
            S.t += dt * opts.speed; const total = opts.realStart ? 5 : 2;
            const left = Math.ceil(total - S.t); count(left > 0 ? String(left) : '', left > 0 ? `${S.round}-raund · после команды старта роботы ожидают` : '', Math.min(1, S.t / total));
            if (S.t >= total) { S.phase = 'fight'; S.w.started = true; count('', '', 0); call('Бой!', '', 800); for (const [F, r] of pairs()) waves.emit(r.x, RING_Y + 0.2, r.y, F.color, 3, 0.45); }
          } else if (S.phase === 'fight') {
            S.acc += dt * opts.speed; let n = 0;
            while (S.acc >= Sim.DT && n++ < 40 && !S.w.over) {
              const pa = { x: S.A.vx, y: S.A.vy }, pb = { x: S.B.vx, y: S.B.vy };
              Sim.step(S.w); recStep(); S.acc -= Sim.DT;
              const dx = S.B.x - S.A.x, dy = S.B.y - S.A.y, d = Math.hypot(dx, dy);
              if (d < S.A.rad + S.B.rad + 0.3 && !S.A.out && !S.B.out) {
                S.lastContact.a = S.lastContact.b = S.w.t;
                const imp = Math.abs(((pb.x - pa.x) * dx + (pb.y - pa.y) * dy) / d) - Math.abs(((S.B.vx - S.A.vx) * dx + (S.B.vy - S.A.vy) * dy) / d);
                const p = new T.Vector3((S.A.x + S.B.x) / 2, RING_Y + 1.2, (S.A.y + S.B.y) / 2);
                if (imp > 25) { fx.emit(p, Math.min(60, imp * 0.6), Math.min(1.6, imp / 60)); waves.emit(p.x, RING_Y + 0.15, p.z, 0xffffff, 6 + Math.min(12, imp / 8), 0.42); S.shake = Math.min(1.2, imp / 80); S.punch = Math.min(1, imp / 60); }
                else if (Math.random() < 0.08) fx.emit(p, 2, 0.4);
              }
            }
            const evs = S.w.events || [];
            while (S.evIdx < evs.length) { const e = evs[S.evIdx++]; S.roundEvents.push(e); call(e.ability.name + '!', e.robot.name + (e.note ? ' — ' + e.note : ''), 1400); renderPlates(); updHP();
              if (e.ability.id === 'emp') waves.emit(e.robot.x, RING_Y + 0.5, e.robot.y, 0xE8EEF7, 28, 0.6);
              if (e.ability.id === 'fly') fx.emit(new T.Vector3(e.robot.x, RING_Y + 1, e.robot.y), 30, 0.6); }
            if (S.w.over) endRound();
          } else if (S.phase === 'roundEnd') {
            S.t += dt; if (S.t > 3) startRound();
          } else if (S.phase === 'matchEnd') S.t += dt;
          if (S.w && (S.phase === 'fight' || S.phase === 'roundEnd' || S.phase === 'matchEnd')) {
            /* raund tugagan lahza sekinlashtirib ko'rsatiladi */
            if (S.slow > 0) S.slow = Math.max(0, S.slow - dt); const sdt = dt * opts.speed * (S.slow > 0 ? 0.3 : 1);
            if (S.w.over) for (const r of S.w.robots) if (r.out) { r.x += r.vx * sdt; r.y += r.vy * sdt; r.vx *= Math.pow(0.9, sdt * 60); r.vy *= Math.pow(0.9, sdt * 60); }
            syncFighters(sdt);
          }
        }
        for (const P of [PL.e, PL.w]) if (P.lbl && P.r) { const want = P.r.out ? (P.r.ko ? 'Нокаут' : 'Покинул ринг') : (S.w && S.w.started ? P.r.label || '' : 'Ожидает'); if (want !== P.lblSrc) { P.lblSrc = want; P.lbl.textContent = want; } }
        fx.update(dt); fxCold.update(dt); fxHot.update(dt); waves.update(dt); party.update(dt, now / 1000); venue.tick(dt);
        updateCam(dt);
        updKegl();
        slowT -= dt; if (slowT <= 0) { slowT = 0.2; updHP(); updClock(); }
        renderer.render(scene, cam);
      }
      requestAnimationFrame(frame);
      showPre();

      below.append(...infoCards);

      return () => {
        alive = false; clearTimeout(callT); ro.disconnect(); restoreDebris(); for (const F of cache.values()) dropF(F); cache.clear();
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
        renderer.dispose(); renderer.forceContextLoss();
      };
    },
  });
})();
