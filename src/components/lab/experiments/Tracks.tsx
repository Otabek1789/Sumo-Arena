'use client';

import { useRef, useState } from 'react';
import { CLASSES } from '@/core/catalog';
import { LAB, LabCanvas, LabLayout, LabNote, LabSlider, LabStat, useLabText, type LabText } from '@/components/lab/kit';

const G = 9.81;
const M = CLASSES.MINI.maxMassG / 1000; // kg
const GAUGE = 0.08; // lentalar (g'ildiraklar) o'qlari orasidagi masofa, m
const V0 = 0.5; // yuksiz tezlik, m/s
const WHEEL_PATCH = 8; // g'ildirakning yerga tegish uzunligi, mm
const WHEEL_SHARE = 0.7; // 2WD: og'irlikning yetakchi g'ildiraklardagi ulushi
const SLOW = 0.3; // animatsiya sekinlashtirilgan
const TRACK = LAB.info;
const WHEEL = LAB.warn;

/** Joyida burilish: qarshilik momenti M = μ·m·g·L/4, motor momenti F·B */
function turn(mu: number, lenMm: number, fSide: number) {
  const mRes = (mu * M * G * (lenMm / 1000)) / 4;
  const ratio = mRes / (fSide * GAUGE);
  const omega = ratio >= 1 ? 0 : ((2 * V0) / GAUGE) * (1 - ratio);
  return { mRes, omega, time: omega > 0 ? (2 * Math.PI) / omega : Infinity };
}

function arrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 3) return;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hd = Math.min(6, len * 0.6);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.5) * hd, y2 - Math.sin(a - 0.5) * hd);
  ctx.lineTo(x2 - Math.cos(a + 0.5) * hd, y2 - Math.sin(a + 0.5) * hd);
  ctx.closePath();
  ctx.fill();
}

const TEXT: LabText<Record<string, string>> = {
  uz: {
    canvas: "Yuqoridan ko'rinish: gusenitsali va g'ildirakli robot joyida burilmoqda, lenta uchlaridagi yon sirpanish kuchlari va pastda ikkala robotning itarish kuchi ustunlari",
    len: 'Lentaning yerga tegish uzunligi L', mu: 'Ishqalanish koeffitsiyenti μ', fs: 'Motorning bir tomondagi tortish kuchi',
    mm: 'mm', n: 'N', s: 's', mNm: 'mN·m',
    track: 'Gusenitsa', wheel: "G'ildirak (2WD)", noTurn: 'burilmaydi', slow: 'sekinlashtirilgan ×0,3', push: 'Itarish kuchi', slip: 'yon sirpanish',
    sRes: 'Burilishga qarshilik momenti M = μ·m·g·L/4', sTt: 'Gusenitsa: 360° burilish', sTw: "G'ildirak: 360° burilish",
    sPt: 'Gusenitsa itarishi', sPw: "G'ildirak itarishi", grip: 'chegara: tutish', motor: 'chegara: motor',
    chTitle: 'Topshiriq',
    ch: "Juda yaxshi tutuvchi lenta oling (μ ≥ 1,2), motor kuchini 3 N dan oshirmang va gusenitsali robotni 0,7 s dan tezroq to'liq aylantiring.",
    chOk: 'Bajarildi! Lentani qisqartirish burilishni tezlashtirdi.', chNo: 'Hali emas — qaysi slayder qarshilik momentini kamaytiradi?',
    noteTitle: "Nimaga e'tibor berish kerak",
    note1: "Ishqalanish kuchi F = μ·N tegish yuzasiga bog'liq emas — gusenitsa «kengroq» bo'lgani uchun emas, balki robotning BUTUN og'irligi yetakchi lentalarda turgani uchun kuchliroq itaradi. 2WD robotda og'irlikning bir qismi (bu yerda 30 %) pona yoki tayanchga tushadi va tortishga yordam bermaydi.",
    note2: "Buning narxi — burilish. Joyida burilganda lentaning old va orqa uchlari yon tomonga sirpanishi kerak, qarshilik momenti M = μ·m·g·L/4 esa L va μ bilan birga o'sadi. Lenta qancha uzun va yopishqoq bo'lsa, robot shuncha sekin buriladi; motor yetmasa — umuman burilmaydi. Sumoda bu raqibni qidirish va yon hujumdan qochishni sekinlashtiradi, shuning uchun ko'p mini-robotlar g'ildirakda yuradi.",
  },
  ru: {
    canvas: 'Вид сверху: гусеничный и колёсный роботы разворачиваются на месте, показаны силы бокового скольжения на концах лент и внизу столбики силы толкания обоих роботов',
    len: 'Длина контакта ленты с полем L', mu: 'Коэффициент трения μ', fs: 'Тяга мотора на одной стороне',
    mm: 'мм', n: 'Н', s: 'с', mNm: 'мН·м',
    track: 'Гусеницы', wheel: 'Колёса (2WD)', noTurn: 'не поворачивает', slow: 'замедлено ×0,3', push: 'Сила толкания', slip: 'боковое скольжение',
    sRes: 'Момент сопротивления повороту M = μ·m·g·L/4', sTt: 'Гусеницы: оборот на 360°', sTw: 'Колёса: оборот на 360°',
    sPt: 'Толкание на гусеницах', sPw: 'Толкание на колёсах', grip: 'предел: сцепление', motor: 'предел: мотор',
    chTitle: 'Задание',
    ch: 'Возьмите очень цепкую ленту (μ ≥ 1,2), не поднимайте тягу мотора выше 3 Н и заставьте гусеничного робота сделать полный оборот быстрее чем за 0,7 с.',
    chOk: 'Готово! Более короткая лента ускорила поворот.', chNo: 'Пока нет — какой ползунок уменьшает момент сопротивления?',
    noteTitle: 'На что обратить внимание',
    note1: 'Сила трения F = μ·N не зависит от площади контакта — гусеничный робот толкает сильнее не потому, что лента «шире», а потому что ВЕСЬ вес робота стоит на ведущих лентах. У 2WD часть веса (здесь 30 %) лежит на клине или опоре и в тяге не участвует.',
    note2: 'Цена — поворот. При развороте на месте концы ленты должны скользить вбок, а момент сопротивления M = μ·m·g·L/4 растёт вместе с L и μ. Чем длиннее и цепче лента, тем медленнее разворот; если мотора не хватает — робот не повернёт совсем. В сумо это замедляет поиск соперника и уход от атаки сбоку, поэтому большинство мини-роботов колёсные.',
  },
  en: {
    canvas: 'Top view: a tracked robot and a wheeled robot spinning on the spot, with side-slip forces at the belt ends and bars below showing the pushing force of both robots',
    len: 'Belt contact length L', mu: 'Friction coefficient μ', fs: 'Motor pull on one side',
    mm: 'mm', n: 'N', s: 's', mNm: 'mN·m',
    track: 'Tracks', wheel: 'Wheels (2WD)', noTurn: 'cannot turn', slow: 'slowed ×0.3', push: 'Pushing force', slip: 'side slip',
    sRes: 'Turning resistance moment M = μ·m·g·L/4', sTt: 'Tracks: 360° spin', sTw: 'Wheels: 360° spin',
    sPt: 'Push on tracks', sPw: 'Push on wheels', grip: 'limit: grip', motor: 'limit: motor',
    chTitle: 'Challenge',
    ch: 'Use a very grippy belt (μ ≥ 1.2), keep the motor pull at 3 N or less and make the tracked robot spin a full turn in under 0.7 s.',
    chOk: 'Done! A shorter belt made the turn faster.', chNo: 'Not yet — which slider reduces the resistance moment?',
    noteTitle: 'What to notice',
    note1: 'Friction F = μ·N does not depend on contact area — a tracked robot pushes harder not because the belt is "wider" but because ALL of its weight sits on the driven belts. A 2WD robot rests part of its weight (30 % here) on the wedge or a skid, and that part gives no traction.',
    note2: 'The price is turning. To spin on the spot the belt ends must slide sideways, and the resistance moment M = μ·m·g·L/4 grows with both L and μ. The longer and grippier the belt, the slower the spin; with a weak motor the robot cannot turn at all. In sumo that slows down searching and dodging a side attack, which is why most mini robots run on wheels.',
  },
};

export default function Tracks() {
  const T = useLabText(TEXT);
  const [len, setLen] = useState(80);
  const [mu, setMu] = useState(0.9);
  const [fSide, setFSide] = useState(2.5);
  const sim = useRef({ a: 0, b: 0 });

  const tr = turn(mu, len, fSide);
  const wh = turn(mu, WHEEL_PATCH, fSide);
  const gripT = mu * M * G;
  const gripW = gripT * WHEEL_SHARE;
  const pushT = Math.min(gripT, 2 * fSide);
  const pushW = Math.min(gripW, 2 * fSide);
  const solved = mu >= 1.2 && fSide <= 3 && tr.time < 0.7;
  const secs = (v: number) => (Number.isFinite(v) ? `${v.toFixed(2)} ${T.s}` : T.noTurn);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => {
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    const fs = w < 480 ? 10 : 12;
    ctx.font = `600 ${fs}px ui-sans-serif, system-ui, sans-serif`;
    const st = sim.current;
    st.a += tr.omega * SLOW * dt;
    st.b += wh.omega * SLOW * dt;
    const barsH = fs * 5.4;
    const size = Math.min(w * 0.24, (h - barsH - fs * 3) * 0.66);
    const k = size / 100; // px / mm
    const cy = fs * 1.6 + size * 0.72;

    const robot = (cx: number, ang: number, tracked: boolean) => {
      const col = tracked ? TRACK : WHEEL;
      const contact = tracked ? len : 32;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = LAB.grid;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(ang);
      ctx.fillStyle = '#16161c';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-31 * k, -46 * k, 62 * k, 92 * k, 5 * k);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(-31 * k, -50 * k, 62 * k, 5 * k); // old tomon
      for (const sx of [-1, 1]) {
        const x0 = sx * 40 * k - 7 * k;
        const y0 = (tracked ? 0 : 12 * k) - (contact * k) / 2;
        ctx.fillStyle = '#2a2a34';
        ctx.fillRect(x0, y0, 14 * k, contact * k);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.strokeRect(x0, y0, 14 * k, contact * k);
        const step = 7 * k;
        const off = (((ang * 40 * k * -sx) % step) + step) % step; // protektor aylanish bilan birga siljiydi
        ctx.beginPath();
        for (let y = y0 + off; y < y0 + contact * k; y += step) {
          ctx.moveTo(x0 + 1, y);
          ctx.lineTo(x0 + 14 * k - 1, y);
        }
        ctx.stroke();
        if (tracked) {
          const al = Math.min(1, tr.mRes / 0.12) * size * 0.26 * (0.85 + 0.15 * Math.sin(t * 6));
          arrow(ctx, sx * 40 * k, y0, sx * 40 * k - al, y0, LAB.primary);
          arrow(ctx, sx * 40 * k, y0 + contact * k, sx * 40 * k + al, y0 + contact * k, LAB.primary);
        }
      }
      ctx.restore();
      const r = tracked ? tr : wh;
      ctx.textAlign = 'center';
      ctx.fillStyle = col;
      ctx.fillText(tracked ? T.track : T.wheel, cx, cy + size * 0.72 + fs + 2);
      ctx.fillStyle = r.omega > 0 ? LAB.ink : LAB.primary;
      ctx.fillText(`360°: ${secs(r.time)}`, cx, cy + size * 0.72 + fs * 2 + 5);
    };
    robot(w * 0.27, st.a, true);
    robot(w * 0.73, st.b, false);
    ctx.fillStyle = LAB.dim;
    ctx.textAlign = 'left';
    ctx.fillText(T.slow, 8, fs + 4);
    ctx.textAlign = 'right';
    ctx.fillStyle = LAB.primary;
    ctx.fillText(`→ ${T.slip}`, w - 8, fs + 4);

    // itarish kuchi ustunlari
    const bx = 10;
    const bw = w - 20;
    const scale = bw / (1.4 * M * G * 1.02);
    [
      { name: T.track, v: pushT, lim: gripT, col: TRACK },
      { name: T.wheel, v: pushW, lim: gripW, col: WHEEL },
    ].forEach((b, i) => {
      const y = h - barsH + i * fs * 2.6 + fs * 1.2;
      ctx.fillStyle = LAB.grid;
      ctx.fillRect(bx, y, bw, fs * 0.9);
      ctx.fillStyle = b.col;
      ctx.fillRect(bx, y, b.v * scale, fs * 0.9);
      ctx.fillStyle = LAB.ink; // tutish chegarasi μ·N belgisi
      ctx.fillRect(bx + b.lim * scale - 1, y - 2, 2, fs * 0.9 + 4);
      ctx.textAlign = 'left';
      ctx.fillStyle = LAB.muted;
      ctx.fillText(`${T.push} · ${b.name}`, bx, y - 4);
      ctx.textAlign = 'right';
      ctx.fillStyle = LAB.ink;
      ctx.fillText(`${b.v.toFixed(2)} ${T.n}`, bx + bw, y - 4);
    });
  };

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1.4} label={T.canvas} />}
      controls={
        <>
          <LabSlider label={T.len} value={len} min={20} max={90} step={2} unit={T.mm} onChange={setLen} />
          <LabSlider label={T.mu} value={mu} min={0.4} max={1.4} step={0.05} onChange={setMu} />
          <LabSlider label={T.fs} value={fSide} min={1} max={6} step={0.25} unit={T.n} onChange={setFSide} />
          <LabStat label={T.sRes} value={`${(tr.mRes * 1000).toFixed(0)} ${T.mNm}`} tone={tr.omega > 0 ? undefined : 'bad'} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={T.sTt} value={secs(tr.time)} tone={tr.omega > 0 ? (tr.time < 0.7 ? 'ok' : 'warn') : 'bad'} />
            <LabStat label={T.sTw} value={secs(wh.time)} tone="ok" />
            <LabStat label={`${T.sPt} · ${pushT < gripT ? T.motor : T.grip}`} value={`${pushT.toFixed(2)} ${T.n}`} tone={pushT >= pushW ? 'ok' : 'warn'} />
            <LabStat label={`${T.sPw} · ${pushW < gripW ? T.motor : T.grip}`} value={`${pushW.toFixed(2)} ${T.n}`} />
          </div>
          <LabNote title={T.chTitle}>
            <p>{T.ch}</p>
            <p className={solved ? 'mt-1 font-semibold text-ok' : 'mt-1 font-semibold text-warn'}>{solved ? T.chOk : T.chNo}</p>
          </LabNote>
        </>
      }
      notes={
        <LabNote title={T.noteTitle}>
          <p>{T.note1}</p>
          <p className="mt-2">{T.note2}</p>
        </LabNote>
      }
    />
  );
}
