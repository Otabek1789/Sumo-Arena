'use client';

import { useState } from 'react';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabSlider, LabStat, useLabText, type LabText } from '../kit';

type Kind = 'spinner' | 'flipper' | 'wedge' | 'hammer';
type Vals = [number, number, number];
interface Out { energy: number; impulse: number; recoil: number | null; extra: number; done: boolean }

const OWN_KG = 1.5; // o'z robotimiz massasi (taxminan "beetleweight" sinfi)
const G = 9.81;
const FONT = 'ui-sans-serif, system-ui, sans-serif';
const fmt = (x: number) => (x >= 100 ? String(Math.round(x)) : x >= 10 ? x.toFixed(1) : x.toFixed(2));

// Har bir qurol uchun uchta slayder: [min, max, qadam, boshlang'ich]
const RANGES: Record<Kind, [number, number, number, number][]> = {
  spinner: [[50, 500, 10, 200], [30, 120, 5, 70], [1000, 12000, 250, 7000]],
  hammer: [[50, 500, 10, 250], [80, 250, 10, 180], [100, 1500, 50, 500]],
  flipper: [[50, 1000, 10, 150], [10, 80, 2, 40], [0.5, 3, 0.1, 1.5]],
  wedge: [[0.5, 3, 0.1, 1.5], [0.5, 6, 0.1, 3], [10, 45, 1, 30]],
};
const FORMULA: Record<Kind, string> = {
  spinner: 'E = ½·I·ω²   I = ½·m·r²   J ≤ I·ω / r',
  hammer: 'E = ½·I·ω²   I = m·L²   J = m·ω·L',
  flipper: 'E = F·s   h = E / (m·g)',
  wedge: 'E = ½·M·v²   k = 1 / tan α',
};

function compute(kind: Kind, [a, b, c]: Vals): Out {
  if (kind === 'spinner' || kind === 'hammer') {
    const m = a / 1000;
    const r = b / 1000;
    const w = (c * 2 * Math.PI) / 60;
    const inertia = kind === 'spinner' ? 0.5 * m * r * r : m * r * r;
    const energy = 0.5 * inertia * w * w;
    const impulse = (inertia * w) / r;
    const extra = kind === 'spinner' ? 30000 / c : w * r; // tishlash (mm): 1 m/s yaqinlashish, 2 tish | uchi tezligi (m/s)
    return { energy, impulse, recoil: impulse / OWN_KG, extra, done: kind === 'spinner' ? energy >= 150 && extra >= 5 : energy >= 30 && a <= 150 };
  }
  if (kind === 'flipper') {
    const energy = (a * b) / 1000;
    const height = (energy / (c * G)) * 100;
    return { energy, impulse: Math.sqrt(2 * energy * c), recoil: null, extra: height, done: height >= 50 && b <= 20 && c >= 1.5 };
  }
  const energy = 0.5 * a * b * b;
  const k = 1 / Math.tan((c * Math.PI) / 180);
  return { energy, impulse: (a * b) / 2, recoil: b / 2, extra: k, done: k >= 3 && energy >= 15 };
}

const T = {
  uz: {
    canvas: "Tanlangan qurolning ishlash sxemasi: zarba animatsiyasi, o'lchamlar va pastda logarifmik energiya shkalasi",
    kind: 'Qurol turi', spinner: 'Spinner', flipper: 'Flipper', wedge: 'Pona', hammer: 'Bolg\'a',
    spinner1: 'Disk massasi', spinner2: 'Disk radiusi', spinner3: 'Aylanish tezligi',
    hammer1: 'Bolg\'a boshi massasi', hammer2: 'Dasta uzunligi', hammer3: 'Zarba tezligi',
    flipper1: 'Itarish kuchi', flipper2: 'Yurish yo\'li', flipper3: 'Raqib massasi',
    wedge1: 'Robot massasi', wedge2: 'Tezlik', wedge3: 'Pona burchagi',
    g: 'g', mm: 'mm', rpm: 'ayl/min', N: 'N', kg: 'kg', ms: 'm/s', deg: '°', cm: 'sm', J: 'J', Ns: 'N·s',
    energy: 'Zarba energiyasi', impulse: 'Impuls', recoil: "O'ziga qaytish (tezlik)", floor: 'polga uzatiladi',
    xspinner: 'Tishlash chuqurligi', xhammer: 'Bosh tezligi', xflipper: 'Uloqtirish balandligi', xwedge: 'Ko\'tarish ustunligi',
    dspinner: "Og'ir disk energiyani aylanishda to'playdi va bir zarbada beradi. Tezlik oshsa energiya kvadrat bo'yicha o'sadi, lekin tish raqibga chuqur kira olmay sirpanadi; xuddi shunday impuls o'z robotingizga ham qaytadi.",
    dhammer: "Dasta uchidagi massa yuqoridan uradi. Energiya spinnerdan ancha kam, lekin yupqa ustki zirhga aniq tushadi. Reaksiya momenti o'z robotingizning oldini ko'taradi.",
    dflipper: "Pnevmatika yoki prujina qisqa yo'lda katta kuch beradi va raqibni havoga otadi. Reaksiya polga tushadi, shuning uchun o'ziga zarar deyarli yo'q — ammo har otish uchun zaryad kerak.",
    dwedge: "Harakatlanuvchi qism yo'q: qurol — robotning o'z tezligi va massasi. Burchak qancha yotiq bo'lsa, raqib tagiga kirish shuncha oson va u g'ildirak tutishini yo'qotadi.",
    task: 'Topshiriq', tspinner: 'energiya ≥ 150 J va tishlash ≥ 5 mm', thammer: "bosh massasi ≤ 150 g bo'lganda energiya ≥ 30 J", tflipper: "yurish yo'li ≤ 20 mm bilan 1,5 kg (yoki og'irroq) raqibni ≥ 50 sm ga otish", twedge: 'ustunlik ≥ 3 va energiya ≥ 15 J',
    done: 'Bajarildi', notYet: 'Hali emas', bite: 'tishlash', you: 'siz', rival: 'raqib',
    sportTitle: 'Bu sumo emas — boshqa sport',
    sport: "Jangovar robotlar (combat robotics) — alohida sport turi: maqsad raqibni ishdan chiqarish, arena esa zirhli quti. Robot-sumoda qurol, raqibni shikastlaydigan har qanday mexanizm, olov va suyuqliklar taqiqlangan — u yerda faqat itarib chiqarish hisobga olinadi. Bu sahifa energiya va impuls fizikasini tushunish uchun.",
    safeTitle: 'Xavfsizlik',
    safe: "Haqiqiy jangovar robot xavfli: 100 J energiyali disk metallni egib, parchalarni katta tezlikda otadi. Bunday robot faqat sertifikatlangan yopiq arenada, kattalar nazoratida va musobaqa qoidalariga rioya qilib ishga tushiriladi. Uyda, sinfda yoki ochiq joyda qurolni hech qachon aylantirmang.",
    noteTitle: "Nimaga e'tibor berish kerak",
    note: "Energiya shkalasi logarifmik: har bo'lim — 10 barobar. Spinner tezligini ikki marta oshirsangiz, energiya to'rt marta o'sadi, tishlash esa ikki marta kamayadi — eng yaxshi qurol eng tez aylanadigani emas. Impuls saqlanadi: raqibga berilgan zarba o'z robotingizga ham teng kuch bilan qaytadi, shuning uchun kuchli qurol og'ir va mustahkam korpus talab qiladi. Muhandislik — bu murosa.",
  },
  ru: {
    canvas: 'Схема работы выбранного оружия: анимация удара, размеры и логарифмическая шкала энергии внизу',
    kind: 'Тип оружия', spinner: 'Спиннер', flipper: 'Флиппер', wedge: 'Клин', hammer: 'Молот',
    spinner1: 'Масса диска', spinner2: 'Радиус диска', spinner3: 'Скорость вращения',
    hammer1: 'Масса головки', hammer2: 'Длина рукояти', hammer3: 'Скорость удара',
    flipper1: 'Сила толчка', flipper2: 'Ход', flipper3: 'Масса соперника',
    wedge1: 'Масса робота', wedge2: 'Скорость', wedge3: 'Угол клина',
    g: 'г', mm: 'мм', rpm: 'об/мин', N: 'Н', kg: 'кг', ms: 'м/с', deg: '°', cm: 'см', J: 'Дж', Ns: 'Н·с',
    energy: 'Энергия удара', impulse: 'Импульс', recoil: 'Отдача (скорость)', floor: 'уходит в пол',
    xspinner: 'Глубина зацепа', xhammer: 'Скорость головки', xflipper: 'Высота броска', xwedge: 'Выигрыш при подъёме',
    dspinner: 'Тяжёлый диск копит энергию во вращении и отдаёт её одним ударом. С ростом скорости энергия растёт квадратично, но зуб не успевает войти в соперника и проскальзывает; такой же импульс возвращается в ваш собственный робот.',
    dhammer: 'Масса на конце рукояти бьёт сверху. Энергии намного меньше, чем у спиннера, зато удар точно приходится в тонкую верхнюю броню. Реактивный момент поднимает нос вашего робота.',
    dflipper: 'Пневматика или пружина дают большую силу на коротком ходе и подбрасывают соперника. Реакция уходит в пол, поэтому себе вреда почти нет — но на каждый бросок нужен заряд.',
    dwedge: 'Движущихся частей нет: оружие — собственные скорость и масса робота. Чем положе угол, тем легче зайти под соперника и лишить его сцепления.',
    task: 'Задание', tspinner: 'энергия ≥ 150 Дж и зацеп ≥ 5 мм', thammer: 'энергия ≥ 30 Дж при головке ≤ 150 г', tflipper: 'бросить соперника 1,5 кг (или тяжелее) на ≥ 50 см при ходе ≤ 20 мм', twedge: 'выигрыш ≥ 3 и энергия ≥ 15 Дж',
    done: 'Выполнено', notYet: 'Пока нет', bite: 'зацеп', you: 'вы', rival: 'соперник',
    sportTitle: 'Это не сумо — другой вид спорта',
    sport: 'Бои роботов (combat robotics) — отдельный спорт: цель — вывести соперника из строя, а арена — бронированный бокс. В робо-сумо оружие, любые механизмы, повреждающие соперника, огонь и жидкости запрещены — там засчитывается только выталкивание. Эта страница нужна, чтобы понять физику энергии и импульса.',
    safeTitle: 'Безопасность',
    safe: 'Настоящий боевой робот опасен: диск с энергией 100 Дж гнёт металл и с большой скоростью разбрасывает осколки. Такого робота запускают только в сертифицированной закрытой арене, под присмотром взрослых и по правилам соревнований. Никогда не раскручивайте оружие дома, в классе или на улице.',
    noteTitle: 'На что обратить внимание',
    note: 'Шкала энергии логарифмическая: каждое деление — в 10 раз больше. Удвоив обороты спиннера, вы получите вчетверо больше энергии, но вдвое меньший зацеп — лучшее оружие не то, что крутится быстрее всех. Импульс сохраняется: удар по сопернику с той же силой возвращается в ваш робот, поэтому мощному оружию нужен тяжёлый и прочный корпус. Инженерия — это компромисс.',
  },
  en: {
    canvas: 'Schematic of the selected weapon: hit animation, dimensions and a logarithmic energy scale at the bottom',
    kind: 'Weapon type', spinner: 'Spinner', flipper: 'Flipper', wedge: 'Wedge', hammer: 'Hammer',
    spinner1: 'Disc mass', spinner2: 'Disc radius', spinner3: 'Spin speed',
    hammer1: 'Head mass', hammer2: 'Arm length', hammer3: 'Swing speed',
    flipper1: 'Push force', flipper2: 'Stroke', flipper3: 'Opponent mass',
    wedge1: 'Robot mass', wedge2: 'Speed', wedge3: 'Wedge angle',
    g: 'g', mm: 'mm', rpm: 'rpm', N: 'N', kg: 'kg', ms: 'm/s', deg: '°', cm: 'cm', J: 'J', Ns: 'N·s',
    energy: 'Hit energy', impulse: 'Impulse', recoil: 'Self-recoil (speed)', floor: 'goes into the floor',
    xspinner: 'Bite depth', xhammer: 'Head speed', xflipper: 'Throw height', xwedge: 'Lifting advantage',
    dspinner: 'A heavy disc stores energy in rotation and delivers it in one hit. Energy grows with the square of speed, but the tooth no longer has time to dig in and skates off; an equal impulse comes back into your own robot.',
    dhammer: 'A mass on the end of an arm strikes from above. Far less energy than a spinner, but it lands precisely on thin top armour. The reaction torque lifts the nose of your own robot.',
    dflipper: 'Pneumatics or a spring give a large force over a short stroke and throw the opponent into the air. The reaction goes into the floor, so there is almost no self-damage — but every shot costs stored charge.',
    dwedge: 'No moving parts: the weapon is the robot\'s own speed and mass. The shallower the angle, the easier it gets under the opponent and takes away its traction.',
    task: 'Challenge', tspinner: 'energy ≥ 150 J and bite ≥ 5 mm', thammer: 'energy ≥ 30 J with a head of ≤ 150 g', tflipper: 'throw a 1.5 kg (or heavier) opponent ≥ 50 cm with a stroke of ≤ 20 mm', twedge: 'advantage ≥ 3 and energy ≥ 15 J',
    done: 'Done', notYet: 'Not yet', bite: 'bite', you: 'you', rival: 'opponent',
    sportTitle: 'This is not sumo — it is a different sport',
    sport: 'Combat robotics is a separate sport: the goal is to disable the opponent, and the arena is an armoured box. Robot sumo forbids weapons, any mechanism that damages the opponent, fire and liquids — only pushing out counts there. This page exists to understand the physics of energy and impulse.',
    safeTitle: 'Safety',
    safe: 'A real combat robot is dangerous: a disc carrying 100 J bends metal and throws fragments at high speed. Such robots are run only inside a certified enclosed arena, with adult supervision and under competition rules. Never spin up a weapon at home, in a classroom or outdoors.',
    noteTitle: 'What to notice',
    note: 'The energy scale is logarithmic: each division is 10 times more. Doubling spinner rpm gives four times the energy but half the bite — the best weapon is not the fastest one. Momentum is conserved: the hit you give comes back into your own robot with equal force, so a powerful weapon needs a heavy, strong chassis. Engineering is compromise.',
  },
} satisfies LabText<Record<string, string>>;

const UNITS: Record<Kind, ['g' | 'N' | 'kg', 'mm' | 'ms', 'rpm' | 'kg' | 'deg']> = { spinner: ['g', 'mm', 'rpm'], hammer: ['g', 'mm', 'rpm'], flipper: ['N', 'mm', 'kg'], wedge: ['kg', 'ms', 'deg'] };
const EXTRA_UNIT: Record<Kind, 'mm' | 'ms' | 'cm' | ''> = { spinner: 'mm', hammer: 'ms', flipper: 'cm', wedge: '' };
const KINDS: Kind[] = ['spinner', 'flipper', 'wedge', 'hammer'];

export default function Weapons() {
  const t = useLabText(T);
  const [kind, setKind] = useState<Kind>('spinner');
  const [all, setAll] = useState<Record<Kind, Vals>>(() => ({ spinner: [200, 70, 7000], hammer: [250, 180, 500], flipper: [150, 40, 1.5], wedge: [1.5, 3, 30] }));
  const v = all[kind];
  const o = compute(kind, v);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, now: number) => {
    const u = w / 90; // 1 sm = u piksel
    const p = (now % 3) / 3;
    const hit = p >= 0.5;
    const q = hit ? (p - 0.5) * 2 : 0;
    const bump = hit ? q * 6 * Math.exp(1 - q * 6) : 0;
    const gy = h * 0.62;
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.font = `600 ${w < 420 ? 10 : 12}px ${FONT}`;
    ctx.textAlign = 'center';
    const box = (x: number, y: number, bw: number, bh: number, col: string, rot = 0, px = 0, py = 0) => {
      ctx.save();
      ctx.translate(x + px, y + py);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-px, -py, bw, bh, u);
      ctx.fill();
      ctx.restore();
    };
    const flash = (x: number, y: number) => {
      if (!hit || q > 0.25) return;
      ctx.fillStyle = LAB.warn;
      ctx.globalAlpha = 1 - q * 4;
      ctx.beginPath();
      ctx.arc(x, y, (2 + q * 22) * u * Math.min(1.5, 0.5 + Math.log10(1 + o.energy) / 3), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    if (kind !== 'spinner') {
      ctx.strokeStyle = LAB.line;
      ctx.beginPath();
      ctx.moveTo(8, gy);
      ctx.lineTo(w - 8, gy);
      ctx.stroke();
    }
    if (kind === 'spinner') {
      const cy = h * 0.4;
      const rr = (v[1] / 10) * u;
      const back = -Math.min(6, o.recoil ?? 0) * u * bump;
      const dcx = 30 * u + rr * 0.6 + back;
      const depth = Math.min(rr * 0.8, (o.extra / 10) * u);
      const touch = 30 * u + rr * 1.6 - depth;
      const thrown = Math.min(22 * u, Math.sqrt(o.energy) * 1.4 * u);
      const xo = hit ? touch + Math.min(1, q * 1.8) * thrown : 70 * u + (touch - 70 * u) * (p / 0.5);
      box(12 * u + back, cy - 9 * u, 18 * u, 18 * u, LAB.info);
      box(xo, cy - 8 * u, 16 * u, 16 * u, LAB.dim, hit ? Math.min(1, q * 1.8) * Math.min(1, o.energy / 120) : 0, 8 * u, 8 * u);
      ctx.beginPath();
      ctx.arc(dcx, cy, rr, 0, Math.PI * 2);
      ctx.fillStyle = LAB.line;
      ctx.fill();
      ctx.strokeStyle = LAB.primary;
      ctx.lineWidth = 2;
      ctx.stroke();
      const th = now * (5 + v[2] / 700);
      for (const s of [0, Math.PI]) box(dcx + Math.cos(th + s) * rr - u, cy + Math.sin(th + s) * rr - u, 2 * u, 2 * u, LAB.primary);
      flash(touch, cy);
      ctx.fillStyle = LAB.muted;
      ctx.fillText(`ω = ${v[2]} ${t.rpm}`, dcx, cy - rr - 2 * u - 4);
      ctx.fillStyle = LAB.warn;
      ctx.fillText(`${t.bite} ${fmt(o.extra)} ${t.mm}`, touch + 4 * u, cy + 13 * u);
      ctx.fillStyle = LAB.info;
      ctx.fillText(t.you, 21 * u, cy + 13 * u);
    } else if (kind === 'hammer') {
      const la = (v[1] / 10) * u;
      const ang = !hit ? -2.5 + 2.5 * Math.pow(Math.max(0, (p - 0.38) / 0.12), 2) * (p > 0.38 ? 1 : 0) : -2.5 * Math.max(0, q - 0.4) / 0.6;
      const lift = -Math.min(0.22, (o.recoil ?? 0) * 0.06) * bump;
      box(14 * u, gy - 7 * u, 20 * u, 7 * u, LAB.info, lift, 0, 7 * u);
      box(36 * u, gy - 7 * u + (hit ? Math.min(u, o.energy / 30) * bump : 0), 22 * u, 7 * u, LAB.dim);
      const px = 30 * u;
      const py = gy - 7 * u - 1;
      ctx.strokeStyle = LAB.muted;
      ctx.lineWidth = Math.max(2, u * 0.8);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * la, py + Math.sin(ang) * la);
      ctx.stroke();
      ctx.fillStyle = LAB.primary;
      ctx.beginPath();
      ctx.arc(px + Math.cos(ang) * la, py + Math.sin(ang) * la - u, (1 + v[0] / 250) * u, 0, Math.PI * 2);
      ctx.fill();
      flash(px + la, py);
      ctx.fillStyle = LAB.muted;
      ctx.fillText(`L = ${v[1]} ${t.mm}`, px, gy + 16);
    } else if (kind === 'flipper') {
      const up = hit ? Math.min(1, q * 8) * (1 - Math.max(0, q - 0.5) * 2) : 0;
      const peak = (gy - 40) * (1 - Math.exp(-o.extra / 90));
      const yo = hit ? peak * 4 * q * (1 - q) : 0;
      box(12 * u, gy - 7 * u, 20 * u, 7 * u, LAB.info);
      ctx.strokeStyle = LAB.primary;
      ctx.lineWidth = Math.max(3, u);
      ctx.beginPath();
      ctx.moveTo(30 * u, gy - 1.5 * u);
      ctx.lineTo(30 * u + Math.cos(-up) * 16 * u, gy - 1.5 * u + Math.sin(-up) * 16 * u);
      ctx.stroke();
      box(36 * u + q * 12 * u, gy - 9 * u - yo, 16 * u, 7 * u, LAB.dim, hit ? q * Math.PI * 2 * Math.min(1, o.extra / 60) : 0, 8 * u, 3.5 * u);
      flash(40 * u, gy - 2 * u);
      ctx.fillStyle = LAB.warn;
      ctx.fillText(`h = ${fmt(o.extra)} ${t.cm}`, 62 * u, gy - peak - 4 * u);
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = LAB.warn;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(36 * u, gy - 9 * u - peak);
      ctx.lineTo(74 * u, gy - 9 * u - peak);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const al = (v[2] * Math.PI) / 180;
      const rise = Math.min(13 * u, 14 * u * Math.tan(al));
      const bx = hit ? 24 * u + q * 9 * u : 4 * u + 20 * u * (p / 0.5);
      ctx.fillStyle = LAB.info;
      ctx.beginPath();
      ctx.moveTo(bx, gy);
      ctx.lineTo(bx, gy - rise);
      ctx.lineTo(bx + 6 * u, gy - rise);
      ctx.lineTo(bx + 20 * u, gy);
      ctx.closePath();
      ctx.fill();
      const climb = q * 9 * u * 0.7;
      box(44 * u + q * 9 * u * 0.3, gy - 8 * u, 18 * u, 8 * u, LAB.dim, Math.atan2(climb * Math.tan(al), 18 * u), 18 * u, 8 * u);
      flash(44 * u, gy - u);
      ctx.fillStyle = LAB.warn;
      ctx.fillText(`α = ${v[2]}°  ·  k = ${fmt(o.extra)}`, bx + 10 * u, gy + 16);
      ctx.fillStyle = LAB.muted;
      ctx.fillText(`v = ${v[1]} ${t.ms}`, bx + 8 * u, gy - rise - 8);
    }
    // logarifmik energiya shkalasi: 1 J … 10 000 J
    const x0 = 14;
    const x1 = w - 14;
    const by = h - 26;
    const grad = ctx.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, LAB.ok);
    grad.addColorStop(0.5, LAB.warn);
    grad.addColorStop(1, LAB.primary);
    ctx.fillStyle = grad;
    ctx.fillRect(x0, by, x1 - x0, 5);
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = LAB.dim;
    for (let i = 0; i <= 4; i++) {
      const x = x0 + ((x1 - x0) * i) / 4;
      ctx.fillRect(x - 0.5, by - 3, 1, 11);
      ctx.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
      ctx.fillText(`${10 ** i} ${t.J}`, x, by + 20);
    }
    const mx = x0 + (x1 - x0) * Math.max(0, Math.min(1, Math.log10(Math.max(1, o.energy)) / 4));
    ctx.fillStyle = LAB.ink;
    ctx.beginPath();
    ctx.moveTo(mx, by - 2);
    ctx.lineTo(mx - 5, by - 11);
    ctx.lineTo(mx + 5, by - 11);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = mx < 50 ? 'left' : mx > w - 50 ? 'right' : 'center';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(`${fmt(o.energy)} ${t.J}`, mx, by - 15);
  };

  const xu = EXTRA_UNIT[kind];
  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={16 / 10} label={t.canvas} />}
      controls={
        <>
          <LabSeg label={t.kind} options={KINDS.map((k) => ({ value: k, label: t[k] }))} value={kind} onChange={setKind} />
          <p className="text-sm leading-relaxed text-ink/90">{t[`d${kind}`]}</p>
          {RANGES[kind].map(([min, max, step], i) => (
            <LabSlider key={`${kind}${i}`} label={t[`${kind}${(i + 1) as 1 | 2 | 3}`]} value={v[i]} min={min} max={max} step={step} unit={t[UNITS[kind][i]]} onChange={(n) => setAll({ ...all, [kind]: v.map((old, j) => (j === i ? n : old)) as Vals })} />
          ))}
          <p className="overflow-x-auto whitespace-pre rounded-lg bg-surface-2 px-3 py-2 font-mono text-xs text-muted">{FORMULA[kind]}</p>
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.energy} value={`${fmt(o.energy)} ${t.J}`} tone={o.energy >= 100 ? 'bad' : o.energy >= 10 ? 'warn' : 'ok'} />
            <LabStat label={t.impulse} value={`${fmt(o.impulse)} ${t.Ns}`} />
            <LabStat label={t.recoil} value={o.recoil === null ? <span className="text-sm">{t.floor}</span> : `${fmt(o.recoil)} ${t.ms}`} tone={o.recoil !== null && o.recoil > 3 ? 'warn' : undefined} />
            <LabStat label={t[`x${kind}`]} value={`${kind === 'wedge' ? '×' : ''}${fmt(o.extra)}${xu ? ` ${t[xu]}` : ''}`} />
          </div>
          <p className="text-sm text-ink/90">
            <span className="font-semibold">{t.task}:</span> {t[`t${kind}`]} — <span className={o.done ? 'font-bold text-ok' : 'font-bold text-warn'}>{o.done ? t.done : t.notYet}</span>
          </p>
        </>
      }
      notes={
        <>
          <LabNote title={t.sportTitle}>{t.sport}</LabNote>
          <LabNote title={t.safeTitle}>{t.safe}</LabNote>
          <LabNote title={t.noteTitle}>{t.note}</LabNote>
        </>
      }
    />
  );
}
