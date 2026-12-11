'use client';

import { useState } from 'react';
import { LAB, LabCanvas, LabCheck, LabLayout, LabNote, LabSeg, LabSlider, useLabText, type LabText } from '../kit';
import { DEG, LabQuiz, alpha, clamp, drawSensor, line, txt, useReducedMotion } from './sonarShared';

const TEXT = {
  uz: {
    canvas: "Yuqoridan ko'rinish: chapda robot, undan uchta sensorning ko'rish konuslari chiqadi (ultratovush, infraqizil, lazer ToF); nishonni surib, qaysi sensor uni ko'rishini kuzating",
    mat: 'Nishon materiali',
    white: 'Oq plastik',
    black: 'Qora mat',
    glass: 'Shaffof shisha',
    soft: 'Yumshoq mato',
    wedge: 'Qiya pona (mat)',
    tx: 'Nishongacha masofa',
    ty: 'Yon tomonga siljish',
    sensors: 'Sensorlar',
    hint: 'Nishonni sichqoncha yoki barmoq bilan suring.',
    target: 'Nishon',
    outCone: 'nur konusidan tashqarida',
    tooClose: 'juda yaqin — «kar» zona',
    foldBack: "10 sm dan yaqin: ko'rsatkich yolg'on (uzoqroq ko'rsatadi)",
    absorbed: 'tovush yutiladi',
    deflected: 'aks-sado chetga ketadi',
    passes: "nur shishadan o'tib ketadi",
    dark: 'qora sirt nurni yutadi',
    weak: 'qaytgan nur kuchsiz',
    tooFar: 'juda uzoq',
    upTo: '≈{n} sm gacha',
    rowKind: 'Ishlash usuli',
    kUs: 'Tovush aks-sadosi vaqti',
    kIr: 'IR nur, uchburchak usuli',
    kTof: 'Lazer nurining uchish vaqti',
    rowRange: 'Diapazon',
    rowBeam: "Ko'rish burchagi",
    rowTime: "Bitta o'lchov",
    rowWire: 'Ulanish',
    analog: 'Analog (1 pin)',
    cm: 'sm',
    ms: 'ms',
    noteTitle: "Nimaga e'tibor berish kerak",
    n1: "Tovush va yorug'lik dunyoni turlicha «ko'radi». Tovush to'lqini uzun (8,6 mm), shuning uchun deyarli har qanday sirt uning uchun ko'zgu: rang va shaffoflik ahamiyatsiz, lekin qiya sirt aks-sadoni chetga uradi. Yorug'lik to'lqini juda qisqa — mat sirt uni har tomonga sochadi, shuning uchun qiyalik xalaqit bermaydi, ammo qora sirt nurni yutadi, shisha esa o'tkazib yuboradi.",
    n2: "Konuslarga qarang: HC-SR04 keng (±15°) — raqibni topish oson, lekin aniq yo'nalishni bilmaysiz. Sharp juda tor (≈5°) — yo'nalish aniq, lekin raqib biroz chetda bo'lsa, ko'rinmaydi, 10 sm dan yaqinda esa ko'rsatkichi teskari aylanadi. VL53L0X — o'rtacha konus, millimetr aniqligi va eng tez o'lchov.",
    n3: "Sumoda: doxyo 77 sm, shuning uchun uchala sensorning ham diapazoni yetadi — farqni material, konus va tezlik hal qiladi. Ko'p jamoalar ikki turdagi sensorni birga qo'yadi: biri ko'rmaganini ikkinchisi ko'radi. Model: nishon — 10 sm li doira; diapazon va burchaklar datasheetdagi odatiy qiymatlar, material ta'siri taxminiy.",
    q: "Raqib robotingizdan 5 sm narida. Qaysi sensor noto'g'ri (uzoqroq) masofa ko'rsatadi?",
    qRight: "To'g'ri. Sharp GP2Y0A21 uchburchak usulida ishlaydi va 10 sm dan yaqinda chiqish kuchlanishi yana pasayadi — robot raqibni uzoqda deb o'ylaydi. Shuning uchun uni korpusning ichkarisiga, chetidan 10 sm orqaga o'rnatishadi.",
    qWrong: "Yo'q: bu sensor 2–3 sm dan boshlab to'g'ri o'lchaydi. Nishonni robotga yaqin olib kelib, qaysi sensor adashishini ko'ring.",
  },
  ru: {
    canvas: 'Вид сверху: слева робот, от него расходятся конусы обзора трёх датчиков (ультразвук, инфракрасный, лазерный ToF); двигайте цель и смотрите, какой датчик её видит',
    mat: 'Материал цели',
    white: 'Белый пластик',
    black: 'Чёрный матовый',
    glass: 'Прозрачное стекло',
    soft: 'Мягкая ткань',
    wedge: 'Наклонный клин (матовый)',
    tx: 'Расстояние до цели',
    ty: 'Смещение в сторону',
    sensors: 'Датчики',
    hint: 'Перетаскивайте цель мышью или пальцем.',
    target: 'Цель',
    outCone: 'вне конуса луча',
    tooClose: 'слишком близко — «мёртвая» зона',
    foldBack: 'ближе 10 см: показание ложное (показывает дальше)',
    absorbed: 'звук поглощается',
    deflected: 'эхо уходит в сторону',
    passes: 'луч проходит сквозь стекло',
    dark: 'чёрная поверхность поглощает свет',
    weak: 'отражённый свет слабый',
    tooFar: 'слишком далеко',
    upTo: 'до ≈{n} см',
    rowKind: 'Принцип работы',
    kUs: 'Время эха звука',
    kIr: 'ИК-луч, триангуляция',
    kTof: 'Время пролёта лазерного луча',
    rowRange: 'Диапазон',
    rowBeam: 'Угол обзора',
    rowTime: 'Одно измерение',
    rowWire: 'Подключение',
    analog: 'Аналоговый (1 пин)',
    cm: 'см',
    ms: 'мс',
    noteTitle: 'На что обратить внимание',
    n1: 'Звук и свет «видят» мир по-разному. Волна звука длинная (8,6 мм), поэтому почти любая поверхность для неё — зеркало: цвет и прозрачность не важны, но наклонная поверхность отбрасывает эхо в сторону. Волна света очень короткая — матовая поверхность рассеивает её во все стороны, поэтому наклон не мешает, зато чёрная поверхность поглощает луч, а стекло пропускает.',
    n2: 'Посмотрите на конусы: HC-SR04 широкий (±15°) — соперника легко найти, но точное направление неизвестно. Sharp очень узкий (≈5°) — направление точное, но чуть в стороне соперник уже не виден, а ближе 10 см показания разворачиваются. VL53L0X — средний конус, миллиметровая точность и самое быстрое измерение.',
    n3: 'В сумо: дохё 77 см, так что дальности хватает у всех трёх — разницу делают материал, конус и скорость. Многие команды ставят датчики двух типов: что не увидел один, увидит другой. Модель: цель — круг 10 см; диапазоны и углы — типичные значения из документации, влияние материала приблизительное.',
    q: 'Соперник в 5 см от вашего робота. Какой датчик покажет неверное (большее) расстояние?',
    qRight: 'Верно. Sharp GP2Y0A21 работает по триангуляции, и ближе 10 см его выходное напряжение снова падает — робот думает, что соперник далеко. Поэтому его ставят в глубине корпуса, на 10 см от края.',
    qWrong: 'Нет: этот датчик измеряет правильно уже с 2–3 см. Подведите цель вплотную к роботу и посмотрите, какой датчик ошибается.',
  },
  en: {
    canvas: 'Top view: a robot on the left with the viewing cones of three sensors (ultrasonic, infrared, laser ToF); move the target and watch which sensor detects it',
    mat: 'Target material',
    white: 'White plastic',
    black: 'Matte black',
    glass: 'Clear glass',
    soft: 'Soft fabric',
    wedge: 'Angled wedge (matte)',
    tx: 'Distance to target',
    ty: 'Sideways offset',
    sensors: 'Sensors',
    hint: 'Drag the target with mouse or finger.',
    target: 'Target',
    outCone: 'outside the beam cone',
    tooClose: 'too close — dead zone',
    foldBack: 'closer than 10 cm: false reading (reads farther)',
    absorbed: 'sound is absorbed',
    deflected: 'echo bounces away',
    passes: 'light passes through glass',
    dark: 'black surface absorbs the light',
    weak: 'weak reflected light',
    tooFar: 'too far',
    upTo: 'up to ≈{n} cm',
    rowKind: 'Principle',
    kUs: 'Sound echo time',
    kIr: 'IR beam, triangulation',
    kTof: 'Laser time of flight',
    rowRange: 'Range',
    rowBeam: 'Field of view',
    rowTime: 'One reading',
    rowWire: 'Wiring',
    analog: 'Analog (1 pin)',
    cm: 'cm',
    ms: 'ms',
    noteTitle: 'What to notice',
    n1: 'Sound and light "see" the world differently. A sound wave is long (8.6 mm), so almost any surface is a mirror to it: colour and transparency do not matter, but an angled surface throws the echo aside. A light wave is tiny — a matte surface scatters it in all directions, so tilt is no problem, yet a black surface absorbs the beam and glass lets it through.',
    n2: 'Look at the cones: the HC-SR04 is wide (±15°) — easy to find the opponent, but no precise bearing. The Sharp is very narrow (≈5°) — precise bearing, but an opponent slightly off-axis is invisible, and below 10 cm its reading folds back. The VL53L0X has a medium cone, millimetre resolution and the fastest reading.',
    n3: 'In sumo: the dohyo is 77 cm, so all three have enough range — material, cone and speed make the difference. Many teams combine two sensor types: what one misses, the other catches. Model: the target is a 10 cm circle; ranges and angles are typical datasheet values, material effects are approximate.',
    q: 'The opponent is 5 cm from your robot. Which sensor reports a wrong (larger) distance?',
    qRight: 'Correct. The Sharp GP2Y0A21 uses triangulation, and below 10 cm its output voltage drops again — the robot thinks the opponent is far away. That is why it is mounted recessed, 10 cm back from the edge.',
    qWrong: 'No: this sensor measures correctly from 2–3 cm. Bring the target right up to the robot and see which sensor gets it wrong.',
  },
} satisfies LabText<Record<string, string>>;

type Mat = 'white' | 'black' | 'glass' | 'soft' | 'wedge';
type Sid = 'us' | 'ir' | 'tof';
type Why = 'outCone' | 'tooClose' | 'foldBack' | 'absorbed' | 'deflected' | 'passes' | 'dark' | 'weak' | 'tooFar';
type Res = { ok: true; d: number } | { ok: false; why: Why; n?: number };
type Sensor = { id: Sid; name: string; color: string; min: number; max: number; fov: number; time: number; mat: Record<Mat, number> };

// Material koeffitsienti: shu materialda maksimal masofaning qancha qismi qoladi (taxminiy)
const SENSORS: Sensor[] = [
  { id: 'us', name: 'HC-SR04', color: LAB.info, min: 2, max: 400, fov: 30, time: 60, mat: { white: 1, black: 1, glass: 1, soft: 0.15, wedge: 0.05 } },
  { id: 'ir', name: 'Sharp GP2Y0A21', color: LAB.warn, min: 10, max: 80, fov: 5, time: 40, mat: { white: 1, black: 0.55, glass: 0.05, soft: 0.9, wedge: 0.8 } },
  { id: 'tof', name: 'VL53L0X', color: LAB.ok, min: 3, max: 200, fov: 25, time: 33, mat: { white: 1, black: 0.5, glass: 0.1, soft: 0.85, wedge: 0.75 } },
];
const MATS: Mat[] = ['white', 'black', 'glass', 'soft', 'wedge'];
const MAT_COLOR: Record<Mat, string> = { white: '#e5e7eb', black: '#17171c', glass: 'rgba(147,197,253,0.3)', soft: '#b7791f', wedge: '#8b8b99' };
const R = 5; // nishon radiusi, sm
const VIEW = 150;

function evalSensor(s: Sensor, x: number, y: number, mat: Mat): Res {
  const dc = Math.hypot(x, y);
  const d = dc - R;
  const bearing = Math.abs(Math.atan2(y, x)) / DEG;
  if (bearing > s.fov / 2 + Math.asin(Math.min(1, R / dc)) / DEG) return { ok: false, why: 'outCone' };
  if (d < s.min) return { ok: false, why: s.id === 'ir' ? 'foldBack' : 'tooClose' };
  const f = s.mat[mat];
  const eff = s.max * f;
  if (d <= eff) return { ok: true, d };
  if (f === 1) return { ok: false, why: 'tooFar' };
  const why: Why = s.id === 'us' ? (mat === 'soft' ? 'absorbed' : 'deflected') : mat === 'glass' ? 'passes' : mat === 'black' ? 'dark' : 'weak';
  return { ok: false, why, n: eff > s.min ? Math.round(eff) : undefined };
}

const geo = (w: number, h: number) => ({ ox: 40, oy: h / 2 + 2, sc: Math.max(0.05, Math.min((w - 54) / VIEW, (h / 2 - 28) / 40)) });

export default function SensorCompare() {
  const t = useLabText(TEXT);
  const reduced = useReducedMotion();
  const [mat, setMat] = useState<Mat>('white');
  const [x, setX] = useState(50);
  const [y, setY] = useState(4);
  const [on, setOn] = useState<Record<Sid, boolean>>({ us: true, ir: true, tof: true });
  const results = SENSORS.map((s) => ({ s, r: evalSensor(s, x, y, mat) }));

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => {
    const { ox, oy, sc } = geo(w, h);
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= VIEW; gx += 25) {
      ctx.strokeStyle = LAB.grid;
      line(ctx, ox + gx * sc, 24, ox + gx * sc, h - 20);
      txt(ctx, gx === 0 ? `0 ${t.cm}` : String(gx), ox + gx * sc, h - 7, LAB.dim, 'center', 10);
    }
    let lx = 10;
    for (const s of SENSORS) {
      txt(ctx, s.name, lx, 15, on[s.id] ? s.color : LAB.dim, 'left', 10, true);
      lx += ctx.measureText(s.name).width + 12;
    }
    const tx = ox + x * sc;
    const ty = oy - y * sc;
    for (const { s, r } of results) {
      if (!on[s.id]) continue;
      const half = (s.fov / 2) * DEG;
      ctx.fillStyle = alpha(s.color, 0.1);
      ctx.strokeStyle = alpha(s.color, 0.65);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.min(s.max, VIEW + 20) * sc, -half, half);
      ctx.arc(ox, oy, s.min * sc, half, -half, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (r.ok) {
        const p = reduced ? 0.5 : (time * 1.2 + s.time / 30) % 1;
        ctx.strokeStyle = alpha(s.color, 1 - p);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, ty, R * sc + 2 + p * 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = LAB.line;
    ctx.beginPath();
    ctx.roundRect(ox - 34, oy - 20, 30, 40, 5);
    ctx.fill();
    drawSensor(ctx, ox - 6, oy, 0, 0.5);
    ctx.fillStyle = MAT_COLOR[mat];
    ctx.strokeStyle = LAB.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, R * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    txt(ctx, t.target, tx, ty - R * sc - 7, LAB.ink, 'center', 10);
  };

  const onPointer = (px: number, py: number, w: number, h: number) => {
    const g = geo(w, h);
    setX(clamp(Math.round((px - g.ox) / g.sc), 6, VIEW));
    setY(clamp(Math.round((g.oy - py) / g.sc), -38, 38));
  };

  const reason = (r: Extract<Res, { ok: false }>) => t[r.why] + (r.n === undefined ? '' : ` (${t.upTo.replace('{n}', String(r.n))})`);
  const rows: [string, string, string, string][] = [
    [t.rowKind, t.kUs, t.kIr, t.kTof],
    [t.rowRange, ...(SENSORS.map((s) => `${s.min}–${s.max} ${t.cm}`) as [string, string, string])],
    [t.rowBeam, ...(SENSORS.map((s) => `≈${s.fov}°`) as [string, string, string])],
    [t.rowTime, ...(SENSORS.map((s) => `≈${s.time} ${t.ms}`) as [string, string, string])],
    [t.rowWire, 'Trig + Echo', t.analog, 'I2C (SDA, SCL)'],
  ];

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={16 / 10} label={t.canvas} onPointer={onPointer} />}
      controls={
        <>
          <LabSeg<Mat> label={t.mat} value={mat} onChange={setMat} options={MATS.map((m) => ({ value: m, label: t[m] }))} />
          <LabSlider label={t.tx} value={x} min={6} max={VIEW} unit={t.cm} onChange={setX} />
          <LabSlider label={t.ty} value={y} min={-38} max={38} unit={t.cm} onChange={setY} />
          <p className="text-xs text-muted">{t.hint}</p>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-xs font-semibold text-muted">{t.sensors}</legend>
            {results.map(({ s, r }) => (
              <div key={s.id} className="rounded-xl bg-surface-2 p-3" style={{ borderLeft: `3px solid ${s.color}` }}>
                <LabCheck label={s.name} checked={on[s.id]} onChange={(v) => setOn({ ...on, [s.id]: v })} />
                <p className={r.ok ? 'mt-1 font-mono text-sm font-bold text-ok' : 'mt-1 text-sm text-primary-strong'} role="status">
                  {r.ok ? `✓ ${Math.round(r.d)} ${t.cm}` : `✗ ${reason(r)}`}
                </p>
              </div>
            ))}
          </fieldset>
        </>
      }
      notes={
        <>
          <div className="overflow-x-auto rounded-xl border border-line bg-surface-2">
            <table className="w-full min-w-[30rem] text-left text-sm text-ink/90">
              <thead>
                <tr className="border-b border-line">
                  <td className="p-2" />
                  {SENSORS.map((s) => (
                    <th key={s.id} scope="col" className="p-2 font-bold" style={{ color: s.color }}>
                      {s.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([head, ...cells]) => (
                  <tr key={head} className="border-b border-line last:border-0">
                    <th scope="row" className="p-2 font-semibold text-muted">
                      {head}
                    </th>
                    {cells.map((c, i) => (
                      <td key={SENSORS[i].id} className="p-2">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <LabQuiz question={t.q} options={SENSORS.map((s) => s.name)} correct={1} right={t.qRight} wrong={t.qWrong} />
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
