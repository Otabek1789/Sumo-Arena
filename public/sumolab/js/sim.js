/* js/sim.js */
/* Симулятор сумо-сражения (2D). Единицы: см, с, кг. Одинаковое начальное значение даёт одинаковый результат. */
const Sim = (() => {
  const G = 981, DT = 1 / 120;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  function rng(seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  const STRATS = {
    charge: { name: 'Атака (прямая)', desc: "Как только робот обнаруживает соперника, он атакует по прямой на полной скорости. Если цель не найдена, он поворачивается на месте и продолжает поиск." },
    dodge: { name: "Обход с атакой сбоку", desc: "В начале матча робот смещается в сторону, затем разворачивается и атакует соперника сбоку." },
    ramper: { name: 'Атака с рампы', desc: "Едет к ближайшей рампе, въезжает на неё на полной скорости и обрушивается на соперника сверху. Работает только в арене боя роботов." },
    pillar: { name: 'Круг у колонны', desc: "Кружит вокруг колонны, прячась от обзора, и атакует, когда соперник подходит ближе 40 см." },
    ventTrap: { name: 'Загнать в огонь', desc: "Заходит за спину так, чтобы соперник оказался между роботом и огненной форсункой, и толкает его в огонь." },
    flipper: { name: 'Подбрасыватель: удар и отход', desc: "Заходит на соперника, бьёт подбрасывателем и сразу отъезжает назад, чтобы не попасть под ответный удар, затем заходит снова." },
    spin: { name: 'Радар на месте', desc: "Вращается на месте и ищет соперника. Заметив — сразу атакует. Подходит для роботов с узким датчиком." },
    zigzag: { name: 'Зигзаг', desc: "Едет по змейке, расширяя зону поиска, а при обнаружении соперника бросается вперёд." },
    patrol: { name: 'Патруль по кругу', desc: "Объезжает центр ринга по дуге, держась подальше от края, и атакует в момент обнаружения." },
    hunter: { name: 'Охотник', desc: "Запоминает, с какой стороны видел соперника в последний раз, и разворачивается туда." },
    ambush: { name: 'Засада', desc: "Стоит почти неподвижно и медленно поворачивается, атакуя только если соперник подошёл близко." },
    rush: { name: 'Рывок на старте', desc: "В первые секунды мчится вперёд на полной скорости, затем переходит к обычной атаке." },
    counter: { name: 'Ожидание и контратака', desc: "Остаётся в центре и поворачивается к сопернику. Если тот быстро приближается, робот уклоняется и атакует сбоку." },
  };

  function robot(o) {
    const r = Object.assign({
      name: 'Робот', color: '#3b82f6', x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0,
      mass: 0.5, half: 5, speed: 6, attackDist: 45, strategy: 'charge', wedge: true, cone: 12 * Math.PI / 180,
    }, o);
    r.rad = r.half * 1.1; r.out = false; r.fall = 0; r.st = {}; r.gripMul = 1; r.label = ''; r.trail = [];
    r.maxV = 30 + r.speed * 9;
    r.maxW = 5 + r.speed * 0.45;
    r.grip = 0.9 * r.mass * G;
    r.motorF = r.grip * (1.9 - 0.11 * r.speed); // to'xtab turgandagi (stall) kuch: sekin reduktor — kuchliroq
    return r;
  }

  function world(o = {}) {
    return Object.assign({ R: 38.5, border: 2.5, robots: [], obstacles: [], t: 0, limit: 25, started: true, over: false, winner: null, rng: rng(o.seed || 1) }, o);
  }

  /* Начальное положение: лицом к лицу, боком или спиной */
  function place(w, a, b, start = 'face') {
    const n = () => (w.rng() - 0.5) * 0.12;
    const d = 11.5;
    Object.assign(a, { x: -d, y: (w.rng() - 0.5) * 2, vx: 0, vy: 0, w: 0 });
    Object.assign(b, { x: d, y: (w.rng() - 0.5) * 2, vx: 0, vy: 0, w: 0 });
    if (start === 'face') { a.a = 0 + n(); b.a = Math.PI + n(); }
    else if (start === 'side') { a.a = -Math.PI / 2 + n(); b.a = Math.PI / 2 + n(); }
    else { a.a = Math.PI + n(); b.a = 0 + n(); }
  }

  /* ---------- Режим «Бой роботов»: прочность и оружие ---------- */
  function arenaHazards(w, rs, dt, hit) {
    if (w.obst) for (const r of rs) {
      if (r.out || r.dummy) continue; r.pilCd = (r.pilCd || 0) - dt;
      for (const ob of w.obst) { const dx = r.x - ob.x, dy = r.y - ob.y, d = Math.hypot(dx, dy) || 0.01, mn = ob.r + r.rad; if (d < mn) { const nx = dx / d, ny = dy / d; r.x = ob.x + nx * mn; r.y = ob.y + ny * mn; const vn = r.vx * nx + r.vy * ny; if (vn < 0) { r.vx -= 1.5 * vn * nx; r.vy -= 1.5 * vn * ny; if (vn < -45 && !(r.pilCd > 0)) { r.pilCd = 0.6; hit(r, {}, Math.min(5, (-vn - 45) * 0.08)); } } } }
    }
    if (w.ramps) for (const r of rs) {
      if (r.out || r.dummy) continue; r.rampCd = (r.rampCd || 0) - dt; r.bw = r.bw || { grip: 0, stun: 0, flip: 0 };
      for (const rp of w.ramps) {
        const rx = r.x - rp.x, ry = r.y - rp.y, u = rx * rp.dx + ry * rp.dy, v = -rx * rp.dy + ry * rp.dx;
        if (Math.abs(v) < rp.wid / 2 && u > -rp.len / 2 && u < rp.len / 2 && r.rampCd <= 0 && r.vx * rp.dx + r.vy * rp.dy > 12) {
          const bst = r.fx && r.fx.rampBoost ? 1.8 : 1; r.rampCd = 1.4; r.vx += rp.dx * 40 * bst; r.vy += rp.dy * 40 * bst; r.bw.flip = 0.8; r.bw.grip = 0.7; r.air = 0.7;
        }
      }
    }
    if (w.vents) {
      const on = (w.t % 5) < 2.2; w.ventOn = on;
      if (on) for (const r of rs) { if (r.out || r.dummy) continue; for (const v of w.vents) if (!(r.fx && r.fx.fireImmune) && Math.hypot(r.x - v.x, r.y - v.y) < v.r + r.rad * 0.6) { hit(r, {}, 8 * dt); r.burn = Math.max(r.burn || 0, 1.2); } }
    }
  }
  function battleStep(w, dt) {
    const rs = w.robots, hit = (o, from, d) => { if (d <= 0 || o.out) return; o.hp -= d; o.dmgTaken = (o.dmgTaken || 0) + d; from.dmgDealt = (from.dmgDealt || 0) + d; };
    for (const r of rs) {
      r.bw = r.bw || { grip: 0, stun: 0, flip: 0 };
      if (r.burn > 0) { r.burn -= dt; if (!(r.fx && r.fx.fireImmune)) hit(r, {}, 4 * dt); }
      if (r.bw.flip > 0) r.bw.flip -= dt;
      if (r.bw.fire > 0) r.bw.fire -= dt;
      if (r.bw.grip > 0) { r.bw.grip -= dt; r.gripMul *= 0.3; }
      if (r.bw.stun > 0) { r.bw.stun -= dt; r.gripMul *= 0.08; }
      const f = r.maxHp ? r.hp / r.maxHp : 1; if (f < 0.25) r.gripMul *= 0.6; else if (f < 0.5) r.gripMul *= 0.85;
    }
    arenaHazards(w, rs, dt, hit);
    for (const r of rs) {
      if (r.out || r.dummy) continue; const dd = Math.hypot(r.x, r.y), lim = w.R - r.rad - 0.5;
      if (dd > lim) { const k = lim / dd; r.x *= k; r.y *= k; const nx = r.x / lim, ny = r.y / lim, vn = r.vx * nx + r.vy * ny; if (vn > 0) { r.vx -= 1.3 * vn * nx; r.vy -= 1.3 * vn * ny; } }
    }
    for (const r of rs) {
      const wp = r.weapon; if (!wp || r.out || r.dummy || !w.started) continue;
      wp.cd = (wp.cd || 0) - dt;
      let tg = null, td = 1e9;
      for (const o of rs) {
        if (o === r || o.out || o.dummy || o.fly > 0 || (r.team != null && o.team === r.team)) continue;
        const dx = o.x - r.x, dy = o.y - r.y, d = Math.hypot(dx, dy), gap = d - r.rad - o.rad;
        if (gap < wp.reach && Math.abs(wrap(Math.atan2(dy, dx) - r.a)) < wp.arc && d < td) { td = d; tg = o; }
      }
      if (!tg) continue;
      r.bw.fire = 0.15;
      const nx = (tg.x - r.x) / td, ny = (tg.y - r.y) / td; tg.bw = tg.bw || { grip: 0, stun: 0, flip: 0 };
      if (wp.type === 'drum') { hit(tg, r, wp.dps * dt); tg.bw.grip = Math.max(tg.bw.grip, 0.2); tg.vx -= nx * 45 * dt; tg.vy -= ny * 45 * dt; r.label = 'Барабан!'; }
      else if (wp.type === 'disc') { hit(tg, r, wp.dps * dt); hit(r, tg, wp.recoil * dt); tg.vx += nx * 60 * dt; tg.vy += ny * 60 * dt; r.label = 'Диск!'; }
      else if (wp.type === 'forks') { hit(tg, r, wp.dps * dt); tg.bw.grip = Math.max(tg.bw.grip, 0.4); r.label = 'Вилы!'; }
      else if (wp.type === 'flame') { hit(tg, r, wp.dps * dt); tg.burn = 3; r.label = 'Огонь!'; }
      else if (wp.type === 'vspin') { hit(tg, r, wp.dps * dt); hit(r, tg, wp.recoil * dt); if (wp.cd <= 0) { wp.cd = 1.5; tg.bw.flip = 0.8; tg.bw.grip = 0.8; tg.vx += nx * 70; tg.vy += ny * 70; } r.label = 'Спиннер!'; }
      else if (wp.type === 'shock') { hit(tg, r, wp.dps * dt); if (wp.cd <= 0) { wp.cd = wp.reload; tg.bw.stun = 0.4; } r.label = 'Разряд!'; }
      else if (wp.type === 'spike') { if (wp.cd <= 0) { wp.cd = wp.reload; hit(tg, r, wp.dmg + Math.hypot(r.vx - tg.vx, r.vy - tg.vy) * 0.25); r.label = 'Укол!'; } }
      else if (wp.cd <= 0) {
        wp.cd = wp.reload; hit(tg, r, wp.dmg);
        if (wp.type === 'flipper') { tg.vx += nx * 110; tg.vy += ny * 110; tg.bw.grip = 1.2; tg.bw.flip = 0.8; r.label = 'Подброс!'; }
        else { tg.vx += nx * 60; tg.vy += ny * 60; tg.bw.stun = 0.5; r.label = 'Удар молотом!'; }
      }
    }
  }
  /* Команды 2 на 2: расстановка и ближайший соперник */
  function place4(w, A, B) {
    const n = () => (w.rng() - 0.5) * 0.12;
    A.forEach((a, i) => Object.assign(a, { x: -13, y: (i ? 1 : -1) * 7, vx: 0, vy: 0, w: 0, a: n() }));
    B.forEach((b, i) => Object.assign(b, { x: 13, y: (i ? 1 : -1) * 7, vx: 0, vy: 0, w: 0, a: Math.PI + n() }));
  }
  /* Kegelring: 8 ta kegl aylana bo'ylab, bittasi markazda; robotlar markazda orqama-orqa turadi.
     Kegl — motorsiz yengil jism (pin), uni oxirgi turtgan robot hisobiga yoziladi */
  function kegelSpots(rot = 0) {
    const s = [{ x: 0, y: 0 }];
    for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4; s.push({ x: Math.cos(a) * 27, y: Math.sin(a) * 27 }); }
    return s;
  }
  function placeKegel(w, A, B, rot = 0) {
    const n = () => (w.rng() - 0.5) * 0.12;
    Object.assign(A, { x: -10, y: 0, vx: 0, vy: 0, w: 0, a: Math.PI + n(), pins: 0 });
    Object.assign(B, { x: 10, y: 0, vx: 0, vy: 0, w: 0, a: n(), pins: 0 });
    const pins = kegelSpots(rot).map((p, i) => robot({ name: 'Кегля', color: '#8A93A3', strategy: 'idle', dummy: true, pin: true, idx: i, half: 2, mass: 0.04, wedge: false, attackDist: 0, x: p.x, y: p.y }));
    w.kegel = true; w.robots = [A, B, ...pins];
    return pins;
  }
  function foe(w, r) {
    let best = null, bd = 1e9;
    for (const o of w.robots) { if (o === r || o.dummy || (r.team != null && o.team === r.team)) continue; const d = Math.hypot(o.x - r.x, o.y - r.y) + (o.out ? 1e4 : 0); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  function blockedLOS(w, a, b) {
    for (const ob of w.obst) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1; let u = ((ob.x - a.x) * dx + (ob.y - a.y) * dy) / l2; u = Math.max(0, Math.min(1, u)); if (Math.hypot(a.x + dx * u - ob.x, a.y + dy * u - ob.y) < ob.r + 0.5) return ob; }
    return null;
  }
  function avoidObst(w, r, cmd, commit) {
    if (!cmd || cmd.f < -0.1 || commit) return cmd;
    for (const ob of w.obst || []) {
      const dx = ob.x - r.x, dy = ob.y - r.y, d = Math.hypot(dx, dy), gap = d - ob.r - r.rad;
      if (gap < 9) { const ang = wrap(Math.atan2(dy, dx) - r.a); if (Math.abs(ang) < 0.7) { r.label = 'Объезд колонны'; return { f: Math.min(cmd.f, 0.6), t: ang > 0 ? -0.9 : 0.9 }; } }
    }
    return cmd;
  }
  function seekAround(w, r, o, ob) {
    const dx = o.x - r.x, dy = o.y - r.y, l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l; let best = null, bs = 1e9;
    for (const sg of [-1, 1]) { const wx = ob.x + px * sg * (ob.r + r.rad + 10), wy = ob.y + py * sg * (ob.r + r.rad + 10), sc = Math.hypot(wx - r.x, wy - r.y) + Math.hypot(o.x - wx, o.y - wy); if (sc < bs) { bs = sc; best = [wx, wy]; } }
    r.label = 'Обход колонны к цели'; return goTo(r, best[0], best[1], 0.9);
  }
  /* ---------- Датчики ---------- */
  function sense(r, w) {
    const c = Math.cos(r.a), s = Math.sin(r.a);
    const lx = -s, ly = c;
    const fx = r.x + c * r.half * 0.95, fy = r.y + s * r.half * 0.95;
    const edge = w.R - w.border;
    const mask = r.lineMask || [true, true];
    const out = {
      line1: mask[0] && Math.hypot(fx + lx * r.half * 0.8, fy + ly * r.half * 0.8) > edge,
      line2: mask[1] && Math.hypot(fx - lx * r.half * 0.8, fy - ly * r.half * 0.8) > edge,
      seen: false, dist: Infinity, angle: 0, what: null,
    };
    const fxr = r.fx || NOFX;
    const range = r.attackDist * fxr.range, cone = Math.min(1.2, r.cone * fxr.cone);
    const consider = (d, ang, what) => { if (d <= range && d < out.dist) { out.seen = true; out.dist = d; out.angle = clamp(ang, -cone, cone); out.what = what; } };
    for (const o of w.robots) {
      if (o === r || o.out) continue;
      if (r.team != null && o.team === r.team) continue;   /* союзника датчик не считает целью */
      if (w.obst && blockedLOS(w, r, o)) continue;        /* колонна закрывает обзор */
      if (o.fx && o.fx.stealth) continue;          /* "Невидимость" qobiliyati */
      if (o.fly > 0) continue;                       /* робот в воздухе находится выше луча датчика */
      const dx = o.x - r.x, dy = o.y - r.y, dist = Math.hypot(dx, dy);
      if (o.stealthShell && r.sensorKind === 'us' && dist - o.rad > range * 0.6) continue; /* qiya korpus ultratovushni qaytarmaydi */
      const ang = wrap(Math.atan2(dy, dx) - r.a), angR = Math.asin(Math.min(1, o.rad / dist));
      if (Math.abs(ang) <= cone + angR) consider(Math.max(0, dist - o.rad), ang, 'robot');
    }
    for (const ob of w.obstacles) {
      if (ob.type === 'circle') {
        const dx = ob.x - r.x, dy = ob.y - r.y, dist = Math.hypot(dx, dy);
        const ang = wrap(Math.atan2(dy, dx) - r.a), angR = Math.asin(Math.min(1, ob.r / dist));
        if (Math.abs(ang) <= cone + angR) consider(dist - ob.r, ang, ob.name || 'объект');
      } else if (ob.type === 'seg') {
        for (let k = -2; k <= 2; k++) {
          const ang = cone * k / 2, aa = r.a + ang, dx = Math.cos(aa), dy = Math.sin(aa);
          const ex = ob.x2 - ob.x1, ey = ob.y2 - ob.y1, den = dx * ey - dy * ex;
          if (Math.abs(den) < 1e-9) continue;
          const t = ((ob.x1 - r.x) * ey - (ob.y1 - r.y) * ex) / den, u = ((ob.x1 - r.x) * dy - (ob.y1 - r.y) * dx) / den;
          if (t > 0 && u >= 0 && u <= 1) consider(t, ang, ob.name || 'devor');
        }
      }
    }
    if (r.ext && r.ext.noise > 0 && r.sensorKind === 'us' && w.rng() < 0.6) { /* "Помехи": yolg'on aks-sado */
      out.seen = w.rng() < 0.5; out.dist = w.rng() * range; out.angle = (w.rng() - 0.5) * 2 * cone; out.what = 'shovqin';
    }
    return out;
  }
  const NOFX = { speed: 1, force: 1, grip: 1, range: 1, cone: 1 };

  /* ---------- Стратегии управления ---------- */
  function escapeLine(r, s, dt) {
    const st = r.st;
    if (!(st.esc > 0) && (s.line1 || s.line2)) { st.esc = 0.42; st.escDir = s.line1 && s.line2 ? (st.side || 1) : (s.line1 ? -1 : 1); }
    if (st.esc > 0) {
      st.esc -= dt; r.label = 'Линия! Назад';
      return st.esc > 0.22 ? { f: -1, t: 0 } : { f: 0, t: st.escDir };
    }
    return null;
  }
  /* Три зоны датчика (левая, центральная, правая) дают примерное направление */
  function steer(r, s) { return Math.abs(s.angle) < r.cone * 0.35 ? 0 : Math.sign(s.angle) * 0.55; }
  function goTo(r, x, y, f) { const a = wrap(Math.atan2(y - r.y, x - r.x) - r.a); return { f: Math.abs(a) > 1.2 ? 0.1 : f, t: Math.max(-1, Math.min(1, a * 1.6)) }; }
  function attack(r, s) { r.st.lastAng = s.angle; r.label = 'Атака!'; return { f: 1, t: steer(r, s) }; }

  const BRAINS = {
    ramper(r, s, dt, w) { const e = escapeLine(r, s, dt); if (e) return e; if (s.seen && s.what === 'robot' && s.dist < 35) return attack(r, s); if (!w || !w.ramps || !w.ramps.length) return BRAINS.charge(r, s, dt);
      if (r.rampCd > 0) { r.label = 'Прыжок!'; return { f: 1, t: 0 }; }
      let best = null, bd = 1e9; for (const rp of w.ramps) { const ex = rp.x - rp.dx * (rp.len / 2 + 8), ey = rp.y - rp.dy * (rp.len / 2 + 8), d = Math.hypot(ex - r.x, ey - r.y); if (d < bd) { bd = d; best = { rp, ex, ey }; } }
      r.label = 'К рампе'; if (bd > 5) return goTo(r, best.ex, best.ey, 1); const da = wrap(Math.atan2(best.rp.dy, best.rp.dx) - r.a); return { f: Math.abs(da) < 0.25 ? 1 : 0.15, t: Math.max(-1, Math.min(1, da * 2)) }; },
    pillar(r, s, dt, w) { const e = escapeLine(r, s, dt); if (e) return e; if (s.seen && s.what === 'robot' && s.dist < 40) return attack(r, s); if (!w || !w.obst || !w.obst.length) return BRAINS.charge(r, s, dt);
      let ob = null, bd = 1e9; for (const o of w.obst) { const d = Math.hypot(o.x - r.x, o.y - r.y); if (d < bd) { bd = d; ob = o; } }
      const a = Math.atan2(r.y - ob.y, r.x - ob.x) + 0.55, rad = ob.r + r.rad + 9; r.label = 'Круг у колонны'; return goTo(r, ob.x + Math.cos(a) * rad, ob.y + Math.sin(a) * rad, 0.8); },
    ventTrap(r, s, dt, w) { const e = escapeLine(r, s, dt); if (e) return e; const o = foe(w, r); if (!o || !w.vents || !w.vents.length) return BRAINS.charge(r, s, dt);
      let vt = null, bd = 1e9; for (const v of w.vents) { const d = Math.hypot(o.x - v.x, o.y - v.y); if (d < bd) { bd = d; vt = v; } }
      const dx = (o.x - vt.x) / (bd || 1), dy = (o.y - vt.y) / (bd || 1), px = o.x + dx * 15, py = o.y + dy * 15, dP = Math.hypot(px - r.x, py - r.y), dO = Math.hypot(o.x - r.x, o.y - r.y);
      if (dP > 10 && dO > 18) { r.label = 'Заход за спину'; return goTo(r, px, py, 1); } r.label = 'Толкаю к огню'; return goTo(r, o.x, o.y, 1); },
    flipper(r, s, dt) { const e = escapeLine(r, s, dt); if (e) return e; r.st.back = (r.st.back || 0) - dt; const wp = r.weapon; if (wp && wp.cd > (wp.reload || 2) - 0.25) r.st.back = 1.0; if (r.st.back > 0) { r.label = 'Отход'; return { f: -0.9, t: 0.25 }; } if (s.seen && s.what === 'robot') { r.label = 'Заход на подброс'; return attack(r, s); } r.label = 'Поиск'; return { f: 0.35, t: 0.6 }; },
    spin(r, s, dt) { const e = escapeLine(r, s, dt); if (e) return e; if (s.seen && s.what === 'robot') return attack(r, s); r.label = 'Радар'; return { f: 0, t: r.st.lastAng < 0 ? -0.9 : 0.9 }; },
    zigzag(r, s, dt) { const e = escapeLine(r, s, dt); if (e) return e; r.st.zz = (r.st.zz || 0) + dt; if (s.seen && s.what === 'robot') return attack(r, s); r.label = 'Зигзаг'; return { f: 0.8, t: Math.sin(r.st.zz * 3) * 0.8 }; },
    patrol(r, s, dt, w) { const e = escapeLine(r, s, dt); if (e) return e; if (s.seen && s.what === 'robot') return attack(r, s); const R = (w && w.R) || 38.5, rad = R * 0.62; r.st.pdir = r.st.pdir || (r.y >= 0 ? 1 : -1); const a = Math.atan2(r.y, r.x) + 0.35 * r.st.pdir; r.label = 'Патруль вдоль ринга'; return goTo(r, Math.cos(a) * rad, Math.sin(a) * rad, 0.8); },
    hunter(r, s, dt) { const e = escapeLine(r, s, dt); if (e) return e; if (s.seen && s.what === 'robot') return attack(r, s); r.label = 'Поиск по следу'; return { f: 0.25, t: Math.sign(r.st.lastAng || 1) * 0.8 }; },
    ambush(r, s, dt) { const e = escapeLine(r, s, dt); if (e) return e; if (s.seen && s.what === 'robot' && s.dist < 22) return attack(r, s); r.label = 'Засада'; return { f: 0, t: 0.25 }; },
    rush(r, s, dt) { const e = escapeLine(r, s, dt); if (e) return e; r.st.rt = (r.st.rt || 0) + dt; if (r.st.rt < 1.2) { r.label = 'Рывок!'; return { f: 1, t: 0 }; } if (s.seen && s.what === 'robot') return attack(r, s); r.label = 'Поиск'; return { f: 0, t: 0.8 }; },
    charge(r, s, dt) {
      const e = escapeLine(r, s, dt); if (e) return e;
      const st = r.st;
      if (s.seen) { st.commit = 0.4; st.lastAng = s.angle; }
      if (st.commit > 0) { st.commit -= dt; r.label = "Атака! (to'g'ri)"; return { f: 1, t: s.seen ? steer(r, s) * 0.3 : 0 }; }
      r.label = 'Поиск'; return { f: 0.15, t: (st.lastAng || 0) >= 0 ? 0.8 : -0.8 };
    },
    dodge(r, s, dt, w) {
      const st = r.st;
      if (st.flank === undefined) { st.flank = 0.8; st.side = w.rng() < 0.5 ? 1 : -1; }
      const e = escapeLine(r, s, dt); if (e) { st.flank = 0; return e; }
      if (st.flank > 0) {
        st.flank -= dt; r.label = "Обход";
        if (st.flank <= 0) st.lastAng = -st.side;
        return { f: 1, t: st.side * (st.flank > 0.38 ? 0.6 : -1) };
      }
      if (s.seen) return attack(r, s);
      r.label = 'Поиск'; return { f: 0.1, t: (st.lastAng || 0) >= 0 ? 0.85 : -0.85 };
    },
    counter(r, s, dt, w) {
      const st = r.st;
      const e = escapeLine(r, s, dt); if (e) return e;
      const trig = Math.min(r.attackDist, 30);
      const closing = s.seen && st.prevD != null ? (st.prevD - s.dist) / dt : 0;
      st.prevD = s.seen ? s.dist : null;
      if (st.dodgeT > 0) { // chetga chiqish, keyin yon tomondan zarba
        st.dodgeT -= dt; r.label = 'Выход к краю';
        if (st.dodgeT > 0.32) return { f: -0.2, t: st.side };
        if (st.dodgeT > 0.12) return { f: 1, t: 0 };
        st.lastAng = -st.side; return { f: 0.3, t: -st.side };
      }
      if (st.atk > 0) {
        st.atk -= dt; if (s.seen) st.atk = 0.5;
        r.label = 'Контратака!'; return { f: 1, t: s.seen ? steer(r, s) : 0 };
      }
      /* если соперник долго не приближается, ожидание заканчивается и робот атакует сам */
      st.waitT = s.seen && Math.abs(closing) < 8 ? (st.waitT || 0) + dt : 0;
      if (st.waitT > 2.5) { st.waitT = 0; st.atk = 1.2; return attack(r, s); }
      if (s.seen && s.dist < trig) {
        if (closing > 25 && s.dist > 6 && !st.usedDodge) { st.usedDodge = true; st.side = w.rng() < 0.5 ? 1 : -1; st.dodgeT = 0.5; return { f: 0, t: st.side }; }
        if (s.dist < 14) { st.atk = 0.5; return attack(r, s); }
      }
      if (!s.seen) st.usedDodge = false;
      if (Math.hypot(r.x, r.y) > w.R * 0.55) {
        const ang = wrap(Math.atan2(-r.y, -r.x) - r.a); r.label = 'К центру';
        return { f: Math.abs(ang) < 0.5 ? 0.6 : 0, t: clamp(ang * 3, -1, 1) };
      }
      if (s.seen) { st.lastAng = s.angle; r.label = 'Ожидание'; return { f: 0, t: clamp(s.angle * 5, -1, 1) * 0.6 }; }
      r.label = 'Ожидание (qidirish)'; return { f: 0, t: (st.lastAng || 1) >= 0 ? 0.6 : -0.6 };
    },
    /* Kegelring dasturi: datchik bilan kegl topadi, itarib chiqaradi, oq chiziqdan qaytadi.
       Datchik keglni raqibdan ajrata olmaydi, lekin kegl yengil: to'liq gazda ham oldindagi jism siljimasa — bu raqib, robot uni chetlab o'tadi */
    sweep(r, s, dt, w) {
      const st = r.st, e = escapeLine(r, s, dt);
      if (e) { st.push = 0; st.lost = 0; st.away = 0; return e; }
      if (st.away > 0) { st.away -= dt; r.label = 'Тяжёлое препятствие — объезд'; /* orqada chiziq sensori yo'q: ring chetida orqaga yurmaydi, faqat buriladi */
        return st.away > 0.5 && Math.hypot(r.x, r.y) < w.R * 0.45 ? { f: -0.6, t: 0 } : { f: 0.2, t: st.awayDir }; }
      if (s.seen) { st.commit = 0.35; st.lastAng = s.angle; st.lost = 0; }
      if (st.commit > 0) {
        st.commit -= dt;
        /* s.dist — o'z markazidan jism sirtigacha: tegib turganda u robot radiusiga teng */
        st.push = s.seen && s.dist < r.rad + 1.2 && Math.hypot(r.vx, r.vy) < r.maxV * 0.6 ? (st.push || 0) + dt : 0;
        if (st.push > 0.22) { st.push = 0; st.commit = 0; st.away = 0.75; st.awayDir = w.rng() < 0.5 ? 1 : -1; }
        r.label = 'Кегля! Толкаю'; return { f: 1, t: s.seen ? steer(r, s) : 0 };
      }
      st.lost = (st.lost || 0) + dt;
      if (st.lost > 2.4) { /* to'liq aylanib ham topolmadi — joyini o'zgartiradi: avval markazga, markazda bo'lsa — to'g'riga */
        if (st.lost > 3.3) st.lost = 0;
        r.label = 'Смена позиции';
        return Math.hypot(r.x, r.y) > 9 ? goTo(r, 0, 0, 0.75) : { f: 0.7, t: 0 };
      }
      r.label = 'Поиск кеглей'; return { f: 0.1, t: (st.lastAng || 1) >= 0 ? 0.8 : -0.8 };
    },
    idle(r) { r.label = ''; return { f: 0, t: 0 }; },
  };

  /* ---------- Шаг физической симуляции ---------- */
  function step(w, dt = DT) {
    if (w.over) return;
    const rs = w.robots;
    rs.forEach(r => r.gripMul = 1);
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const A = rs[i], B = rs[j]; if (A.out || B.out || A.fly > 0 || B.fly > 0) continue;
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
      if (d > A.rad + B.rad + 0.6) continue;
      const nx = dx / d, ny = dy / d;
      const aF = Math.cos(A.a) * nx + Math.sin(A.a) * ny > 0.77;
      const bF = -(Math.cos(B.a) * nx + Math.sin(B.a) * ny) > 0.77;
      if (A.wedge && aF && !(B.wedge && bF)) B.gripMul = 0.55;
      if (B.wedge && bF && !(A.wedge && aF)) A.gripMul = 0.55;
    }
    if (w.battle) battleStep(w, dt);
    for (const r of rs) {
      if (r.out) { r.vx *= 0.92; r.vy *= 0.92; r.x += r.vx * dt; r.y += r.vy * dt; r.fall = Math.min(1, r.fall + dt * 2.5); continue; }
      if (r.pin) { /* kegl: motor yo'q, faqat ishqalanish to'xtatadi */
        const v = Math.hypot(r.vx, r.vy);
        if (v > 0) { const k = Math.max(0, v - 0.32 * G * dt) / v; r.vx *= k; r.vy *= k; }
        r.x += r.vx * dt; r.y += r.vy * dt; continue;
      }
      if (r.fly > 0) { /* "Прыжок": в воздухе нет трения и столкновений */
        r.fly -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.label = 'Прыжок!';
        if (r.fly <= 0) { r.fly = 0; r.vx *= 0.2; r.vy *= 0.2; r.st = { lastAng: Math.PI }; r.a = wrap(r.a + Math.PI * 0.85); } /* приземляется и разворачивается к сопернику */
        continue;
      }
      const s = sense(r, w); r.sensors = s;
      if (w.arcade && window.Abilities) window.Abilities.tick(w, r, s, dt);
      const fx = r.fx || NOFX;
      /* faqat o'z kaliti: kodda kelgan "constructor" kabi nomlar miya funksiyasi deb olinmasin */
      const brain = r.brain || (Object.prototype.hasOwnProperty.call(BRAINS, r.strategy) ? BRAINS[r.strategy] : BRAINS.idle);
      let cmd = w.started ? brain(r, s, dt, w) : { f: 0, t: 0 };
      if (w.battle && w.started && !(r.fly > 0)) {
        if (!s.seen && w.obst && ['charge', 'dodge', 'counter', 'hunter', 'rush', 'flipper', 'zigzag', 'spin'].includes(r.strategy)) { const o2 = foe(w, r), ob2 = o2 && !o2.out && blockedLOS(w, r, o2); if (ob2) cmd = seekAround(w, r, o2, ob2); }
        cmd = avoidObst(w, r, cmd, s.seen && s.dist < 30);
      }
      if (r.disabled) { cmd = { f: 0, t: 0 }; r.label = r.disabled; }
      if (fx.stun) { cmd = { f: 0, t: 0 }; r.label = 'Паралич (ЭМИ)'; }
      else if (fx.anchor) { cmd = { f: 0, t: 0 }; r.label = 'Сталь oyoq'; }
      else if (fx.noBrain) { cmd = { f: 1, t: 0 }; r.label = "Последний шанс!"; }
      r.cmd = cmd;
      const c = Math.cos(r.a), sn = Math.sin(r.a);
      const vAl = r.vx * c + r.vy * sn, vLat = -r.vx * sn + r.vy * c;
      const lim = r.grip * r.gripMul * fx.grip, latLim = r.grip * r.gripMul * fx.grip * 0.6;
      const Fd = clamp(r.motorF * fx.force * (cmd.f - vAl / Math.max(1, r.maxV * fx.speed)), -lim, lim);
      const Fl = clamp(-vLat * r.mass * 40, -latLim, latLim);
      r.vx += (Fd * c - Fl * sn) / r.mass * dt;
      r.vy += (Fd * sn + Fl * c) / r.mass * dt;
      const wt = cmd.t * r.maxW * (r.gripMul < 1 ? 0.5 : 1);
      r.w += (wt - r.w) * Math.min(1, 18 * dt);
      r.a = wrap(r.a + r.w * dt);
      r.x += r.vx * dt; r.y += r.vy * dt;
    }
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const A = rs[i], B = rs[j]; if (A.out || B.out || A.fly > 0 || B.fly > 0) continue;
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6, minD = A.rad + B.rad;
      if (d >= minD) continue;
      const nx = dx / d, ny = dy / d, iA = 1 / A.mass, iB = 1 / B.mass, pen = minD - d;
      const corr = pen / (iA + iB);
      A.x -= nx * corr * iA; A.y -= ny * corr * iA; B.x += nx * corr * iB; B.y += ny * corr * iB;
      const vrel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
      if (vrel < 0) { const jj = -vrel / (iA + iB); A.vx -= nx * jj * iA; A.vy -= ny * jj * iA; B.vx += nx * jj * iB; B.vy += ny * jj * iB; }
      if (w.kegel && (A.pin || B.pin)) {
        if (A.pin && B.pin) { const src = (A.lastT || -1) >= (B.lastT || -1) ? A : B, dst = src === A ? B : A; if (src.lastBy) { dst.lastBy = src.lastBy; dst.lastT = src.lastT; } }
        else { const p = A.pin ? A : B; p.lastBy = A.pin ? B : A; p.lastT = w.t; }
        continue; /* yengil kegl robotning yo'nalishini chayqatmaydi */
      }
      w.contact = (w.contact || 0) + dt;
      A.a = wrap(A.a + (w.rng() - 0.5) * 0.03); B.a = wrap(B.a + (w.rng() - 0.5) * 0.03);
    }
    for (const r of rs) {
      if (!r.out && !(r.fly > 0) && !w.battle && Math.hypot(r.x, r.y) > w.R) { r.out = true; r.outT = w.t; }
      if (w.trails && ((w.t * 120) | 0) % 4 === 0) { r.trail.push([r.x, r.y]); if (r.trail.length > 90) r.trail.shift(); }
    }
    w.t += dt;
    if (w.battle) for (const r of rs) if (!r.out && r.hp <= 0) { r.out = true; r.ko = true; r.outT = w.t; }
    const fighters = rs.filter(r => !r.dummy);
    if (w.kegel) {
      const pins = rs.filter(r => r.pin);
      for (const p of pins) if (p.out && !p.scored) { p.scored = true; if (p.lastBy) p.lastBy.pins = (p.lastBy.pins || 0) + 1; }
      const [p, q] = fighters, left = pins.filter(x => !x.out).length, pp = p.pins || 0, qp = q.pins || 0;
      /* raund natija aniq bo'lgan zahoti tugaydi: ringdan chiqqan robot endi kegl ura olmaydi */
      const early = pp > qp + (q.out ? 0 : left) || qp > pp + (p.out ? 0 : left);
      if (!left || (p.out && q.out) || w.t >= w.limit || early) {
        w.over = true; w.winner = pp > qp ? p : qp > pp ? q : null;
        w.reason = !left ? 'Все кегли выбиты' : p.out && q.out ? 'Оба робота покинули ринг' : w.t >= w.limit ? 'Время вышло' : 'Исход раунда решён досрочно';
      }
      return;
    }
    if (fighters.some(r => r.team != null)) {
      const left = [0, 1].map(tm => fighters.filter(r => r.team === tm && !r.out).length);
      if (!left[0] || !left[1]) {
        w.over = true; w.winnerTeam = left[0] ? 0 : left[1] ? 1 : -1;
        w.winner = w.winnerTeam >= 0 ? fighters.find(r => r.team === w.winnerTeam && !r.out) : null;
        w.reason = w.winnerTeam < 0 ? 'Обе команды выбыли' : 'Команда соперника выбыла из боя';
      } else if (w.t >= w.limit) {
        w.over = true; w.winner = null; w.winnerTeam = -1; w.reason = 'Время вышло — ничья';
        if (w.battle) { const hs = [0, 1].map(tm => fighters.filter(r => r.team === tm && !r.out).reduce((s, r) => s + Math.max(0, r.hp), 0)); if (hs[0] !== hs[1]) { w.winnerTeam = hs[0] > hs[1] ? 0 : 1; w.winner = fighters.find(r => r.team === w.winnerTeam && !r.out); w.reason = 'Решение судей: у победителя больше прочности'; } }
      }
      return;
    }
    const outs = fighters.filter(r => r.out);
    if (outs.length) {
      w.over = true;
      const alive = fighters.filter(r => !r.out);
      w.winner = alive.length === 1 ? alive[0] : null;
      w.reason = alive.length === 1 ? `${outs[0].name} ${outs[0].ko ? 'выведен из строя' : 'вылетел с ринга'}` : (outs.every(r => r.ko) ? 'Оба выведены из строя' : 'Оба вылетели');
    } else if (w.t >= w.limit) {
      w.over = true; w.winner = null; w.reason = 'Время вышло — ничья';
      if (w.battle && fighters.length === 2) { const [p, q] = fighters, fp = p.hp / p.maxHp, fq = q.hp / q.maxHp; if (Math.abs(fp - fq) > 0.02) { w.winner = fp > fq ? p : q; w.reason = 'Решение судей: у победителя больше прочности'; } }
    }
    else if (rs.filter(r => r.dummy).some(r => r.out) && fighters.length === 1) { w.over = true; w.winner = fighters[0]; w.reason = 'Соперник покинул ринг'; }
  }

  /* Быстрый раунд без отрисовки: индекс победителя или −1 */
  function runRound(cfgA, cfgB, seed, start = 'face', limit = 25) {
    const w = world({ seed, limit });
    const A = robot(cfgA), B = robot(cfgB);
    w.robots = [A, B]; place(w, A, B, start);
    let n = 0; while (!w.over && n++ < limit * 130) step(w);
    return { winner: w.winner === A ? 0 : w.winner === B ? 1 : -1, t: w.t, reason: w.reason };
  }

  /* ---------- Chizish ---------- */
  function view(cv, w, pad = 18) {
    const sc = Math.max(0.01, (Math.min(cv.w, cv.h) / 2 - pad) / (w.viewR || w.R + 6));
    return { cx: cv.w / 2, cy: cv.h / 2, sc };
  }
  /* Dohyo (yuqoridan): mat qora doira, aniq oq chegara, to'q sariq start chiziqlari, masofa halqalari va tashqi shkala */
  function drawRing(ctx, w, v, opt = {}) {
    const { cx, cy, sc } = v, V = UI.viz, P = V.P, R = w.R * sc, big = w.R > 60;
    ctx.fillStyle = P.bg2; ctx.beginPath(); ctx.arc(cx, cy, (w.R + 4.4) * sc, 0, 7); ctx.fill();
    ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.stroke();
    if (opt.ticks !== false) V.ticks(ctx, cx, cy, R + 1.2 * sc, 0, Math.PI * 2, Math.PI / 36, { len: Math.max(2, 0.9 * sc), major: 3, color: 'rgba(255,255,255,0.2)' });
    ctx.fillStyle = '#F4F6FA'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    const ri = (w.R - w.border) * sc, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, ri); g.addColorStop(0, '#10131A'); g.addColorStop(1, '#050608');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, ri, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.055)'; ctx.lineWidth = 1;
    for (let d = big ? 20 : 10; d < w.R - w.border - 1; d += big ? 20 : 10) { ctx.beginPath(); ctx.arc(cx, cy, d * sc, 0, 7); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - 4, cy); ctx.lineTo(cx + 4, cy); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx, cy + 4); ctx.stroke();
    if (opt.lines !== false) {
      const gap = big ? 10 : 5, ln = big ? 20 : 10, lw = big ? 2 : 1;
      ctx.fillStyle = P.accent;
      for (const s of [-1, 1]) ctx.fillRect(cx + s * gap * sc - (s < 0 ? lw * sc : 0), cy - ln / 2 * sc, lw * sc, ln * sc);
    }
  }
  /* Robot: so'nib boruvchi iz, sensor sektori (yoylar bilan), yuqoridan siluet va ism plashkasi */
  function drawРобот(ctx, r, v, opt = {}) {
    const { cx, cy, sc } = v, V = UI.viz, P = V.P;
    const X = cx + r.x * sc, Y = cy + r.y * sc;
    const under = opt.pass !== 'over', over = opt.pass !== 'under'; /* pass: 'under' — iz va sektor, 'over' — robot va yozuv; ko'rsatilmasa — hammasi */
    if (under && opt.trail && r.trail.length > 1) {
      const n = r.trail.length; ctx.lineCap = 'round'; ctx.setLineDash([2, 5]);
      for (let k = 0; k < 3; k++) {
        const i0 = Math.floor(n * k / 3), i1 = Math.min(n - 1, Math.floor(n * (k + 1) / 3)); if (i1 <= i0) continue;
        ctx.strokeStyle = V.rgba(r.color, 0.14 + k * 0.2); ctx.lineWidth = 1.4 + k * 0.4; ctx.beginPath();
        for (let i = i0; i <= i1; i++) { const px = cx + r.trail[i][0] * sc, py = cy + r.trail[i][1] * sc; i === i0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
        ctx.stroke();
      }
      ctx.setLineDash([]); ctx.lineCap = 'butt';
    }
    if (under && opt.cone && !r.out && !r.dummy) {
      const seen = r.sensors && r.sensors.seen;
      V.beam(ctx, X, Y, (r.attackDist + r.half) * sc, r.a - r.cone, r.a + r.cone, r.color, { r0: r.half * sc * 0.6, fill: seen ? 0.3 : 0.1, edge: seen ? 0.75 : 0.28, phase: seen ? (opt.time || 0) * 1.6 : null });
    }
    if (!over) return;
    const k = 1 - r.fall * 0.45; ctx.save(); ctx.translate(X, Y); ctx.scale(k, k); ctx.globalAlpha = 1 - r.fall * 0.5;
    V.bot(ctx, 0, 0, r.a, r.half * sc, r.color, { wedge: !!r.wedge, eyes: !r.dummy, leds: opt.lineSensors && r.sensors ? [r.sensors.line1, r.sensors.line2] : null });
    ctx.restore();
    if (opt.names !== false) {
      const txt = r.name + (opt.labels && r.label && !r.out ? ' · ' + r.label : '');
      V.chip(ctx, txt, X, Y - r.half * sc - 17, { marker: r.color, color: r.out ? P.dim : P.text, size: 11 });
    }
  }
  function roundRect(ctx, x, y, w, h, r) { UI.roundRect(ctx, x, y, w, h, r); }

  /* To'qnashuv va ringdan chiqish paytidagi kengayuvchi halqalar (faqat tasvir — fizikaga ta'sir qilmaydi) */
  function fxWatch(w, st) {
    const rs = w.robots;
    for (let i = 0; i < rs.length; i++) {
      const a = rs[i];
      if (a.out && !st.outs.has(a)) { st.outs.add(a); st.rings.push({ x: a.x, y: a.y, t: 0, c: a.color, big: true }); }
      for (let j = i + 1; j < rs.length; j++) {
        const b = rs[j]; if (a.out || b.out) continue;
        const touch = Math.hypot(b.x - a.x, b.y - a.y) < a.rad + b.rad + 0.4, key = i + ':' + j, was = st.touch.has(key);
        if (touch && !was) { st.touch.add(key); st.rings.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0, c: '#F4F6FA' }); }
        else if (!touch && was && Math.hypot(b.x - a.x, b.y - a.y) > a.rad + b.rad + 2) st.touch.delete(key);
      }
    }
  }
  function fxDraw(ctx, v, st, dt) {
    for (const f of st.rings) {
      f.t += dt; const life = f.big ? 0.9 : 0.5, u = f.t / life; if (u >= 1) continue;
      ctx.strokeStyle = UI.viz.rgba(f.c, (1 - u) * 0.8); ctx.lineWidth = f.big ? 2 : 1.5;
      ctx.beginPath(); ctx.arc(v.cx + f.x * v.sc, v.cy + f.y * v.sc, (2 + UI.viz.ease(u) * (f.big ? 16 : 8)) * v.sc, 0, 7); ctx.stroke();
    }
    if (st.rings.length > 24) st.rings = st.rings.filter(f => f.t < 0.9);
  }

  /* Jonli o'yin: sobit qadam, tezlikni o'zgartirish mumkin */
  function runner(cv, w, { speed = 1, onEnd, extra, opt = { cone: true, labels: true, trail: true, lineSensors: true } } = {}) {
    let acc = 0, ended = false, age = 0;
    const state = { speed, paused: false }, fx = { rings: [], touch: new Set(), outs: new Set() };
    const stop = UI.loop((dt, time) => {
      if (!state.paused && !w.over) {
        acc += dt * state.speed;
        while (acc >= DT && !w.over) { step(w); acc -= DT; }
      }
      /* raund tugagach step() ishlamaydi — ringdan chiqqan robotning sirpanib, kichrayib so'nishi shu yerda davom etadi */
      if (!state.paused && w.over) for (const r of w.robots) if (r.out && r.fall < 1) { r.vx *= 0.92; r.vy *= 0.92; r.x += r.vx * dt; r.y += r.vy * dt; r.fall = Math.min(1, r.fall + dt * 2.5); }
      age += dt; fxWatch(w, fx);
      const { ctx } = cv, V = UI.viz; ctx.clearRect(0, 0, cv.w, cv.h);
      const v = view(cv, w), k = V.ease(age / 0.45);
      /* qisqa "ochilish": ring markazdan kattalashib, robotlar ravshanlashib chiqadi */
      ctx.save(); if (k < 1) { ctx.translate(v.cx, v.cy); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-v.cx, -v.cy); ctx.globalAlpha = k; }
      extra && extra.before && extra.before(ctx, v);
      drawRing(ctx, w, v);
      /* avval hamma iz va sektorlar, keyin robotlar — raqib sektori robot ustini bo'yab qo'ymasin */
      const oU = Object.assign({ time, pass: 'under' }, opt), oO = Object.assign({ pass: 'over' }, opt);
      w.robots.forEach(r => drawРобот(ctx, r, v, oU));
      w.robots.forEach(r => drawРобот(ctx, r, v, oO));
      fxDraw(ctx, v, fx, dt);
      extra && extra.after && extra.after(ctx, v);
      ctx.restore();
      /* vaqt: yozuv va raund chegarasigacha to'lib boruvchi ingichka chiziq */
      ctx.fillStyle = V.P.muted; ctx.font = V.mono(11, 500); ctx.textAlign = 'left';
      ctx.fillText(`Время: ${w.t.toFixed(1)} s`, 12, 20);
      if (w.limit > 0) { ctx.fillStyle = V.P.line2; ctx.fillRect(12, 27, 96, 2); ctx.fillStyle = w.over ? V.P.dim : V.P.accent; ctx.fillRect(12, 27, 96 * Math.min(1, w.t / w.limit), 2); }
      if (w.over && !ended) { ended = true; onEnd && onEnd(w); }
    });
    state.stop = stop;
    return state;
  }

  return { DT, rng, robot, world, place, place4, kegelSpots, placeKegel, foe, sense, step, runRound, BRAINS, STRATS, view, drawRing, drawРобот, runner, wrap, clamp };
})();

