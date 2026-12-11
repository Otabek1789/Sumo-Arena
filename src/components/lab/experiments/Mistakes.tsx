'use client';

import { useRef, useState } from 'react';
import { CLASSES } from '@/core/catalog';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '../kit';

type Case = 'edge' | 'spin' | 'push';
type Res = 'run' | 'out' | 'win' | 'stuck';
type Act = 'fwd' | 'back' | 'spin' | 'attack';
interface Bot { x: number; y: number; a: number; ox: number; oy: number; t: number; esc: number; fwd: number; res: Res; act: Act; read: number; hot: boolean }
interface Run { key: string; bots: [Bot, Bot]; acc: number; doneAt: number | null }

// Birliklar: sm, s. Sensor ko'rsatkichlari: chiziq — ADC (oq ≈ 150, qora ≈ 900), masofa — mm.
const RING = CLASSES.MINI.dohyoDiameterMm / 20;
const EDGE = CLASSES.MINI.borderWidthMm / 10;
const WALL = RING + 18;
const DT = 1 / 120;
const BUG: Record<Case, number> = { edge: 100, spin: 40, push: 2000 };
const SLIDER: Record<Case, { min: number; max: number; step: number; start: number }> = {
  edge: { min: 0, max: 1020, step: 10, start: 500 },
  spin: { min: 20, max: 600, step: 10, start: 400 },
  push: { min: 100, max: 2000, step: 50, start: 400 },
};
const FONT = 'ui-sans-serif, system-ui, sans-serif';

function init(c: Case): Bot {
  const base = { t: 0, esc: 0, fwd: 0, res: 'run' as Res, act: 'spin' as Act, read: 0, hot: false };
  if (c === 'edge') return { ...base, x: -10, y: 0, a: 0.4, ox: 999, oy: 0 };
  if (c === 'spin') return { ...base, x: -12, y: 0, a: Math.PI, ox: 27, oy: 8 };
  return { ...base, x: 0, y: 0, a: 0, ox: -14, oy: -17 };
}

function distanceMm(b: Bot, c: Case): number {
  let best = 9999;
  const dd = Math.hypot(b.ox - b.x, b.oy - b.y);
  const off = Math.atan2(b.oy - b.y, b.ox - b.x) - b.a;
  if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.2) best = (dd - 10) * 10;
  if (c === 'push' && Math.cos(b.a) > 0.2) {
    const hit = (WALL - b.x) / Math.cos(b.a);
    if (Math.abs(b.y + Math.sin(b.a) * hit) < 40) best = Math.min(best, (hit - 5) * 10);
  }
  return Math.max(0, Math.round(best));
}

function stepBot(b: Bot, c: Case, fixed: boolean, value: number) {
  if (b.res !== 'run') return;
  const front = Math.hypot(b.x + Math.cos(b.a) * 5, b.y + Math.sin(b.a) * 5);
  const line = front > RING - EDGE ? 150 : 900;
  const d = distanceMm(b, c);
  const onLine = line < 400;
  const limit = fixed ? value : BUG[c];
  let act: Act;
  if (b.esc > 0) act = 'back';
  else if (c === 'edge') act = line < limit ? 'back' : 'fwd';
  else if (c === 'spin' || fixed) act = onLine ? 'back' : d < limit ? 'attack' : 'spin';
  else act = d < limit ? 'attack' : onLine ? 'back' : 'spin'; // xato tartib: chiziq ikkinchi o'rinda
  b.read = c === 'edge' ? line : d;
  b.hot = c === 'edge' ? line < limit : d < limit;
  if (act === 'back' && b.esc <= 0) b.esc = 0.6;
  let v = 0;
  let w = 0;
  if (act === 'back') {
    if (b.esc > 0.3) v = -25;
    else w = 3;
    b.esc -= DT;
  } else if (act === 'spin') w = 2.2;
  else v = act === 'attack' ? 35 : 30;
  b.act = act;
  b.a += w * DT;
  b.x += Math.cos(b.a) * v * DT;
  b.y += Math.sin(b.a) * v * DT;
  if (v > 0) b.fwd += v * DT;
  const gap = Math.hypot(b.ox - b.x, b.oy - b.y);
  if (gap < 10) {
    b.ox = b.x + ((b.ox - b.x) / gap) * 10;
    b.oy = b.y + ((b.oy - b.y) / gap) * 10;
  }
  b.t += DT;
  if (Math.hypot(b.x, b.y) > RING) b.res = 'out';
  else if (c !== 'edge' && Math.hypot(b.ox, b.oy) > RING) b.res = 'win';
  else if (b.t >= 10) b.res = c === 'edge' && b.fwd > 40 ? 'win' : 'stuck';
}

function codeLines(c: Case, fixed: boolean, n: number): { text: string; mark: boolean }[] {
  const L = (text: string, mark = false) => ({ text, mark });
  if (c === 'edge') return [L('int line = analogRead(LINE_PIN);'), L(`if (line < ${n}) retreat();`, true), L('else forward();')];
  if (c === 'spin') return [L('int d = readDistanceMm();'), L('if (onLine()) retreat();'), L(`else if (d < ${n}) attack();`, true), L('else spin();')];
  if (fixed) return [L('int d = readDistanceMm();'), L('if (onLine()) retreat();', true), L(`else if (d < ${n}) attack();`, true), L('else spin();')];
  return [L('int d = readDistanceMm();'), L(`if (d < ${n}) attack();`, true), L('else if (onLine()) retreat();', true), L('else spin();')];
}

const T = {
  uz: {
    canvas: "Ikki ring yonma-yon: chapda xato kodli robot, o'ngda siz tuzatgan kodli robot bir xil vaziyatda harakatlanadi",
    pick: 'Xato turi', edge: 'Ringdan chiqib ketish', spin: 'Cheksiz aylanish', push: "Ko'r-ko'rona itarish",
    bad: 'Xato kod', good: 'Sizning tuzatishingiz', again: 'Qayta boshlash',
    slEdge: "Chiziq chegarasi (ADC)", slSpin: 'Hujum masofasi', slPush: 'Sensor masofasi cheklovi', mm: 'mm', s: 's',
    hintEdge: '// chiziq sensori: oq ≈ 150, qora ≈ 900', hintSpin: '// sensor MILLIMETRDA qaytaradi; raqib ≈ 300 mm narida', hintPush: "// devor ≈ 515 mm narida; ring ichida 770 mm dan uzoq narsa yo'q",
    aFwd: 'oldinga', aBack: 'chiziq! orqaga', aSpin: 'aylanib qidiryapti', aAttack: 'hujum', wall: 'devor', rival: 'raqib',
    run: 'Kuzatilmoqda…', out: "O'zi ringdan chiqib ketdi", stuck: "10 s — natija yo'q", win: 'Raqib chiqarildi', winEdge: 'Ringda qoldi (10 s)',
    explEdge: "Chegara qiymati noto'g'ri tanlangan: oq chiziq taxminan 150 beradi, shart esa 100 dan kichigini kutadi — hech qachon bajarilmaydi. Chegarani oq va qora o'rtasiga qo'ying. Juda katta qiymat ham yomon: robot qora yuzani ham chiziq deb o'ylab, faqat orqaga tisariladi.",
    explSpin: "O'lchov birligi xatosi: sensor millimetr qaytaradi, dasturchi santimetr deb o'ylagan. Raqib 300 mm narida, shart esa 40 mm dan yaqinini kutadi — robot abadiy aylanadi. Chegarani haqiqiy masofadan katta qiling.",
    explPush: "Ikki xato birga: masofa cheklanmagan (robot ring tashqarisidagi devorni raqib deb o'ylaydi) va chiziq tekshiruvi ikkinchi o'rinda turibdi, shuning uchun hujum paytida u umuman ishlamaydi. Tuzatishda chiziq birinchi o'rinda. Cheklov katta bo'lsa, robot baribir devorga tashlanib vaqt yo'qotadi; juda kichik bo'lsa, raqibni ham ko'rmaydi.",
    listTitle: 'Har doim tekshiring',
    l1: "Sensor qiymatlarini Serial Monitor'da ko'ring: oq, qora, raqib bor va yo'q holatlarda.", l2: "O'lchov birligini (mm, sm, µs) o'zgaruvchi nomiga yoki izohga yozing.", l3: "Chiziq sensori — eng yuqori ustuvorlik, hujumdan ham muhim.",
    noteTitle: "Nimaga e'tibor berish kerak",
    note: "Ikkala robot bir xil joydan, bir xil sensorlar bilan boshlaydi — farq faqat bitta son yoki bitta qator tartibida. Ring ostidagi jonli ko'rsatkichga qarang: sensor qiymati chegaradan o'tgan paytda u yashil bo'ladi. Slayderni suring va tuzatish qaysi oraliqda ishlashini toping: yaxshi chegara — bu bitta nuqta emas, o'lchangan ikki qiymat orasidagi xavfsiz oraliq.",
  },
  ru: {
    canvas: 'Два ринга рядом: слева робот с ошибочным кодом, справа робот с вашим исправлением в той же ситуации',
    pick: 'Тип ошибки', edge: 'Выезд с ринга', spin: 'Бесконечное вращение', push: 'Слепая атака',
    bad: 'Ошибочный код', good: 'Ваше исправление', again: 'Перезапустить',
    slEdge: 'Порог линии (АЦП)', slSpin: 'Дистанция атаки', slPush: 'Ограничение дальности датчика', mm: 'мм', s: 'с',
    hintEdge: '// датчик линии: белое ≈ 150, чёрное ≈ 900', hintSpin: '// датчик возвращает МИЛЛИМЕТРЫ; соперник в ≈ 300 мм', hintPush: '// стена в ≈ 515 мм; внутри ринга нет ничего дальше 770 мм',
    aFwd: 'вперёд', aBack: 'линия! назад', aSpin: 'ищет, вращаясь', aAttack: 'атака', wall: 'стена', rival: 'соперник',
    run: 'Наблюдаем…', out: 'Сам выехал с ринга', stuck: '10 с — без результата', win: 'Соперник вытолкнут', winEdge: 'Остался в ринге (10 с)',
    explEdge: 'Порог выбран неверно: белая линия даёт около 150, а условие ждёт меньше 100 — оно никогда не выполнится. Поставьте порог между белым и чёрным. Слишком большой порог тоже плох: робот примет чёрное за линию и будет только пятиться.',
    explSpin: 'Ошибка единиц измерения: датчик возвращает миллиметры, а программист думал о сантиметрах. Соперник в 300 мм, условие ждёт ближе 40 мм — робот вращается вечно. Сделайте порог больше реального расстояния.',
    explPush: 'Две ошибки сразу: дальность не ограничена (робот принимает стену за пределами ринга за соперника), а проверка линии стоит второй и во время атаки не работает вовсе. В исправлении линия проверяется первой. При большом пороге робот всё равно бросается на стену и теряет время; при слишком малом не видит и соперника.',
    listTitle: 'Всегда проверяйте',
    l1: 'Смотрите значения датчиков в Serial Monitor: белое, чёрное, соперник есть и нет.', l2: 'Пишите единицы измерения (мм, см, мкс) в имени переменной или комментарии.', l3: 'Датчик линии — высший приоритет, важнее атаки.',
    noteTitle: 'На что обратить внимание',
    note: 'Оба робота стартуют с одного места и с одинаковыми датчиками — отличается только одно число или порядок одной строки. Следите за живым показанием под рингом: оно зеленеет в момент, когда значение пересекает порог. Двигайте слайдер и найдите диапазон, в котором исправление работает: хороший порог — не точка, а безопасный интервал между двумя измеренными значениями.',
  },
  en: {
    canvas: 'Two rings side by side: on the left a robot running the buggy code, on the right a robot running your fix in the same situation',
    pick: 'Bug type', edge: 'Driving out', spin: 'Spinning forever', push: 'Pushing blindly',
    bad: 'Buggy code', good: 'Your fix', again: 'Restart',
    slEdge: 'Line threshold (ADC)', slSpin: 'Attack distance', slPush: 'Sensor range limit', mm: 'mm', s: 's',
    hintEdge: '// line sensor: white ≈ 150, black ≈ 900', hintSpin: '// sensor returns MILLIMETRES; opponent is ≈ 300 mm away', hintPush: '// wall is ≈ 515 mm away; nothing inside the ring is beyond 770 mm',
    aFwd: 'forward', aBack: 'line! back', aSpin: 'spinning to search', aAttack: 'attack', wall: 'wall', rival: 'opponent',
    run: 'Watching…', out: 'Drove itself out of the ring', stuck: '10 s — no result', win: 'Opponent pushed out', winEdge: 'Stayed in the ring (10 s)',
    explEdge: 'The threshold is wrong: the white line reads about 150 but the condition waits for less than 100, so it never fires. Put the threshold between white and black. Too high is bad as well: the robot takes black for the line and only backs away.',
    explSpin: 'A unit bug: the sensor returns millimetres while the programmer thought in centimetres. The opponent is 300 mm away, the condition wants closer than 40 mm — the robot spins forever. Make the threshold larger than the real distance.',
    explPush: 'Two bugs at once: range is unlimited (the robot mistakes a wall outside the ring for the opponent) and the line check comes second, so it never runs during an attack. The fix checks the line first. With a large limit the robot still lunges at the wall and wastes time; too small and it cannot see the opponent either.',
    listTitle: 'Always check',
    l1: 'Print sensor values to the Serial Monitor: white, black, opponent present and absent.', l2: 'Write the unit (mm, cm, µs) in the variable name or a comment.', l3: 'The line sensor has top priority — above attacking.',
    noteTitle: 'What to notice',
    note: 'Both robots start from the same spot with the same sensors — the only difference is one number or the order of one line. Watch the live readout under each ring: it turns green the moment the value crosses the threshold. Move the slider and find the range where the fix works: a good threshold is not a point but a safe interval between two measured values.',
  },
} satisfies LabText<Record<string, string>>;

export default function Mistakes() {
  const t = useLabText(T);
  const [c, setC] = useState<Case>('edge');
  const [vals, setVals] = useState<Record<Case, number>>({ edge: SLIDER.edge.start, spin: SLIDER.spin.start, push: SLIDER.push.start });
  const [nonce, setNonce] = useState(0);
  const [res, setRes] = useState<[Res, Res, number]>(['run', 'run', 0]);
  const run = useRef<Run | null>(null);
  const value = vals[c];
  const actText: Record<Act, string> = { fwd: t.aFwd, back: t.aBack, spin: t.aSpin, attack: t.aAttack };
  const resText = (r: Res) => (r === 'run' ? t.run : r === 'out' ? t.out : r === 'stuck' ? t.stuck : c === 'edge' ? t.winEdge : t.win);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, now: number, dt: number) => {
    const key = `${c}|${value}|${nonce}`;
    if (!run.current || run.current.key !== key) run.current = { key, bots: [init(c), init(c)], acc: 0, doneAt: null };
    const r = run.current;
    r.acc += dt;
    while (r.acc >= DT) {
      r.acc -= DT;
      stepBot(r.bots[0], c, false, value);
      stepBot(r.bots[1], c, true, value);
    }
    const [l, g] = r.bots;
    if (l.res !== res[0] || g.res !== res[1]) setRes([l.res, g.res, g.t]);
    if (l.res !== 'run' && g.res !== 'run') {
      r.doneAt ??= now;
      if (now - r.doneAt > 2) run.current = null;
    }
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    const view = c === 'push' ? (RING + WALL) / 2 + 4 : RING + 3;
    r.bots.forEach((b, i) => {
      const k = Math.min(w / 4 - 4, h / 2 - 26) / view;
      const cx = w / 4 + (i * w) / 2 - (c === 'push' ? ((WALL - RING) / 2) * k : 0);
      const cy = h / 2 + 2;
      const col = i === 0 ? LAB.primary : LAB.ok;
      ctx.beginPath();
      ctx.arc(cx, cy, RING * k, 0, Math.PI * 2);
      ctx.fillStyle = LAB.border;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, (RING - EDGE) * k, 0, Math.PI * 2);
      ctx.fillStyle = LAB.dohyo;
      ctx.fill();
      ctx.font = `600 10px ${FONT}`;
      ctx.textAlign = 'center';
      if (c === 'push') {
        ctx.fillStyle = LAB.dim;
        ctx.fillRect(cx + WALL * k, cy - 40 * k, 4, 80 * k);
        ctx.fillText(t.wall, cx + WALL * k - 2, cy - 40 * k - 4);
      }
      if (c !== 'edge') {
        ctx.fillStyle = LAB.dim;
        ctx.beginPath();
        ctx.roundRect(cx + (b.ox - 5) * k, cy + (b.oy - 5) * k, 10 * k, 10 * k, 1.5 * k);
        ctx.fill();
        // masofa sensori nuri
        const reach = Math.min(b.read / 10 + 5, 70);
        ctx.strokeStyle = b.hot ? LAB.ok : LAB.warn;
        ctx.globalAlpha = 0.7;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx + b.x * k, cy + b.y * k);
        ctx.lineTo(cx + (b.x + Math.cos(b.a) * reach) * k, cy + (b.y + Math.sin(b.a) * reach) * k);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      ctx.save();
      ctx.translate(cx + b.x * k, cy + b.y * k);
      ctx.rotate(b.a);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-5 * k, -5 * k, 10 * k, 10 * k, 1.5 * k);
      ctx.fill();
      ctx.fillStyle = LAB.ink;
      ctx.fillRect(3.6 * k, -5 * k, 1.4 * k, 10 * k);
      ctx.restore();
      ctx.font = `700 ${w < 420 ? 11 : 13}px ${FONT}`;
      ctx.fillStyle = col;
      ctx.fillText(i === 0 ? t.bad : t.good, w / 4 + (i * w) / 2, 14);
      ctx.font = `600 ${w < 420 ? 10 : 12}px ui-monospace, monospace`;
      ctx.fillStyle = b.hot ? LAB.ok : LAB.muted;
      const limit = i === 0 ? BUG[c] : value;
      const reading = b.read >= 9999 ? '∞' : String(b.read);
      ctx.fillText(c === 'edge' ? `line=${reading} < ${limit}` : `d=${reading} ${t.mm} < ${limit}`, w / 4 + (i * w) / 2, h - 6);
      ctx.font = `600 10px ${FONT}`;
      ctx.fillStyle = LAB.ink;
      if (b.res === 'run') ctx.fillText(actText[b.act], cx + b.x * k, cy + b.y * k - 8 * k);
    });
    ctx.strokeStyle = LAB.line;
    ctx.beginPath();
    ctx.moveTo(w / 2, 4);
    ctx.lineTo(w / 2, h - 4);
    ctx.stroke();
  };

  const sl = SLIDER[c];
  const block = (fixed: boolean) => (
    <div>
      <p className={`mb-1 text-xs font-bold ${fixed ? 'text-ok' : 'text-primary-strong'}`}>{fixed ? t.good : t.bad}</p>
      <pre className="overflow-x-auto rounded-lg border border-line bg-bg p-3 font-mono text-xs leading-relaxed text-ink">
        <span className="text-muted">{c === 'edge' ? t.hintEdge : c === 'spin' ? t.hintSpin : t.hintPush}</span>
        {codeLines(c, fixed, fixed ? value : BUG[c]).map((ln) => (
          <span key={ln.text} className={ln.mark ? (fixed ? 'block text-ok' : 'block text-primary-strong') : 'block'}>{ln.text}</span>
        ))}
      </pre>
    </div>
  );

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={16 / 9.5} label={t.canvas} />}
      controls={
        <>
          <LabSeg label={t.pick} options={(['edge', 'spin', 'push'] as const).map((k) => ({ value: k, label: t[k] }))} value={c} onChange={setC} />
          <LabSlider label={c === 'edge' ? t.slEdge : c === 'spin' ? t.slSpin : t.slPush} value={value} min={sl.min} max={sl.max} step={sl.step} unit={c === 'edge' ? '' : t.mm} onChange={(v) => setVals({ ...vals, [c]: v })} />
          <LabStat label={t.bad} value={<span className="text-sm">{resText(res[0])}</span>} tone={res[0] === 'run' ? undefined : 'bad'} />
          <LabStat
            label={t.good}
            value={<span className="text-sm">{resText(res[1])}{res[1] === 'win' && c !== 'edge' ? ` · ${res[2].toFixed(1)} ${t.s}` : ''}</span>}
            tone={res[1] === 'run' ? undefined : res[1] === 'win' ? 'ok' : 'bad'}
          />
          <button type="button" className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white" onClick={() => setNonce(nonce + 1)}>{t.again}</button>
          <p className="text-sm leading-relaxed text-ink/90">{c === 'edge' ? t.explEdge : c === 'spin' ? t.explSpin : t.explPush}</p>
        </>
      }
      notes={
        <>
          <div className="grid gap-4 sm:grid-cols-2">{block(false)}{block(true)}</div>
          <LabNote title={t.listTitle}>
            <ul className="list-disc space-y-1 pl-5">
              <li>{t.l1}</li>
              <li>{t.l2}</li>
              <li>{t.l3}</li>
            </ul>
          </LabNote>
          <LabNote title={t.noteTitle}>{t.note}</LabNote>
        </>
      }
    />
  );
}
