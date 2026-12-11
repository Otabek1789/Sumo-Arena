'use client';

import { useRef, useState } from 'react';
import { LAB, LabCanvas, LabCheck, LabLayout, LabNote, LabSlider, LabStat, useLabText, type LabText } from '../kit';
import { DEG, LabQuiz, alpha, clamp, drawSensor, line, txt, useReducedMotion } from './sonarShared';

const TEXT = {
  uz: {
    canvas: "Yuqoridan ko'rinish: servodagi ultratovush sensori 0° dan 180° gacha aylanib, yarim doira radar xaritasida obyektlar izini chizadi",
    speed: 'Servo tezligi',
    beam: "Nur kengligi (to'liq burchak)",
    range: 'Maksimal masofa',
    oppA: "Raqib yo'nalishi",
    oppD: 'Raqibgacha masofa',
    second: "Ikkinchi obyekt qo'shish (135°, 70 sm)",
    hint: 'Raqibni xaritada sichqoncha yoki barmoq bilan suring.',
    step: "O'lchovlar orasidagi qadam",
    sweep: "Bir o'tish vaqti (0°→180°)",
    found: 'Radar topgan eng yaqin obyekt',
    none: 'Topilmadi',
    trail: 'Iz kengligi / obyektning haqiqiy kengligi',
    err: "Yo'nalish xatosi",
    opp: 'Raqib',
    obj: "To'siq",
    cm: 'sm',
    sec: 's',
    noteTitle: "Nimaga e'tibor berish kerak",
    n1: "Yashil nuqtalar — sensor o'lchagan joylar. Iz har doim obyektdan kengroq: nur ingichka chiziq emas, konus (HC-SR04 da taxminan ±15°). Obyekt konusning chetiga tegsa ham, sensor uni servo qarab turgan yo'nalishda deb hisoblaydi. Shuning uchun yo'nalishni izning o'rtasidan olish kerak.",
    n2: "HC-SR04 bitta o'lchovga taxminan 60 ms sarflaydi. Servo tez aylansa, o'lchovlar orasidagi qadam kattalashadi: qadam nur kengligidan oshsa, kichik obyekt butunlay o'tkazib yuboriladi.",
    n3: "Sumoda: radar sekin (bir o'tish — soniyaning katta qismi), raqib esa shu vaqtda joyidan siljiydi. Shuning uchun jangda odatda 2–3 ta qo'zg'almas sensor (chap, old, o'ng) ishlatiladi, radar esa start oldidan raqibni topishga yaraydi. Model: obyektlar — doira, o'lchov diapazoni 2 sm dan boshlanadi.",
    q: "Servo 300°/s tezlikda aylanmoqda, bitta o'lchov 60 ms. Ikki o'lchov orasida servo necha gradusga buriladi?",
    qRight: "To'g'ri: 300 × 0,06 = 18°. Bu 10 sm li robotning 60 sm masofadagi ko'rinish burchagidan (≈10°) katta — nur tor bo'lsa, raqib o'lchovlar orasiga tushib qolishi mumkin.",
    qWrong: "Unchalik emas. Tezlikni o'lchov vaqtiga ko'paytiring: 300°/s × 0,06 s.",
  },
  ru: {
    canvas: 'Вид сверху: ультразвуковой датчик на сервоприводе поворачивается от 0° до 180° и рисует след объектов на полукруглой карте радара',
    speed: 'Скорость сервопривода',
    beam: 'Ширина луча (полный угол)',
    range: 'Максимальная дальность',
    oppA: 'Направление на соперника',
    oppD: 'Расстояние до соперника',
    second: 'Добавить второй объект (135°, 70 см)',
    hint: 'Перетаскивайте соперника по карте мышью или пальцем.',
    step: 'Шаг между измерениями',
    sweep: 'Время одного прохода (0°→180°)',
    found: 'Ближайший объект по радару',
    none: 'Не найден',
    trail: 'Ширина следа / реальная ширина объекта',
    err: 'Ошибка направления',
    opp: 'Соперник',
    obj: 'Препятствие',
    cm: 'см',
    sec: 'с',
    noteTitle: 'На что обратить внимание',
    n1: 'Зелёные точки — места, которые измерил датчик. След всегда шире объекта: луч — не тонкая линия, а конус (у HC-SR04 примерно ±15°). Даже если объект задел край конуса, датчик считает, что он находится там, куда смотрит сервопривод. Поэтому направление нужно брать по середине следа.',
    n2: 'На одно измерение HC-SR04 тратит около 60 мс. Чем быстрее вращается сервопривод, тем больше шаг между измерениями: если шаг больше ширины луча, маленький объект можно пропустить полностью.',
    n3: 'В сумо: радар медленный (один проход — заметная доля секунды), а соперник за это время сдвигается. Поэтому в бою обычно ставят 2–3 неподвижных датчика (слева, спереди, справа), а радар годится, чтобы найти соперника перед стартом. Модель: объекты — круги, диапазон измерения начинается с 2 см.',
    q: 'Сервопривод вращается со скоростью 300°/с, одно измерение занимает 60 мс. На сколько градусов он повернётся между двумя измерениями?',
    qRight: 'Верно: 300 × 0,06 = 18°. Это больше угла, под которым виден 10-сантиметровый робот с 60 см (≈10°), — при узком луче соперник может попасть между измерениями.',
    qWrong: 'Не совсем. Умножьте скорость на время измерения: 300°/с × 0,06 с.',
  },
  en: {
    canvas: 'Top view: an ultrasonic sensor on a servo sweeps from 0° to 180° and plots object trails on a semicircular radar map',
    speed: 'Servo speed',
    beam: 'Beam width (full angle)',
    range: 'Maximum range',
    oppA: 'Opponent bearing',
    oppD: 'Opponent distance',
    second: 'Add a second object (135°, 70 cm)',
    hint: 'Drag the opponent on the map with mouse or finger.',
    step: 'Step between readings',
    sweep: 'One sweep time (0°→180°)',
    found: 'Nearest object on the radar',
    none: 'Not found',
    trail: 'Trail width / true object width',
    err: 'Bearing error',
    opp: 'Opponent',
    obj: 'Obstacle',
    cm: 'cm',
    sec: 's',
    noteTitle: 'What to notice',
    n1: 'Green dots are the spots the sensor measured. The trail is always wider than the object: the beam is a cone, not a thin line (about ±15° for the HC-SR04). Even if the object only touches the edge of the cone, the sensor reports it in the direction the servo is pointing. So take the bearing from the middle of the trail.',
    n2: 'One HC-SR04 reading takes about 60 ms. The faster the servo turns, the bigger the step between readings: once the step exceeds the beam width, a small object can be skipped entirely.',
    n3: 'In sumo: a radar is slow (one sweep is a large part of a second) and the opponent moves in the meantime. That is why robots usually fight with 2–3 fixed sensors (left, front, right); a radar is useful for locating the opponent before the start. Model: objects are circles, the measuring range starts at 2 cm.',
    q: 'The servo turns at 300°/s and one reading takes 60 ms. How many degrees does it turn between two readings?',
    qRight: 'Correct: 300 × 0.06 = 18°. That is more than the angle a 10 cm robot covers at 60 cm (≈10°), so with a narrow beam the opponent can fall between readings.',
    qWrong: 'Not quite. Multiply the speed by the reading time: 300°/s × 0.06 s.',
  },
} satisfies LabText<Record<string, string>>;

const PING = 0.06; // HC-SR04: bitta o'lchov ≈ 60 ms
type Obj = { a: number; d: number; r: number };
type Blip = { a: number; d: number | null; age: number };
type Scan = { bearing: number; dist: number; width: number } | null;

function measure(a: number, objs: Obj[], beam: number, range: number): number | null {
  let best: number | null = null;
  for (const o of objs) {
    const angR = Math.asin(Math.min(1, o.r / o.d)) / DEG;
    const dd = o.d - o.r;
    if (Math.abs(o.a - a) <= beam / 2 + angR && dd >= 2 && dd <= range && (best === null || dd < best)) best = dd;
  }
  return best;
}

/** Eng yaqin obyektning izi: uzluksiz nuqtalar guruhi, uning o'rtasi va kengligi */
function summarise(blips: Blip[], gap: number): Scan {
  const hits = blips.filter((b): b is Blip & { d: number } => b.d !== null).sort((p, q) => p.a - q.a);
  if (!hits.length) return null;
  const bi = hits.reduce((m, b, i) => (b.d < hits[m].d ? i : m), 0);
  const same = (i: number, j: number) => Math.abs(hits[i].a - hits[j].a) <= gap && Math.abs(hits[i].d - hits[bi].d) < 8;
  let lo = bi;
  let hi = bi;
  while (lo > 0 && same(lo - 1, lo)) lo--;
  while (hi < hits.length - 1 && same(hi + 1, hi)) hi++;
  return { bearing: (hits[lo].a + hits[hi].a) / 2, dist: hits[bi].d, width: hits[hi].a - hits[lo].a };
}

function geo(w: number, h: number, range: number) {
  const R = Math.max(10, Math.min(w / 2 - 26, h - 42));
  return { ox: w / 2, oy: h - 20, R, sc: R / range };
}

export default function Radar() {
  const t = useLabText(TEXT);
  const reduced = useReducedMotion();
  const [speed, setSpeed] = useState(90);
  const [beam, setBeam] = useState(30);
  const [range, setRange] = useState(120);
  const [opp, setOpp] = useState({ a: 60, d: 60 });
  const [second, setSecond] = useState(false);
  const [scan, setScan] = useState<Scan>(null);
  const sim = useRef({ ang: 0, dir: 1, tMeas: 0, blips: [] as Blip[], key: '' });

  const objs: Obj[] = [{ a: opp.a, d: opp.d, r: 5 }];
  if (second) objs.push({ a: 135, d: 70, r: 3 });
  const step = speed * PING;
  const life = 180 / speed;
  const gap = step * 1.5 + 1;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, _time: number, dt: number) => {
    const s = sim.current;
    if (reduced) {
      // Harakatsiz rejim: to'liq bir o'tish natijasi darhol chiziladi
      const key = [speed, beam, range, opp.a, opp.d, second].join('|');
      if (s.key !== key) {
        s.key = key;
        s.blips = [];
        for (let a = 0; a <= 180; a += Math.max(1, step)) s.blips.push({ a, d: measure(a, objs, beam, range), age: 0 });
        setScan(summarise(s.blips, gap));
      }
    } else {
      s.key = '';
      s.ang += s.dir * speed * dt;
      const turned = s.ang >= 180 || s.ang <= 0;
      if (turned) {
        s.dir = s.ang >= 180 ? -1 : 1;
        s.ang = clamp(s.ang, 0, 180);
      }
      s.tMeas += dt;
      if (s.tMeas >= PING) {
        s.tMeas -= PING;
        s.blips.push({ a: s.ang, d: measure(s.ang, objs, beam, range), age: 0 });
      }
      for (const b of s.blips) b.age += dt;
      while (s.blips.length && s.blips[0].age > life) s.blips.shift();
      if (turned) setScan(summarise(s.blips, gap));
    }

    const g = geo(w, h, range);
    const P = (a: number, d: number): [number, number] => [g.ox + Math.cos(a * DEG) * d * g.sc, g.oy - Math.sin(a * DEG) * d * g.sc];
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = LAB.grid;
    const ring = range > 100 ? 40 : 20;
    for (let r = ring; r <= range; r += ring) {
      ctx.beginPath();
      ctx.arc(g.ox, g.oy, r * g.sc, Math.PI, 0);
      ctx.stroke();
      txt(ctx, String(r), g.ox + r * g.sc, g.oy + 14, LAB.dim, 'center', 10);
    }
    txt(ctx, t.cm, g.ox, g.oy + 14, LAB.dim, 'center', 10);
    for (let d = 0; d <= 180; d += 30) {
      const [x, y] = P(d, range);
      ctx.strokeStyle = LAB.grid;
      line(ctx, g.ox, g.oy, x, y);
      txt(ctx, `${d}°`, g.ox + Math.cos(d * DEG) * (g.R + 13), g.oy - Math.sin(d * DEG) * (g.R + 9) + 3, LAB.dim, 'center', 10);
    }
    ctx.strokeStyle = LAB.line;
    ctx.beginPath();
    ctx.arc(g.ox, g.oy, g.R, Math.PI, 0);
    ctx.closePath();
    ctx.stroke();

    if (!reduced) {
      const a = s.ang * DEG;
      const half = (beam / 2) * DEG;
      ctx.fillStyle = alpha(LAB.info, 0.13);
      ctx.beginPath();
      ctx.moveTo(g.ox, g.oy);
      ctx.arc(g.ox, g.oy, g.R, -a - half, -a + half);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = alpha(LAB.info, 0.7);
      line(ctx, g.ox, g.oy, ...P(s.ang, range));
      txt(ctx, `θ = ${Math.round(s.ang)}°`, 10, 16, LAB.muted, 'left', 11);
    }
    objs.forEach((o, i) => {
      const [x, y] = P(o.a, o.d);
      ctx.fillStyle = alpha(LAB.primary, 0.22);
      ctx.strokeStyle = LAB.primary;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(3, o.r * g.sc), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      txt(ctx, i === 0 ? t.opp : t.obj, x, y - Math.max(3, o.r * g.sc) - 5, LAB.ink, 'center', 10);
    });
    for (const b of s.blips) {
      if (b.d === null) continue;
      const [x, y] = P(b.a, b.d);
      ctx.fillStyle = alpha(LAB.ok, reduced ? 0.95 : 1 - b.age / life);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = LAB.line;
    ctx.beginPath();
    ctx.roundRect(g.ox - 11, g.oy - 4, 22, 14, 3);
    ctx.fill();
    drawSensor(ctx, g.ox, g.oy, reduced ? -Math.PI / 2 : -s.ang * DEG, 0.4);
  };

  const onPointer = (x: number, y: number, w: number, h: number) => {
    const g = geo(w, h, range);
    const wx = (x - g.ox) / g.sc;
    const wy = Math.max(0.01, (g.oy - y) / g.sc);
    setOpp({ a: clamp(Math.round(Math.atan2(wy, wx) / DEG), 5, 175), d: clamp(Math.round(Math.hypot(wx, wy)), 10, 200) });
  };

  const nearest = objs.filter((o) => o.d - o.r <= range).sort((p, q) => p.d - p.r - (q.d - q.r))[0];
  const trueWidth = nearest ? (2 * Math.asin(Math.min(1, nearest.r / nearest.d))) / DEG : 0;
  const err = scan && nearest ? Math.abs(scan.bearing - nearest.a) : null;

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1.7} label={t.canvas} onPointer={onPointer} />}
      controls={
        <>
          <LabSlider label={t.speed} value={speed} min={20} max={400} step={10} unit="°/s" onChange={setSpeed} />
          <LabSlider label={t.beam} value={beam} min={5} max={40} unit="°" onChange={setBeam} />
          <LabSlider label={t.range} value={range} min={40} max={200} step={10} unit={t.cm} onChange={setRange} />
          <LabSlider label={t.oppA} value={opp.a} min={5} max={175} unit="°" onChange={(a) => setOpp({ ...opp, a })} />
          <LabSlider label={t.oppD} value={opp.d} min={10} max={200} unit={t.cm} onChange={(d) => setOpp({ ...opp, d })} />
          <LabCheck label={t.second} checked={second} onChange={setSecond} />
          <p className="text-xs text-muted">{t.hint}</p>
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.step} value={`${step.toFixed(1)}°`} tone={step > beam ? 'bad' : step > beam / 2 ? 'warn' : 'ok'} />
            <LabStat label={t.sweep} value={`${life.toFixed(2)} ${t.sec}`} tone={life > 1 ? 'warn' : undefined} />
            <LabStat label={t.found} value={scan ? `${Math.round(scan.bearing)}° · ${Math.round(scan.dist)} ${t.cm}` : t.none} tone={scan ? 'ok' : 'bad'} />
            <LabStat label={t.err} value={err === null ? '—' : `${err.toFixed(0)}°`} tone={err === null ? undefined : err <= 5 ? 'ok' : err <= 12 ? 'warn' : 'bad'} />
          </div>
          <LabStat label={t.trail} value={scan ? `${Math.round(scan.width)}° / ${trueWidth.toFixed(0)}°` : '—'} />
        </>
      }
      notes={
        <>
          <LabQuiz question={t.q} options={['3°', '18°', '60°']} correct={1} right={t.qRight} wrong={t.qWrong} />
          <LabNote title={t.noteTitle}>
            <p>{t.n1}</p>
            <p className="mt-2">{t.n2}</p>
            <p className="mt-2">{t.n3}</p>
          </LabNote>
        </>
      }
    />
  );
}
