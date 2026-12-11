'use client';

import { useState } from 'react';
import { CLASSES, type WeightClass } from '@/core/catalog';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '@/components/lab/kit';

const ORDER: WeightClass[] = ['MEGA', 'MINI', 'MICRO', 'NANO'];
const COLOR: Record<WeightClass, string> = { MEGA: LAB.warn, MINI: LAB.primary, MICRO: LAB.info, NANO: LAB.ok };
const G = 9.81;

type PartKey = 'sonar' | 'board' | 'motor' | 'tof';
/** Detallarning yuqoridan ko'rinishdagi o'lchami, mm */
const PARTS: Record<PartKey, { l: number; w: number }> = {
  sonar: { l: 45, w: 20 },
  board: { l: 45, w: 18 },
  motor: { l: 34, w: 12 },
  tof: { l: 13, w: 10 },
};
type Fit = 'ok' | 'tight' | 'no';
const FIT_COLOR: Record<Fit, string> = { ok: LAB.ok, tight: LAB.warn, no: LAB.primary };

function areaShare(cls: WeightClass, part: PartKey): number {
  const c = CLASSES[cls];
  return (PARTS[part].l * PARTS[part].w) / (c.maxLengthMm * c.maxWidthMm);
}
function fitOf(cls: WeightClass, part: PartKey): Fit {
  const c = CLASSES[cls];
  if (PARTS[part].l > c.maxLengthMm || PARTS[part].w > c.maxWidthMm) return 'no';
  return areaShare(cls, part) <= 0.25 ? 'ok' : 'tight';
}

const TEXT: LabText<Record<string, string>> = {
  uz: {
    canvas: "To'rt sumo sinfi bir xil masshtabda: yuqoridan ko'rinishdagi robotlar yoki ularning dohyolari, tanlangan detal har bir robot ichida chizilgan",
    view: "Nimani solishtiramiz", vRobots: 'Robotlar', vDohyo: 'Dohyolar',
    cls: 'Sinf', MEGA: 'Mega', MINI: 'Mini', MICRO: 'Mikro', NANO: 'Nano',
    part: 'Detalni joylab ko\'ring', sonar: 'HC-SR04', board: 'Arduino Nano', motor: 'N20 motor', tof: 'VL53L0X',
    mu: 'Ishqalanish koeffitsiyenti μ', mm: 'mm', g: 'g', n: 'N', cm2: 'cm²',
    sSize: "Eng katta o'lcham", sMass: 'Massa chegarasi', sDohyo: 'Dohyo diametri', sRatio: 'Dohyo / robot',
    sLoad: 'Tag yuzasiga bosim', sPush: 'Eng katta itarish kuchi F = μ·m·g', sFit: 'Detal bu sinfda',
    fitOk: "bemalol sig'adi", fitTight: "sig'adi, lekin tor", fitNo: "sig'maydi", ofFloor: 'tag yuzasining', noLimit: 'cheklanmagan',
    chTitle: 'Topshiriq', ch: "Tanlangan detal bemalol sig'adigan (tag yuzasining 25 % idan kam joy oladigan) ENG KICHIK sinfni tanlang.",
    chOk: "To'g'ri! Bu eng kichik mos sinf.", chBig: "Sig'adi, lekin bundan kichikroq sinf ham mos keladi.", chNo: "Bu sinfda detal bemalol sig'maydi — kattaroq sinfni sinang.",
    tClass: 'Sinf', tSize: "O'lcham (U × E × B)", tMass: 'Massa', tDohyo: 'Dohyo', tBorder: 'Chegara chizig\'i', tMag: 'Magnit', yes: 'ruxsat', no: 'taqiq',
    noteTitle: "Nimaga e'tibor berish kerak",
    note1: "Har bir keyingi sinf oldingisidan ikki marta kichik, dohyo ham shunga mos kichrayadi — shuning uchun «dohyo / robot» nisbati barcha sinflarda bir xil (7,7). Maydon nisbatan bir xil, lekin detallar kichraymaydi: mini-sumoga bemalol sig'adigan HC-SR04 nano-robotning o'zidan ham uzun.",
    note2: "Itarish kuchi F = μ·N = μ·m·g massaga bog'liq, shuning uchun har doim sinf chegarasigacha og'irlashtirish foydali. Murosa shunda: robot kichraygan sari hajm 8 marta kamayadi, massa chegarasi esa 4–5 marta — kichik sinflarda maxsus plata va mayda motorlar kerak, lekin ularni chegaragacha og'ir qilish qiyin.",
  },
  ru: {
    canvas: 'Четыре класса сумо в одном масштабе: роботы сверху или их дохё, выбранная деталь нарисована внутри каждого робота',
    view: 'Что сравниваем', vRobots: 'Роботы', vDohyo: 'Дохё',
    cls: 'Класс', MEGA: 'Мега', MINI: 'Мини', MICRO: 'Микро', NANO: 'Нано',
    part: 'Попробуйте разместить деталь', sonar: 'HC-SR04', board: 'Arduino Nano', motor: 'Мотор N20', tof: 'VL53L0X',
    mu: 'Коэффициент трения μ', mm: 'мм', g: 'г', n: 'Н', cm2: 'см²',
    sSize: 'Максимальный размер', sMass: 'Предел массы', sDohyo: 'Диаметр дохё', sRatio: 'Дохё / робот',
    sLoad: 'Нагрузка на площадь основания', sPush: 'Макс. сила толкания F = μ·m·g', sFit: 'Деталь в этом классе',
    fitOk: 'помещается свободно', fitTight: 'помещается, но тесно', fitNo: 'не помещается', ofFloor: 'площади основания', noLimit: 'не ограничена',
    chTitle: 'Задание', ch: 'Выберите САМЫЙ МАЛЕНЬКИЙ класс, в который выбранная деталь помещается свободно (занимает меньше 25 % площади основания).',
    chOk: 'Верно! Это самый маленький подходящий класс.', chBig: 'Помещается, но подойдёт и класс поменьше.', chNo: 'В этом классе деталь свободно не помещается — попробуйте класс крупнее.',
    tClass: 'Класс', tSize: 'Размер (Д × Ш × В)', tMass: 'Масса', tDohyo: 'Дохё', tBorder: 'Граница', tMag: 'Магниты', yes: 'можно', no: 'нельзя',
    noteTitle: 'На что обратить внимание',
    note1: 'Каждый следующий класс вдвое меньше предыдущего, и дохё уменьшается так же — поэтому отношение «дохё / робот» одинаково во всех классах (7,7). Поле относительно то же, но детали не уменьшаются: HC-SR04, свободно входящий в мини-сумо, длиннее самого нано-робота.',
    note2: 'Сила толкания F = μ·N = μ·m·g зависит от массы, поэтому робота всегда выгодно догружать до предела класса. Компромисс: при уменьшении вдвое объём падает в 8 раз, а предел массы — лишь в 4–5 раз. В малых классах нужны своя плата и крошечные моторы, а набрать предельную массу трудно.',
  },
  en: {
    canvas: 'Four sumo classes at one scale: robots seen from above or their dohyos, with the chosen part drawn inside each robot',
    view: 'What to compare', vRobots: 'Robots', vDohyo: 'Dohyos',
    cls: 'Class', MEGA: 'Mega', MINI: 'Mini', MICRO: 'Micro', NANO: 'Nano',
    part: 'Try to fit a part', sonar: 'HC-SR04', board: 'Arduino Nano', motor: 'N20 motor', tof: 'VL53L0X',
    mu: 'Friction coefficient μ', mm: 'mm', g: 'g', n: 'N', cm2: 'cm²',
    sSize: 'Maximum size', sMass: 'Mass limit', sDohyo: 'Dohyo diameter', sRatio: 'Dohyo / robot',
    sLoad: 'Load per footprint area', sPush: 'Max pushing force F = μ·m·g', sFit: 'The part in this class',
    fitOk: 'fits comfortably', fitTight: 'fits, but tight', fitNo: 'does not fit', ofFloor: 'of the footprint', noLimit: 'unlimited',
    chTitle: 'Challenge', ch: 'Pick the SMALLEST class in which the chosen part fits comfortably (takes less than 25 % of the footprint).',
    chOk: 'Correct! This is the smallest class that works.', chBig: 'It fits, but a smaller class would also work.', chNo: 'The part does not fit comfortably here — try a bigger class.',
    tClass: 'Class', tSize: 'Size (L × W × H)', tMass: 'Mass', tDohyo: 'Dohyo', tBorder: 'Border line', tMag: 'Magnets', yes: 'allowed', no: 'banned',
    noteTitle: 'What to notice',
    note1: 'Each class is half the size of the previous one and the dohyo shrinks with it — so the dohyo-to-robot ratio is the same in every class (7.7). The arena is relatively the same, but parts do not shrink: an HC-SR04 that drops easily into a mini sumo is longer than a whole nano robot.',
    note2: 'Pushing force F = μ·N = μ·m·g depends on mass, so it always pays to ballast a robot up to its class limit. The trade-off: halving the size cuts volume 8 times but the mass limit only 4–5 times. Small classes need a custom board and tiny motors, and reaching the mass limit becomes hard.',
  },
};

export default function ClassSizes() {
  const T = useLabText(TEXT);
  const [view, setView] = useState<'robots' | 'dohyo'>('robots');
  const [cls, setCls] = useState<WeightClass>('MINI');
  const [part, setPart] = useState<PartKey>('sonar');
  const [mu, setMu] = useState(0.9);

  const c = CLASSES[cls];
  const fit = fitOf(cls, part);
  const smallest = [...ORDER].reverse().find((k) => fitOf(k, part) === 'ok');
  const push = mu * (c.maxMassG / 1000) * G;
  const fitText = { ok: T.fitOk, tight: T.fitTight, no: T.fitNo }[fit];

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    const fs = w < 480 ? 10 : 12;
    ctx.font = `600 ${fs}px ui-sans-serif, system-ui, sans-serif`;
    const robots = view === 'robots';
    const dims = ORDER.map((k) => (robots ? CLASSES[k].maxLengthMm : CLASSES[k].dohyoDiameterMm));
    const biggest = Math.max(...dims);
    const gap = biggest * 0.14;
    const total = dims.reduce((a, b) => a + b, 0) + gap * 3;
    const s = Math.min((w - 24) / total, (h - fs * 6.4 - 14) / biggest);
    const base = h - fs * 3 - 8;
    const pulse = 0.65 + 0.35 * Math.sin(t * 4);

    // masshtab chizg'ichi
    const barMm = robots ? 100 : 500;
    ctx.strokeStyle = LAB.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, 9);
    ctx.lineTo(12, 15);
    ctx.lineTo(12 + barMm * s, 15);
    ctx.lineTo(12 + barMm * s, 9);
    ctx.stroke();
    ctx.fillStyle = LAB.muted;
    ctx.textAlign = 'left';
    ctx.fillText(`${barMm} ${T.mm}`, 12, 15 + fs + 2);
    ctx.strokeStyle = LAB.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, base + 0.5);
    ctx.lineTo(w - 8, base + 0.5);
    ctx.stroke();

    ctx.textAlign = 'center';
    let x = (w - total * s) / 2;
    ORDER.forEach((k, i) => {
      const spec = CLASSES[k];
      const d = dims[i] * s;
      const cx = x + d / 2;
      const side = spec.maxLengthMm * s;
      const sel = k === cls;
      if (robots) {
        const top = base - d;
        ctx.fillStyle = '#16161c';
        ctx.strokeStyle = COLOR[k];
        ctx.globalAlpha = sel ? 1 : 0.55;
        ctx.lineWidth = sel ? 1.5 + pulse : 1.2;
        ctx.beginPath();
        ctx.roundRect(x, top, d, d, Math.min(6, d * 0.12));
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = COLOR[k];
        ctx.fillRect(x + d * 0.08, top, d * 0.84, Math.max(1.5, d * 0.06)); // old pona
        ctx.fillStyle = '#34343f';
        for (const wx of [x - d * 0.02, x + d * 0.9]) ctx.fillRect(wx, top + d * 0.52, d * 0.12, d * 0.34); // g'ildiraklar
        ctx.globalAlpha = 1;
        const p = PARTS[part];
        const col = FIT_COLOR[fitOf(k, part)];
        ctx.fillStyle = `${col}33`;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.fillRect(cx - (p.l * s) / 2, top + d * 0.3 - (p.w * s) / 2, p.l * s, p.w * s);
        ctx.strokeRect(cx - (p.l * s) / 2, top + d * 0.3 - (p.w * s) / 2, p.l * s, p.w * s);
        ctx.fillStyle = sel ? LAB.ink : LAB.muted;
        ctx.fillText(`${spec.maxLengthMm}×${spec.maxWidthMm}`, cx, top - 5);
      } else {
        const r = d / 2;
        const bw = Math.max(1, spec.borderWidthMm * s);
        ctx.fillStyle = LAB.dohyo;
        ctx.beginPath();
        ctx.arc(cx, base - r, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = LAB.border;
        ctx.globalAlpha = sel ? 1 : 0.6;
        ctx.lineWidth = bw;
        ctx.beginPath();
        ctx.arc(cx, base - r, Math.max(0.5, r - bw / 2), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        const a = t * 0.7 + i * 1.7;
        const q = Math.max(2, side);
        ctx.save();
        ctx.translate(cx + Math.cos(a) * r * 0.45, base - r + Math.sin(a) * r * 0.45);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = COLOR[k];
        ctx.fillRect(-q / 2, -q / 2, q, q);
        ctx.restore();
        ctx.fillStyle = sel ? LAB.ink : LAB.muted;
        ctx.fillText(`⌀ ${spec.dohyoDiameterMm}`, cx, base - d - 5);
      }
      ctx.fillStyle = sel ? COLOR[k] : LAB.muted;
      ctx.fillText(T[k], cx, base + fs + 4);
      ctx.fillStyle = LAB.dim;
      ctx.fillText(`${spec.maxMassG} ${T.g}`, cx, base + fs * 2 + 7);
      x += d + gap * s;
    });
  };

  const solved = fit === 'ok' && cls === smallest;
  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={16 / 10} label={T.canvas} />}
      controls={
        <>
          <LabSeg label={T.view} value={view} onChange={setView} options={[{ value: 'robots', label: T.vRobots }, { value: 'dohyo', label: T.vDohyo }]} />
          <LabSeg label={T.cls} value={cls} onChange={setCls} options={ORDER.map((k) => ({ value: k, label: T[k] }))} />
          <LabSeg label={T.part} value={part} onChange={setPart} options={(Object.keys(PARTS) as PartKey[]).map((k) => ({ value: k, label: T[k] }))} />
          <LabSlider label={T.mu} value={mu} min={0.3} max={1.5} step={0.05} onChange={setMu} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={T.sSize} value={`${c.maxLengthMm}×${c.maxWidthMm}×${c.maxHeightMm ?? '∞'} ${T.mm}`} />
            <LabStat label={T.sMass} value={`${c.maxMassG} ${T.g}`} />
            <LabStat label={T.sRatio} value={`${(c.dohyoDiameterMm / c.maxLengthMm).toFixed(1)} : 1`} />
            <LabStat label={T.sLoad} value={`${(c.maxMassG / ((c.maxLengthMm * c.maxWidthMm) / 100)).toFixed(1)} ${T.g}/${T.cm2}`} />
          </div>
          <LabStat label={T.sPush} value={`${mu.toFixed(2)} · ${(c.maxMassG / 1000).toFixed(3)} · 9.81 = ${push.toFixed(2)} ${T.n}`} />
          <LabStat label={T.sFit} tone={fit === 'ok' ? 'ok' : fit === 'tight' ? 'warn' : 'bad'} value={<span className="text-sm">{fitText}{fit !== 'no' && ` · ${Math.round(areaShare(cls, part) * 100)} % ${T.ofFloor}`}</span>} />
          <LabNote title={T.chTitle}>
            <p>{T.ch}</p>
            <p className={solved ? 'mt-1 font-semibold text-ok' : fit === 'ok' ? 'mt-1 font-semibold text-warn' : 'mt-1 font-semibold text-primary-strong'}>{solved ? T.chOk : fit === 'ok' ? T.chBig : T.chNo}</p>
          </LabNote>
        </>
      }
      notes={
        <>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>{[T.tClass, T.tSize, T.tMass, T.tDohyo, T.tBorder, T.tMag].map((hd) => <th key={hd} className="px-3 py-2 font-semibold">{hd}</th>)}</tr>
              </thead>
              <tbody className="font-mono">
                {ORDER.map((k) => {
                  const r = CLASSES[k];
                  return (
                    <tr key={k} className={k === cls ? 'border-t border-line bg-surface-2' : 'border-t border-line'}>
                      <td className="px-3 py-2 font-sans font-bold" style={{ color: COLOR[k] }}>{T[k]}</td>
                      <td className="px-3 py-2">{r.maxLengthMm} × {r.maxWidthMm} × {r.maxHeightMm ?? T.noLimit} {T.mm}</td>
                      <td className="px-3 py-2">{r.maxMassG} {T.g}</td>
                      <td className="px-3 py-2">⌀ {r.dohyoDiameterMm} {T.mm}</td>
                      <td className="px-3 py-2">{r.borderWidthMm} {T.mm}</td>
                      <td className={r.magnetsAllowed ? 'px-3 py-2 font-sans text-ok' : 'px-3 py-2 font-sans text-muted'}>{r.magnetsAllowed ? T.yes : T.no}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <LabNote title={T.noteTitle}>
            <p>{T.note1}</p>
            <p className="mt-2">{T.note2}</p>
          </LabNote>
        </>
      }
    />
  );
}
