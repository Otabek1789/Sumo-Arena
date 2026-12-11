/* js/arena.js */
/* 4-bo'lim: Realistik 3D arena — yasalgan robotlar jangi. Fizika: Sim (2D), tasvir: Three.js (sm birlikda). */
(() => {
  const { h, seg } = UI;
  const RING_Y = 2.5, R = 38.5;

  /* ---------- Sahna: dohyo, gilam, chiroqlar, ekran ---------- */
  function noiseCanvas(size, base, amp, seed) {
    const c = Parts3D.util.canvas(size, size), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, size, size);
    let s = seed || 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < size * size / 18; i++) { const v = Math.floor(rnd() * amp); x.fillStyle = `rgba(${v > amp / 2 ? 255 : 0},${v > amp / 2 ? 255 : 0},${v > amp / 2 ? 255 : 0},${0.025 + rnd() * 0.03})`; x.fillRect(rnd() * size, rnd() * size, 2, 2); }
    return { c, x, rnd };
  }
  function buildArena(scene) {
    const T = THREE, U = Parts3D.util, g = new T.Group();
    // dohyo ustki yuzasi: qora mat, oq chegara, shikiri chiziqlari, shina izlari
    const S = 2048, { c, x, rnd } = noiseCanvas(S, '#0d0e10', 60, 11), k = S / (2 * R);
    x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(40,42,46,${0.25 + rnd() * 0.3})`; x.lineWidth = 6 + rnd() * 10; x.beginPath(); const r0 = rnd() * 30 * k; x.arc(S / 2 + (rnd() - 0.5) * 200, S / 2 + (rnd() - 0.5) * 200, r0, rnd() * 6, rnd() * 6 + 1.2); x.stroke(); }
    x.strokeStyle = '#ECEEF1'; x.lineWidth = 2.5 * k; x.beginPath(); x.arc(S / 2, S / 2, (R - 1.25) * k, 0, 7); x.stroke();
    x.fillStyle = '#8A5A34'; for (const sx of [-1, 1]) x.fillRect(S / 2 + (sx < 0 ? -6 : 5) * k, S / 2 - 5 * k, 1 * k, 10 * k);
    const topTex = U.tex(c); topTex.anisotropy = 8;
    const top = new T.Mesh(new T.CircleGeometry(R, 128), new T.MeshPhysicalMaterial({ map: topTex, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.6 }));
    top.rotation.x = -Math.PI / 2; top.position.y = RING_Y + 0.001; top.receiveShadow = true; g.add(top);
    const side = new T.Mesh(new T.CylinderGeometry(R, R + 0.3, RING_Y, 128, 1, true), new T.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.5 }));
    side.position.y = RING_Y / 2; side.castShadow = true; side.receiveShadow = true; g.add(side);
    // gilam
    const M = 1024, m = noiseCanvas(M, '#16191e', 50, 3); const mx = m.x, mk = M / 220;
    mx.strokeStyle = 'rgba(236,238,241,0.5)'; mx.lineWidth = 0.6 * mk; mx.strokeRect(8 * mk, 8 * mk, 204 * mk, 204 * mk);
    mx.strokeStyle = 'rgba(236,238,241,0.16)'; mx.setLineDash([2 * mk, 2 * mk]); mx.beginPath(); mx.arc(M / 2, M / 2, (R + 50) * mk, 0, 7); mx.stroke(); mx.setLineDash([]);
    mx.fillStyle = 'rgba(236,238,241,0.55)'; mx.font = `600 ${7 * mk}px Manrope, Segoe UI, sans-serif`; mx.textAlign = 'center'; mx.fillText('SUMOARENA', M / 2, 200 * mk);
    mx.font = `500 ${3.2 * mk}px JetBrains Mono, monospace`; mx.fillStyle = 'rgba(236,238,241,0.35)'; mx.fillText('MINI-SUMO · Ø 77 SM · 500 G', M / 2, 26 * mk);
    const mat = new T.Mesh(new T.PlaneGeometry(220, 220), new T.MeshStandardMaterial({ map: U.tex(m.c), roughness: 0.92 }));
    mat.rotation.x = -Math.PI / 2; mat.position.y = 0.02; mat.receiveShadow = true; g.add(mat);
    const fl = noiseCanvas(512, '#0b0c0e', 40, 5); const ft = U.tex(fl.c); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(10, 10);
    const floor = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshStandardMaterial({ map: ft, roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    // past to'siq va LED tasma
    for (let i = 0; i < 4; i++) {
      const wall = new T.Mesh(new T.BoxGeometry(240, 9, 2), new T.MeshStandardMaterial({ color: 0x111317, roughness: 0.6 }));
      const a = i * Math.PI / 2; wall.position.set(Math.sin(a) * 121, 4.5, Math.cos(a) * 121); wall.rotation.y = a; wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
      const led = new T.Mesh(new T.BoxGeometry(240, 0.8, 0.3), new T.MeshBasicMaterial({ color: i % 2 ? 0x5B8CFF : 0xFF7A45 }));
      led.position.set(Math.sin(a) * 119.9, 7.2, Math.cos(a) * 119.9); led.rotation.y = a; g.add(led);
    }
    // stadion chiroqlari
    const spots = [];
    for (const [px, pz] of [[-170, -170], [170, -170], [-170, 170], [170, 170]]) {
      const pole = new T.Mesh(new T.CylinderGeometry(1.6, 2, 190, 12), new T.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.6, roughness: 0.4 })); pole.position.set(px, 95, pz); g.add(pole);
      const head = new T.Mesh(new T.BoxGeometry(26, 12, 4), new T.MeshStandardMaterial({ color: 0x15171a, metalness: 0.5, roughness: 0.4 })); head.position.set(px * 0.97, 190, pz * 0.97); head.lookAt(0, 0, 0); g.add(head);
      const glow = new T.Mesh(new T.PlaneGeometry(22, 9), new T.MeshBasicMaterial({ color: 0xfff4e0 })); glow.position.copy(head.position).multiplyScalar(0.985); glow.lookAt(0, 0, 0); g.add(glow);
      const sp = new T.SpotLight(0xfff1dc, 0.55, 0, Math.PI / 9, 0.55, 1); sp.position.copy(head.position); sp.target.position.set(0, RING_Y, 0); g.add(sp, sp.target); spots.push(sp);
    }
    // katta ekran
    const sc = Parts3D.util.canvas(1024, 300), sx = sc.getContext('2d'), st = Parts3D.util.tex(sc);
    const screen = new T.Mesh(new T.PlaneGeometry(110, 32), new T.MeshBasicMaterial({ map: st, toneMapped: false }));
    screen.position.set(0, 58, -200); g.add(screen);
    const frame = new T.Mesh(new T.BoxGeometry(114, 36, 3), new T.MeshStandardMaterial({ color: 0x0d0e11, metalness: 0.4, roughness: 0.5 })); frame.position.set(0, 58, -201.8); g.add(frame);
    const legs = new T.Mesh(new T.BoxGeometry(4, 40, 4), frame.material); legs.position.set(0, 20, -202); g.add(legs);
    scene.add(g);
    scene.background = new T.Color(0x0A0C12); scene.fog = new T.Fog(0x0A0C12, 260, 900);
    function drawScreen(d) {
      const W = 1024, H = 300; sx.fillStyle = '#07080a'; sx.fillRect(0, 0, W, H);
      sx.fillStyle = 'rgba(242,244,247,0.55)'; sx.font = '500 26px JetBrains Mono, monospace'; sx.textAlign = 'center'; sx.fillText(d.round, W / 2, 46);
      sx.font = '700 120px JetBrains Mono, monospace'; sx.fillStyle = '#F2F4F7'; sx.fillText(`${d.a}  :  ${d.b}`, W / 2, 190);
      sx.font = '600 40px Manrope, Segoe UI, sans-serif'; sx.textAlign = 'left'; sx.fillStyle = d.ca; sx.fillText(d.na, 40, 170); sx.textAlign = 'right'; sx.fillStyle = d.cb; sx.fillText(d.nb, W - 40, 170);
      sx.font = '500 30px JetBrains Mono, monospace'; sx.fillStyle = 'rgba(242,244,247,0.7)'; sx.textAlign = 'center'; sx.fillText(d.time, W / 2, 262);
      st.needsUpdate = true;
    }
    return { group: g, drawScreen, spots };
  }

  /* ---------- Uchqunlar ---------- */
  function sparks(scene, color = 0xffc861, size = 0.55) {
    const T = THREE, N = 400, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pts = new T.Points(geo, new T.PointsMaterial({ color, size, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    pts.frustumCulled = false; scene.add(pts); let ptr = 0;
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
    return {
      emit(p, n, power) { for (let k = 0; k < n; k++) { const i = ptr++ % N; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const a = Math.random() * Math.PI * 2, s = (8 + Math.random() * 30) * power; vel[i * 3] = Math.cos(a) * s; vel[i * 3 + 1] = 10 + Math.random() * 35 * power; vel[i * 3 + 2] = Math.sin(a) * s; life[i] = 0.3 + Math.random() * 0.5; } },
      update(dt) { for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt; vel[i * 3 + 1] -= 300 * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; if (pos[i * 3 + 1] < RING_Y) { pos[i * 3 + 1] = RING_Y; vel[i * 3 + 1] *= -0.3; } if (life[i] <= 0) pos[i * 3 + 1] = -999; } geo.attributes.position.needsUpdate = true; },
    };
  }

  /* ---------- 3D robot (jang uchun) ---------- */
  function fighter(spec, scene) {
    const T = THREE, b = Garage.build3D(spec, { wires: true }); b.setShellMode('solid');
    const g = new T.Group(); g.add(b.root); scene.add(g);
    b.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const wheels = [];
    for (const k of ['driveL', 'driveR']) { const hh = b.items[k]; const WR = { wheel: 1.5, wheelPU: 1.5, wheel40: 2.0 }[hh && hh.userData.part]; if (!WR) continue; const obj = hh.children[0]; obj.position.y = WR; obj.children.forEach(c => c.position.y -= WR); wheels.push({ obj, side: k === 'driveL' ? 1 : -1, r: WR }); }
    const coneMat = new T.MeshBasicMaterial({ color: 0xffc861, transparent: true, opacity: 0.0, side: T.DoubleSide, depthWrite: false });
    const cone = new T.Group(); const mkTri = () => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, -0.2, 1, 0, 0.2], 3)); return new T.Mesh(geo, coneMat); };
    const t1 = mkTri(), t2 = mkTri(); t2.rotation.x = Math.PI / 2; cone.add(t1, t2); cone.position.set(3.5, 3.6, 0); g.add(cone);
    const halo = new T.Mesh(new T.RingGeometry(6.5, 7.6, 48), new T.MeshBasicMaterial({ color: 0xF2F4F7, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.06; g.add(halo);
    const shellMats = []; if (b.shell) b.shell.children[0].traverse(o => { if (o.isMesh) shellMats.push(o.material); });
    return { g, b, wheels, cone, coneMat, halo, shellMats, y: RING_Y, vy: 0, tilt: 0, faded: false };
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
      const root = h('div', { class: 'page' }); body.append(root);
      const canvas = h('canvas', { 'aria-label': "3D sumo arenasi. Erkin kamera rejimida sudrab aylantiring." });
      const hud = h('div', { class: 'hud' });
      const ar = h('div', { class: 'arena' }, canvas, hud); root.append(ar);
      const below = h('div', { class: 'below' }); root.append(below);

      /* --- renderer va sahna --- */
      const renderer = new T.WebGLRenderer({ canvas, antialias: !SumoPerf.low });
      renderer.setPixelRatio(SumoPerf.ratio());
      const scene = new T.Scene(); const studio = Parts3D.studio(renderer, scene);
      const gov = SumoPerf.governor(renderer, scene);
      studio.ground.visible = false; studio.key.intensity = 1.25; studio.key.position.set(60, 160, 80);
      Object.assign(studio.key.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 400 }); studio.key.shadow.camera.updateProjectionMatrix();
      const arena = buildArena(scene); const fx = sparks(scene); const fxBlue = sparks(scene, 0x7FD3FF, 0.7); const fxHot = sparks(scene, 0xFF6B35, 0.8);
      const emp = new T.Mesh(new T.RingGeometry(0.9, 1, 64), new T.MeshBasicMaterial({ color: 0x7FD3FF, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false })); emp.rotation.x = -Math.PI / 2; scene.add(emp); let empT = 0;
      const cam = new T.PerspectiveCamera(38, 1, 0.5, 3000);
      const ro = new ResizeObserver(() => { const w = canvas.clientWidth, hh = canvas.clientHeight; if (!w || !hh) return; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }); ro.observe(canvas);

      /* --- holat --- */
      const all = () => G.list().concat(G.BOTS);
      const pick = { a: arg && G.get(arg) ? arg : (G.list()[0] || G.BOTS[0]).id, b: G.BOTS[0].id };
      if (pick.a === pick.b) pick.b = G.BOTS[1].id;
      pick.a2 = (G.BOTS[2] || G.BOTS[0]).id; pick.b2 = (G.BOTS[3] || G.BOTS[1]).id;
      const pickMap = (() => { try { const m = localStorage.getItem('sumolab.pickMap'); localStorage.removeItem('sumolab.pickMap'); return m || ''; } catch (e) { return ''; } })();
      const opts = { map: pickMap, rules: pickMap ? 'battle' : 'sumo', mode: '1v1', realStart: true, rounds: 3, speed: 1, cam: 'tv', cones: true, arcade: true };
      const S = { phase: 'pre', t: 0, round: 0, a: 0, b: 0, w: null, A: null, B: null, FA: null, FB: null, seed: (Date.now() % 100000) | 0, log: [], paused: false, lastContact: { a: -9, b: -9 }, shake: 0, msg: '', sub: '' };
      const STARTS = ['face', 'side', 'back', 'face', 'side'];
      const specOf = (id) => all().find(s => s.id === id);

      /* --- HUD --- */
      const scoreEl = h('div', { class: 'score glass' }), bigEl = h('div', { class: 'big', 'aria-live': 'polite' });
      const statL = h('div', { class: 'rstat l glass' }), statR = h('div', { class: 'rstat r glass' });
      const camSeg = seg({ options: [['tv', 'TV'], ['top', 'Сверху'], ['follow', 'Следить за роботом'], ['free', 'Свободная']], value: opts.cam, onChange: x => { opts.cam = x; } });
      const spdSeg = seg({ options: [['0.5', '0,5×'], ['1', '1×'], ['2', '2×']], value: '1', onChange: x => opts.speed = +x });
      const pauseBtn = UI.btn('Пауза', () => { S.paused = !S.paused; pauseBtn.textContent = S.paused ? 'Продолжить' : 'Пауза'; }, 'sm');
      const coneChk = h('label', { class: 'chk', style: 'margin:0 6px' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => opts.cones = e.target.checked }), 'Лучи датчиков');
      const abar = h('div', { class: 'abar glass' }, pauseBtn, UI.btn('Сменить участников', () => showPre(), 'sm'), spdSeg.el, camSeg.el, coneChk);
      hud.append(scoreEl, statL, statR, bigEl, abar);
      const pre = h('div', { class: 'prematch' }); hud.append(pre);

      function renderScore() {
        if (!S.A) { scoreEl.hidden = true; return; } scoreEl.hidden = false; scoreEl.innerHTML = '';
        scoreEl.append(h('span', { class: 'dot', style: 'background:' + S.A.color }), h('span', { class: 'nm' }, S.A.name), h('span', { class: 'pts' }, `${S.a} : ${S.b}`), h('span', { class: 'nm' }, S.B.name), h('span', { class: 'dot', style: 'background:' + S.B.color }));
      }
      function statHTML(r, el) {
        if (!r) { el.hidden = true; return; } el.hidden = false; const st = r.analysis.stats;
        el.innerHTML = '';
        el.append(h('div', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:6px' }, h('span', { style: `width:10px;height:10px;border-radius:3px;background:${r.color}` }), h('b', null, r.name)),
          h('div', { class: 'mono', style: 'font-size:12px;color:var(--muted);display:grid;grid-template-columns:auto auto;gap:2px 12px' },
            ['Масса', r.analysis.mass + ' г', 'Толкающее усилие', '≈ ' + st.push + ' гс', 'Скорость', st.maxV + ' см/с', "Обнаружение", st.range ? st.range + ' см' : "нет"].map((x, i) => h('span', i % 2 ? { style: 'color:var(--text);text-align:right' } : null, x))),
          h('div', { 'data-lbl': '1', style: 'margin-top:6px;font-size:13px;font-weight:600;min-height:20px' }, ''));
        if (S.w && S.w.arcade && r.abil && r.abil.length) el.append(h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px;margin-top:6px' }, r.abil.map(a => h('span', { class: 'pill ' + (!a.revealed ? 'info' : a.uses > 0 ? 'mid' : 'no'), title: a.revealed ? a.def.desc : 'Sirli qobiliyat — hali ishlatilmagan' }, (a.revealed ? a.def.name : '?') + (a.ok ? '' : ' (ishlamaydi)') + ' · ' + a.uses))));
      }
      function setBig(t, sub) { bigEl.innerHTML = ''; if (t) bigEl.append(t, sub ? h('small', null, sub) : null); }

      /* --- jangchilar tanlovi --- */
      function card(side) {
        const s = specOf(pick[side]); const a = G.analyze(s); const img = h('img', { alt: s.name, style: 'width:100%;aspect-ratio:4/3;max-width:100%;object-fit:contain;border-radius:12px;background:var(--thumb)' });
        setTimeout(() => { const u = G.thumb(s); if (u) img.src = u; }, 20);
        const sel = h('select', { id: 'pick' + side, 'aria-label': (side[0] === 'a' ? 'Синий' : 'Оранжевый') + " робот угла" });
        const mine = G.list(); if (mine.length) sel.append(h('optgroup', { label: 'Мои роботы' }, mine.map(r => h('option', { value: r.id }, r.name))));
        sel.append(h('optgroup', { label: 'Готовые соперники' }, G.BOTS.map(r => h('option', { value: r.id }, r.name))));
        sel.value = s.id; sel.addEventListener('change', () => { pick[side] = sel.value; showPre(); });
        const b = (n, f, t) => { const x = UI.bar(n, 'var(--text)'); x.set(f, t); return x.el; };
        return h('div', { style: 'display:flex;flex-direction:column;gap:8px;min-width:0' }, h('div', { class: 'lbl' }, side[0] === 'a' ? "Синий угол" : 'Оранжевый угол'), sel, img,
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' }, h('b', null, s.name), h('span', { class: 'pill ' + (a.ready ? 'ok' : a.stats.canMove ? 'mid' : 'no') }, a.ready ? 'Готов к бою' : a.stats.canMove ? 'Нарушение правил' : 'Не может двигаться')),
          b('Толкающее усилие', a.stats.push / 650, '≈ ' + a.stats.push + ' гс'), b('Скорость', a.stats.maxV / 120, a.stats.maxV + ' см/с'), b("Обнаружение", a.stats.range / 70, a.stats.range ? a.stats.range + ' см' : "нет"), b('Масса', a.mass / 500, a.mass + ' г'));
      }
      function showPre() {
        S.phase = 'pre'; pre.hidden = false; pre.innerHTML = ''; setBig('');
        const real = h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: opts.realStart, onchange: e => opts.realStart = e.target.checked }), "Реальный старт: ожидание 5 секунд");
        const need = () => Math.ceil(opts.rounds / 2);
        const rNote = h('span', { class: 'mono', style: 'font-size:12px;color:var(--muted)' });
        const setRN = () => rNote.textContent = opts.rounds === 1 ? '1 raund — kim yutsa, o\'sha g\'olib' : `${opts.rounds} raund · birinchi bo'lib ${need()} побед первым одержал победу`;
        const rounds = h('div', { style: 'display:flex;flex-direction:column;gap:4px' }, h('span', { class: 'lbl' }, 'Количество раундов'), seg({ options: [['1', '1'], ['3', '3'], ['5', '5'], ['7', '7'], ['9', '9']], value: String(opts.rounds), onChange: x => { opts.rounds = +x; setRN(); } }).el, rNote); setRN();
        const modeSeg = h('div', { style: 'display:flex;flex-direction:column;gap:4px' }, h('span', { class: 'lbl' }, 'Режим'), seg({ options: [['arcade', 'Аркада (с особыми способностями)'], ['real', 'Реальные правила']], value: opts.arcade ? 'arcade' : 'real', onChange: x => opts.arcade = x === 'arcade' }).el);
        pre.append(h('div', { class: 'box glass' },
          h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:14px' }, h('h2', { style: 'margin:0;font-size:24px;letter-spacing:-.02em' }, 'Выберите участников'), h('a', { href: '#/build/workshop/new-empty', class: 'btn sm' }, 'Создать нового робота')),
          h('div', { style: 'display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap' }, h('span', { class: 'lbl' }, 'Правила'), seg({ options: [['sumo', 'Сумо'], ['battle', 'Бой роботов (оружие)']], value: opts.rules, onChange: x => { opts.rules = x; showPre(); } }).el, opts.rules === 'battle' && window.SumoMaps && SumoMaps.list().length ? seg({ options: [['', 'Карта: стандартная']].concat(SumoMaps.list().map(m => [m.id, m.name])), value: opts.map || '', onChange: x => { opts.map = x; } }).el : null, h('span', { class: 'lbl' }, 'Формат'), seg({ options: [['1v1', '1 на 1'], ['2v2', '2 на 2']], value: opts.mode, onChange: x => { opts.mode = x; showPre(); } }).el),
          h('div', { class: 'vs' }, card('a'), h('div', { class: 'mid' }, 'VS'), card('b')),
          opts.mode === '2v2' ? h('div', { class: 'vs', style: 'margin-top:12px' }, card('a2'), h('div', { class: 'mid' }, '+'), card('b2')) : null,
          h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-top:16px' }, h('div', { style: 'display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end' }, modeSeg, rounds, real),
            UI.btn('Начать поединок', () => startMatch(), 'primary'))));
        if (!G.list().length) pre.querySelector('.box').append(h('p', { class: 'note', style: 'margin-top:12px' }, "Sizda hali saqlangan robot нет — hozircha tayyor raqiblarni urishtirib ko'ring или \"Создать нового робота\" ni bosing."));
      }

      /* --- jang oqimi --- */
      function clearFighters() { arena.group.visible = true; restoreDebris(); if (S.deco) { scene.remove(S.deco.g); S.deco = null; } for (const f of [S.FA, S.FB, S.FA2, S.FB2]) if (f) { scene.remove(f.g); f.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } S.FA = S.FB = S.FA2 = S.FB2 = null; }
      function startMatch() {
        pre.hidden = true; S.a = 0; S.b = 0; S.round = 0; S.log = [];
        const sa = specOf(pick.a), sb = specOf(pick.b);
        clearFighters(); S.FA = fighter(sa, scene); S.FB = fighter(sb, scene);
        S.team2 = opts.mode === '2v2'; if (S.team2) { S.specA2 = specOf(pick.a2); S.specB2 = specOf(pick.b2); S.FA2 = fighter(S.specA2, scene); S.FB2 = fighter(S.specB2, scene); }
        S.specA = sa; S.specB = sb; startRound();
      }
      function startRound() {
        S.round++; S.seed = (S.seed * 48271 + 11) % 2147483647;
        restoreDebris(); S.battle = opts.rules === 'battle'; const cm = S.battle && opts.map && window.SumoMaps ? SumoMaps.get(opts.map) : null; const w = Sim.world({ seed: S.seed, limit: S.battle ? 90 : 30, started: false, arcade: opts.arcade, battle: S.battle, R: S.battle ? (cm ? cm.R : 140) : 38.5 }); arena.group.scale.set(S.battle ? (cm ? cm.R : 140) / 38.5 : 1, 1, S.battle ? (cm ? cm.R : 140) / 38.5 : 1); arena.group.visible = !S.battle;
        if (S.deco) { scene.remove(S.deco.g); S.deco = null; }
        if (S.battle) {
          w.obst = [{ x: -53, y: -53, r: 7 }, { x: 53, y: -53, r: 7 }, { x: -53, y: 53, r: 7 }, { x: 53, y: 53, r: 7 }, { x: 0, y: 0, r: 9 }];
          w.ramps = [{ x: -95, y: 0, dx: 1, dy: 0, len: 25, wid: 22 }, { x: 95, y: 0, dx: -1, dy: 0, len: 25, wid: 22 }, { x: 0, y: -98, dx: 0, dy: 1, len: 25, wid: 22 }, { x: 0, y: 98, dx: 0, dy: -1, len: 25, wid: 22 }];
          w.vents = [{ x: -63, y: 0, r: 11 }, { x: 63, y: 0, r: 11 }];
          if (cm) { w.obst = cm.obst; w.ramps = cm.ramps; w.vents = cm.vents; }
          S.deco = buildDeco(w); scene.add(S.deco.g);
        }
        w.spread = S.battle; recStart(); S.evIdx = 0; S.roundEvents = [];
        const A = G.simConfig(S.specA, { name: S.specA.name, color: S.specA.color === S.specB.color ? '#5B8CFF' : S.specA.color });
        const B = G.simConfig(S.specB, { name: S.specB.name, color: S.specA.color === S.specB.color ? '#FF7A45' : S.specB.color });
        if (S.team2) {
          const A2 = G.simConfig(S.specA2, { name: S.specA2.name, color: '#8FB0FF' }), B2 = G.simConfig(S.specB2, { name: S.specB2.name, color: '#FFA37A' });
          A.color = '#5B8CFF'; B.color = '#FF7A45'; A.team = A2.team = 0; B.team = B2.team = 1;
          w.robots = [A, A2, B, B2]; Sim.place4(w, [A, A2], [B, B2]); S.A2 = A2; S.B2 = B2;
        } else { S.A2 = S.B2 = null; w.robots = [A, B]; Sim.place(w, A, B, STARTS[(S.round - 1) % STARTS.length]); }
        if (S.battle) for (const rb of w.robots) { rb.x *= 3; rb.y *= 2; }
        S.w = w; S.A = A; S.B = B; S.t = 0; S.phase = 'count'; S.lastContact = { a: -9, b: -9 }; S.acc = 0;
        for (const F of [S.FA, S.FB, S.FA2, S.FB2].filter(Boolean)) { F.y = RING_Y; F.vy = 0; F.tilt = 0; F.g.rotation.set(0, 0, 0); }
        statHTML(A, statL); statHTML(B, statR); renderScore(); syncFighters(0);
        if (opts.cam === 'tv') S.camT = 0;
      }
      function endRound() {
        saveReplay();
        const w = S.w, win = S.team2 ? (w.winnerTeam === 0 ? S.A : w.winnerTeam === 1 ? S.B : null) : w.winner, loser = win ? (win === S.A ? S.B : S.A) : null;
        if (win === S.A) S.a++; else if (win === S.B) S.b++;
        const selfOut = loser ? (w.t - S.lastContact[loser === S.A ? 'a' : 'b'] > 1.2) : false;
        const notes = win ? (S.team2 ? ['Командный бой: очко получает команда, у которой на ринге остался хотя бы один робот.'] : explain(win, loser, selfOut)) : ["Время вышло — никто не покинул ринг."];
        if (S.w.battle) S.w.robots.forEach(rb => notes.push(`${rb.name}: нанёс ${Math.round(rb.dmgDealt || 0)} урона, остаток прочности ${Math.max(0, Math.round(rb.hp))} из ${Math.round(rb.maxHp)}${rb.ko ? ' — выведен из строя' : ''}.`));
        S.roundEvents.forEach(e => notes.push(`${e.robot.name}: «${e.ability.name}» — способность применена${e.note ? ' — ' + e.note : ''}. ${e.ability.science}`));
        S.log.push({ round: S.round, winner: win ? win.name : null, reason: w.reason, t: w.t, notes });
        renderScore(); renderLog();
        const need = Math.ceil(opts.rounds / 2);
        const over = S.a >= need || S.b >= need || S.round >= opts.rounds + 2;
        if (win) setBig('Юко!', `${S.team2 ? (win === S.A ? 'Синяя команда' : 'Оранжевая команда') : win.name} получил очко · ${w.t.toFixed(1)} с`); else setBig('Ничья', w.reason);
        S.phase = over ? 'matchEnd' : 'roundEnd'; S.t = 0;
        if (over) {
          const champ = S.a > S.b ? S.A : S.b > S.a ? S.B : null;
          setTimeout(() => { if (S.phase === 'matchEnd') setBig(champ ? (S.team2 ? (champ === S.A ? 'Синяя команда' : 'Оранжевая команда') : champ.name) + ' победил!' : 'Ничья', `Счёт ${S.a} : ${S.b}`); }, 1600);
          if (!S.specA.bot && window.Abilities) { const aA = S.A.analysis, aB = S.B.analysis; const fresh = Abilities.recordMatch({ won: champ === S.A, mass: aA.mass, myPush: aA.stats.push, oppPush: aB.stats.push, oppPoints: S.b, rounds: S.round }); fresh.forEach((x, i) => setTimeout(() => G.toast(`Открыта новая секретная способность: ${x.name}!`), 2400 + i * 2600)); }
        }
      }
      function syncFighters(dt) {
        if (S.deco && S.w) S.deco.tick(S.w);
        stepDebris(dt);
        const pairs = [[S.FA, S.A], [S.FB, S.B]].concat(S.team2 ? [[S.FA2, S.A2], [S.FB2, S.B2]] : []);
        for (const [F, r] of pairs) {
          if (!F || !r) continue;
          const RR = S.w ? S.w.R : R; let d = Math.hypot(r.x, r.y);
          /* qulagan robot gilamda, ring yonida to'xtaydi */
          if (r.out && d > RR + 16) { r.x *= (RR + 16) / d; r.y *= (RR + 16) / d; r.vx = r.vy = 0; d = RR + 16; }
          if (r.out && F.y <= 0.03) { r.vx *= 0.8; r.vy *= 0.8; }
          if (d > RR - 0.5 && r.out && !r.ko) { F.vy -= 600 * dt; F.y = Math.max(0.02, F.y + F.vy * dt); F.tilt = Math.min(0.75, F.tilt + dt * 2.2); }
          const flyY = r.fly > 0 ? Math.sin(Math.PI * (1 - r.fly / (r.flyDur || 1))) * 32 : 0;
          if (r.ko && !F.blown) blow(F, r);
          if (F.b && F.b.items && F.b.items.weapon) F.b.items.weapon.userData.firing = !!(r.bw && r.bw.fire > 0);
          const flp = r.bw && r.bw.flip > 0 ? Math.sin(Math.PI * (1 - r.bw.flip / 0.8)) : 0;
          F.g.position.set(r.x, F.y + flyY + flp * 16, r.y); F.g.rotation.set(0, -r.a, 0); F.g.rotateZ(-F.tilt + (r.fly > 0 ? -0.25 : 0) - flp * 0.9);
          const fxr = r.fx || {};
          F.halo.material.opacity += ((fxr.anchor ? 0.9 : 0) - F.halo.material.opacity) * Math.min(1, dt * 8);
          const fade = !!fxr.stealth; if (fade !== F.faded) { F.faded = fade; F.shellMats.forEach(m => { m.transparent = fade; m.opacity = fade ? 0.18 : 1; m.depthWrite = !fade; }); }
          if (fxr.stun && Math.random() < 0.5) fxBlue.emit(new T.Vector3(r.x, RING_Y + 4, r.y), 2, 0.5);
          if ((fxr.force > 1.2 || fxr.speed > 1.3) && Math.random() < 0.6) fxHot.emit(new T.Vector3(r.x - Math.cos(r.a) * 5, RING_Y + 1, r.y - Math.sin(r.a) * 5), 2, 0.35);
          const c = Math.cos(r.a), s = Math.sin(r.a), vAl = r.vx * c + r.vy * s;
          for (const wh of F.wheels) wh.obj.rotation.z -= (vAl + wh.side * -r.w * 4.4) * dt / wh.r;
          const seen = r.sensors && r.sensors.seen, range = Math.max(1, r.attackDist);
          F.cone.visible = opts.cones && r.attackDist > 0 && !r.out; F.cone.scale.set(range, 1, range * Math.tan(r.cone) * 5);
          F.coneMat.opacity = seen ? 0.32 : 0.1; F.coneMat.color.set(seen ? 0xffc861 : 0xffffff);
        }
      }
      function renderLog() {
        below.innerHTML = '';
        if (!S.log.length) return;
        const c = h('div', { class: 'card read', style: 'grid-column:1/-1' }, h('h3', null, 'Раунды и анализ'));
        S.log.forEach(l => c.append(h('div', { style: 'padding:8px 0;border-top:1px solid var(--line)' }, h('div', { style: 'display:flex;justify-content:space-between;gap:10px' }, h('b', null, `${l.round}-raund: ${l.winner ? l.winner + ' победил' : 'ничья'}`), h('span', { class: 'mono', style: 'color:var(--dim);font-size:12px' }, l.t.toFixed(1) + ' s · ' + l.reason)),
          h('ul', { style: 'margin:6px 0 0;padding-left:18px;color:var(--muted);font-size:14px' }, l.notes.map(n => h('li', null, n))))));
        c.append(h('div', { class: 'btns', style: 'margin-top:10px' }, h('a', { class: 'btn sm', href: '#/build/workshop/' + S.specA.id, hidden: !!S.specA.bot }, S.specA.name + ' — редактировать'), UI.btn('Повторить бой', () => startMatch(), 'sm primary')));
        below.append(c);
      }

      /* --- kamera --- */
      const camPos = new T.Vector3(0, 90, 150), camLook = new T.Vector3(0, RING_Y, 0); cam.position.copy(camPos); cam.lookAt(camLook);
      const free = { th: 0.6, ph: 0.95, r: 140, drag: null };
      canvas.addEventListener('pointerdown', e => { if (opts.cam !== 'free') return; free.drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', e => { if (!free.drag) return; free.th -= (e.clientX - free.drag.x) * 0.006; free.ph = Math.max(0.2, Math.min(1.45, free.ph - (e.clientY - free.drag.y) * 0.006)); free.drag = { x: e.clientX, y: e.clientY }; });
      canvas.addEventListener('pointerup', () => free.drag = null);
      canvas.addEventListener('wheel', e => { if (opts.cam !== 'free') return; e.preventDefault(); free.r = Math.max(40, Math.min(400, free.r * Math.exp(e.deltaY * 0.001))); }, { passive: false });
      let tvA = 0.4;
      function updateCam(dt, time) {
        const kc = S.w && S.w.battle ? 3.4 * S.w.R / 140 : 1;
        const tgtPos = new T.Vector3(), tgtLook = new T.Vector3(0, RING_Y, 0);
        const mid = S.A ? new T.Vector3((S.A.x + S.B.x) / 2, RING_Y, (S.A.y + S.B.y) / 2) : new T.Vector3(0, RING_Y, 0);
        if (opts.cam === 'tv' || S.phase === 'pre') { tvA += dt * (S.phase === 'pre' ? 0.08 : 0.05); tgtPos.set(Math.sin(tvA) * 118 * kc, 66 * kc, Math.cos(tvA) * 118 * kc); tgtLook.lerp(mid, 0.5); }
        else if (opts.cam === 'top') { tgtPos.set(mid.x * 0.3, 150 * kc, mid.z * 0.3 + 28); tgtLook.set(mid.x * 0.3, RING_Y, mid.z * 0.3); }
        else if (opts.cam === 'follow' && S.A) { const a = S.A.a; tgtPos.set(S.A.x - Math.cos(a) * 38, 22, S.A.y - Math.sin(a) * 38); tgtLook.set(S.A.x + Math.cos(a) * 12, RING_Y + 3, S.A.y + Math.sin(a) * 12); }
        else { tgtPos.set(Math.sin(free.th) * Math.sin(free.ph) * free.r, Math.cos(free.ph) * free.r + RING_Y, Math.cos(free.th) * Math.sin(free.ph) * free.r); }
        const k = opts.cam === 'free' ? 1 : 1 - Math.exp(-dt * 3);
        camPos.lerp(tgtPos, k); camLook.lerp(tgtLook, k);
        cam.position.copy(camPos);
        if (S.shake > 0) { cam.position.x += (Math.random() - 0.5) * S.shake; cam.position.y += (Math.random() - 0.5) * S.shake; S.shake = Math.max(0, S.shake - dt * 6); }
        cam.lookAt(camLook);
      }




      /* ---------- Запись боёв для «Повтора» ---------- */
      function recStart() { S.rec = { n: 0, frames: [], saved: false }; }
      function recStep() {
        const Rc = S.rec; if (!Rc || !S.w) return;
        if ((Rc.n++ & 7) === 0) Rc.frames.push([+S.w.t.toFixed(2), S.w.robots.map(r => [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.a * 100) / 100, Math.round(r.hp || 0), r.out ? 1 : 0, (r.bw && r.bw.flip > 0) ? 1 : 0, (r.bw && r.bw.fire > 0) ? 1 : 0])]);
      }
      function saveReplay() {
        const Rc = S.rec, w = S.w; if (!Rc || Rc.saved || !w || Rc.frames.length < 2) return; Rc.saved = true;
        const data = { id: 'r' + Date.now().toString(36), date: Date.now(), battle: !!w.battle, R: w.R || 38.5, obst: w.obst || [], ramps: w.ramps || [], vents: w.vents || [],
          robots: w.robots.map(r => ({ name: r.name, color: r.color || '#888888', team: r.team == null ? -1 : r.team, maxHp: Math.round(r.maxHp || 0) })), winner: w.winner ? w.winner.name : null, reason: w.reason || '', frames: Rc.frames };
        try { const l = JSON.parse(localStorage.getItem('sumolab.replays') || '[]'); l.unshift(data); while (l.length > 4) l.pop(); localStorage.setItem('sumolab.replays', JSON.stringify(l)); }
        catch (e) { try { localStorage.setItem('sumolab.replays', JSON.stringify([data])); } catch (e2) { } }
      }
      /* ---------- Разлёт деталей при нокауте (только «Бой роботов») ---------- */
      S.debris = S.debris || []; S.fx = S.fx || [];
      function restoreDebris() {
        for (const d of S.debris) { d.parent.add(d.o); d.o.position.copy(d.pos); d.o.rotation.copy(d.rot); d.o.scale.copy(d.sc); }
        S.debris = []; for (const f of S.fx) scene.remove(f.m); S.fx = [];
        for (const F of [S.FA, S.FB, S.FA2, S.FB2]) if (F) F.blown = false;
      }
      function blow(F, rb) {
        F.blown = true; const T = THREE;
        for (const k of Object.keys(F.b.items || {})) {
          if (/^(chassis|base|plate)$/.test(k)) continue; const o = F.b.items[k]; if (!o || !o.parent) continue;
          const d = { o, parent: o.parent, pos: o.position.clone(), rot: o.rotation.clone(), sc: o.scale.clone() };
          scene.attach(o); const a = Math.random() * 6.283, sp = 25 + Math.random() * 45;
          d.v = new T.Vector3(Math.cos(a) * sp, 60 + Math.random() * 60, Math.sin(a) * sp); d.w = new T.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12); S.debris.push(d);
        }
        const bm = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
        const fire = new T.Mesh(new T.SphereGeometry(3, 16, 12), bm(0xfb923c, 0.95)); fire.position.set(rb.x, RING_Y + 3, rb.y); scene.add(fire); S.fx.push({ m: fire, t: 0, kind: 'fire' });
        const core = new T.Mesh(new T.SphereGeometry(1.8, 12, 10), bm(0xfff7ed, 1)); core.position.copy(fire.position); scene.add(core); S.fx.push({ m: core, t: 0, kind: 'core' });
        for (let i = 0; i < 4; i++) { const sm = new T.Mesh(new T.SphereGeometry(2.4, 10, 8), bm(0x6b7280, 0.5)); sm.position.set(rb.x + (Math.random() - 0.5) * 6, RING_Y + 4, rb.y + (Math.random() - 0.5) * 6); scene.add(sm); S.fx.push({ m: sm, t: -i * 0.08, kind: 'smoke' }); }
        for (let i = 0; i < 16; i++) { const sp = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.5), bm(0xfbbf24, 1)); sp.position.set(rb.x, RING_Y + 3, rb.y); const a = Math.random() * 6.283, v = 40 + Math.random() * 70; scene.add(sp); S.fx.push({ m: sp, t: 0, kind: 'spark', v: new T.Vector3(Math.cos(a) * v, 40 + Math.random() * 60, Math.sin(a) * v) }); }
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
          else if (f.kind === 'spark') { f.m.position.addScaledVector(f.v, dt); f.v.y -= 260 * dt; if (f.m.position.y < RING_Y + 0.3) { f.m.position.y = RING_Y + 0.3; f.v.set(0, 0, 0); } f.m.material.opacity = Math.max(0, 1 - u / 0.9); f.m.visible = u < 0.9; }
        }
      }
      /* ---------- Декорации боевой арены: рампы, колонны, огненные форсунки ---------- */
      function buildDeco(w) {
        const T = THREE, g = new T.Group(); g.position.y = RING_Y;
        const std = (c, m, ro) => new T.MeshStandardMaterial({ color: c, metalness: m == null ? 0.5 : m, roughness: ro == null ? 0.5 : ro });
        { const RF = w.R * 1.25, N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), c = N / 2, k = w.R / RF, ci = c * k;
          x.fillStyle = '#14171c'; x.beginPath(); x.arc(c, c, c, 0, 7); x.fill();
          const gr = x.createRadialGradient(c, c, 0, c, c, ci); gr.addColorStop(0, '#2e343d'); gr.addColorStop(1, '#1f242b'); x.fillStyle = gr; x.beginPath(); x.arc(c, c, ci, 0, 7); x.fill();
          x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 3; for (const f of [0.2, 0.4, 0.6, 0.8]) { x.beginPath(); x.arc(c, c, ci * f, 0, 7); x.stroke(); }
          for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(i * Math.PI / 6) * ci, c + Math.sin(i * Math.PI / 6) * ci); x.stroke(); }
          x.lineWidth = ci * 0.035; for (let i = 0; i < 72; i++) { x.strokeStyle = i % 2 ? '#eab308' : '#0f1216'; x.beginPath(); x.arc(c, c, ci * 0.975, i * Math.PI / 36, (i + 1) * Math.PI / 36); x.stroke(); }
          x.strokeStyle = 'rgba(234,179,8,0.35)'; x.lineWidth = 6; x.beginPath(); x.arc(c, c, ci * 0.12, 0, 7); x.stroke();
          const floor = new T.Mesh(new T.CircleGeometry(RF, 96), new T.MeshStandardMaterial({ map: new T.CanvasTexture(cv), roughness: 0.65, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; g.add(floor);
          const ground = new T.Mesh(new T.CircleGeometry(w.R * 5, 64), new T.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.3; g.add(ground);
          const wall = new T.Mesh(new T.CylinderGeometry(w.R + 1, w.R + 1, 7, 96, 1, true), new T.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.5, side: T.DoubleSide })); wall.position.y = 3.5; g.add(wall);
          const rim = new T.Mesh(new T.TorusGeometry(w.R + 1, 0.9, 8, 120), new T.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })); rim.rotation.x = Math.PI / 2; rim.position.y = 7; g.add(rim); }
        const dark = std(0x1f2937, 0.6, 0.5), amber = std(0xf59e0b, 0.3, 0.5), hazard = std(0xfacc15, 0.2, 0.6), steel = std(0x94a3b8, 0.8, 0.35);
        for (const ob of w.obst || []) {
          const c = new T.Group(); c.position.set(ob.x, 0, ob.y);
          const body = new T.Mesh(new T.CylinderGeometry(ob.r, ob.r * 1.08, ob.r * 1.6, 28), dark); body.position.y = ob.r * 0.8; c.add(body);
          for (const yy of [ob.r * 0.3, ob.r * 0.9, ob.r * 1.4]) { const st = new T.Mesh(new T.CylinderGeometry(ob.r * 1.02, ob.r * 1.02, 0.7, 28), hazard); st.position.y = yy; c.add(st); }
          const cap = new T.Mesh(new T.CylinderGeometry(ob.r * 0.8, ob.r, 0.6, 28), steel); cap.position.y = ob.r * 1.6 + 0.2; c.add(cap); g.add(c);
        }
        for (const rp of w.ramps || []) {
          const sh = new T.Shape(); sh.moveTo(-rp.len / 2, 0); sh.lineTo(rp.len / 2, 0); sh.lineTo(rp.len / 2, 3.4); sh.lineTo(-rp.len / 2, 0);
          const geo = new T.ExtrudeGeometry(sh, { depth: rp.wid, bevelEnabled: false }); geo.translate(0, 0, -rp.wid / 2);
          const m = new T.Mesh(geo, amber); m.position.set(rp.x, 0.05, rp.y); m.rotation.y = -Math.atan2(rp.dy, rp.dx); g.add(m);
          for (const k of [-1, 1]) { const side = new T.Mesh(new T.BoxGeometry(rp.len, 0.5, 0.6), dark); side.position.set(0, 1.7, k * (rp.wid / 2 + 0.3)); side.rotation.z = Math.atan2(3.4, rp.len); m.add(side); }
          for (let i = 0; i < 4; i++) { const chev = new T.Mesh(new T.BoxGeometry(0.9, 0.12, rp.wid * 0.9), dark); const u = -rp.len / 2 + (i + 0.6) * rp.len / 4.2; chev.position.set(u, (u + rp.len / 2) / rp.len * 3.4 + 0.1, 0); chev.rotation.z = Math.atan2(3.4, rp.len); m.add(chev); }
        }
        const vents = [];
        for (const v of w.vents || []) {
          const c = new T.Group(); c.position.set(v.x, 0.06, v.y);
          const plate = new T.Mesh(new T.CylinderGeometry(v.r, v.r, 0.25, 32), dark); c.add(plate);
          const ringMat = new T.MeshBasicMaterial({ color: 0xf97316 }); const ring = new T.Mesh(new T.TorusGeometry(v.r * 0.85, 0.3, 8, 40), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; c.add(ring);
          const fl = new T.Group(); [[0xf97316, 0.7, 1], [0xfacc15, 0.8, 0.7], [0xfff7ed, 0.85, 0.4]].forEach(([col, op, s]) => { const cone = new T.Mesh(new T.ConeGeometry(v.r * 0.7 * s, 16 * s, 14), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); cone.position.y = 8 * s; fl.add(cone); }); c.add(fl);
          g.add(c); vents.push({ fl, ringMat });
        }
        return { g, tick(w) { const on = w.ventOn, warn = !on && (w.t % 5) > 4.1, tt = performance.now() * 0.02; for (const v of vents) { v.fl.visible = !!on; if (on) v.fl.scale.set(1 + Math.sin(tt) * 0.1, 1 + Math.sin(tt * 1.7) * 0.18 + Math.random() * 0.1, 1 + Math.cos(tt * 1.3) * 0.1); v.ringMat.color.setHex(on ? 0xfff7ed : warn && Math.sin(tt * 3) > 0 ? 0xef4444 : 0x7c2d12); } } };
      }
      const hpEl = h('div', { style: 'position:absolute;left:50%;top:72px;transform:translateX(-50%);display:flex;gap:16px;padding:8px 14px;font-size:12px;flex-wrap:wrap;justify-content:center;max-width:94%;pointer-events:none;z-index:2;background:rgba(15,23,42,.9);color:#f8fafc;border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.35)' }); hud.append(hpEl);
      function updHP() {
        hpEl.hidden = !(S.w && S.w.battle); if (hpEl.hidden) return; hpEl.innerHTML = '';
        for (const r of S.w.robots) { const f = Math.max(0, r.hp / r.maxHp); hpEl.append(h('div', { style: 'min-width:130px;padding-left:8px;border-left:4px solid ' + (r === S.B || r === S.B2 ? '#fb923c' : '#60a5fa') }, h('div', { style: 'font-weight:600' }, r.name + (r.ko ? ' · нокаут' : '')), h('div', { style: 'height:6px;border-radius:3px;background:rgba(255,255,255,.15);margin-top:3px' }, h('div', { style: `height:100%;border-radius:3px;width:${(f * 100).toFixed(0)}%;background:${f > 0.5 ? '#22c55e' : f > 0.25 ? '#f59e0b' : '#ef4444'}` })), h('div', { class: 'mono', style: 'color:#cbd5e1' }, Math.max(0, Math.round(r.hp)) + '/' + Math.round(r.maxHp) + ' ед.'))); }
      }
      /* --- asosiy sikl --- */
      let alive = true, last = performance.now(), scrT = 0, lastScreen = '';
      function frame(now) {
        if (!alive) return; requestAnimationFrame(frame); gov();
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!S.paused) {
          if (S.phase === 'count') {
            S.t += dt * opts.speed; const total = opts.realStart ? 5 : 2;
            const left = Math.ceil(total - S.t); setBig(left > 0 ? String(left) : '', left > 0 ? `${S.round}-raund · после команды старта роботы ожидают` : '');
            if (S.t >= total) { S.phase = 'fight'; S.w.started = true; setBig('Бой!'); setTimeout(() => { if (S.phase === 'fight') setBig(''); }, 700); }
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
                if (imp > 25) { fx.emit(p, Math.min(60, imp * 0.6), Math.min(1.6, imp / 60)); S.shake = Math.min(1.2, imp / 80); }
                else if (Math.random() < 0.08) fx.emit(p, 2, 0.4);
              }
            }
            const evs = S.w.events || [];
            while (S.evIdx < evs.length) { const e = evs[S.evIdx++]; S.roundEvents.push(e); setBig(e.ability.name + '!', e.robot.name + (e.note ? ' — ' + e.note : '')); clearTimeout(S.bigT); S.bigT = setTimeout(() => { if (S.phase === 'fight') setBig(''); }, 1300); statHTML(S.A, statL); statHTML(S.B, statR);
              if (e.ability.id === 'emp') { emp.position.set(e.robot.x, RING_Y + 0.5, e.robot.y); empT = 0.6; }
              if (e.ability.id === 'fly') fx.emit(new T.Vector3(e.robot.x, RING_Y + 1, e.robot.y), 30, 0.6); }
            if (S.w.over) endRound();
          } else if (S.phase === 'roundEnd') {
            S.t += dt; if (S.t > 2.6) startRound();
          }
          if (S.w && (S.phase === 'fight' || S.phase === 'roundEnd' || S.phase === 'matchEnd')) {
            if (S.w.over) { const sdt = dt * opts.speed; for (const r of S.w.robots) if (r.out) { r.x += r.vx * sdt; r.y += r.vy * sdt; r.vx *= 0.9; r.vy *= 0.9; } }
            syncFighters(dt * opts.speed);
          }
        }
        if (S.A) for (const [r, el] of [[S.A, statL], [S.B, statR]]) { const l = el.querySelector('[data-lbl]'); if (l) l.textContent = r.out ? 'Покинул ринг' : (S.w && S.w.started ? r.label || '' : 'Ожидает'); }
        fx.update(dt); fxBlue.update(dt); fxHot.update(dt);
        if (empT > 0) { empT -= dt; const k = 1 - empT / 0.6; emp.scale.setScalar(2 + k * 26); emp.material.opacity = (1 - k) * 0.8; } else emp.material.opacity = 0;
        updateCam(dt, now / 1000);
        scrT -= dt;
        if (scrT <= 0) {
          scrT = 0.25; updHP(); const d = S.A ? { na: S.A.name, nb: S.B.name, ca: S.A.color, cb: S.B.color, a: S.a, b: S.b, round: S.phase === 'pre' ? 'ВЫБОР УЧАСТНИКОВ' : `${S.round}-RAUND`, time: S.w ? S.w.t.toFixed(1) + ' s' : '' } : { na: 'Синий', nb: 'Оранжевый', ca: '#5B8CFF', cb: '#FF7A45', a: 0, b: 0, round: 'SUMOARENA', time: '' };
          const key = JSON.stringify(d); if (key !== lastScreen) { lastScreen = key; arena.drawScreen(d); }
        }
        renderer.render(scene, cam);
      }
      requestAnimationFrame(frame);
      renderScore(); statHTML(null, statL); statHTML(null, statR); showPre();

      below.append(h('div', { class: 'card read' }, h('h3', null, 'Как работает арена?'), h('p', null, "Масса, сила толкания, скорость и возможности датчиков рассчитываются по деталям, выбранным в мастерской. Робот без датчика линии не заметит край, без датчика расстояния — соперника, а без драйвера моторов вообще не сможет двигаться.")),
        h('div', { class: 'card read' }, h('h3', null, 'Правила'), h('ul', null, h('li', null, "После команды старта роботы выжидают 5 секунд."), h('li', null, "Если робот покидает ринг, соперник получает очко (юко)."), h('li', null, "Побеждает робот, выигравший два раунда из трёх. Если за 30 секунд никто не покинул ринг, объявляется ничья."))));

      return () => { alive = false; ro.disconnect(); clearFighters(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); renderer.dispose(); renderer.forceContextLoss(); };
    },
  });
})();

