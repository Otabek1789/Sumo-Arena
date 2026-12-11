'use client';

import { useRef, useState } from 'react';
import { CLASSES } from '@/core/catalog';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '../kit';

type ClassId = keyof typeof CLASSES;
type Part = 'ring' | 'border' | 'lines' | 'robot';
type Place = 'in' | 'border' | 'hang' | 'out';
interface Demo { t0: number | null; da: number; db: number; module: boolean; xa: number; xb: number; ended: number | null; lost: boolean }

const ORDER: ClassId[] = ['MEGA', 'MINI', 'MICRO', 'NANO'];
const FONT = 'ui-sans-serif, system-ui, sans-serif';
const cm = (mm: number) => String(Math.round(mm * 10) / 100);

const T = {
  uz: {
    canvas: "Dohyo (sumo ringi) sxemasi yuqoridan: oq chegara, start chiziqlari, ikki robot va o'lcham chiziqlari. Ko'k robotni sudrab, ring ichida yoki tashqarisida ekanini tekshirish mumkin",
    cls: 'Sinf', MEGA: 'Mega (3 kg)', MINI: 'Mini', MICRO: 'Mikro', NANO: 'Nano',
    show: 'Sxemada ajratish', ring: 'Ring', border: 'Chegara', lines: 'Start chiziqlari', robot: 'Robot',
    sDia: 'Ring diametri', sBorder: 'Oq chegara eni', sGap: 'Start chiziqlari orasi', sRobot: 'Robot (eng ko\'pi)', sHeight: 'Ring balandligi', cm: 'sm', g: 'g',
    start: 'Start usuli', wait5: '5 soniya kutish', module: 'Start moduli', delay: 'Kodingizdagi kutish vaqti', s: 's', play: "Startni ko'rsatish",
    chk: 'Start tekshiruvi', chkEarly: 'Falstart: 5 s dan oldin qimirlaydi', chkOk: "To'g'ri: aynan 5 s", chkLate: 'Kech: raqib {n} sm oldinda (1 m/s da)', chkModule: 'Signal keldi — darhol start',
    where: "Ko'k robot holati", pIn: 'Ring ichida', pBorder: "Oq chegarada — bu hali ring ichi", pHang: "Chetdan osilib turibdi — hali yutqazmagan, lekin bir turtki yetadi", pOut: "Tashqariga tushdi — raund boy berildi",
    task: "Topshiriq: ko'k robotni sudrab, oq chegara ustiga qo'ying, lekin chetdan osilib qolmasin.", done: 'Bajarildi', notYet: 'Hali emas',
    outside: 'tashqari = mag\'lubiyat', drag: 'sudrang',
    bCount: 'Tugma bosildi. Kutish: {n} s', bFalse: 'Falstart! 5 s tugamasdan qimirladi', bGo: 'Jang!', bLate: "Kechikdi — raqib tezlanish olib ulgurdi", bEven: 'Teng start — kuchlar teng',
    bReady: 'Robotlar tayyor, hakam signalini kutmoqda…', bSignal: 'Modul signal berdi — ikkalasi bir vaqtda', bOut: "Ko'k tashqariga chiqdi — Yuko qizilga",
    rulesTitle: 'Asosiy qoidalar',
    r1: "Raundda birinchi bo'lib ring tashqarisidagi yuzaga tekkan robot yutqazadi. Oq chegara chizig'i ringning bir qismi — uning ustida turish mumkin.",
    r2: "Uchrashuv — 3 raundgacha: birinchi bo'lib 2 ta Yuko olgan robot g'olib. Har bir raund 3 daqiqagacha davom etadi.",
    r3: "An'anaviy start: tugma bosilgach, robot 5 soniya qimirlamasligi shart. Ko'p zamonaviy musobaqalarda buning o'rniga hakam pultidan ishlaydigan start moduli qo'llanadi.",
    r4: "Qoidalar musobaqadan musobaqaga farq qiladi — har doim tashkilotchining reglamentini o'qing.",
    noteTitle: "Nimaga e'tibor berish kerak",
    note: "Sinf o'zgarganda sxema shakli deyarli o'zgarmaydi: har bir kichik sinf oldingisining aynan yarmi (ring, chegara, robot). Shuning uchun bir sinfda o'rganilgan taktika boshqasida ham ishlaydi. Start kechikishi esa tekin sovg'a: atigi 0,3 s kechiksangiz, raqib sizga to'liq tezlikda uriladi. Chegara qora emas, oq bo'lgani uchun robot tagidagi chiziq sensori uni aniq ko'radi.",
  },
  ru: {
    canvas: 'Схема дохё (ринга сумо) сверху: белая граница, стартовые линии, два робота и размерные линии. Синего робота можно перетаскивать и проверять, в ринге он или нет',
    cls: 'Класс', MEGA: 'Мега (3 кг)', MINI: 'Мини', MICRO: 'Микро', NANO: 'Нано',
    show: 'Выделить на схеме', ring: 'Ринг', border: 'Граница', lines: 'Стартовые линии', robot: 'Робот',
    sDia: 'Диаметр ринга', sBorder: 'Ширина белой границы', sGap: 'Между стартовыми линиями', sRobot: 'Робот (максимум)', sHeight: 'Высота ринга', cm: 'см', g: 'г',
    start: 'Способ старта', wait5: 'Ждать 5 секунд', module: 'Стартовый модуль', delay: 'Задержка в вашем коде', s: 'с', play: 'Показать старт',
    chk: 'Проверка старта', chkEarly: 'Фальстарт: движение раньше 5 с', chkOk: 'Верно: ровно 5 с', chkLate: 'Поздно: соперник впереди на {n} см (при 1 м/с)', chkModule: 'Пришёл сигнал — старт сразу',
    where: 'Положение синего робота', pIn: 'В ринге', pBorder: 'На белой границе — это ещё ринг', pHang: 'Свисает с края — ещё не проиграл, но хватит одного толчка', pOut: 'Упал наружу — раунд проигран',
    task: 'Задание: перетащите синего робота на белую границу так, чтобы он не свисал с края.', done: 'Выполнено', notYet: 'Пока нет',
    outside: 'снаружи = поражение', drag: 'тяните',
    bCount: 'Кнопка нажата. Ждём: {n} с', bFalse: 'Фальстарт! Двинулся раньше 5 с', bGo: 'Бой!', bLate: 'Опоздал — соперник успел разогнаться', bEven: 'Равный старт — силы равны',
    bReady: 'Роботы готовы, ждут сигнал судьи…', bSignal: 'Модуль дал сигнал — оба стартуют одновременно', bOut: 'Синий выехал наружу — юко красному',
    rulesTitle: 'Основные правила',
    r1: 'В раунде проигрывает робот, первым коснувшийся поверхности за пределами ринга. Белая граничная линия — часть ринга, стоять на ней можно.',
    r2: 'Матч — до 3 раундов: побеждает робот, первым набравший 2 юко. Каждый раунд длится до 3 минут.',
    r3: 'Традиционный старт: после нажатия кнопки робот обязан не двигаться 5 секунд. На многих современных соревнованиях вместо этого используют стартовый модуль, который запускается с пульта судьи.',
    r4: 'Правила отличаются от соревнования к соревнованию — всегда читайте регламент организатора.',
    noteTitle: 'На что обратить внимание',
    note: 'При смене класса форма схемы почти не меняется: каждый меньший класс — ровно половина предыдущего (ринг, граница, робот). Поэтому тактика из одного класса работает и в другом. Опоздание на старте — подарок сопернику: всего 0,3 с задержки, и он врезается в вас на полной скорости. Граница белая, а не чёрная, чтобы датчик линии под роботом видел её наверняка.',
  },
  en: {
    canvas: 'Top-view diagram of a dohyo (sumo ring): white border, start lines, two robots and dimension lines. Drag the blue robot to test whether it is in or out',
    cls: 'Class', MEGA: 'Mega (3 kg)', MINI: 'Mini', MICRO: 'Micro', NANO: 'Nano',
    show: 'Highlight on diagram', ring: 'Ring', border: 'Border', lines: 'Start lines', robot: 'Robot',
    sDia: 'Ring diameter', sBorder: 'White border width', sGap: 'Gap between start lines', sRobot: 'Robot (maximum)', sHeight: 'Ring height', cm: 'cm', g: 'g',
    start: 'Start method', wait5: '5-second wait', module: 'Start module', delay: 'Delay in your code', s: 's', play: 'Show the start',
    chk: 'Start check', chkEarly: 'False start: moves before 5 s', chkOk: 'Correct: exactly 5 s', chkLate: 'Late: opponent is {n} cm ahead (at 1 m/s)', chkModule: 'Signal received — instant start',
    where: 'Blue robot position', pIn: 'Inside the ring', pBorder: 'On the white border — still inside', pHang: 'Hanging over the edge — not lost yet, but one nudge is enough', pOut: 'Fell outside — round lost',
    task: 'Challenge: drag the blue robot onto the white border without letting it hang over the edge.', done: 'Done', notYet: 'Not yet',
    outside: 'outside = loss', drag: 'drag',
    bCount: 'Button pressed. Waiting: {n} s', bFalse: 'False start! Moved before 5 s', bGo: 'Fight!', bLate: 'Late — the opponent already has momentum', bEven: 'Even start — forces balanced',
    bReady: 'Robots ready, waiting for the referee signal…', bSignal: 'Module fired — both start at the same instant', bOut: 'Blue left the ring — Yuko to red',
    rulesTitle: 'Core rules',
    r1: 'In a round, the first robot to touch the surface outside the ring loses. The white border line is part of the ring — standing on it is allowed.',
    r2: 'A match is up to 3 rounds: the first robot to score 2 Yuko wins. Each round lasts up to 3 minutes.',
    r3: 'Traditional start: after the button is pressed the robot must not move for 5 seconds. Many modern contests use a referee-operated start module instead.',
    r4: 'Rules vary between competitions — always read the organiser\'s rulebook.',
    noteTitle: 'What to notice',
    note: 'Switching class barely changes the shape of the diagram: every smaller class is exactly half of the previous one (ring, border, robot). So a tactic learned in one class carries over. A late start is a free gift: just 0.3 s of delay and the opponent hits you at full speed. The border is white, not black, so the line sensor under the robot sees it reliably.',
  },
} satisfies LabText<Record<string, string>>;

export default function DohyoRules() {
  const t = useLabText(T);
  const [cls, setCls] = useState<ClassId>('MINI');
  const [part, setPart] = useState<Part>('border');
  const [mode, setMode] = useState<'wait5' | 'module'>('wait5');
  const [delay, setDelay] = useState(5.3);
  const c = CLASSES[cls];
  const R = c.dohyoDiameterMm / 2;
  const size = c.maxLengthMm / R; // robot tomoni, ring radiusi ulushida
  const home = (c.startLineGapMm / 2 + c.maxLengthMm / 2) / R + 0.03;
  const [pos, setPos] = useState({ x: -0.29, y: 0 });
  const demo = useRef<Demo | null>(null);

  const far = Math.hypot(Math.abs(pos.x) + size / 2, Math.abs(pos.y) + size / 2);
  const place: Place = Math.hypot(pos.x, pos.y) > 1 ? 'out' : far > 1 ? 'hang' : far > 1 - c.borderWidthMm / R ? 'border' : 'in';
  const placeText = { in: t.pIn, border: t.pBorder, hang: t.pHang, out: t.pOut }[place];
  const early = delay < 4.95;
  const late = delay > 5.05;

  const geom = (w: number, h: number) => ({ cx: w / 2, cy: h / 2 + 4, r: Math.min(w, h) / 2 - 36 });
  const onPointer = (x: number, y: number, w: number, h: number) => {
    const g = geom(w, h);
    demo.current = null;
    const px = (x - g.cx) / g.r;
    const py = (y - g.cy) / g.r;
    const d = Math.max(1, Math.hypot(px, py) / 1.12);
    setPos({ x: px / d, y: py / d });
  };
  const play = () => {
    demo.current = { t0: null, da: mode === 'module' ? 2 : delay, db: mode === 'module' ? 2 : 5, module: mode === 'module', xa: -home, xb: home, ended: null, lost: false };
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, now: number, dt: number) => {
    const { cx, cy, r } = geom(w, h);
    const pulse = 0.55 + 0.45 * Math.sin(now * 5);
    const hl = (p: Part) => (part === p ? LAB.warn : LAB.muted);
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    // tashqi zona
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = LAB.primary;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // ring
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = LAB.border;
    ctx.fill();
    const bw = (c.borderWidthMm / R) * r;
    ctx.beginPath();
    ctx.arc(cx, cy, r - bw, 0, Math.PI * 2);
    ctx.fillStyle = LAB.dohyo;
    ctx.fill();
    const gap = (c.startLineGapMm / 2 / R) * r;
    const ll = (size * r) / 2;
    ctx.fillStyle = '#8a5a2b';
    for (const s of [-1, 1]) ctx.fillRect(cx + s * gap - 1.5, cy - ll, 3, ll * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = LAB.warn;
    ctx.globalAlpha = pulse;
    if (part === 'ring') { ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, Math.PI * 2); ctx.stroke(); }
    if (part === 'border') { ctx.lineWidth = bw; ctx.beginPath(); ctx.arc(cx, cy, r - bw / 2, 0, Math.PI * 2); ctx.stroke(); }
    if (part === 'lines') for (const s of [-1, 1]) ctx.strokeRect(cx + s * gap - 5, cy - ll - 4, 10, ll * 2 + 8);
    ctx.globalAlpha = 1;

    // start namoyishi
    const d = demo.current;
    let banner = '';
    let tone: string = LAB.warn;
    let ax = pos.x;
    let ay = pos.y;
    let bx = home;
    if (d) {
      d.t0 ??= now;
      const e = now - d.t0;
      const falseStart = !d.module && d.da < 4.95;
      const v = 0.55;
      if (d.ended === null) {
        if (e > d.da && !(falseStart && e > d.da + 0.35)) d.xa += v * dt;
        if (e > d.db && !falseStart) d.xb -= v * dt;
        if (d.xb - d.xa <= size) {
          const mid = (d.xa + d.xb) / 2 + (d.da > d.db + 0.05 ? -0.3 * dt : 0);
          d.xa = mid - size / 2;
          d.xb = mid + size / 2;
        }
        if (d.xa < -1) { d.lost = true; d.ended = e; }
        else if (e > Math.max(d.da, d.db) + (falseStart ? 2.5 : 4)) d.ended = e;
      } else if (e > d.ended + 2) demo.current = null;
      ax = d.xa;
      ay = d.lost ? 0.02 : 0;
      bx = d.xb;
      if (d.lost) { banner = t.bOut; tone = LAB.primary; }
      else if (d.module) { banner = e < d.da ? t.bReady : t.bSignal; tone = e < d.da ? LAB.warn : LAB.ok; }
      else if (falseStart && e > d.da) { banner = t.bFalse; tone = LAB.primary; }
      else if (e < 5) banner = t.bCount.replace('{n}', String(Math.ceil(5 - e)));
      else if (d.da > 5.05) banner = t.bLate;
      else { banner = e < 5.8 ? t.bGo : t.bEven; tone = LAB.ok; }
    }
    const half = (size * r) / 2;
    const bot = (x: number, y: number, col: string, dir: number) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(cx + x * r - half, cy + y * r - half, half * 2, half * 2, half * 0.25);
      ctx.fill();
      ctx.fillStyle = LAB.ink;
      ctx.fillRect(cx + x * r + dir * half * 0.72 - half * 0.14, cy + y * r - half, half * 0.28, half * 2);
    };
    bot(bx, 0, LAB.primary, -1);
    bot(ax, ay, LAB.info, 1);
    if (part === 'robot') { ctx.strokeStyle = LAB.warn; ctx.globalAlpha = pulse; ctx.lineWidth = 2; ctx.strokeRect(cx + ax * r - half - 4, cy + ay * r - half - 4, half * 2 + 8, half * 2 + 8); ctx.globalAlpha = 1; }

    // o'lchamlar
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'center';
    const dim = (x1: number, x2: number, y: number, text: string, col: string) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x1, y); ctx.lineTo(x2, y);
      ctx.moveTo(x1, y - 4); ctx.lineTo(x1, y + 4);
      ctx.moveTo(x2, y - 4); ctx.lineTo(x2, y + 4);
      ctx.stroke();
      const tw = ctx.measureText(text).width + 8;
      ctx.fillStyle = LAB.bg;
      ctx.fillRect((x1 + x2) / 2 - tw / 2, y - 8, tw, 16);
      ctx.fillStyle = col;
      ctx.fillText(text, (x1 + x2) / 2, y + 4);
    };
    dim(cx - r, cx + r, cy + r + 24, `⌀ ${cm(c.dohyoDiameterMm)} ${t.cm}`, hl('ring'));
    ctx.fillStyle = hl('lines');
    ctx.fillText(`${cm(c.startLineGapMm)} ${t.cm}`, cx, cy - ll - 10);
    ctx.fillStyle = hl('border');
    ctx.fillText(`${cm(c.borderWidthMm)} ${t.cm}`, cx, cy - r + bw + 14);
    if (!d) { ctx.fillStyle = LAB.info; ctx.fillText(`↔ ${t.drag}`, cx + ax * r, cy + ay * r + half + 14); }
    ctx.fillStyle = LAB.primary;
    ctx.textAlign = 'left';
    ctx.fillText(t.outside, 8, h - 8);
    if (banner) {
      ctx.textAlign = 'center';
      ctx.font = `700 ${w < 420 ? 13 : 16}px ${FONT}`;
      ctx.fillStyle = tone;
      ctx.fillText(banner, cx, 20);
    }
  };

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1} label={t.canvas} onPointer={onPointer} />}
      controls={
        <>
          <LabSeg label={t.cls} options={ORDER.map((id) => ({ value: id, label: t[id] }))} value={cls} onChange={setCls} />
          <LabSeg label={t.show} options={(['ring', 'border', 'lines', 'robot'] as const).map((p) => ({ value: p, label: t[p] }))} value={part} onChange={setPart} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.sDia} value={`${cm(c.dohyoDiameterMm)} ${t.cm}`} />
            <LabStat label={t.sBorder} value={`${cm(c.borderWidthMm)} ${t.cm}`} />
            <LabStat label={t.sGap} value={`${cm(c.startLineGapMm)} ${t.cm}`} />
            <LabStat label={t.sHeight} value={`${cm(c.dohyoHeightMm)} ${t.cm}`} />
          </div>
          <LabStat label={t.sRobot} value={`${cm(c.maxLengthMm)} × ${cm(c.maxWidthMm)} ${t.cm} · ${c.maxMassG} ${t.g}`} />
          <LabStat label={t.where} value={<span className="text-sm">{placeText}</span>} tone={place === 'out' ? 'bad' : place === 'hang' ? 'warn' : 'ok'} />
          <LabSeg label={t.start} options={[{ value: 'wait5', label: t.wait5 }, { value: 'module', label: t.module }]} value={mode} onChange={setMode} />
          {mode === 'wait5' && <LabSlider label={t.delay} value={delay} min={3} max={7} step={0.1} unit={t.s} onChange={setDelay} />}
          <LabStat
            label={t.chk}
            value={<span className="text-sm">{mode === 'module' ? t.chkModule : early ? t.chkEarly : late ? t.chkLate.replace('{n}', String(Math.round((delay - 5) * 100))) : t.chkOk}</span>}
            tone={mode === 'module' || (!early && !late) ? 'ok' : early ? 'bad' : 'warn'}
          />
          <button type="button" className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white" onClick={play}>{t.play}</button>
        </>
      }
      notes={
        <>
          <LabNote title={t.rulesTitle}>
            <ul className="list-disc space-y-1 pl-5">
              <li>{t.r1}</li>
              <li>{t.r2}</li>
              <li>{t.r3}</li>
              <li>{t.r4}</li>
            </ul>
            <p className="mt-3">
              {t.task} <span className={place === 'border' ? 'font-bold text-ok' : 'font-bold text-warn'}>{place === 'border' ? t.done : t.notYet}</span>
            </p>
          </LabNote>
          <LabNote title={t.noteTitle}>{t.note}</LabNote>
        </>
      }
    />
  );
}
