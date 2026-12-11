'use client';

import { useState } from 'react';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '../kit';
import { DEG, LabQuiz, alpha, drawSensor, line, tpl, txt, useReducedMotion } from './sonarShared';

const TEXT = {
  uz: {
    canvas: "Yuqoridan ko'rinish: sensordan chiqqan tovush nurlari obyektdan ko'zgudagidek qaytadi; yashil nurlar sensorga qaytadi, sariqlari chetga ketadi. Pastda aks-sado kuchi shkalasi",
    shape: 'Obyekt shakli',
    flat: 'Tekis',
    tilt: 'Qiya',
    thin: 'Ingichka',
    mat: 'Material',
    hard: 'Qattiq (plastik)',
    soft: 'Yumshoq (mato)',
    angle: 'Qiyalik burchagi',
    diam: 'Obyekt diametri',
    dist: 'Masofa',
    echo: 'Aks-sado kuchi',
    verdict: 'Natija',
    seen: "Sensor ko'radi",
    unsure: "Ishonchsiz: goh ko'radi, goh yo'q",
    unseen: "Sensor ko'rmaydi",
    thr: 'eshitish chegarasi',
    legend: "ko'k — chiqqan nur · yashil — qaytgan · sariq — yo'qolgan",
    cm: 'sm',
    whyFlat: "Tekis sirt sensorga to'g'ri qaragan: o'rtadagi nurlar aynan orqaga qaytadi.",
    whyTiltOk: "Sirt {a}° ga qiya, lekin nur konusi keng — sirtga tik tushgan chetki nur hali ham sensorga qaytadi (kuchsizroq).",
    whyTiltBad: "Sirt {a}° ga qiya: tovush ko'zgudagidek yon tomonga ketadi, sirtga tik tushadigan nur esa konusning juda kuchsiz chetida.",
    whyThin: "Diametri {d} sm li ustun: nurlarning deyarli hammasi yonidan o'tib ketadi, tekkani esa har tomonga sochiladi.",
    whySoft: " Yumshoq material tovush energiyasining katta qismini yutadi — aks-sado taxminan 5 marta kuchsiz.",
    noteTitle: "Nimaga e'tibor berish kerak",
    n1: "40 kHz li tovushning to'lqin uzunligi ≈ 8,6 mm. Undan silliqroq har qanday sirt tovush uchun ko'zgu: tushish burchagi qaytish burchagiga teng. Aks-sado faqat sirtga deyarli tik tushgan nurdan qaytadi — shu sababli sirt taxminan 15° dan ortiq burilsa, obyekt «yo'qoladi».",
    n2: "Uch dushman: qiya sirt (aks-sadoni chetga uradi), yumshoq material (yutadi), ingichka obyekt (nurning ozgina qismini qaytaradi). Masofa oshgani sari uchalasi ham kuchayadi.",
    n3: "Sumoda: pona shaklidagi raqibning qiya old devori — aynan shu «ko'rinmas» sirt. Shuning uchun «hech narsa yo'q» degan bitta o'lchovga ishonmang: oxirgi bir necha o'lchovni eslab qoling, sensorlarni turli burchakda o'rnating yoki optik sensor (IR, VL53L0X) qo'shing. Model soddalashtirilgan: 2D nurlar, aks-sado kuchi shartli birlikda.",
    q: "50 sm masofada HC-SR04 qaysi raqibni eng yomon ko'radi?",
    qa: 'Oq tekis quti',
    qb: 'Qora tekis quti',
    qc: 'Old devori 30° qiya pona',
    qRight: "To'g'ri. Tovush uchun rang ahamiyatsiz — qora va oq quti bir xil ko'rinadi. Qiya devor esa aks-sadoni sensordan chetga yo'naltiradi.",
    qWrong: "Yo'q: ultratovush rangni «ko'rmaydi», tekis qattiq quti har qanday rangda yaxshi aks-sado beradi. Shaklni «Qiya» qilib, burchakni 30° ga qo'yib ko'ring.",
  },
  ru: {
    canvas: 'Вид сверху: звуковые лучи датчика зеркально отражаются от объекта; зелёные возвращаются к датчику, жёлтые уходят в сторону. Внизу шкала силы эха',
    shape: 'Форма объекта',
    flat: 'Плоский',
    tilt: 'Наклонный',
    thin: 'Тонкий',
    mat: 'Материал',
    hard: 'Твёрдый (пластик)',
    soft: 'Мягкий (ткань)',
    angle: 'Угол наклона',
    diam: 'Диаметр объекта',
    dist: 'Расстояние',
    echo: 'Сила эха',
    verdict: 'Результат',
    seen: 'Датчик видит',
    unsure: 'Ненадёжно: то видит, то нет',
    unseen: 'Датчик не видит',
    thr: 'порог слышимости',
    legend: 'синий — излучённый луч · зелёный — вернулся · жёлтый — потерян',
    cm: 'см',
    whyFlat: 'Плоская поверхность смотрит прямо на датчик: центральные лучи возвращаются точно назад.',
    whyTiltOk: 'Поверхность наклонена на {a}°, но конус луча широкий — крайний луч, падающий перпендикулярно, всё ещё возвращается (слабее).',
    whyTiltBad: 'Поверхность наклонена на {a}°: звук зеркально уходит в сторону, а перпендикулярный луч приходится на очень слабый край конуса.',
    whyThin: 'Стойка диаметром {d} см: почти все лучи проходят мимо, а попавшие рассеиваются во все стороны.',
    whySoft: ' Мягкий материал поглощает большую часть энергии звука — эхо слабее примерно в 5 раз.',
    noteTitle: 'На что обратить внимание',
    n1: 'Длина волны звука 40 кГц ≈ 8,6 мм. Любая поверхность глаже этого для звука — зеркало: угол падения равен углу отражения. Эхо возвращается только от луча, упавшего почти перпендикулярно, — поэтому при повороте поверхности больше чем примерно на 15° объект «исчезает».',
    n2: 'Три врага: наклонная поверхность (отбрасывает эхо в сторону), мягкий материал (поглощает), тонкий объект (возвращает малую часть луча). С расстоянием все три усиливаются.',
    n3: 'В сумо: наклонная передняя стенка робота-клина — именно такая «невидимая» поверхность. Поэтому не верьте одному измерению «ничего нет»: помните несколько последних, ставьте датчики под разными углами или добавьте оптический датчик (ИК, VL53L0X). Модель упрощена: 2D-лучи, сила эха в условных единицах.',
    q: 'Какого соперника HC-SR04 хуже всего видит с 50 см?',
    qa: 'Белую плоскую коробку',
    qb: 'Чёрную плоскую коробку',
    qc: 'Клин с наклоном передней стенки 30°',
    qRight: 'Верно. Для звука цвет не важен — чёрная и белая коробки выглядят одинаково. А наклонная стенка направляет эхо мимо датчика.',
    qWrong: 'Нет: ультразвук не «видит» цвет, плоская твёрдая коробка любого цвета даёт хорошее эхо. Выберите форму «Наклонный» и поставьте угол 30°.',
  },
  en: {
    canvas: 'Top view: sound rays from the sensor bounce off the object like light off a mirror; green rays return to the sensor, yellow ones leave sideways. An echo-strength scale is at the bottom',
    shape: 'Object shape',
    flat: 'Flat',
    tilt: 'Angled',
    thin: 'Thin',
    mat: 'Material',
    hard: 'Hard (plastic)',
    soft: 'Soft (fabric)',
    angle: 'Tilt angle',
    diam: 'Object diameter',
    dist: 'Distance',
    echo: 'Echo strength',
    verdict: 'Result',
    seen: 'Sensor sees it',
    unsure: 'Unreliable: sometimes seen',
    unseen: 'Sensor misses it',
    thr: 'detection threshold',
    legend: 'blue — emitted ray · green — returned · yellow — lost',
    cm: 'cm',
    whyFlat: 'The flat surface faces the sensor squarely: the central rays come straight back.',
    whyTiltOk: 'The surface is tilted {a}°, but the beam cone is wide — the outer ray that hits it at a right angle still returns (weaker).',
    whyTiltBad: 'The surface is tilted {a}°: sound bounces off sideways like off a mirror, and the ray that would hit at a right angle lies in the very weak edge of the cone.',
    whyThin: 'A {d} cm post: nearly all rays pass beside it, and those that hit are scattered in every direction.',
    whySoft: ' Soft material absorbs most of the sound energy — the echo is roughly 5 times weaker.',
    noteTitle: 'What to notice',
    n1: 'The wavelength of 40 kHz sound is ≈ 8.6 mm. Any surface smoother than that is a mirror for sound: angle in equals angle out. An echo only returns from a ray that hits almost perpendicularly — so once the surface is turned more than about 15°, the object "disappears".',
    n2: 'Three enemies: an angled surface (throws the echo aside), soft material (absorbs it), a thin object (returns only a sliver of the beam). All three get worse with distance.',
    n3: 'In sumo: the sloped front of a wedge robot is exactly such an "invisible" surface. So never trust a single "nothing there" reading: remember the last few, mount sensors at different angles, or add an optical sensor (IR, VL53L0X). The model is simplified: 2D rays, echo strength in arbitrary units.',
    q: 'Which opponent does an HC-SR04 see worst at 50 cm?',
    qa: 'A white flat box',
    qb: 'A black flat box',
    qc: 'A wedge with a 30° sloped front',
    qRight: 'Correct. Colour means nothing to sound — black and white boxes look the same. A sloped wall, however, sends the echo away from the sensor.',
    qWrong: 'No: ultrasound does not "see" colour; a flat hard box of any colour gives a good echo. Pick the "Angled" shape and set the angle to 30°.',
  },
} satisfies LabText<Record<string, string>>;

type Shape = 'flat' | 'tilt' | 'thin';
type Mat = 'hard' | 'soft';
type Hit = { t: number; nx: number; ny: number };
const BEAM = 22 * DEG; // chizilgan konusning yarim burchagi
const SIGMA = 11; // yo'nalganlik: amplituda ~ exp(-(φ/11°)²) → ±15° da ≈ 16 %
const AP = 2.5; // qabul qilgich "darchasi", sm
const HALF = 32; // devor yarim uzunligi, sm
const SEEN = 0.15;
const MAYBE = 0.08;

/** Aks-sado kuchi (0..1), 20 sm dagi katta qattiq tekis devorga nisbatan — soddalashtirilgan model */
function echoStrength(shape: Shape, mat: Mat, angle: number, diam: number, dist: number): number {
  const refl = mat === 'soft' ? 0.18 : 1;
  const distF = Math.min(1, Math.pow(20 / dist, 0.6));
  const r = diam / 2;
  const shapeF = shape === 'flat' ? 1 : shape === 'tilt' ? Math.exp(-((angle / SIGMA) ** 2)) : Math.pow(r / (r + dist), 0.35);
  return refl * distF * shapeF;
}

function hitSeg(dx: number, dy: number, x1: number, y1: number, x2: number, y2: number): Hit | null {
  const ex = x2 - x1;
  const ey = y2 - y1;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-9) return null;
  const t = (x1 * ey - y1 * ex) / den;
  const u = (x1 * dy - y1 * dx) / den;
  if (t <= 0 || u < 0 || u > 1) return null;
  const L = Math.hypot(ex, ey);
  const s = -ey * dx + ex * dy > 0 ? -1 : 1;
  return { t, nx: (s * -ey) / L, ny: (s * ex) / L };
}

function hitCircle(dx: number, dy: number, cx: number, r: number): Hit | null {
  const b = -cx * dx;
  const disc = b * b - (cx * cx - r * r);
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? { t, nx: (dx * t - cx) / r, ny: (dy * t) / r } : null;
}

export default function BlindSpots() {
  const t = useLabText(TEXT);
  const reduced = useReducedMotion();
  const [shape, setShape] = useState<Shape>('tilt');
  const [mat, setMat] = useState<Mat>('hard');
  const [angle, setAngle] = useState(25);
  const [diam, setDiam] = useState(1.5);
  const [dist, setDist] = useState(50);

  const strength = echoStrength(shape, mat, angle, diam, dist);
  const level = strength >= SEEN ? 'ok' : strength >= MAYBE ? 'warn' : 'bad';
  const levelColor = level === 'ok' ? LAB.ok : level === 'warn' ? LAB.warn : LAB.primary;
  const why =
    (shape === 'flat' || (shape === 'tilt' && angle === 0) ? t.whyFlat : shape === 'tilt' ? tpl(angle <= 14 ? t.whyTiltOk : t.whyTiltBad, { a: angle }) : tpl(t.whyThin, { d: diam })) + (mat === 'soft' ? t.whySoft : '');

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => {
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    const sceneH = h - 58;
    const maxX = Math.max(dist + 30, 80);
    const sc = Math.max(0.05, Math.min((w - 54) / maxX, (sceneH - 24) / (2 * HALF)));
    const ox = 34;
    const oy = 20 + (sceneH - 20) / 2;
    const X = (x: number) => ox + x * sc;
    const Y = (y: number) => oy - y * sc;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, sceneH + 2);
    ctx.clip();
    ctx.fillStyle = alpha(LAB.info, 0.07);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, (maxX + 40) * sc, -BEAM, BEAM);
    ctx.closePath();
    ctx.fill();

    const a = shape === 'tilt' ? angle * DEG : 0;
    const tx = -Math.sin(a) * HALF;
    const ty = Math.cos(a) * HALF;
    const r = diam / 2;
    const hit = (dx: number, dy: number) => (shape === 'thin' ? hitCircle(dx, dy, dist, r) : hitSeg(dx, dy, dist - tx, -ty, dist + tx, ty));
    const rays: number[] = [];
    for (let i = -6; i <= 6; i++) rays.push((i * BEAM) / 6);
    if (shape === 'tilt' && a <= BEAM && a > 0) rays.push(a);
    const fade = mat === 'soft' ? 0.35 : 1;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(reduced ? [] : [7, 6]);
    ctx.lineDashOffset = reduced ? 0 : -time * 45;
    for (const phi of rays) {
      const dx = Math.cos(phi);
      const dy = Math.sin(phi);
      const gain = Math.exp(-((phi / (SIGMA * DEG)) ** 2));
      const H = hit(dx, dy);
      const L = H ? H.t : maxX + 60;
      ctx.strokeStyle = alpha(LAB.info, 0.2 + 0.6 * gain);
      line(ctx, X(0), Y(0), X(dx * L), Y(dy * L));
      if (!H) continue;
      const hx = dx * H.t;
      const hy = dy * H.t;
      const dot = dx * H.nx + dy * H.ny;
      const rx = dx - 2 * dot * H.nx;
      const ry = dy - 2 * dot * H.ny;
      const back = rx < 0 && Math.abs(hx * ry - hy * rx) < AP;
      const len = back ? H.t : 70;
      ctx.strokeStyle = back ? alpha(LAB.ok, (0.35 + 0.65 * gain) * fade) : alpha(LAB.warn, (0.2 + 0.4 * gain) * fade);
      line(ctx, X(hx), Y(hy), X(hx + rx * len), Y(hy + ry * len));
    }
    ctx.setLineDash([]);

    const col = mat === 'hard' ? LAB.ink : '#c08a3e';
    if (shape === 'thin') {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(X(dist), Y(0), Math.max(2.5, r * sc), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      ctx.lineWidth = mat === 'hard' ? 5 : 8;
      if (mat === 'soft') ctx.setLineDash([2, 5]);
      line(ctx, X(dist - tx), Y(-ty), X(dist + tx), Y(ty));
      ctx.setLineDash([]);
      ctx.lineCap = 'butt';
    }
    drawSensor(ctx, ox - 9, oy, 0, 0.6);
    ctx.restore();
    txt(ctx, t.legend, 10, 14, LAB.muted, 'left', 10);

    // masofa o'qi
    const ay = sceneH + 6;
    ctx.strokeStyle = LAB.line;
    ctx.lineWidth = 1;
    line(ctx, X(0), ay, X(maxX), ay);
    for (let x = 0; x <= maxX; x += 20) {
      line(ctx, X(x), ay, X(x), ay + 4);
      txt(ctx, x === 0 ? `0 ${t.cm}` : String(x), X(x), ay + 15, LAB.dim, 'center', 10);
    }
    // aks-sado kuchi shkalasi
    const bx = 12;
    const bw = w - 24;
    const by = h - 12;
    txt(ctx, `${t.echo}: ${Math.round(strength * 100)} %`, bx + bw, by - 6, levelColor, 'right', 11, true);
    txt(ctx, t.thr, bx + bw * SEEN + 5, by - 6, LAB.dim, 'left', 10);
    ctx.fillStyle = LAB.grid;
    ctx.fillRect(bx, by, bw, 6);
    ctx.fillStyle = levelColor;
    ctx.fillRect(bx, by, bw * Math.min(1, strength), 6);
    ctx.fillStyle = LAB.ink;
    ctx.fillRect(bx + bw * SEEN - 1, by - 3, 2, 12);
  };

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={16 / 11} label={t.canvas} />}
      controls={
        <>
          <LabSeg<Shape>
            label={t.shape}
            value={shape}
            onChange={setShape}
            options={[
              { value: 'flat', label: t.flat },
              { value: 'tilt', label: t.tilt },
              { value: 'thin', label: t.thin },
            ]}
          />
          <LabSeg<Mat>
            label={t.mat}
            value={mat}
            onChange={setMat}
            options={[
              { value: 'hard', label: t.hard },
              { value: 'soft', label: t.soft },
            ]}
          />
          {shape === 'tilt' && <LabSlider label={t.angle} value={angle} min={0} max={45} unit="°" onChange={setAngle} />}
          {shape === 'thin' && <LabSlider label={t.diam} value={diam} min={0.3} max={8} step={0.1} unit={t.cm} onChange={setDiam} />}
          <LabSlider label={t.dist} value={dist} min={20} max={120} step={5} unit={t.cm} onChange={setDist} />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.echo} value={`${Math.round(strength * 100)} %`} tone={level} />
            <LabStat label={t.verdict} value={<span className="text-sm">{level === 'ok' ? t.seen : level === 'warn' ? t.unsure : t.unseen}</span>} tone={level} />
          </div>
          <p className="text-sm leading-relaxed text-muted" role="status">
            {why}
          </p>
        </>
      }
      notes={
        <>
          <LabQuiz question={t.q} options={[t.qa, t.qb, t.qc]} correct={2} right={t.qRight} wrong={t.qWrong} />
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
