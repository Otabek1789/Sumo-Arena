'use client';

import { useRef, useState } from 'react';
import { CLASSES } from '@/core/catalog';
import { LAB, LabCanvas, LabCheck, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '../kit';

type Tactic = 'charge' | 'flank' | 'counter';
type Mode = 'search' | 'attack' | 'arc' | 'wait' | 'escape';
interface Cfg { tactic: Tactic; speed: number; arc: number; trig: number }
interface Bot extends Cfg { x: number; y: number; a: number; v: number; force: number; delay: number; side: number; look: number; esc: number; go: boolean; mode: Mode; trail: number[] }
interface World { t: number; a: Bot; b: Bot; shove: number; slip: number; touching: boolean; winner: 0 | 1 | 2 | 3; rnd: () => number; counted: boolean; endAt: number; ca: Cfg; cb: Cfg }
interface Score { a: number; b: number; d: number }

// Birliklar: sm, s. Mini-sumo ringi.
const RING = CLASSES.MINI.dohyoDiameterMm / 20;
const EDGE = CLASSES.MINI.borderWidthMm / 10;
const BODY = 5.5;
const DT = 1 / 120;
const RANGE = 60;
const CONE = 0.35;
const LIMIT = 15;
const START = 22;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const topSpeed = (s: number) => 25 + 7 * s;

function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBot(x: number, a: number, c: Cfg, rnd: () => number): Bot {
  return { ...c, x, y: (rnd() - 0.5) * 3, a: a + (rnd() - 0.5) * 0.16, v: 0, force: (13 - 0.2 * c.speed) * (0.88 + rnd() * 0.24), delay: rnd() * 0.09, side: rnd() < 0.5 ? -1 : 1, look: 1, esc: 0, go: false, mode: 'search', trail: [] };
}

function makeWorld(seed: number, ca: Cfg, cb: Cfg): World {
  const rnd = prng(seed * 7919 + 17);
  return { t: 0, a: makeBot(-START, 0, ca, rnd), b: makeBot(START, Math.PI, cb, rnd), shove: 0, slip: 0, touching: false, winner: 0, rnd, counted: false, endAt: 0, ca, cb };
}

/** Robot "miyasi": [gaz -1..1, burilish -1..1] qaytaradi */
function think(me: Bot, op: Bot, t: number): [number, number] {
  const fx = me.x + Math.cos(me.a) * BODY;
  const fy = me.y + Math.sin(me.a) * BODY;
  if (me.esc <= 0 && Math.hypot(fx, fy) > RING - EDGE) me.esc = 0.5; // chiziq sensori — eng yuqori ustuvorlik
  if (me.esc > 0) {
    me.esc -= DT;
    me.mode = 'escape';
    return me.esc > 0.24 ? [-1, 0] : [0, me.look];
  }
  const dist = Math.hypot(op.x - me.x, op.y - me.y);
  const bearing = wrap(Math.atan2(op.y - me.y, op.x - me.x) - me.a);
  const seen = dist < RANGE && Math.abs(bearing) < (dist < 14 ? 0.9 : CONE);
  if (seen) me.look = bearing >= 0 ? 1 : -1;
  if (t < me.delay) return [0, 0];
  if (me.tactic === 'flank' && t < me.delay + 0.2 + (me.arc * 67) / topSpeed(me.speed)) {
    me.mode = 'arc';
    me.look = -me.side;
    return t < me.delay + 0.2 ? [0, me.side] : [1, -me.side * 0.6];
  }
  if (me.tactic === 'counter' && !me.go) {
    if (t > 3 || (seen && dist < me.trig)) me.go = true;
    me.mode = 'wait';
    return [0, seen ? clamp(bearing * 5, -1, 1) : me.look];
  }
  if (seen) {
    me.mode = 'attack';
    return [1, clamp(bearing * 5, -1, 1)];
  }
  me.mode = 'search';
  return [0, me.look];
}

function drive(me: Bot, f: number, turn: number, grip: number) {
  const vmax = topSpeed(me.speed);
  me.v += clamp(f * vmax - me.v, -320 * DT, 320 * DT);
  me.a = wrap(me.a + turn * 5.5 * grip * (1 - 0.85 * Math.min(1, Math.abs(me.v) / vmax)) * DT);
  me.x += Math.cos(me.a) * me.v * DT;
  me.y += Math.sin(me.a) * me.v * DT;
}

function step(w: World) {
  if (w.winner) return;
  const { a, b } = w;
  const [fa, ta] = think(a, b, w.t);
  const [fb, tb] = think(b, a, w.t);
  drive(a, fa, ta, w.touching ? 0.3 : 1);
  drive(b, fb, tb, w.touching ? 0.3 : 1);
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 0.001;
  if (d < BODY * 2) {
    const nx = (b.x - a.x) / d;
    const ny = (b.y - a.y) / d;
    const ca = Math.cos(a.a) * nx + Math.sin(a.a) * ny;
    const cb = -(Math.cos(b.a) * nx + Math.sin(b.a) * ny);
    if (!w.touching) w.shove = (a.v * ca - b.v * cb) * 1.2; // zarba: tezroq kelgan ustun
    w.touching = true;
    if (Math.floor(w.t * 2) !== Math.floor((w.t - DT) * 2)) w.slip = (w.rnd() - 0.5) * 0.3;
    const net = a.force * (1 + w.slip) * Math.max(0, ca) * Math.max(0, fa) - b.force * (1 - w.slip) * Math.max(0, cb) * Math.max(0, fb);
    w.shove += (net * 30 - w.shove * 3) * DT;
    // tiralgan robot o'z yo'lida yurolmaydi: juftlik umumiy tezlik bilan suriladi
    const ia = Math.max(0, a.v * ca) * DT * Math.max(0, ca);
    const ib = Math.max(0, b.v * cb) * DT * Math.max(0, cb);
    a.x += w.shove * DT * nx - ia * Math.cos(a.a);
    a.y += w.shove * DT * ny - ia * Math.sin(a.a);
    b.x += w.shove * DT * nx - ib * Math.cos(b.a);
    b.y += w.shove * DT * ny - ib * Math.sin(b.a);
    a.v *= 0.97;
    b.v *= 0.97;
    const over = BODY * 2 - Math.hypot(b.x - a.x, b.y - a.y);
    if (over > 0) {
      a.x -= (nx * over) / 2;
      a.y -= (ny * over) / 2;
      b.x += (nx * over) / 2;
      b.y += (ny * over) / 2;
    }
  } else w.touching = false;
  w.t += DT;
  const oa = Math.hypot(a.x, a.y) > RING;
  const ob = Math.hypot(b.x, b.y) > RING;
  if (oa || ob) w.winner = oa && ob ? 3 : oa ? 2 : 1;
  else if (w.t >= LIMIT) w.winner = 3;
}

function runBatch(n: number, ca: Cfg, cb: Cfg): Score {
  const s: Score = { a: 0, b: 0, d: 0 };
  for (let i = 0; i < n; i++) {
    const w = makeWorld(1000 + i, ca, cb);
    while (!w.winner) step(w);
    if (w.winner === 1) s.a++;
    else if (w.winner === 2) s.b++;
    else s.d++;
  }
  return s;
}

const T = {
  uz: {
    canvas: "Yuqoridan ko'rinish: mini-sumo ringida ko'k va qizil robotlarning duel simulyatsiyasi, sensor konuslari va harakat izlari bilan",
    blue: "Ko'k robot", red: 'Qizil robot', tactic: 'Taktika', charge: "To'g'ri hujum", flank: 'Yondan aylanib', counter: 'Kutib, qarshi zarba',
    speed: "Tezlik (yuqori bo'lsa — itarish kuchi kamroq)", arc: 'Yoy davomiyligi', trig: 'Hujumni boshlash masofasi', s: 's', cm: 'sm',
    rate: 'Simulyatsiya tezligi', auto: 'Keyingi raund avtomatik', run: 'Yangi raund', batch: '100 ta raund', clear: 'Hisobni tozalash',
    wins: "g'alaba", draws: 'Durang', live: 'Jonli hisob', batchTitle: '100 raund natijasi', round: 'Raund', time: 'vaqt',
    winA: "Ko'k yutdi — raqib ringdan chiqdi", winB: 'Qizil yutdi — raqib ringdan chiqdi', draw: 'Durang — hech kim chiqmadi',
    mSearch: 'qidiruv', mAttack: 'hujum', mArc: 'yoy', mWait: 'kutish', mEscape: 'chiziq! orqaga',
    task: "Topshiriq: 100 raundda ko'k qizildan kamida 20 ta ko'p g'alaba qozonadigan sozlamani toping.", taskOk: 'Bajarildi', taskNo: 'Hali emas', lead: "Ko'kning ustunligi",
    noteTitle: "Nimaga e'tibor berish kerak",
    note1: "Bir xil sozlamada ham natija har raundda farq qiladi: reaksiya kechikishi, g'ildirak sirpanishi va start burchagi tasodifiy (lekin urug'li — har doim takrorlanadi). Shuning uchun bitta jang emas, 100 ta raund statistikasi hukm chiqaradi.",
    note2: "To'g'ri hujum zarba kuchi bilan yutadi, lekin to'liq tezlikda robot deyarli burila olmaydi. Yondan aylanish raqibning yon tomoniga uradi (u yerda raqib qarshilik qila olmaydi), ammo yoy vaqti aniq sozlanishi kerak — juda qisqa yoki juda uzun bo'lsa, o'zi yon bilan zarbaga tushadi. Kutish taktikasi doim raqibga yuzlanib turadi, lekin tezlanish olmagan bo'lsa orqaga suriladi.",
    note3: "Bu soddalashtirilgan model: haqiqiy robotda natijalar boshqacha bo'lishi mumkin. Asl musobaqada uchrashuv 3 raunddan iborat, 2 ta Yuko olgan g'olib.",
  },
  ru: {
    canvas: 'Вид сверху: симуляция дуэли синего и красного роботов на ринге мини-сумо с конусами датчиков и следами движения',
    blue: 'Синий робот', red: 'Красный робот', tactic: 'Тактика', charge: 'Прямая атака', flank: 'Обход сбоку', counter: 'Ждать и контратаковать',
    speed: 'Скорость (выше — слабее толкает)', arc: 'Длительность дуги', trig: 'Дистанция начала атаки', s: 'с', cm: 'см',
    rate: 'Скорость симуляции', auto: 'Следующий раунд автоматически', run: 'Новый раунд', batch: '100 раундов', clear: 'Сбросить счёт',
    wins: 'побед', draws: 'Ничьи', live: 'Текущий счёт', batchTitle: 'Итог 100 раундов', round: 'Раунд', time: 'время',
    winA: 'Победил синий — соперник выехал с ринга', winB: 'Победил красный — соперник выехал с ринга', draw: 'Ничья — никто не выехал',
    mSearch: 'поиск', mAttack: 'атака', mArc: 'дуга', mWait: 'ожидание', mEscape: 'линия! назад',
    task: 'Задание: найдите настройки, при которых синий за 100 раундов выигрывает минимум на 20 раундов больше красного.', taskOk: 'Выполнено', taskNo: 'Пока нет', lead: 'Перевес синего',
    noteTitle: 'На что обратить внимание',
    note1: 'Даже при одинаковых настройках раунды отличаются: задержка реакции, проскальзывание колёс и стартовый угол случайны (но с фиксированным зерном — результат повторяется). Поэтому судит не один бой, а статистика 100 раундов.',
    note2: 'Прямая атака выигрывает силой удара, но на полной скорости робот почти не может повернуть. Обход бьёт в бок, где соперник не сопротивляется, но время дуги нужно настроить точно — слишком короткая или длинная дуга подставит собственный бок. Ожидание всегда держит робота лицом к сопернику, но без разгона его отталкивают назад.',
    note3: 'Модель упрощена: на настоящем роботе результаты могут отличаться. В реальном матче 3 раунда, побеждает набравший 2 юко.',
  },
  en: {
    canvas: 'Top view: duel simulation of a blue and a red robot on a mini-sumo ring with sensor cones and motion trails',
    blue: 'Blue robot', red: 'Red robot', tactic: 'Tactic', charge: 'Straight charge', flank: 'Flank arc', counter: 'Wait and counter',
    speed: 'Speed (higher means weaker push)', arc: 'Arc duration', trig: 'Attack trigger distance', s: 's', cm: 'cm',
    rate: 'Simulation speed', auto: 'Next round automatically', run: 'New round', batch: '100 rounds', clear: 'Clear score',
    wins: 'wins', draws: 'Draws', live: 'Live score', batchTitle: 'Result of 100 rounds', round: 'Round', time: 'time',
    winA: 'Blue wins — opponent left the ring', winB: 'Red wins — opponent left the ring', draw: 'Draw — nobody left the ring',
    mSearch: 'search', mAttack: 'attack', mArc: 'arc', mWait: 'wait', mEscape: 'line! back',
    task: 'Challenge: find settings where Blue wins at least 20 more rounds than Red out of 100.', taskOk: 'Done', taskNo: 'Not yet', lead: "Blue's lead",
    noteTitle: 'What to notice',
    note1: 'Even with identical settings every round differs: reaction delay, wheel slip and start angle are random (but seeded, so results repeat). That is why 100 rounds of statistics judge a tactic, not a single fight.',
    note2: 'The straight charge wins by impact, but at full speed the robot can barely steer. The flank arc hits the side, where the opponent cannot push back, yet the arc time must be tuned — too short or too long and it exposes its own side. Waiting always keeps the robot facing its opponent, but without a run-up it gets shoved backwards.',
    note3: 'This is a simplified model: a real robot may behave differently. A real match has 3 rounds and is won with 2 Yuko.',
  },
} satisfies LabText<Record<string, string>>;

const FONT = 'ui-sans-serif, system-ui, sans-serif';
const BTN = 'rounded-lg px-3 py-2 text-sm font-semibold';

export default function Tactics() {
  const t = useLabText(T);
  const [ca, setCa] = useState<Cfg>({ tactic: 'counter', speed: 6, arc: 0.3, trig: 30 });
  const [cb, setCb] = useState<Cfg>({ tactic: 'charge', speed: 6, arc: 0.3, trig: 30 });
  const [rate, setRate] = useState<'0.25' | '0.5' | '1'>('0.5');
  const [auto, setAuto] = useState(true);
  const [score, setScore] = useState<Score>({ a: 0, b: 0, d: 0 });
  const [batch, setBatch] = useState<Score | null>(null);
  const world = useRef<World | null>(null);
  const seed = useRef(1);
  const acc = useRef(0);

  const start = () => {
    world.current = makeWorld(seed.current++, ca, cb);
    acc.current = 0;
  };
  const change = (set: (c: Cfg) => void, c: Cfg) => {
    set(c);
    setScore({ a: 0, b: 0, d: 0 });
    setBatch(null);
  };
  const modeText: Record<Mode, string> = { search: t.mSearch, attack: t.mAttack, arc: t.mArc, wait: t.mWait, escape: t.mEscape };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, now: number, dt: number) => {
    if (!world.current || world.current.ca !== ca || world.current.cb !== cb) start();
    const wd = world.current;
    if (!wd) return;
    acc.current += dt * Number(rate);
    while (acc.current >= DT) {
      acc.current -= DT;
      step(wd);
      if (!wd.winner && Math.round(wd.t / DT) % 4 === 0) for (const r of [wd.a, wd.b]) { r.trail.push(r.x, r.y); if (r.trail.length > 400) r.trail.splice(0, 2); }
    }
    if (wd.winner && !wd.counted) {
      wd.counted = true;
      wd.endAt = now;
      const win = wd.winner;
      setScore((s) => ({ a: s.a + (win === 1 ? 1 : 0), b: s.b + (win === 2 ? 1 : 0), d: s.d + (win === 3 ? 1 : 0) }));
    }
    if (wd.winner && auto && now - wd.endAt > 1.4) start();

    const cx = w / 2;
    const cy = h / 2 + 8;
    const k = (Math.min(w, h) / 2 - 26) / RING;
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(cx, cy, RING * k, 0, Math.PI * 2);
    ctx.fillStyle = LAB.border;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, (RING - EDGE) * k, 0, Math.PI * 2);
    ctx.fillStyle = LAB.dohyo;
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    const gap = CLASSES.MINI.startLineGapMm / 20;
    for (const s of [-1, 1]) ctx.fillRect(cx + s * gap * k - k / 2, cy - 5 * k, k, 10 * k);
    const bots: [Bot, string][] = [[wd.a, LAB.info], [wd.b, LAB.primary]];
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, RING * k, 0, Math.PI * 2);
    ctx.clip();
    for (const [r, col] of bots) {
      ctx.beginPath();
      ctx.moveTo(cx + r.x * k, cy + r.y * k);
      ctx.arc(cx + r.x * k, cy + r.y * k, RANGE * k, r.a - CONE, r.a + CONE);
      ctx.closePath();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = col;
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < r.trail.length; i += 2) ctx.lineTo(cx + r.trail[i] * k, cy + r.trail[i + 1] * k);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const [r, col] of bots) {
      ctx.save();
      ctx.translate(cx + r.x * k, cy + r.y * k);
      ctx.rotate(r.a);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-5 * k, -5 * k, 10 * k, 10 * k, 1.5 * k);
      ctx.fill();
      ctx.fillStyle = LAB.ink;
      ctx.fillRect(4 * k, -5 * k, 1.4 * k, 10 * k);
      ctx.restore();
      ctx.font = `600 11px ${FONT}`;
      ctx.fillStyle = LAB.ink;
      ctx.fillText(modeText[r.mode], clamp(cx + r.x * k, 40, w - 40), Math.max(34, cy + r.y * k - 8 * k));
    }
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = LAB.muted;
    ctx.textAlign = 'left';
    ctx.fillText(`${t.round} ${seed.current - 1}`, 10, 18);
    ctx.textAlign = 'right';
    ctx.fillText(`${t.time} ${wd.t.toFixed(1)} ${t.s}`, w - 10, 18);
    if (wd.winner) {
      ctx.textAlign = 'center';
      ctx.font = `700 ${w < 420 ? 13 : 16}px ${FONT}`;
      ctx.fillStyle = wd.winner === 1 ? LAB.info : wd.winner === 2 ? LAB.primary : LAB.warn;
      ctx.fillText(wd.winner === 1 ? t.winA : wd.winner === 2 ? t.winB : t.draw, cx, h - 10);
    }
  };

  const tactics: { value: Tactic; label: string }[] = [{ value: 'charge', label: t.charge }, { value: 'flank', label: t.flank }, { value: 'counter', label: t.counter }];
  const panel = (title: string, c: Cfg, set: (c: Cfg) => void, tone: string) => (
    <div className="space-y-2">
      <p className={`text-sm font-bold ${tone}`}>{title}</p>
      <LabSeg label={t.tactic} options={tactics} value={c.tactic} onChange={(v) => change(set, { ...c, tactic: v })} />
      <LabSlider label={t.speed} value={c.speed} min={1} max={10} onChange={(v) => change(set, { ...c, speed: v })} />
      {c.tactic === 'flank' && <LabSlider label={t.arc} value={c.arc} min={0.2} max={0.6} step={0.02} unit={t.s} onChange={(v) => change(set, { ...c, arc: v })} />}
      {c.tactic === 'counter' && <LabSlider label={t.trig} value={c.trig} min={10} max={34} unit={t.cm} onChange={(v) => change(set, { ...c, trig: v })} />}
    </div>
  );
  const lead = batch ? batch.a - batch.b : 0;

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1.1} label={t.canvas} />}
      controls={
        <>
          {panel(t.blue, ca, setCa, 'text-[#60a5fa]')}
          {panel(t.red, cb, setCb, 'text-primary-strong')}
          <LabSeg label={t.rate} options={[{ value: '0.25', label: '0.25×' }, { value: '0.5', label: '0.5×' }, { value: '1', label: '1×' }]} value={rate} onChange={setRate} />
          <LabCheck label={t.auto} checked={auto} onChange={setAuto} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${BTN} bg-primary text-white`} onClick={start}>{t.run}</button>
            <button type="button" className={`${BTN} border border-line text-ink`} onClick={() => setBatch(runBatch(100, ca, cb))}>{t.batch}</button>
            <button type="button" className={`${BTN} text-muted hover:text-ink`} onClick={() => setScore({ a: 0, b: 0, d: 0 })}>{t.clear}</button>
          </div>
          <p className="text-xs font-semibold text-muted">{t.live}</p>
          <div className="grid grid-cols-3 gap-2">
            <LabStat label={`${t.blue}: ${t.wins}`} value={score.a} />
            <LabStat label={`${t.red}: ${t.wins}`} value={score.b} />
            <LabStat label={t.draws} value={score.d} />
          </div>
        </>
      }
      notes={
        <>
          <LabNote title={t.batchTitle}>
            <p>{t.task}</p>
            {batch && (
              <>
                <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-surface" role="img" aria-label={`${t.blue} ${batch.a}, ${t.red} ${batch.b}, ${t.draws} ${batch.d}`}>
                  <div style={{ width: `${batch.a}%`, background: LAB.info }} />
                  <div style={{ width: `${batch.d}%`, background: LAB.dim }} />
                  <div style={{ width: `${batch.b}%`, background: LAB.primary }} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <LabStat label={`${t.blue}: ${t.wins}`} value={batch.a} />
                  <LabStat label={`${t.red}: ${t.wins}`} value={batch.b} />
                  <LabStat label={t.draws} value={batch.d} />
                  <LabStat label={t.lead} value={`${lead > 0 ? '+' : ''}${lead} · ${lead >= 20 ? t.taskOk : t.taskNo}`} tone={lead >= 20 ? 'ok' : 'warn'} />
                </div>
              </>
            )}
          </LabNote>
          <LabNote title={t.noteTitle}>
            <p>{t.note1}</p>
            <p className="mt-2">{t.note2}</p>
            <p className="mt-2 text-muted">{t.note3}</p>
          </LabNote>
        </>
      }
    />
  );
}
