'use client';

import { useRef, useState } from 'react';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '../kit';
import { LabQuiz, alpha, drawSensor, line, txt, useReducedMotion } from './sonarShared';

const TEXT = {
  uz: {
    canvas: "Yuqorida: sensor, devor va sekinlashtirilgan tovush impulsi; sensor hisoblagan masofa uzuq chiziq bilan. Pastda: o'lchov xatosining havo haroratiga bog'liqlik grafigi",
    temp: 'Havo harorati',
    dist: 'Haqiqiy masofa',
    prog: 'Dasturdagi tovush tezligi',
    p340: '340 m/s',
    p343: '343 m/s',
    pComp: 'Haroratga moslangan',
    v: 'Haqiqiy tovush tezligi',
    echo: 'Aks-sado vaqti',
    meas: "Sensor ko'rsatgan masofa",
    err: 'Xato',
    real: 'Haqiqiy',
    thinks: "Sensor o'ylaydi",
    axis: 'Xato, sm (masofa {d} sm)',
    farther: "+ uzoqroq ko'rsatadi",
    closer: "− yaqinroq ko'rsatadi",
    air: 'Havo',
    cm: 'sm',
    mps: 'm/s',
    us: 'mks',
    noteTitle: "Nimaga e'tibor berish kerak",
    n1: "Sensor masofani emas, vaqtni o'lchaydi: d = v · t / 2. Tovush tezligi esa haroratga bog'liq: v ≈ 331,3 + 0,606 · T (m/s, T — °C, quruq havo). Dasturda v doimiy deb yozilgan bo'lsa, havo sovuganda tovush sekinlashadi, aks-sado kechroq keladi va robot masofani kattaroq deb hisoblaydi.",
    n2: "Xato foizda masofaga bog'liq emas (har 10 °C ga taxminan 1,8 %), santimetrda esa masofa bilan birga o'sadi. Grafikdagi chiziq nolni kesgan joy — dasturdagi tezlik haqiqatga to'g'ri keladigan harorat.",
    n3: "Sumoda: doxyo diametri 77 sm, shuning uchun eng yomon holatda ham xato taxminan 5 sm gacha — hujum qarori uchun bu ahamiyatsiz. Lekin aniq o'lchov kerak bo'lsa (masalan, suyuqlik sathi), harorat sensori qo'shib, v ni kodda hisoblash kerak.",
    q: "Qishda sovuq sport zali, +5 °C. Kodda tezlik 340 m/s deb yozilgan. Robot raqibni qanday ko'radi?",
    qa: 'Haqiqiydan yaqinroq',
    qb: 'Haqiqiydan uzoqroq',
    qc: "Farqi yo'q",
    qRight: "To'g'ri. 5 °C da tovush sekinroq (≈334 m/s), aks-sado kechikadi, kod esa uni 340 m/s ga ko'paytiradi — masofa ≈1,7 % ga katta chiqadi.",
    qWrong: "Yo'q. Haroratni 5 °C ga qo'yib, grafikdagi nuqta nol chizig'idan qaysi tomonda ekaniga qarang.",
  },
  ru: {
    canvas: 'Сверху: датчик, стена и замедленный звуковой импульс; расстояние, рассчитанное датчиком, показано пунктиром. Снизу: график зависимости ошибки измерения от температуры воздуха',
    temp: 'Температура воздуха',
    dist: 'Реальное расстояние',
    prog: 'Скорость звука в программе',
    p340: '340 м/с',
    p343: '343 м/с',
    pComp: 'С поправкой на температуру',
    v: 'Реальная скорость звука',
    echo: 'Время эха',
    meas: 'Расстояние по датчику',
    err: 'Ошибка',
    real: 'Реально',
    thinks: 'Датчик считает',
    axis: 'Ошибка, см (расстояние {d} см)',
    farther: '+ показывает дальше',
    closer: '− показывает ближе',
    air: 'Воздух',
    cm: 'см',
    mps: 'м/с',
    us: 'мкс',
    noteTitle: 'На что обратить внимание',
    n1: 'Датчик измеряет не расстояние, а время: d = v · t / 2. А скорость звука зависит от температуры: v ≈ 331,3 + 0,606 · T (м/с, T — в °C, сухой воздух). Если в программе v записана константой, то в холоде звук идёт медленнее, эхо приходит позже, и робот считает расстояние больше реального.',
    n2: 'В процентах ошибка не зависит от расстояния (около 1,8 % на каждые 10 °C), а в сантиметрах растёт вместе с ним. Точка, где линия на графике пересекает ноль, — температура, при которой скорость из программы совпадает с реальной.',
    n3: 'В сумо: диаметр дохё 77 см, поэтому даже в худшем случае ошибка до примерно 5 см — для решения об атаке это неважно. Но если нужна точность (например, уровень жидкости), добавляют датчик температуры и вычисляют v в коде.',
    q: 'Зимой в холодном спортзале +5 °C. В коде записана скорость 340 м/с. Каким робот видит соперника?',
    qa: 'Ближе, чем на самом деле',
    qb: 'Дальше, чем на самом деле',
    qc: 'Без разницы',
    qRight: 'Верно. При 5 °C звук медленнее (≈334 м/с), эхо запаздывает, а код умножает время на 340 м/с — расстояние получается примерно на 1,7 % больше.',
    qWrong: 'Нет. Поставьте температуру 5 °C и посмотрите, по какую сторону от нулевой линии оказалась точка на графике.',
  },
  en: {
    canvas: 'Top: the sensor, a wall and a slowed-down sound pulse; the distance computed by the sensor is the dashed line. Bottom: chart of measurement error versus air temperature',
    temp: 'Air temperature',
    dist: 'True distance',
    prog: 'Speed of sound in the code',
    p340: '340 m/s',
    p343: '343 m/s',
    pComp: 'Temperature-compensated',
    v: 'Actual speed of sound',
    echo: 'Echo time',
    meas: 'Distance reported',
    err: 'Error',
    real: 'True',
    thinks: 'Sensor thinks',
    axis: 'Error, cm (distance {d} cm)',
    farther: '+ reads farther',
    closer: '− reads closer',
    air: 'Air',
    cm: 'cm',
    mps: 'm/s',
    us: 'µs',
    noteTitle: 'What to notice',
    n1: 'The sensor measures time, not distance: d = v · t / 2. And the speed of sound depends on temperature: v ≈ 331.3 + 0.606 · T (m/s, T in °C, dry air). If the code uses a constant v, then in cold air sound travels slower, the echo arrives later and the robot computes a distance larger than the real one.',
    n2: 'As a percentage the error does not depend on distance (about 1.8 % per 10 °C); in centimetres it grows with distance. Where the chart line crosses zero is the temperature at which the speed in the code matches reality.',
    n3: 'In sumo: the dohyo is 77 cm across, so even in the worst case the error is up to about 5 cm — irrelevant for deciding to attack. When precision matters (liquid level, for example), add a temperature sensor and compute v in code.',
    q: 'A cold gym in winter, +5 °C. The code assumes 340 m/s. How does the robot see its opponent?',
    qa: 'Closer than it really is',
    qb: 'Farther than it really is',
    qc: 'No difference',
    qRight: 'Correct. At 5 °C sound is slower (≈334 m/s), the echo is late, and the code multiplies that time by 340 m/s — the distance comes out about 1.7 % too large.',
    qWrong: 'No. Set the temperature to 5 °C and see on which side of the zero line the chart point lands.',
  },
} satisfies LabText<Record<string, string>>;

type Prog = '340' | '343' | 'comp';
const T_MIN = -20;
const T_MAX = 50;
const vOf = (T: number) => 331.3 + 0.606 * T;
/** Sensor hisoblagan masofa (sm): vaqt haqiqiy tezlik bilan o'tadi, kod esa o'z tezligiga ko'paytiradi */
const measured = (T: number, d: number, prog: Prog) => (prog === 'comp' ? d : (d * Number(prog)) / vOf(T));
const signed = (x: number, digits = 1) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(digits)}`;

export default function SoundSpeed() {
  const t = useLabText(TEXT);
  const reduced = useReducedMotion();
  const [T, setT] = useState(35);
  const [d, setD] = useState(100);
  const [prog, setProg] = useState<Prog>('340');
  const phase = useRef(0);

  const v = vOf(T);
  const echoUs = ((2 * d) / 100 / v) * 1e6;
  const m = measured(T, d, prog);
  const err = m - d;
  const pct = (err / d) * 100;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, _time: number, dt: number) => {
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    // --- yuqori qism: sensor, devor, impuls
    const topH = h * 0.4;
    const x0 = 30;
    const sc = (w - x0 - 22) / 300;
    const y0 = topH * 0.56;
    txt(ctx, `${t.air}: ${T} °C · v = ${v.toFixed(1)} ${t.mps}`, 10, 16, LAB.muted);
    const wx = x0 + d * sc;
    const mx = x0 + m * sc;
    ctx.fillStyle = LAB.dim;
    ctx.fillRect(wx, y0 - 26, 6, 52);
    ctx.strokeStyle = LAB.warn;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    line(ctx, mx, y0 - 22, mx, y0 + 22);
    ctx.setLineDash([]);
    const right = wx > w * 0.55;
    txt(ctx, `${t.real}: ${d} ${t.cm}`, right ? wx + 6 : wx, y0 - 32, LAB.ink, right ? 'right' : 'left');
    txt(ctx, `${t.thinks}: ${m.toFixed(1)} ${t.cm}`, right ? Math.max(mx, wx) + 6 : mx, y0 + 38, LAB.warn, right ? 'right' : 'left');
    if (!reduced) phase.current = (phase.current + (dt * v * 0.6) / (2 * d)) % 1.2;
    const p = reduced ? 0.3 : phase.current;
    if (p <= 1) {
      const out = p < 0.5;
      const px = x0 + 12 + (d * sc - 12) * (out ? p * 2 : 2 - p * 2);
      ctx.strokeStyle = out ? LAB.info : LAB.ok;
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 1 - k * 0.3;
        ctx.beginPath();
        ctx.arc(px + (out ? -k * 6 : k * 6), y0, 10 + k * 3, out ? -0.6 : Math.PI - 0.6, out ? 0.6 : Math.PI + 0.6);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    drawSensor(ctx, x0 - 8, y0, 0, 0.7);

    // --- pastki qism: xato grafigi
    const gx = 40;
    const gy = topH + 30;
    const gw = w - gx - 16;
    const gh = h - gy - 24;
    const errAt = (temp: number) => measured(temp, d, prog) - d;
    const emax = Math.max(0.5, Math.ceil(Math.max(Math.abs(errAt(T_MIN)), Math.abs(errAt(T_MAX))) * 2) / 2);
    const X = (temp: number) => gx + ((temp - T_MIN) / (T_MAX - T_MIN)) * gw;
    const Y = (e: number) => gy + gh / 2 - (e / emax) * (gh / 2);
    txt(ctx, t.axis.replace(/\{d\}/g, String(d)), gx, gy - 12, LAB.muted);
    ctx.lineWidth = 1;
    for (let k = -2; k <= 2; k++) {
      const e = (k / 2) * emax;
      ctx.strokeStyle = k === 0 ? LAB.dim : LAB.grid;
      line(ctx, gx, Y(e), gx + gw, Y(e));
      txt(ctx, String(Number(e.toFixed(2))), gx - 6, Y(e) + 4, LAB.dim, 'right', 10);
    }
    for (let temp = T_MIN; temp <= T_MAX; temp += 10) {
      ctx.strokeStyle = LAB.grid;
      line(ctx, X(temp), gy, X(temp), gy + gh);
      txt(ctx, `${temp}°`, X(temp), gy + gh + 14, LAB.dim, 'center', 10);
    }
    txt(ctx, '°C', gx - 6, gy + gh + 14, LAB.dim, 'right', 10);
    txt(ctx, t.farther, gx + gw - 4, gy + 11, LAB.dim, 'right', 10);
    txt(ctx, t.closer, gx + gw - 4, gy + gh - 5, LAB.dim, 'right', 10);
    ctx.strokeStyle = LAB.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let temp = T_MIN; temp <= T_MAX; temp++) ctx.lineTo(X(temp), Y(errAt(temp)));
    ctx.stroke();
    ctx.strokeStyle = alpha(LAB.ink, 0.35);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    line(ctx, X(T), gy, X(T), gy + gh);
    ctx.setLineDash([]);
    ctx.fillStyle = LAB.ink;
    ctx.beginPath();
    ctx.arc(X(T), Y(err), 4.5, 0, Math.PI * 2);
    ctx.fill();
    const lblRight = X(T) > gx + gw * 0.7;
    txt(ctx, `${signed(err)} ${t.cm}`, X(T) + (lblRight ? -9 : 9), Y(err) + (err >= 0 ? 14 : -7), LAB.ink, lblRight ? 'right' : 'left', 11, true);
  };

  const absPct = Math.abs(pct);
  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={16 / 11} label={t.canvas} />}
      controls={
        <>
          <LabSlider label={t.temp} value={T} min={T_MIN} max={T_MAX} unit="°C" onChange={setT} />
          <LabSlider label={t.dist} value={d} min={10} max={300} step={5} unit={t.cm} onChange={setD} />
          <LabSeg<Prog>
            label={t.prog}
            value={prog}
            onChange={setProg}
            options={[
              { value: '340', label: t.p340 },
              { value: '343', label: t.p343 },
              { value: 'comp', label: t.pComp },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.v} value={`${v.toFixed(1)} ${t.mps}`} />
            <LabStat label={t.echo} value={`${Math.round(echoUs)} ${t.us}`} />
            <LabStat label={t.meas} value={`${m.toFixed(1)} ${t.cm}`} />
            <LabStat label={t.err} value={`${signed(err)} ${t.cm} (${signed(pct)} %)`} tone={absPct < 1 ? 'ok' : absPct < 3 ? 'warn' : 'bad'} />
          </div>
        </>
      }
      notes={
        <>
          <LabQuiz question={t.q} options={[t.qa, t.qb, t.qc]} correct={1} right={t.qRight} wrong={t.qWrong} />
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
