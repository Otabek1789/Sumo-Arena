'use client';

import { useState } from 'react';
import { CLASSES } from '@/core/catalog';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '@/components/lab/kit';

const G = 9.81;
const MEGA = CLASSES.MEGA;
const MINI = CLASSES.MINI;
const WEIGHT = (MEGA.maxMassG / 1000) * G; // N
const MU = 0.9; // silikon shina
const R_MOTOR = 0.6; // motor chulg'ami qarshiligi, Ω
const KF = 1.2; // reduktor va g'ildirakdan keyin: 1 A tokka 1,2 N tortish
const CELL_V = 3.7;

type Limit = 'none' | 'driver' | 'battery';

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
    canvas: "Yon ko'rinish: 3 kg li mega-sumo robot dohyoda, ichida batareya, drayver va motorlar orasida tok oqimi; og'irlik, magnit tortishi, normal kuch va itarish kuchi strelkalar bilan ko'rsatilgan, yonida taqqoslash uchun mini-sumo robot",
    motors: 'Motorlar soni', cells: 'LiPo batareya', drv: 'Drayver chegarasi (bitta motorga)', bat: 'Batareya bera oladigan tok',
    mag: 'Magnitlarning tortish kuchi', surface: 'Dohyo yuzasi', steel: "Po'lat", wood: "Yog'och",
    a: 'A', n: 'N', v: 'V', wt: 'Vt', kg: 'kg', gU: 'g',
    battery: 'LiPo', driver: 'Drayver', motor: 'M', mega: 'Mega', mini: 'Mini', steelPlate: "po'lat qoplama", woodPlate: "yog'och — magnit tortmaydi",
    fW: 'm·g', fMag: 'magnit', fN: 'N', fPush: 'F',
    sStall: "Motorning to'xtash toki I = U/R", sI: 'Motorga yetib boradigan tok', sTotal: 'Umumiy tok va quvvat',
    sN: "Yetakchi g'ildiraklardagi normal kuch", sGrip: 'Tutish chegarasi μ·N (μ = 0,9)', sMot: 'Motorlar chegarasi', sPush: 'Itarish kuchi',
    lNone: "cheklov yo'q", lDriver: 'drayver cheklayapti', lBattery: 'batareya cheklayapti', byGrip: "chegara: g'ildirak sirpanadi", byMotor: 'chegara: motor / tok', equiv: 'robot go\'yo',
    chTitle: 'Topshiriq', ch: "Po'lat dohyoda kamida 150 N itarish kuchiga erishing — shunda drayver ham, batareya ham motorning to'xtash tokini cheklamasin (hech narsa qizib ketmasin).",
    chOk: "Bajarildi! Tok zanjiri ham, tutish ham bir-biriga mos.", chNo: 'Hali emas — eng zaif bo\'g\'inni toping: tutishmi, drayvermi yoki batareyami?',
    noteTitle: "Nimaga e'tibor berish kerak",
    note1: "Mega sinfda robot mini-sumodan 6 marta og'ir, lekin asosiy farq — magnitlar. Tutish chegarasi F = μ·N, bunda N = m·g + F_magnit: po'lat dohyoda magnit robotni yuzaga tortadi va massani oshirmasdan normal kuchni bir necha barobar ko'paytiradi. Yog'och dohyoda magnit hech narsa bermaydi — faqat ortiqcha yuk. 2 motorli sxemada og'irlikning (va magnit kuchining) atigi 80 % i yetakchi g'ildiraklarga tushadi.",
    note2: "Katta tutishni ishlatish uchun motor shuncha kuch bera olishi kerak, kuch esa tokka bog'liq. To'xtash toki I = U/R kuchlanish bilan o'sadi, lekin zanjirning eng zaif bo'g'ini hal qiladi: drayver chegarasi yoki batareya toki kam bo'lsa, motor to'liq kuch bermaydi (yoki drayver kuyadi). Murosa: kuchli magnit va 6S batareya katta itarish beradi, ammo qalin simlar, sug'urta, kuchli MOSFET drayver va LiPo xavfsizligi qoidalarini talab qiladi; juda kuchli magnit esa robotni joyidan qo'zg'atishni va burilishni og'irlashtiradi.",
  },
  ru: {
    canvas: 'Вид сбоку: мега-сумо робот массой 3 кг на дохё, внутри показан ток между батареей, драйвером и моторами; стрелками показаны вес, притяжение магнитов, нормальная сила и сила толкания, рядом для сравнения мини-сумо робот',
    motors: 'Число моторов', cells: 'Батарея LiPo', drv: 'Предел драйвера (на один мотор)', bat: 'Ток, который может отдать батарея',
    mag: 'Сила притяжения магнитов', surface: 'Поверхность дохё', steel: 'Сталь', wood: 'Дерево',
    a: 'А', n: 'Н', v: 'В', wt: 'Вт', kg: 'кг', gU: 'г',
    battery: 'LiPo', driver: 'Драйвер', motor: 'М', mega: 'Мега', mini: 'Мини', steelPlate: 'стальное покрытие', woodPlate: 'дерево — магнит не тянет',
    fW: 'm·g', fMag: 'магнит', fN: 'N', fPush: 'F',
    sStall: 'Пусковой ток мотора I = U/R', sI: 'Ток, доходящий до мотора', sTotal: 'Суммарный ток и мощность',
    sN: 'Нормальная сила на ведущих колёсах', sGrip: 'Предел сцепления μ·N (μ = 0,9)', sMot: 'Предел моторов', sPush: 'Сила толкания',
    lNone: 'без ограничения', lDriver: 'ограничивает драйвер', lBattery: 'ограничивает батарея', byGrip: 'предел: колёса буксуют', byMotor: 'предел: мотор / ток', equiv: 'робот будто весит',
    chTitle: 'Задание', ch: 'Получите на стальном дохё силу толкания не меньше 150 Н — и так, чтобы ни драйвер, ни батарея не ограничивали пусковой ток мотора (ничего не перегревается).',
    chOk: 'Готово! Силовая цепь и сцепление согласованы.', chNo: 'Пока нет — найдите слабое звено: сцепление, драйвер или батарея?',
    noteTitle: 'На что обратить внимание',
    note1: 'В классе мега робот в 6 раз тяжелее мини, но главное отличие — магниты. Предел сцепления F = μ·N, где N = m·g + F_магн: на стальном дохё магнит притягивает робота к полю и в несколько раз увеличивает нормальную силу, не добавляя массы. На деревянном дохё магнит ничего не даёт — только лишний груз. При двух моторах на ведущие колёса приходится лишь 80 % веса (и силы магнитов).',
    note2: 'Чтобы использовать большое сцепление, мотор должен выдать такую же силу, а сила зависит от тока. Пусковой ток I = U/R растёт с напряжением, но решает самое слабое звено цепи: если предел драйвера или ток батареи меньше, мотор не выдаст полную силу (или драйвер сгорит). Компромисс: сильные магниты и 6S дают огромное толкание, но требуют толстых проводов, предохранителя, мощного драйвера на MOSFET и правил безопасности LiPo; а слишком сильный магнит мешает трогаться и разворачиваться.',
  },
  en: {
    canvas: 'Side view: a 3 kg mega sumo robot on the dohyo with current flowing between its battery, driver and motors; arrows show weight, magnet pull, normal force and pushing force, with a mini sumo robot beside it for scale',
    motors: 'Number of motors', cells: 'LiPo battery', drv: 'Driver limit (per motor)', bat: 'Current the battery can deliver',
    mag: 'Magnet pull force', surface: 'Dohyo surface', steel: 'Steel', wood: 'Wood',
    a: 'A', n: 'N', v: 'V', wt: 'W', kg: 'kg', gU: 'g',
    battery: 'LiPo', driver: 'Driver', motor: 'M', mega: 'Mega', mini: 'Mini', steelPlate: 'steel surface', woodPlate: 'wood — magnets do nothing',
    fW: 'm·g', fMag: 'magnet', fN: 'N', fPush: 'F',
    sStall: 'Motor stall current I = U/R', sI: 'Current reaching each motor', sTotal: 'Total current and power',
    sN: 'Normal force on driven wheels', sGrip: 'Grip limit μ·N (μ = 0.9)', sMot: 'Motor limit', sPush: 'Pushing force',
    lNone: 'not limited', lDriver: 'limited by the driver', lBattery: 'limited by the battery', byGrip: 'limit: wheels slip', byMotor: 'limit: motor / current', equiv: 'robot acts like',
    chTitle: 'Challenge', ch: 'Reach at least 150 N of pushing force on a steel dohyo — with neither the driver nor the battery limiting the motor stall current (nothing overheats).',
    chOk: 'Done! The power chain and the grip are matched.', chNo: 'Not yet — find the weakest link: grip, driver or battery?',
    noteTitle: 'What to notice',
    note1: 'A mega robot is 6 times heavier than a mini, but the real difference is magnets. The grip limit is F = μ·N with N = m·g + F_magnet: on a steel dohyo the magnets pull the robot onto the surface and multiply the normal force without adding mass. On a wooden dohyo they do nothing — just dead weight. With two motors only 80 % of the weight (and magnet force) sits on the driven wheels.',
    note2: 'To use that grip the motors must deliver the same force, and force follows current. Stall current I = U/R rises with voltage, but the weakest link decides: if the driver limit or the battery current is lower, the motor never gives full force (or the driver burns). The trade-off: strong magnets and 6S give enormous push but demand thick wires, a fuse, a MOSFET driver and LiPo safety rules; and magnets that are too strong make it hard to get moving and to turn.',
  },
};

export default function HeavyClass() {
  const T = useLabText(TEXT);
  const [motors, setMotors] = useState<'2' | '4'>('4');
  const [cells, setCells] = useState<'3' | '4' | '6'>('4');
  const [drv, setDrv] = useState(30);
  const [bat, setBat] = useState(80);
  const [mag, setMag] = useState(100);
  const [surface, setSurface] = useState<'steel' | 'wood'>('steel');

  const n = Number(motors);
  const volts = Number(cells) * CELL_V;
  const iStall = volts / R_MOTOR;
  const iMotor = Math.min(iStall, drv, bat / n);
  const limit: Limit = iStall <= drv && iStall * n <= bat ? 'none' : drv <= bat / n ? 'driver' : 'battery';
  const magEff = surface === 'steel' && MEGA.magnetsAllowed ? mag : 0;
  const nDriven = (WEIGHT + magEff) * (n === 4 ? 1 : 0.8);
  const fGrip = MU * nDriven;
  const fMot = n * KF * iMotor;
  const push = Math.min(fGrip, fMot);
  const solved = surface === 'steel' && push >= 150 && limit === 'none';
  const limText = { none: T.lNone, driver: T.lDriver, battery: T.lBattery }[limit];
  const F = (v: number) => `${v.toFixed(0)} ${T.n}`;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    const fs = w < 480 ? 10 : 12;
    ctx.font = `600 ${fs}px ui-sans-serif, system-ui, sans-serif`;
    const s = Math.min((w * 0.5) / MEGA.maxLengthMm, (h * 0.3) / 80); // px / mm
    const gy = h * 0.62;
    const x0 = w * 0.07;
    const steel = surface === 'steel';
    const wire = limit === 'none' ? LAB.ok : LAB.warn;

    // dohyo qatlami
    ctx.fillStyle = steel ? '#566070' : '#5b4630';
    ctx.fillRect(0, gy, w, 6);
    ctx.fillStyle = LAB.dohyo;
    ctx.fillRect(0, gy + 6, w, h - gy - 6);
    ctx.fillStyle = steel ? '#9aa6b8' : '#b08d62';
    ctx.textAlign = 'right';
    ctx.fillText(steel ? T.steelPlate : T.woodPlate, w - 8, gy + 6 + fs + 3);

    const robot = (x: number, len: number, col: string, wheelR: number, bodyH: number, clear: number) => {
      ctx.fillStyle = '#16161c';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, gy - (clear + bodyH) * s, len * 0.88 * s, bodyH * s, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x + len * s, gy);
      ctx.lineTo(x + len * 0.86 * s, gy - (clear + bodyH * 0.5) * s);
      ctx.lineTo(x + len * 0.86 * s, gy - clear * s);
      ctx.closePath();
      ctx.fill();
      for (const f of [0.19, 0.69]) {
        ctx.fillStyle = '#1a1a20';
        ctx.beginPath();
        ctx.arc(x + len * f * s, gy - wheelR * s, wheelR * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    };
    const L = MEGA.maxLengthMm;
    robot(x0, L, LAB.warn, 24, 62, 12);
    const mx = x0 + (L + 34) * s;
    robot(mx, MINI.maxLengthMm, LAB.primary, 15, 30, 6);
    ctx.textAlign = 'center';
    ctx.fillStyle = LAB.primary;
    ctx.fillText(`${T.mini} · ${MINI.maxMassG} ${T.gU}`, mx + MINI.maxLengthMm * 0.5 * s, gy - 44 * s);
    ctx.fillStyle = LAB.warn;
    ctx.fillText(`${T.mega} · ${MEGA.maxMassG} ${T.gU}`, x0 + L * 0.44 * s, gy - 80 * s);

    // ichki qismlar: batareya → drayver → motorlar
    const top = gy - 68 * s;
    const part = (px: number, py: number, pw: number, ph: number, col: string, name: string) => {
      ctx.fillStyle = `${col}26`;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px, py, pw, ph);
      ctx.fillStyle = col;
      ctx.textAlign = 'center';
      if (ctx.measureText(name).width < pw - 4) ctx.fillText(name, px + pw / 2, py + ph / 2 + fs * 0.35);
    };
    const batX = x0 + 96 * s;
    const drvX = x0 + 42 * s;
    part(batX, top, 66 * s, 22 * s, LAB.info, T.battery);
    part(drvX, top, 46 * s, 22 * s, limit === 'driver' ? LAB.warn : LAB.ok, T.driver);
    const driven = n === 4 ? [0.19, 0.69] : [0.19];
    const flow = (pts: [number, number][]) => {
      ctx.strokeStyle = wire;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
      const [a, b] = [pts[0], pts[pts.length - 1]];
      for (let i = 0; i < 3; i++) {
        const u = (t * (0.25 + iMotor / 30) + i / 3) % 1;
        ctx.fillStyle = LAB.ink;
        ctx.beginPath();
        ctx.arc(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    flow([[batX, top + 11 * s], [drvX + 46 * s, top + 11 * s]]);
    driven.forEach((f) => {
      const wx = x0 + L * f * s;
      flow([[drvX + 23 * s, top + 22 * s], [wx, gy - 24 * s]]);
      part(wx - 11 * s, gy - 35 * s, 22 * s, 22 * s, LAB.muted, T.motor);
    });

    // magnitlar va maydon chiziqlari
    for (const f of [0.36, 0.52]) {
      const gx = x0 + L * f * s;
      ctx.fillStyle = magEff > 0 ? LAB.primary : LAB.dim;
      ctx.fillRect(gx - 9 * s, gy - 12 * s, 18 * s, 8 * s);
      if (magEff > 0) {
        ctx.strokeStyle = LAB.primary;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.lineDashOffset = -t * 18;
        ctx.globalAlpha = Math.min(1, 0.35 + magEff / 300);
        ctx.beginPath();
        for (const dx of [-6, 0, 6]) {
          ctx.moveTo(gx + dx * s, gy - 4 * s);
          ctx.lineTo(gx + dx * s, gy + 5);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }

    // kuchlar (bir xil masshtabda)
    const total = WEIGHT + magEff;
    const pn = (h * 0.24) / Math.max(total, push, 60);
    const fx = x0 + L * 0.44 * s;
    const below = gy + 12;
    arrow(ctx, fx - 16, below + total * pn, fx - 16, below, LAB.info);
    arrow(ctx, fx + 16, below, fx + 16, below + WEIGHT * pn, LAB.muted);
    if (magEff > 0) arrow(ctx, fx + 16, below + WEIGHT * pn + 2, fx + 16, below + total * pn, LAB.primary);
    ctx.textAlign = 'right';
    ctx.fillStyle = LAB.info;
    ctx.fillText(`${T.fN} = ${F(total)}`, fx - 24, below + fs + 8);
    ctx.textAlign = 'left';
    ctx.fillStyle = LAB.muted;
    ctx.fillText(`${T.fW} = ${F(WEIGHT)}`, fx + 24, below + fs);
    if (magEff > 0) {
      ctx.fillStyle = LAB.primary;
      ctx.fillText(`+ ${T.fMag} ${F(magEff)}`, fx + 24, below + fs * 2 + 4);
    }
    const py = fs * 2.6;
    arrow(ctx, x0, py, x0 + Math.max(push * pn * 2, 10), py, LAB.ok);
    ctx.fillStyle = LAB.ok;
    ctx.fillText(`${T.fPush} = ${F(push)}`, x0, py - 7);
  };

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1.45} label={T.canvas} />}
      controls={
        <>
          <LabSeg label={T.motors} value={motors} onChange={setMotors} options={[{ value: '2', label: '2' }, { value: '4', label: '4' }]} />
          <LabSeg label={T.cells} value={cells} onChange={setCells} options={(['3', '4', '6'] as const).map((c) => ({ value: c, label: `${c}S · ${(Number(c) * CELL_V).toFixed(1)} ${T.v}` }))} />
          <LabSlider label={T.drv} value={drv} min={10} max={60} step={1} unit={T.a} onChange={setDrv} />
          <LabSlider label={T.bat} value={bat} min={20} max={200} step={5} unit={T.a} onChange={setBat} />
          <LabSeg label={T.surface} value={surface} onChange={setSurface} options={[{ value: 'steel', label: T.steel }, { value: 'wood', label: T.wood }]} />
          <LabSlider label={T.mag} value={mag} min={0} max={300} step={10} unit={T.n} onChange={setMag} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={T.sStall} value={`${iStall.toFixed(1)} ${T.a}`} />
            <LabStat label={`${T.sI} · ${limText}`} value={`${iMotor.toFixed(1)} ${T.a}`} tone={limit === 'none' ? 'ok' : 'warn'} />
            <LabStat label={T.sTotal} value={<span className="text-base">{(iMotor * n).toFixed(0)} {T.a} · {(volts * iMotor * n).toFixed(0)} {T.wt}</span>} />
            <LabStat label={`${T.sN} · ${T.equiv} ${(nDriven / G).toFixed(1)} ${T.kg}`} value={F(nDriven)} />
            <LabStat label={T.sGrip} value={F(fGrip)} tone={fGrip <= fMot ? 'bad' : undefined} />
            <LabStat label={`${T.sMot} n·k·I`} value={F(fMot)} tone={fMot < fGrip ? 'bad' : undefined} />
          </div>
          <LabStat label={`${T.sPush} · ${fGrip <= fMot ? T.byGrip : T.byMotor}`} value={F(push)} tone={push >= 150 ? 'ok' : 'warn'} />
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
