'use client';

import { useState } from 'react';
import { LAB, LabCanvas, LabCheck, LabLayout, LabNote, LabSlider, LabStat, useLabText, type LabText } from '../kit';

interface Toggles { col: boolean; fire: boolean; ramp: boolean }
interface Route { cells: number[]; len: number; fire: number; ramp: number }

// Arena 3 × 3 m, katak 20 sm. Birliklar: metr.
const N = 15;
const CELL = 0.2;
const SIZE = N * CELL;
const COLS = [{ x: 1.5, y: 1.5, r: 0.16 }, { x: 0.7, y: 0.7, r: 0.12 }, { x: 2.3, y: 2.3, r: 0.12 }];
const FIRES = [{ x: 1.5, y: 0.7, r: 0.5 }, { x: 1.5, y: 2.0, r: 0.3 }];
const RAMPS = [{ x: 1.5, y: 2.6, w: 0.6, h: 0.8 }];
const START = 7 * N + 1;
const GOAL = 7 * N + 13;
const FONT = 'ui-sans-serif, system-ui, sans-serif';
const cellX = (i: number) => ((i % N) + 0.5) * CELL;
const cellY = (i: number) => (Math.floor(i / N) + 0.5) * CELL;

/** Katak xavfi: -1 — o'tib bo'lmaydi (kolonna + robot yarim eni), 1 — olov, 0.5 — rampa, 0 — bo'sh */
function hazardAt(i: number, on: Toggles): number {
  const x = cellX(i);
  const y = cellY(i);
  if (on.col && COLS.some((c) => Math.hypot(x - c.x, y - c.y) < c.r + 0.13)) return -1;
  if (on.fire && FIRES.some((f) => Math.hypot(x - f.x, y - f.y) < f.r)) return 1;
  if (on.ramp && RAMPS.some((r) => Math.abs(x - r.x) < r.w / 2 && Math.abs(y - r.y) < r.h / 2)) return 0.5;
  return 0;
}

/** Deykstra: qadam narxi = uzunlik × (1 + ehtiyotkorlik × xavf) */
function plan(risk: number, on: Toggles, start: number, goal: number): Route | null {
  const hz = Array.from({ length: N * N }, (_, i) => hazardAt(i, on));
  const dist = new Array<number>(N * N).fill(Infinity);
  const prev = new Array<number>(N * N).fill(-1);
  const done = new Array<boolean>(N * N).fill(false);
  dist[start] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < N * N; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === goal) break;
    done[u] = true;
    const ux = u % N;
    const uy = Math.floor(u / N);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = ux + dx;
        const y = uy + dy;
        if ((!dx && !dy) || x < 0 || y < 0 || x >= N || y >= N) continue;
        const v = y * N + x;
        if (hz[v] < 0 || (dx && dy && (hz[uy * N + x] < 0 || hz[y * N + ux] < 0))) continue; // burchakni kesib o'tmaydi
        const cost = Math.hypot(dx, dy) * CELL * (1 + (risk * (Math.max(0, hz[u]) + hz[v])) / 2);
        if (dist[u] + cost < dist[v]) {
          dist[v] = dist[u] + cost;
          prev[v] = u;
        }
      }
    }
  }
  if (dist[goal] === Infinity) return null;
  const r: Route = { cells: [goal], len: 0, fire: 0, ramp: 0 };
  for (let v = goal; prev[v] >= 0; v = prev[v]) {
    const u = prev[v];
    const d = Math.hypot(cellX(v) - cellX(u), cellY(v) - cellY(u));
    r.len += d;
    for (const c of [u, v]) {
      if (hz[c] === 1) r.fire += d / 2;
      else if (hz[c] === 0.5) r.ramp += d / 2;
    }
    r.cells.unshift(u);
  }
  return r;
}

const T = {
  uz: {
    canvas: "Jangovar robotlar arenasining yuqoridan xaritasi: kolonnalar, olov forsunkalari va rampa; robotdan nishongacha rejalashtirilgan yo'l va eng qisqa yo'l ko'rsatilgan. Nishonni ko'chirish uchun arenani bosing",
    hazards: 'Arenadagi xavflar', col: 'Kolonnalar', fire: 'Olov forsunkalari', ramp: 'Rampa',
    risk: 'Ehtiyotkorlik (xavf narxi)', hint: "Nishonni ko'chirish uchun arenani bosing.", reset: 'Nishonni joyiga qaytarish',
    len: "Yo'l uzunligi", extra: "Eng qisqa yo'ldan uzun", inFire: 'Olov zonasida', onRamp: 'Rampa ustida', m: 'm', none: "Yo'l yo'q",
    start: 'start', goal: 'nishon', short: "eng qisqa yo'l", planned: "tanlangan yo'l", fireOn: 'OLOV!', fireSoon: 'tayyorlanmoqda',
    task: "Topshiriq: barcha xavflar yoqilgan holda olovdan umuman o'tmaydigan, lekin eng qisqa yo'ldan ko'pi bilan 15% uzun yo'l toping.", done: 'Bajarildi', notYet: 'Hali emas',
    sportTitle: 'Bu sumo emas',
    sport: "Robot-sumo ringida to'siq ham, olov ham yo'q — faqat tekis doira va chegara. Kolonna, rampa va olovli arena — jangovar robotlar (combat robotics) sportiga xos. Haqiqiy arena zirhli yopiq quti; unga faqat sertifikatlangan joyda, kattalar nazoratida va tashkilotchi ruxsati bilan yaqinlashiladi.",
    noteTitle: "Nimaga e'tibor berish kerak",
    note: "Robot arenani kataklarga bo'lib ko'radi: kolonna atrofidagi kataklar robotning yarim eni qadar kengaytirilib yopiladi, olov va rampa esa o'tish mumkin, lekin \"qimmat\" kataklar. Ehtiyotkorlikni oshirganda yo'l sakrab o'zgaradi: avval olov orqali eng qisqa yo'l, keyin rampa orqali murosa, oxirida uzun, ammo toza aylanma yo'l. Olov faqat vaqti-vaqti bilan yonadi, lekin rejalovchi zonani doim xavfli deb hisoblaydi — bu ehtiyotkor, ammo sekinroq qaror. Eng yaxshi yo'l — eng qisqasi emas, balki umumiy narxi eng past bo'lgani.",
  },
  ru: {
    canvas: 'Карта арены боевых роботов сверху: колонны, огненные форсунки и рампа; показаны запланированный путь от робота до цели и кратчайший путь. Нажмите на арену, чтобы переместить цель',
    hazards: 'Опасности арены', col: 'Колонны', fire: 'Огненные форсунки', ramp: 'Рампа',
    risk: 'Осторожность (цена опасности)', hint: 'Нажмите на арену, чтобы переместить цель.', reset: 'Вернуть цель на место',
    len: 'Длина пути', extra: 'Длиннее кратчайшего', inFire: 'В зоне огня', onRamp: 'На рампе', m: 'м', none: 'Пути нет',
    start: 'старт', goal: 'цель', short: 'кратчайший путь', planned: 'выбранный путь', fireOn: 'ОГОНЬ!', fireSoon: 'готовится',
    task: 'Задание: при всех включённых опасностях найдите путь, который совсем не проходит через огонь, но длиннее кратчайшего не более чем на 15%.', done: 'Выполнено', notYet: 'Пока нет',
    sportTitle: 'Это не сумо',
    sport: 'На ринге робо-сумо нет ни препятствий, ни огня — только ровный круг и граница. Колонны, рампы и огонь — это бои роботов (combat robotics), отдельный вид спорта. Настоящая арена — бронированный закрытый бокс; к ней подходят только на сертифицированной площадке, под присмотром взрослых и с разрешения организаторов.',
    noteTitle: 'На что обратить внимание',
    note: 'Робот видит арену как сетку клеток: клетки вокруг колонн закрываются с запасом на половину ширины робота, а огонь и рампа проходимы, но «дороги». При росте осторожности путь меняется скачками: сначала кратчайший через огонь, затем компромисс через рампу, в конце — длинный, но чистый объезд. Огонь горит лишь время от времени, но планировщик считает зону опасной всегда — это осторожное, зато более медленное решение. Лучший путь — не самый короткий, а с наименьшей общей ценой.',
  },
  en: {
    canvas: 'Top-view map of a combat robot arena: columns, fire jets and a ramp; the planned path from the robot to the target and the shortest path are shown. Click the arena to move the target',
    hazards: 'Arena hazards', col: 'Columns', fire: 'Fire jets', ramp: 'Ramp',
    risk: 'Caution (price of danger)', hint: 'Click the arena to move the target.', reset: 'Put the target back',
    len: 'Path length', extra: 'Longer than shortest', inFire: 'Inside fire zone', onRamp: 'On the ramp', m: 'm', none: 'No path',
    start: 'start', goal: 'target', short: 'shortest path', planned: 'chosen path', fireOn: 'FIRE!', fireSoon: 'arming',
    task: 'Challenge: with every hazard switched on, find a path that never crosses fire yet is at most 15% longer than the shortest one.', done: 'Done', notYet: 'Not yet',
    sportTitle: 'This is not sumo',
    sport: 'A robot-sumo ring has no obstacles and no fire — only a flat circle and a border. Columns, ramps and fire belong to combat robotics, a separate sport. A real arena is an armoured enclosed box; you approach it only at a certified venue, with adult supervision and the organiser\'s permission.',
    noteTitle: 'What to notice',
    note: 'The robot sees the arena as a grid of cells: cells around columns are closed with a margin of half the robot\'s width, while fire and the ramp are passable but "expensive". As caution grows the path changes in jumps: first the shortest one through fire, then a compromise over the ramp, finally a long but clean detour. The jets only burn part of the time, yet the planner treats the zone as always dangerous — a cautious but slower decision. The best path is not the shortest one but the one with the lowest total cost.',
  },
} satisfies LabText<Record<string, string>>;

export default function ArenaHazards() {
  const t = useLabText(T);
  const [on, setOn] = useState<Toggles>({ col: true, fire: true, ramp: true });
  const [risk, setRisk] = useState(0);
  const [goal, setGoal] = useState(GOAL);
  const route = plan(risk, on, START, goal);
  const shortest = plan(0, on, START, goal);
  const extra = route && shortest ? (route.len / shortest.len - 1) * 100 : 0;
  const done = !!route && on.col && on.fire && on.ramp && route.fire === 0 && extra <= 15 && (shortest?.fire ?? 0) > 0;

  const frame = (w: number, h: number) => {
    const s = Math.min(w, h) - 20;
    return { s, ox: (w - s) / 2, oy: (h - s) / 2, k: s / SIZE };
  };
  const onPointer = (x: number, y: number, w: number, h: number) => {
    const f = frame(w, h);
    const cx = Math.floor((x - f.ox) / f.k / CELL);
    const cy = Math.floor((y - f.oy) / f.k / CELL);
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return;
    const cell = cy * N + cx;
    if (cell !== START && hazardAt(cell, on) >= 0) setGoal(cell);
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, now: number) => {
    const { s, ox, oy, k } = frame(w, h);
    const X = (m: number) => ox + m * k;
    const Y = (m: number) => oy + m * k;
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = LAB.dohyo;
    ctx.fillRect(ox, oy, s, s);
    // rejalovchi ko'radigan kataklar
    for (let i = 0; i < N * N; i++) {
      const hz = hazardAt(i, on);
      if (!hz) continue;
      ctx.fillStyle = hz < 0 ? 'rgba(163,163,174,0.16)' : hz === 1 ? 'rgba(255,45,70,0.14)' : 'rgba(251,191,36,0.14)';
      ctx.fillRect(X(cellX(i) - CELL / 2), Y(cellY(i) - CELL / 2), CELL * k, CELL * k);
    }
    ctx.strokeStyle = LAB.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < N; i++) {
      ctx.moveTo(X(i * CELL), oy); ctx.lineTo(X(i * CELL), oy + s);
      ctx.moveTo(ox, Y(i * CELL)); ctx.lineTo(ox + s, Y(i * CELL));
    }
    ctx.stroke();
    ctx.strokeStyle = LAB.muted;
    ctx.lineWidth = 3;
    ctx.strokeRect(ox, oy, s, s);
    ctx.font = `600 ${w < 420 ? 9 : 11}px ${FONT}`;
    ctx.textAlign = 'center';
    const phase = now % 5;
    const burning = phase < 2.2;
    const arming = phase > 4;
    if (on.ramp) for (const r of RAMPS) {
      ctx.fillStyle = 'rgba(251,191,36,0.3)';
      ctx.strokeStyle = LAB.warn;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(X(r.x - r.w / 2), Y(r.y - r.h / 2), r.w * k, r.h * k);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (const dy of [-0.2, 0, 0.2]) {
        ctx.moveTo(X(r.x - 0.12), Y(r.y + dy + 0.06)); ctx.lineTo(X(r.x), Y(r.y + dy - 0.06)); ctx.lineTo(X(r.x + 0.12), Y(r.y + dy + 0.06));
      }
      ctx.stroke();
      ctx.fillStyle = LAB.warn;
      ctx.fillText(t.ramp, X(r.x + r.w / 2 + 0.28), Y(r.y) + 4);
    }
    if (on.fire) for (const f of FIRES) {
      const flick = burning ? 0.3 + 0.12 * Math.sin(now * 23 + f.y * 9) : 0.05;
      const g = ctx.createRadialGradient(X(f.x), Y(f.y), 0, X(f.x), Y(f.y), f.r * k);
      g.addColorStop(0, `rgba(255,170,60,${flick * 2})`);
      g.addColorStop(1, `rgba(255,45,70,${flick})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(X(f.x), Y(f.y), f.r * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = LAB.primary;
      ctx.lineWidth = arming && Math.sin(now * 18) > 0 ? 3 : 1.5;
      ctx.setLineDash(burning ? [] : [5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = burning ? LAB.warn : LAB.primary;
      ctx.fillText(burning ? t.fireOn : arming ? t.fireSoon : t.fire, X(f.x), Y(f.y) + 4);
    }
    if (on.col) for (const c of COLS) {
      ctx.beginPath();
      ctx.arc(X(c.x), Y(c.y), c.r * k, 0, Math.PI * 2);
      ctx.fillStyle = LAB.line;
      ctx.fill();
      ctx.strokeStyle = LAB.muted;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const trace = (r: Route) => {
      ctx.beginPath();
      r.cells.forEach((c, i) => (i ? ctx.lineTo(X(cellX(c)), Y(cellY(c))) : ctx.moveTo(X(cellX(c)), Y(cellY(c)))));
      ctx.stroke();
    };
    ctx.lineJoin = 'round';
    if (shortest) {
      ctx.strokeStyle = LAB.dim;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      trace(shortest);
      ctx.setLineDash([]);
    }
    if (route) {
      ctx.strokeStyle = LAB.ok;
      ctx.lineWidth = 3;
      trace(route);
      // robot yo'l bo'ylab yuradi (0,9 m/s)
      let left = (now * 0.9) % (route.len + 0.6);
      let rx = cellX(route.cells[0]);
      let ry = cellY(route.cells[0]);
      for (let i = 1; i < route.cells.length; i++) {
        const nx = cellX(route.cells[i]);
        const ny = cellY(route.cells[i]);
        const d = Math.hypot(nx - rx, ny - ry);
        if (left < d) { rx += ((nx - rx) * left) / d; ry += ((ny - ry) * left) / d; break; }
        left -= d;
        rx = nx;
        ry = ny;
      }
      ctx.fillStyle = LAB.info;
      ctx.beginPath();
      ctx.roundRect(X(rx - 0.09), Y(ry - 0.09), 0.18 * k, 0.18 * k, 3);
      ctx.fill();
    }
    ctx.strokeStyle = LAB.info;
    ctx.lineWidth = 2;
    ctx.strokeRect(X(cellX(START) - 0.1), Y(cellY(START) - 0.1), 0.2 * k, 0.2 * k);
    ctx.fillStyle = LAB.info;
    ctx.fillText(t.start, X(cellX(START)) + 4, Y(cellY(START) - 0.16));
    const gx = X(cellX(goal));
    const gy = Y(cellY(goal));
    ctx.strokeStyle = LAB.primary;
    ctx.beginPath();
    ctx.arc(gx, gy, 0.09 * k * (1 + 0.15 * Math.sin(now * 4)), 0, Math.PI * 2);
    ctx.moveTo(gx - 0.14 * k, gy); ctx.lineTo(gx + 0.14 * k, gy);
    ctx.moveTo(gx, gy - 0.14 * k); ctx.lineTo(gx, gy + 0.14 * k);
    ctx.stroke();
    ctx.fillStyle = LAB.primary;
    ctx.fillText(t.goal, Math.min(gx, ox + s - 22), gy - 0.2 * k);
    ctx.textAlign = 'left';
    ctx.fillStyle = LAB.ok;
    ctx.fillText(`━ ${t.planned}`, ox + 6, oy + s - 20);
    ctx.fillStyle = LAB.dim;
    ctx.fillText(`┅ ${t.short}`, ox + 6, oy + s - 7);
    ctx.textAlign = 'right';
    ctx.fillStyle = LAB.muted;
    ctx.fillText(`${SIZE} × ${SIZE} ${t.m}`, ox + s - 6, oy + s - 7);
  };

  const num = (x: number) => `${x.toFixed(2)} ${t.m}`;
  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1} label={t.canvas} onPointer={onPointer} />}
      controls={
        <>
          <p className="text-xs font-semibold text-muted">{t.hazards}</p>
          <LabCheck label={t.col} checked={on.col} onChange={(v) => setOn({ ...on, col: v })} />
          <LabCheck label={t.fire} checked={on.fire} onChange={(v) => setOn({ ...on, fire: v })} />
          <LabCheck label={t.ramp} checked={on.ramp} onChange={(v) => setOn({ ...on, ramp: v })} />
          <LabSlider label={t.risk} value={risk} min={0} max={8} step={0.5} unit="×" onChange={setRisk} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.len} value={route ? num(route.len) : t.none} />
            <LabStat label={t.extra} value={`+${Math.round(extra)} %`} tone={extra > 15 ? 'warn' : 'ok'} />
            <LabStat label={t.inFire} value={route ? num(route.fire) : '—'} tone={route && route.fire > 0 ? 'bad' : 'ok'} />
            <LabStat label={t.onRamp} value={route ? num(route.ramp) : '—'} tone={route && route.ramp > 0 ? 'warn' : 'ok'} />
          </div>
          <p className="text-xs text-muted">{t.hint}</p>
          <button type="button" className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink" onClick={() => setGoal(GOAL)}>{t.reset}</button>
          <p className="text-sm text-ink/90">
            {t.task} <span className={done ? 'font-bold text-ok' : 'font-bold text-warn'}>{done ? t.done : t.notYet}</span>
          </p>
        </>
      }
      notes={
        <>
          <LabNote title={t.sportTitle}>{t.sport}</LabNote>
          <LabNote title={t.noteTitle}>{t.note}</LabNote>
        </>
      }
    />
  );
}
