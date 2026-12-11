'use client';

import { useRef, useState } from 'react';
import { CLASSES } from '@/core/catalog';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '@/components/lab/kit';

const G = 9.81;
const W = (CLASSES.MINI.maxMassG / 1000) * G; // har bir robotning og'irligi, N
const LIMIT = CLASSES.MINI.maxLengthMm;
const BODY = 55; // korpus uzunligi, mm
const BLADE_H = 18; // pona balandligi, mm
const MU_BLADE = 0.2; // po'lat pona bilan raqib korpusi orasidagi ishqalanish
const DRIVEN = 0.85; // hujumchi og'irligining yetakchi g'ildiraklardagi ulushi
const X0 = 150; // raqibning old qirrasi, mm (sahna boshidan)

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
    canvas: "Yon ko'rinish: hujumchi robot pona yoki tekis otval bilan raqibga yaqinlashadi; pona raqib ostiga kirsa, raqibning old tomoni ko'tariladi. Itarish, ko'tarish, normal va ishqalanish kuchlari strelkalar bilan, qirralar orasidagi tirqish kattalashtirib ko'rsatilgan",
    kind: 'Old qism shakli', wedge: 'Pona', flat: 'Tekis otval', angle: 'Pona burchagi α', gapA: 'Bizning qirra yerdan balandligi', gapO: 'Raqib qirrasining yerdan balandligi',
    mu: "G'ildiraklarning ishqalanish koeffitsiyenti μ", mm: 'mm', n: 'N', zoom: 'Qirralar yaqindan',
    under: 'Pona raqib ostiga kirdi', blocked: 'Qirra balandroq — kira olmadi', flatHit: "Tekis otval: faqat gorizontal itarish",
    fPush: 'F', fLift: "ko'tarish", fN: 'N', fFr: 'μ·N',
    sNeed: 'Raqibni siljitish uchun kerak', sHave: 'Bizning tortish kuchimiz', sLift: "Ko'taruvchi kuch", sGrip: 'Raqibda qolgan tutish',
    sLen: 'Robot uzunligi', sRes: 'Natija', win: 'itarib chiqaramiz', stall: 'tiralib qoldik', ofW: "og'irligining",
    chTitle: 'Topshiriq', ch: `Raqibni kamida 2 N zaxira kuch bilan itaring va robot uzunligi ${LIMIT} mm chegaradan oshmasin.`,
    chOk: 'Bajarildi! Burchak ham, qirra ham joyida.', chNo: "Hali emas — qirrani pasaytiring va burchakni toraytiring, lekin uzunlikka qarang.",
    noteTitle: "Nimaga e'tibor berish kerak",
    note1: "Tekis otval raqibni faqat gorizontal itaradi: uni siljitish uchun F = μ·N = μ·m·g kerak, bizda esa bundan kam kuch bor — robotlar tiralib qoladi. Pona raqib ostiga kirganda itarish kuchining bir qismi uni YUQORIGA ko'taradi. Raqib g'ildiraklaridagi normal kuch N kamayadi, demak uning tutishi μ·N ham kamayadi — endi uni ancha kichik kuch bilan surish mumkin.",
    note2: "Ammo bu faqat bizning qirra raqibnikidan PAST bo'lsagina ishlaydi: 0,1 mm farq ham kim kimning ostiga kirishini hal qiladi. Murosa: burchak qancha kichik bo'lsa, ko'tarish shuncha kuchli, lekin pona uzayib, 100 mm chegaraga sig'may qoladi; qirrani yerga bosib turish uchun ponaga og'irlik berish kerak, bu esa yetakchi g'ildiraklardan tutishni olib qo'yadi.",
  },
  ru: {
    canvas: 'Вид сбоку: атакующий робот с клином или плоским отвалом подъезжает к сопернику; если клин заходит под соперника, его передняя часть поднимается. Стрелками показаны силы толкания, подъёма, нормальная и трения, а зазор между кромками показан с увеличением',
    kind: 'Форма передней части', wedge: 'Клин', flat: 'Плоский отвал', angle: 'Угол клина α', gapA: 'Высота нашей кромки над полем', gapO: 'Высота кромки соперника над полем',
    mu: 'Коэффициент трения колёс μ', mm: 'мм', n: 'Н', zoom: 'Кромки вблизи',
    under: 'Клин зашёл под соперника', blocked: 'Кромка выше — не зашёл', flatHit: 'Плоский отвал: толкает только горизонтально',
    fPush: 'F', fLift: 'подъём', fN: 'N', fFr: 'μ·N',
    sNeed: 'Нужно, чтобы сдвинуть соперника', sHave: 'Наша сила тяги', sLift: 'Подъёмная сила', sGrip: 'Осталось сцепления у соперника',
    sLen: 'Длина робота', sRes: 'Результат', win: 'выталкиваем', stall: 'упёрлись', ofW: 'веса',
    chTitle: 'Задание', ch: `Вытолкните соперника с запасом силы не меньше 2 Н, и чтобы длина робота не превысила предел ${LIMIT} мм.`,
    chOk: 'Готово! И угол, и кромка на месте.', chNo: 'Пока нет — опустите кромку и уменьшите угол, но следите за длиной.',
    noteTitle: 'На что обратить внимание',
    note1: 'Плоский отвал толкает соперника только горизонтально: чтобы его сдвинуть, нужна сила F = μ·N = μ·m·g, а у нас её меньше — роботы упираются. Когда клин заходит под соперника, часть силы толкания поднимает его ВВЕРХ. Нормальная сила N на колёсах соперника падает, значит падает и его сцепление μ·N — теперь его можно сдвинуть гораздо меньшей силой.',
    note2: 'Но это работает, только если наша кромка НИЖЕ кромки соперника: даже 0,1 мм решает, кто под кого зайдёт. Компромисс: чем меньше угол, тем сильнее подъём, но клин удлиняется и перестаёт помещаться в 100 мм; а чтобы кромка не отрывалась от поля, на клин надо положить вес — и он уходит с ведущих колёс.',
  },
  en: {
    canvas: 'Side view: an attacking robot with a wedge or a flat plough drives into the opponent; if the wedge gets underneath, the opponent\'s front rises. Arrows show the push, lift, normal and friction forces, and the gap between the two edges is shown magnified',
    kind: 'Front shape', wedge: 'Wedge', flat: 'Flat plough', angle: 'Wedge angle α', gapA: 'Our edge height above the floor', gapO: "Opponent's edge height above the floor",
    mu: 'Wheel friction coefficient μ', mm: 'mm', n: 'N', zoom: 'Edges close-up',
    under: 'Wedge is under the opponent', blocked: 'Edge too high — blocked', flatHit: 'Flat plough: pushes only horizontally',
    fPush: 'F', fLift: 'lift', fN: 'N', fFr: 'μ·N',
    sNeed: 'Needed to move the opponent', sHave: 'Our traction force', sLift: 'Lifting force', sGrip: "Opponent's grip left",
    sLen: 'Robot length', sRes: 'Result', win: 'pushing it out', stall: 'stalemate', ofW: 'of its weight',
    chTitle: 'Challenge', ch: `Push the opponent with at least 2 N of force to spare while keeping the robot within the ${LIMIT} mm length limit.`,
    chOk: 'Done! Both the angle and the edge are right.', chNo: 'Not yet — lower the edge and reduce the angle, but watch the length.',
    noteTitle: 'What to notice',
    note1: 'A flat plough pushes the opponent only horizontally: moving it takes F = μ·N = μ·m·g, and we have less than that — the robots lock up. When a wedge gets underneath, part of the push lifts the opponent UP. The normal force N on its wheels drops, so its grip μ·N drops too — now a much smaller force moves it.',
    note2: 'But this only works if our edge is LOWER than the opponent\'s: even 0.1 mm decides who gets under whom. The trade-off: a smaller angle lifts harder, but the wedge grows longer and no longer fits in 100 mm; and to keep the edge on the floor you must put weight on the wedge, which takes it off the driven wheels.',
  },
};

export default function BladeShapes() {
  const T = useLabText(TEXT);
  const [kind, setKind] = useState<'wedge' | 'flat'>('wedge');
  const [angle, setAngle] = useState(40);
  const [gapA, setGapA] = useState(1.2);
  const [gapO, setGapO] = useState(1);
  const [mu, setMu] = useState(1);
  const sim = useRef({ phase: 'go' as 'go' | 'push' | 'wait', tip: X0 - 30, pen: 0, push: 0, t: 0 });

  const al = (angle * Math.PI) / 180;
  const wedge = kind === 'wedge';
  const under = wedge && gapA < gapO;
  // Qiya tekislik: ko'tarish / gorizontal kuch nisbati (ponadagi ishqalanish hisobga olingan)
  const k = under ? Math.max(0, (Math.cos(al) - MU_BLADE * Math.sin(al)) / (Math.sin(al) + MU_BLADE * Math.cos(al))) : 0;
  const need = (mu * W) / (1 + mu * k); // F = μ·(W − k·F)
  const lift = k * need;
  const have = mu * W * DRIVEN;
  const margin = have - need;
  const bladeLen = wedge ? BLADE_H / Math.tan(al) : 4;
  const total = BODY + bladeLen;
  const solved = margin >= 2 && total <= LIMIT;
  const N = (v: number) => `${v.toFixed(2)} ${T.n}`;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => {
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    const fs = w < 480 ? 10 : 12;
    ctx.font = `600 ${fs}px ui-sans-serif, system-ui, sans-serif`;
    const s = (w * 0.96) / 300; // px / mm
    const ox = w * 0.02;
    const gy = h * 0.74;
    const st = sim.current;
    const penMax = under ? Math.min(bladeLen * 0.6, 30) : 0;
    if (st.phase === 'go') {
      st.tip += 55 * dt;
      if (st.tip >= X0) st.phase = 'push';
    } else if (st.phase === 'push') {
      st.t += dt;
      st.pen = Math.min(penMax, st.pen + 45 * dt);
      if (st.pen >= penMax && margin > 0) st.push += Math.min(42, 8 + margin * 10) * dt;
      if (st.push > 48 || st.t > 4.5) {
        st.phase = 'wait';
        st.t = 0;
      }
    } else {
      st.t += dt;
      if (st.t > 0.9) Object.assign(st, { phase: 'go', tip: X0 - 30, pen: 0, push: 0, t: 0 });
    }
    const front = X0 + st.push; // raqibning old qirrasi
    const jitter = st.phase === 'push' && margin <= 0 ? Math.sin(t * 38) * 0.5 : 0;
    const tip = (st.phase === 'go' ? st.tip : front + st.pen) + jitter;
    const X = (mm: number) => ox + mm * s;
    const ga = gapA * s * 3; // tirqishlar ko'rinishi uchun 3 marta kattalashtirilgan
    const go = gapO * s * 3;

    ctx.fillStyle = LAB.dohyo;
    ctx.fillRect(0, gy, X(284), h - gy);
    ctx.fillStyle = LAB.border;
    ctx.fillRect(X(272), gy, 12 * s, 4);
    ctx.strokeStyle = LAB.line;
    ctx.beginPath();
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(X(284), gy + 0.5);
    ctx.stroke();

    const wheelAt = (x: number, y: number, col: string) => {
      ctx.fillStyle = '#1a1a20';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 16 * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    const box = (x: number, y: number, len: number, col: string) => {
      ctx.fillStyle = '#16161c';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y - 38 * s, len, 38 * s, 3 * s);
      ctx.fill();
      ctx.stroke();
    };

    // raqib: orqa g'ildirak tayanch nuqtasi atrofida ko'tariladi
    const rise = st.pen * Math.tan(al);
    const tilt = Math.atan2(rise, 85);
    ctx.save();
    ctx.translate(X(front + 85), gy);
    ctx.rotate(tilt);
    box(-85 * s, -go, 100 * s, LAB.muted);
    wheelAt(-62 * s, 0, LAB.muted);
    wheelAt(0, 0, LAB.muted);
    ctx.restore();

    // hujumchi
    const bx = X(tip - bladeLen);
    box(bx - BODY * s, gy - 6 * s, BODY * s, LAB.primary);
    wheelAt(bx - 30 * s, gy, LAB.primary);
    ctx.fillStyle = LAB.primary;
    ctx.beginPath();
    if (wedge) {
      ctx.moveTo(X(tip), gy - ga);
      ctx.lineTo(bx, gy - ga - BLADE_H * s);
      ctx.lineTo(bx, gy - ga);
    } else {
      ctx.rect(bx, gy - ga - 34 * s, 4 * s, 34 * s);
    }
    ctx.closePath();
    ctx.fill();

    // kuchlar (to'qnashgandan keyin)
    if (st.phase !== 'go') {
      const pn = Math.min(h * 0.2, 46) / W;
      const cx = X(front);
      const cyc = gy - rise * s - Math.max(go, 6);
      arrow(ctx, cx - 10 - need * pn, cyc - 12 * s, cx - 10, cyc - 12 * s, LAB.ink);
      ctx.fillStyle = LAB.ink;
      ctx.textAlign = 'right';
      ctx.fillText(`${T.fPush} = ${N(need)}`, cx - 12, cyc - 12 * s - 7);
      if (lift > 0.02) {
        arrow(ctx, cx + 8, cyc - 4, cx + 8, cyc - 4 - lift * pn, LAB.ok);
        ctx.fillStyle = LAB.ok;
        ctx.textAlign = 'left';
        ctx.fillText(`${T.fLift} ${N(lift)}`, cx + 14, cyc - 4 - lift * pn + fs);
      }
      const rx = X(front + 85);
      const nLeft = W - lift;
      arrow(ctx, rx, gy + 8 + nLeft * pn, rx, gy + 8, LAB.info);
      arrow(ctx, rx + 14 * s, gy + 5, rx + 14 * s - need * pn, gy + 5, LAB.warn);
      ctx.textAlign = 'left';
      ctx.fillStyle = LAB.info;
      ctx.fillText(`${T.fN} = ${N(nLeft)}`, rx + 6, gy + 8 + nLeft * pn);
      ctx.textAlign = 'right';
      ctx.fillStyle = LAB.warn;
      ctx.fillText(`${T.fFr} = ${N(need)}`, rx - 6, gy + 8 + fs + 6);
    }

    // kattalashtirilgan qirralar
    const z = 8;
    const bw = Math.min(124, w * 0.34);
    const zx = w - bw - 8;
    const zg = 8 + fs + 40;
    ctx.fillStyle = '#101015';
    ctx.strokeStyle = LAB.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(zx, 8, bw, fs * 2 + 50, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = LAB.dim;
    ctx.textAlign = 'right';
    ctx.fillText(T.zoom, zx + bw - 6, 8 + fs + 2);
    ctx.strokeStyle = LAB.muted;
    ctx.beginPath();
    ctx.moveTo(zx + 4, zg + 0.5);
    ctx.lineTo(zx + bw - 4, zg + 0.5);
    ctx.stroke();
    const mid = zx + bw / 2;
    ctx.fillStyle = LAB.primary;
    ctx.beginPath();
    ctx.moveTo(mid - 2, zg - gapA * z);
    if (wedge) ctx.lineTo(zx + 6, zg - gapA * z - (bw / 2 - 8) * Math.tan(Math.min(al, 0.4)));
    else ctx.lineTo(mid - 2, zg - 30);
    ctx.lineTo(zx + 6, wedge ? zg - gapA * z : zg - 30);
    if (!wedge) ctx.lineTo(zx + 6, zg - gapA * z);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = LAB.muted;
    ctx.fillRect(mid + 2, zg - gapO * z - 6, bw / 2 - 8, 6);
    ctx.textAlign = 'center';
    ctx.fillStyle = LAB.primary;
    ctx.fillText(`${gapA.toFixed(1)}`, zx + bw * 0.27, zg + fs + 3);
    ctx.fillStyle = LAB.muted;
    ctx.fillText(`${gapO.toFixed(1)} ${T.mm}`, zx + bw * 0.73, zg + fs + 3);

    ctx.textAlign = 'left';
    ctx.fillStyle = under ? LAB.ok : LAB.warn;
    ctx.fillText(under ? T.under : wedge ? T.blocked : T.flatHit, 8, fs + 6);
  };

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1.45} label={T.canvas} />}
      controls={
        <>
          <LabSeg label={T.kind} value={kind} onChange={setKind} options={[{ value: 'wedge', label: T.wedge }, { value: 'flat', label: T.flat }]} />
          {wedge && <LabSlider label={T.angle} value={angle} min={15} max={60} step={1} unit="°" onChange={setAngle} />}
          <LabSlider label={T.gapA} value={gapA} min={0} max={2} step={0.1} unit={T.mm} onChange={setGapA} />
          <LabSlider label={T.gapO} value={gapO} min={0.2} max={2} step={0.1} unit={T.mm} onChange={setGapO} />
          <LabSlider label={T.mu} value={mu} min={0.4} max={1.4} step={0.05} onChange={setMu} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={T.sNeed} value={N(need)} />
            <LabStat label={T.sHave} value={N(have)} tone={margin > 0 ? 'ok' : 'bad'} />
            <LabStat label={T.sLift} value={<span>{N(lift)} <span className="text-xs text-muted">{Math.round((lift / W) * 100)} % {T.ofW}</span></span>} tone={lift > 0 ? 'ok' : undefined} />
            <LabStat label={T.sGrip} value={`${Math.round(((W - lift) / W) * 100)} %`} tone={lift > 0 ? 'ok' : 'warn'} />
            <LabStat label={T.sLen} value={`${total.toFixed(0)} / ${LIMIT} ${T.mm}`} tone={total <= LIMIT ? 'ok' : 'bad'} />
            <LabStat label={T.sRes} value={<span className="text-sm">{margin > 0 ? T.win : T.stall}</span>} tone={margin > 0 ? 'ok' : 'warn'} />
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
