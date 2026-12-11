'use client';

import { useRef, useState } from 'react';
import { CLASSES } from '@/core/catalog';
import { LAB, LabCanvas, LabCheck, LabLayout, LabNote, LabSlider, LabStat, useLabText, type LabText } from '@/components/lab/kit';

const G = 9.81;
const R_WHEEL = 0.016; // g'ildirak radiusi, m
const C2 = LAB.warn;
const C4 = LAB.info;

function arrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 3) return;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hd = Math.min(7, len * 0.6);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(a) * hd * 0.7, y2 - Math.sin(a) * hd * 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.45) * hd, y2 - Math.sin(a - 0.45) * hd);
  ctx.lineTo(x2 - Math.cos(a + 0.45) * hd, y2 - Math.sin(a + 0.45) * hd);
  ctx.closePath();
  ctx.fill();
}

const TEXT: LabText<Record<string, string>> = {
  uz: {
    canvas: "Yon ko'rinish: chapda 2WD, o'ngda 4WD robot bir-birini itarmoqda; har bir tayanch nuqtasidagi normal kuchlar va har bir robotning itarish kuchi strelkalar bilan ko'rsatilgan",
    mass: 'Robot massasi (ikkalasi bir xil)', mu: 'Ishqalanish koeffitsiyenti μ', share: "2WD: og'irlikning yetakchi g'ildiraklardagi ulushi",
    tau: 'Bitta motorning momenti', half: "4WD kichikroq motorlarda (moment 2 marta kam — umumiy motor massasi bir xil)",
    g: 'g', n: 'N', mNm: 'mN·m', driven: 'yetakchi', idle: 'pona — tortmaydi',
    s2: '2WD itarish kuchi', s4: '4WD itarish kuchi', grip: "chegara: g'ildirak sirpanadi (μ·N)", motor: 'chegara: motor momenti (n·τ/r)',
    sGrip: 'Tutish chegarasi μ·N', sMot: 'Motor chegarasi n·τ/r', sRatio: '2WD kuchi 4WD ga nisbatan',
    chTitle: 'Topshiriq', ch: "2WD robotning itarish kuchini 4WD kuchining kamida 90 % iga yetkazing. Buning ikki xil yo'li bor — ikkalasini toping.",
    chOk: 'Bajarildi! Endi boshqa yo\'lini ham sinab ko\'ring.', chNo: "Hali emas — 2WD ni nima cheklayotganiga qarang: tutishmi yoki motormi?",
    noteTitle: "Nimaga e'tibor berish kerak",
    note1: "Itarish kuchi ikki chegaraning kichigi: F = min(μ·N_yetakchi, n·τ/r). Tutish chegarasida faqat YETAKCHI g'ildiraklarga tushgan og'irlik hisobga olinadi — ponaga yoki tayanch sharchasiga tushgan qismi (kulrang strelka) yerga bosadi, lekin tortmaydi. 4WD da butun og'irlik yetakchi g'ildiraklarda, shuning uchun N = m·g.",
    note2: "Murosa: 4WD ko'proq tutish beradi, lekin to'rtta motor massa, joy va tok talab qiladi; sinf massasi cheklangani uchun motorlar ko'pincha kichikroq bo'ladi. Bundan tashqari, og'irlik g'ildiraklarga ketgani sababli ponani yerga zich bosish qiyinlashadi, joyida burilish ham sekinlashadi. Yaxshi 2WD robot og'irlik markazini yetakchi o'q ustiga suradi va ponada faqat qirrani yerda ushlab turishga yetarli og'irlik qoldiradi.",
  },
  ru: {
    canvas: 'Вид сбоку: слева 2WD, справа 4WD, роботы толкают друг друга; стрелками показаны нормальные силы в каждой точке опоры и сила толкания каждого робота',
    mass: 'Масса робота (одинакова у обоих)', mu: 'Коэффициент трения μ', share: '2WD: доля веса на ведущих колёсах',
    tau: 'Момент одного мотора', half: '4WD на моторах поменьше (момент вдвое ниже — суммарная масса моторов та же)',
    g: 'г', n: 'Н', mNm: 'мН·м', driven: 'ведущие', idle: 'клин — не тянет',
    s2: 'Сила толкания 2WD', s4: 'Сила толкания 4WD', grip: 'предел: колёса буксуют (μ·N)', motor: 'предел: момент моторов (n·τ/r)',
    sGrip: 'Предел сцепления μ·N', sMot: 'Предел моторов n·τ/r', sRatio: 'Сила 2WD относительно 4WD',
    chTitle: 'Задание', ch: 'Доведите силу толкания 2WD хотя бы до 90 % силы 4WD. Способов два — найдите оба.',
    chOk: 'Готово! Теперь попробуйте второй способ.', chNo: 'Пока нет — посмотрите, что ограничивает 2WD: сцепление или мотор?',
    noteTitle: 'На что обратить внимание',
    note1: 'Сила толкания — меньший из двух пределов: F = min(μ·N_ведущих, n·τ/r). В пределе сцепления считается только вес на ВЕДУЩИХ колёсах — та часть, что лежит на клине или опорном шарике (серая стрелка), давит на поле, но не тянет. У 4WD весь вес на ведущих колёсах, поэтому N = m·g.',
    note2: 'Компромисс: 4WD даёт больше сцепления, но четыре мотора требуют массы, места и тока; масса класса ограничена, поэтому моторы часто приходится брать меньше. Кроме того, вес уходит на колёса и клин труднее прижать к полю, а разворот на месте медленнее. Хороший 2WD сдвигает центр масс к ведущей оси и оставляет на клине ровно столько веса, чтобы кромка не отрывалась.',
  },
  en: {
    canvas: 'Side view: a 2WD robot on the left and a 4WD robot on the right pushing each other, with arrows for the normal force at every support point and the pushing force of each robot',
    mass: 'Robot mass (same for both)', mu: 'Friction coefficient μ', share: '2WD: share of weight on the driven wheels',
    tau: 'Torque of one motor', half: '4WD uses smaller motors (half the torque — same total motor mass)',
    g: 'g', n: 'N', mNm: 'mN·m', driven: 'driven', idle: 'wedge — no traction',
    s2: '2WD pushing force', s4: '4WD pushing force', grip: 'limit: wheels slip (μ·N)', motor: 'limit: motor torque (n·τ/r)',
    sGrip: 'Grip limit μ·N', sMot: 'Motor limit n·τ/r', sRatio: '2WD force relative to 4WD',
    chTitle: 'Challenge', ch: 'Bring the 2WD pushing force to at least 90 % of the 4WD force. There are two ways — find both.',
    chOk: 'Done! Now try the other way too.', chNo: 'Not yet — check what limits the 2WD: grip or the motor?',
    noteTitle: 'What to notice',
    note1: 'Pushing force is the smaller of two limits: F = min(μ·N_driven, n·τ/r). For the grip limit only the weight on DRIVEN wheels counts — the part resting on the wedge or a ball caster (grey arrow) presses on the floor but pulls nothing. A 4WD robot has all its weight on driven wheels, so N = m·g.',
    note2: 'The trade-off: 4WD gives more grip, but four motors cost mass, space and current; the class mass is capped, so the motors often have to be smaller. With the weight on the wheels it is also harder to keep the wedge pressed to the floor, and spinning on the spot is slower. A good 2WD robot shifts its centre of mass over the driven axle and leaves just enough weight on the wedge to keep the edge down.',
  },
};

export default function FourWheelDrive() {
  const T = useLabText(TEXT);
  const [mass, setMass] = useState(CLASSES.MINI.maxMassG);
  const [mu, setMu] = useState(0.9);
  const [share, setShare] = useState(65);
  const [tau, setTau] = useState(60);
  const [half, setHalf] = useState(false);
  const sim = useRef({ pos: 0, hold: 0, spin: 0 });

  const W = (mass / 1000) * G;
  const nDriven2 = W * (share / 100);
  const grip2 = mu * nDriven2;
  const grip4 = mu * W;
  const mot2 = (2 * tau) / 1000 / R_WHEEL;
  const mot4 = (4 * (half ? tau / 2 : tau)) / 1000 / R_WHEEL;
  const f2 = Math.min(grip2, mot2);
  const f4 = Math.min(grip4, mot4);
  const ratio = f2 / f4;
  const solved = ratio >= 0.9;
  const N = (v: number) => `${v.toFixed(2)} ${T.n}`;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => {
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    const fs = w < 480 ? 10 : 12;
    ctx.font = `600 ${fs}px ui-sans-serif, system-ui, sans-serif`;
    const s = Math.min(w * 0.3, 190) / 100; // px / mm
    const gy = h * 0.66;
    const st = sim.current;
    const lim = w * 0.45 - 104 * s;
    if (st.hold > 0) {
      st.hold -= dt;
      if (st.hold <= 0) st.pos = 0;
    } else {
      st.pos += ((f2 - f4) / Math.max(f2, f4, 0.01)) * w * 0.1 * dt;
      st.spin += dt * 7;
      if (Math.abs(st.pos) > lim) st.hold = 1.1;
    }
    const xc = w / 2 + st.pos;

    // dohyo
    ctx.fillStyle = LAB.dohyo;
    ctx.fillRect(w * 0.05, gy, w * 0.9, 7);
    ctx.fillStyle = LAB.border;
    ctx.fillRect(w * 0.05, gy, 5, 7);
    ctx.fillRect(w * 0.95 - 5, gy, 5, 7);
    ctx.strokeStyle = LAB.line;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, gy + 0.5);
    ctx.lineTo(w * 0.95, gy + 0.5);
    ctx.stroke();

    const wheel = (x: number, dir: number, col: string) => {
      const r = 16 * s;
      ctx.fillStyle = '#1a1a20';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, gy - r, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const a = st.spin * dir + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * r * 0.75, gy - r - Math.sin(a) * r * 0.75);
        ctx.lineTo(x + Math.cos(a) * r * 0.75, gy - r + Math.sin(a) * r * 0.75);
        ctx.stroke();
      }
    };
    const body = (x: number, len: number, col: string) => {
      ctx.fillStyle = '#16161c';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, gy - 44 * s, len, 36 * s, 4 * s);
      ctx.fill();
      ctx.stroke();
    };
    const pn = Math.min(h * 0.2, 44) / (0.5 * G); // px / N (normal kuchlar)
    const normal = (x: number, v: number, col: string, caption: string) => {
      const len = v * pn;
      const wob = 1.5 * Math.sin(t * 5 + x);
      arrow(ctx, x, gy + 10 + len + wob, x, gy + 9, col);
      ctx.fillStyle = col;
      ctx.textAlign = 'center';
      ctx.fillText(N(v), x, gy + 10 + Math.max(len, 4) + fs + 3);
      ctx.fillStyle = LAB.dim;
      ctx.fillText(caption, x, gy + 10 + Math.max(len, 4) + fs * 2 + 5);
    };

    // 2WD (chapda): orqada yetakchi g'ildirak, oldida pona yerga tayanadi
    body(xc - 100 * s, 80 * s, C2);
    ctx.fillStyle = C2;
    ctx.beginPath();
    ctx.moveTo(xc, gy);
    ctx.lineTo(xc - 24 * s, gy - 22 * s);
    ctx.lineTo(xc - 24 * s, gy - 8 * s);
    ctx.closePath();
    ctx.fill();
    wheel(xc - 76 * s, 1, C2);
    normal(xc - 76 * s, nDriven2, LAB.ok, T.driven);
    normal(xc - 14 * s, W - nDriven2, LAB.dim, w < 480 ? '' : T.idle);
    // 4WD (o'ngda): ikkala o'q ham yetakchi
    body(xc + 2 * s, 98 * s, C4);
    wheel(xc + 28 * s, -1, C4);
    wheel(xc + 80 * s, -1, C4);
    normal(xc + 28 * s, W / 2, LAB.ok, T.driven);
    normal(xc + 80 * s, W / 2, LAB.ok, T.driven);

    // itarish kuchlari
    const pf = (96 * s) / Math.max(f2, f4, 0.5);
    const ay = gy - 56 * s;
    arrow(ctx, xc - 4 - f2 * pf, ay, xc - 4, ay, C2);
    arrow(ctx, xc + 4 + f4 * pf, ay, xc + 4, ay, C4);
    ctx.textAlign = 'right';
    ctx.fillStyle = C2;
    ctx.fillText(`2WD  F = ${N(f2)}`, xc - 8, ay - 8);
    ctx.textAlign = 'left';
    ctx.fillStyle = C4;
    ctx.fillText(`4WD  F = ${N(f4)}`, xc + 8, ay - 8);
    ctx.textAlign = 'center';
    ctx.fillStyle = LAB.muted;
    ctx.fillText('F = min(μ·N, n·τ/r)', w / 2, fs + 6);
  };

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1.5} label={T.canvas} />}
      controls={
        <>
          <LabSlider label={T.mass} value={mass} min={150} max={CLASSES.MINI.maxMassG} step={10} unit={T.g} onChange={setMass} />
          <LabSlider label={T.mu} value={mu} min={0.3} max={1.4} step={0.05} onChange={setMu} />
          <LabSlider label={T.share} value={share} min={40} max={95} step={5} unit="%" onChange={setShare} />
          <LabSlider label={T.tau} value={tau} min={10} max={200} step={5} unit={T.mNm} onChange={setTau} />
          <LabCheck label={T.half} checked={half} onChange={setHalf} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={T.s2} value={N(f2)} tone={f2 >= f4 ? 'ok' : 'warn'} />
            <LabStat label={T.s4} value={N(f4)} tone={f4 >= f2 ? 'ok' : 'warn'} />
            <LabStat label={`2WD · ${T.sGrip}`} value={N(grip2)} tone={grip2 <= mot2 ? 'bad' : undefined} />
            <LabStat label={`4WD · ${T.sGrip}`} value={N(grip4)} tone={grip4 <= mot4 ? 'bad' : undefined} />
            <LabStat label={`2WD · ${T.sMot}`} value={N(mot2)} tone={mot2 < grip2 ? 'bad' : undefined} />
            <LabStat label={`4WD · ${T.sMot}`} value={N(mot4)} tone={mot4 < grip4 ? 'bad' : undefined} />
          </div>
          <p className="text-xs text-muted">2WD — {grip2 <= mot2 ? T.grip : T.motor}<br />4WD — {grip4 <= mot4 ? T.grip : T.motor}</p>
          <LabStat label={T.sRatio} value={`${Math.round(ratio * 100)} %`} tone={solved ? 'ok' : 'warn'} />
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
