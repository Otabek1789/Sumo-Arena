'use client';

import { useRef, useState } from 'react';
import { LAB, LabCanvas, LabCheck, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '../kit';
import { LabQuiz, drawSensor, line, txt, useReducedMotion } from './sonarShared';

const TEXT = {
  uz: {
    canvas: "Yuqorida: bir-biriga qaragan A va B robotlar, ular orasida A ning impulsi, uning aks-sadosi va B ning impulsi harakatlanadi. Pastda: A robotning oxirgi 50 ta o'lchovi grafigi",
    dist: 'Robotlar orasidagi masofa',
    bOn: 'B robot sensori yoqilgan',
    mode: 'A robot dasturi',
    raw: "Xom o'lchov",
    median: 'Median (5 ta)',
    jitter: 'Tasodifiy pauza + median',
    lastRaw: "Oxirgi xom o'lchov",
    used: 'Robot ishlatgan qiymat',
    badRaw: "Buzilgan xom o'lchovlar",
    badUsed: 'Qarorga kirgan xatolar',
    stopped: "Taymerni to'xtatdi",
    byOwn: "o'z aks-sadosi",
    byB: 'B ning signali',
    chart: "A ning o'lchovlari, sm",
    truth: 'haqiqiy',
    older: '← oldingi',
    now: 'hozir',
    legend: "Sariq nuqta — to'g'ri xom o'lchov, qizil — begona signal buzgan o'lchov, ko'k chiziq — filtrdan keyingi qiymat. Yuqorida: sariq — A impulsi, yashil — uning aks-sadosi, ko'k — B impulsi.",
    cm: 'sm',
    noteTitle: "Nimaga e'tibor berish kerak",
    n1: "HC-SR04 impulsni kim yuborganini bilmaydi — u shunchaki 40 kHz li birinchi tovushni kutadi. B ning impulsi A ga to'g'ridan-to'g'ri keladi (yo'l ikki marta qisqa), shuning uchun u o'z aks-sadosidan oldin yetib kelsa, taymer ertaroq to'xtaydi va A raqibni haqiqiydan yaqinroq deb o'ylaydi.",
    n2: "Ikkala sensorning davri deyarli bir xil (60 va 61,2 ms), shuning uchun xatolar yakka emas, to'da bo'lib keladi: masofaga qarab ketma-ket 7 tagacha. Median filtr yakka xatoni yaxshi olib tashlaydi, lekin to'dada 3 va undan ko'p xato bo'lsa, o'zi ham adashadi. O'lchovlar orasiga 0–20 ms tasodifiy pauza qo'shilsa, to'dalar sochilib ketadi — shunda median ishlaydi. Masofa oshgani sari «xavfli oyna» kengayadi va xatolar ko'payadi.",
    n3: "Sumoda: ikkala robotda ham HC-SR04 bo'lishi — oddiy hol. Yolg'on «raqib yaqin» signali robotni bo'sh joyga hujum qildiradi. Yechim: tasodifiy pauza + median, yoki bunday chalkashmaydigan sensor (IR, VL53L0X). Model: tovush tezligi 343 m/s, B ning impulsi A ga to'g'ri yo'naltirilgan, B dan qaytgan ikkilamchi aks-sadolar hisobga olinmagan.",
    q: "B ning impulsi A ga o'z aks-sadosidan oldin yetib keldi. A ning o'lchovi qanday bo'ladi?",
    qa: 'Haqiqiydan kichik',
    qb: 'Haqiqiydan katta',
    qc: "O'zgarmaydi",
    qRight: "To'g'ri. Taymer ertaroq to'xtaydi, vaqt qisqa chiqadi — demak masofa ham kichik. Grafikdagi qizil nuqtalar doim yashil chiziqdan pastda.",
    qWrong: "Yo'q. Sensor birinchi kelgan tovushda taymerni to'xtatadi — vaqt qisqaradi. Grafikdagi qizil nuqtalar qayerda ekaniga qarang.",
  },
  ru: {
    canvas: 'Сверху: роботы A и B смотрят друг на друга, между ними движутся импульс A, его эхо и импульс B. Снизу: график последних 50 измерений робота A',
    dist: 'Расстояние между роботами',
    bOn: 'Датчик робота B включён',
    mode: 'Программа робота A',
    raw: 'Сырые данные',
    median: 'Медиана (5)',
    jitter: 'Случайная пауза + медиана',
    lastRaw: 'Последнее сырое измерение',
    used: 'Значение, которое использует робот',
    badRaw: 'Испорченные сырые измерения',
    badUsed: 'Ошибки, попавшие в решение',
    stopped: 'Таймер остановил',
    byOwn: 'собственное эхо',
    byB: 'сигнал B',
    chart: 'Измерения A, см',
    truth: 'реально',
    older: '← раньше',
    now: 'сейчас',
    legend: 'Жёлтая точка — верное сырое измерение, красная — испорченное чужим сигналом, синяя линия — значение после фильтра. Сверху: жёлтый — импульс A, зелёный — его эхо, синий — импульс B.',
    cm: 'см',
    noteTitle: 'На что обратить внимание',
    n1: 'HC-SR04 не знает, кто отправил импульс, — он просто ждёт первый звук 40 кГц. Импульс B идёт к A напрямую (путь вдвое короче), поэтому, если он приходит раньше собственного эха, таймер останавливается раньше, и A считает соперника ближе, чем он есть.',
    n2: 'Периоды двух датчиков почти одинаковы (60 и 61,2 мс), поэтому ошибки приходят не поодиночке, а пачками: в зависимости от расстояния до 7 подряд. Медианный фильтр хорошо убирает одиночную ошибку, но если в пачке три ошибки и больше, ошибается и он. Случайная пауза 0–20 мс между измерениями разбивает пачки — и тогда медиана работает. Чем больше расстояние, тем шире «опасное окно» и тем больше ошибок.',
    n3: 'В сумо: HC-SR04 на обоих роботах — обычное дело. Ложный сигнал «соперник близко» заставляет робота атаковать пустое место. Решение: случайная пауза + медиана или датчик, который так не путается (ИК, VL53L0X). Модель: скорость звука 343 м/с, импульс B направлен прямо на A, вторичные эхо от B не учитываются.',
    q: 'Импульс B пришёл к A раньше собственного эха. Каким будет измерение A?',
    qa: 'Меньше реального',
    qb: 'Больше реального',
    qc: 'Не изменится',
    qRight: 'Верно. Таймер останавливается раньше, время получается короче — значит, и расстояние меньше. Красные точки на графике всегда ниже зелёной линии.',
    qWrong: 'Нет. Датчик останавливает таймер по первому пришедшему звуку — время сокращается. Посмотрите, где на графике красные точки.',
  },
  en: {
    canvas: "Top: robots A and B face each other; A's pulse, its echo and B's pulse travel between them. Bottom: chart of robot A's last 50 readings",
    dist: 'Distance between robots',
    bOn: "Robot B's sensor is on",
    mode: "Robot A's program",
    raw: 'Raw readings',
    median: 'Median (5)',
    jitter: 'Random pause + median',
    lastRaw: 'Last raw reading',
    used: 'Value the robot uses',
    badRaw: 'Corrupted raw readings',
    badUsed: 'Errors reaching the decision',
    stopped: 'Timer stopped by',
    byOwn: 'own echo',
    byB: "B's pulse",
    chart: "A's readings, cm",
    truth: 'true',
    older: '← earlier',
    now: 'now',
    legend: "Yellow dot — correct raw reading, red — corrupted by the foreign pulse, blue line — value after filtering. Top: yellow — A's pulse, green — its echo, blue — B's pulse.",
    cm: 'cm',
    noteTitle: 'What to notice',
    n1: "An HC-SR04 cannot tell who sent a pulse — it just waits for the first 40 kHz sound. B's pulse travels straight to A (half the path), so if it arrives before A's own echo the timer stops early and A believes the opponent is closer than it is.",
    n2: 'The two sensors have nearly the same period (60 and 61.2 ms), so errors come in bursts, not one by one: up to 7 in a row, depending on distance. A median filter removes a single outlier well, but once a burst holds three or more errors it fails too. A random 0–20 ms pause between readings breaks the bursts apart — then the median works. The larger the distance, the wider the "danger window" and the more errors.',
    n3: "In sumo: both robots carrying an HC-SR04 is common. A false \"opponent is close\" makes your robot charge at empty space. Fix: random pause + median, or a sensor that does not get confused this way (IR, VL53L0X). Model: speed of sound 343 m/s, B's pulse aimed straight at A, secondary echoes of B's pulse ignored.",
    q: "B's pulse reaches A before A's own echo. What will A's reading be?",
    qa: 'Smaller than the truth',
    qb: 'Larger than the truth',
    qc: 'Unchanged',
    qRight: 'Correct. The timer stops early, the time is shorter, so the distance is smaller. Red dots on the chart are always below the green line.',
    qWrong: 'No. The sensor stops its timer at the first sound that arrives — the time gets shorter. Look where the red dots are on the chart.',
  },
} satisfies LabText<Record<string, string>>;

type Mode = 'raw' | 'median' | 'jitter';
type Ping = { raw: number; out: number; bRel: number | null; byB: boolean };
type Stats = { raw: number; out: number; badRaw: number; badOut: number };
const V = 34300; // sm/s (20 °C)
const TA = 0.06; // A ning o'lchov davri, s
const TB = 0.0612; // B ning davri — biroz boshqacha, shuning uchun faza asta siljiydi
const TB0 = -0.012;
const BLANK = 0.0003; // sensor o'z impulsidan keyin "kar" bo'ladigan vaqt
const N = 50;
const SHOW = 0.35; // ekranda bitta o'lchov davomiyligi, s
const TOL = 3; // sm: bundan katta farq — xato

export default function Crosstalk() {
  const t = useLabText(TEXT);
  const reduced = useReducedMotion();
  const [d, setD] = useState(80);
  const [bOn, setBOn] = useState(true);
  const [mode, setMode] = useState<Mode>('raw');
  const [stats, setStats] = useState<Stats | null>(null);
  const sim = useRef({ key: '', tA: 0, tick: SHOW, hist: [] as Ping[] });

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, _time: number, dt: number) => {
    const s = sim.current;
    const key = `${d}|${bOn}|${mode}`;
    if (s.key !== key) Object.assign(s, { key, tA: 0, tick: SHOW, hist: [] });
    s.tick += dt;
    if (s.tick >= SHOW) {
      s.tick = 0;
      const trig = s.tA + (mode === 'jitter' ? Math.random() * 0.02 : 0);
      const own = (2 * d) / V;
      let bRel: number | null = null;
      if (bOn) {
        const n = Math.ceil((trig + BLANK - d / V - TB0) / TB);
        bRel = TB0 + n * TB + d / V - trig; // B impulsining A ga yetib kelish vaqti (trigdan keyin)
      }
      const byB = bRel !== null && bRel < own;
      const raw = ((byB && bRel !== null ? bRel : own) * V) / 2;
      const last5 = [...s.hist.slice(-4).map((p) => p.raw), raw].sort((p, q) => p - q);
      const out = mode === 'raw' ? raw : last5[Math.floor(last5.length / 2)];
      s.hist.push({ raw, out, bRel, byB });
      if (s.hist.length > N) s.hist.shift();
      s.tA = trig + TA;
      const pct = (f: (p: Ping) => number) => (s.hist.filter((p) => Math.abs(f(p) - d) > TOL).length / s.hist.length) * 100;
      setStats({ raw, out, badRaw: pct((p) => p.raw), badOut: pct((p) => p.out) });
    }
    const last = s.hist[s.hist.length - 1];

    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    // --- yuqori qism: ikki robot va impulslar
    const topH = h * 0.36;
    const cy = topH * 0.5 + 10;
    const ax = 30;
    const bx = w - 30;
    const xa = ax + 26;
    const xb = bx - 26;
    const Px = (cm: number) => xa + (cm / d) * (xb - xa);
    ctx.strokeStyle = LAB.grid;
    ctx.lineWidth = 1;
    line(ctx, xa, cy, xb, cy);
    txt(ctx, `${d} ${t.cm}`, (xa + xb) / 2, cy + 30, LAB.dim, 'center', 11);
    const robot = (x: number, name: string, color: string, facing: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x - 18, cy - 18, 36, 36, 6);
      ctx.fill();
      drawSensor(ctx, x + facing * 18, cy, facing > 0 ? 0 : Math.PI, 0.5);
      txt(ctx, name, x, cy + 5, LAB.bg, 'center', 15, true);
    };
    robot(ax, 'A', LAB.warn, 1);
    robot(bx, 'B', bOn ? LAB.info : LAB.line, -1);
    if (last) txt(ctx, `${t.stopped}: ${last.byB ? t.byB : t.byOwn}`, 10, 16, last.byB ? LAB.primary : LAB.ok, 'left', 11, true);
    if (last && !reduced) {
      const tau = ((s.tick / SHOW) * 2.4 * d) / V; // borib-qaytish ekrandagi davrning ~83 % ini oladi
      const pulse = (cm: number, dir: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        for (let k = 0; k < 2; k++) {
          ctx.globalAlpha = 1 - k * 0.45;
          ctx.beginPath();
          ctx.arc(Px(cm) - dir * (12 + k * 5), cy, 12, dir > 0 ? -0.7 : Math.PI - 0.7, dir > 0 ? 0.7 : Math.PI + 0.7);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };
      const pa = tau * V;
      if (pa <= d) pulse(pa, 1, LAB.warn);
      else if (pa <= 2 * d) pulse(2 * d - pa, -1, LAB.ok);
      if (last.bRel !== null) {
        const pb = (tau - (last.bRel - d / V)) * V;
        if (pb >= 0 && pb <= d) pulse(d - pb, -1, LAB.info);
      }
    }

    // --- pastki qism: o'lchovlar tarixi
    const gx = 34;
    const gy = topH + 28;
    const gw = w - gx - 14;
    const gh = h - gy - 22;
    const maxY = Math.max(80, Math.ceil((d * 1.3) / 40) * 40);
    const X = (i: number) => gx + gw - (s.hist.length - 1 - i) * (gw / (N - 1));
    const Y = (v: number) => gy + gh - (Math.min(v, maxY) / maxY) * gh;
    txt(ctx, t.chart, gx, gy - 10, LAB.muted);
    ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const v = (maxY / 4) * k;
      ctx.strokeStyle = k === 0 ? LAB.line : LAB.grid;
      line(ctx, gx, Y(v), gx + gw, Y(v));
      txt(ctx, String(v), gx - 6, Y(v) + 4, LAB.dim, 'right', 10);
    }
    txt(ctx, t.older, gx, gy + gh + 15, LAB.dim, 'left', 10);
    txt(ctx, t.now, gx + gw, gy + gh + 15, LAB.dim, 'right', 10);
    ctx.strokeStyle = LAB.ok;
    ctx.setLineDash([6, 4]);
    line(ctx, gx, Y(d), gx + gw, Y(d));
    ctx.setLineDash([]);
    txt(ctx, t.truth, gx + 4, Y(d) - 5, LAB.ok, 'left', 10);
    s.hist.forEach((p, i) => {
      ctx.fillStyle = Math.abs(p.raw - d) > TOL ? LAB.primary : LAB.warn;
      ctx.beginPath();
      ctx.arc(X(i), Y(p.raw), 2.6, 0, Math.PI * 2);
      ctx.fill();
    });
    if (mode !== 'raw' && s.hist.length > 1) {
      ctx.strokeStyle = LAB.info;
      ctx.lineWidth = 2;
      ctx.beginPath();
      s.hist.forEach((p, i) => ctx.lineTo(X(i), Y(p.out)));
      ctx.stroke();
    }
  };

  const cm = (v: number) => `${v.toFixed(1)} ${t.cm}`;
  const tone = (bad: boolean) => (bad ? 'bad' : 'ok');
  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={16 / 11} label={t.canvas} />}
      controls={
        <>
          <LabSlider label={t.dist} value={d} min={20} max={150} step={5} unit={t.cm} onChange={setD} />
          <LabCheck label={t.bOn} checked={bOn} onChange={setBOn} />
          <LabSeg<Mode>
            label={t.mode}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'raw', label: t.raw },
              { value: 'median', label: t.median },
              { value: 'jitter', label: t.jitter },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.lastRaw} value={stats ? cm(stats.raw) : '—'} tone={stats ? tone(Math.abs(stats.raw - d) > TOL) : undefined} />
            <LabStat label={t.used} value={stats ? cm(stats.out) : '—'} tone={stats ? tone(Math.abs(stats.out - d) > TOL) : undefined} />
            <LabStat label={t.badRaw} value={stats ? `${Math.round(stats.badRaw)} %` : '—'} tone={stats && stats.badRaw > 0 ? 'warn' : undefined} />
            <LabStat label={t.badUsed} value={stats ? `${Math.round(stats.badOut)} %` : '—'} tone={stats ? tone(stats.badOut > 0) : undefined} />
          </div>
          <p className="text-xs leading-relaxed text-muted">{t.legend}</p>
        </>
      }
      notes={
        <>
          <LabQuiz question={t.q} options={[t.qa, t.qb, t.qc]} correct={0} right={t.qRight} wrong={t.qWrong} />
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
