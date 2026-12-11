// Tayyor taktikalar: ustaxonada tanlanadi va robot API uchun JavaScript dasturiga aylantiriladi.
// Bu dastur ham foydalanuvchi bloklari kabi aynan o'sha sandbox ichida bajariladi.

import type { L10n } from '../catalog/types';

export type TacticId = 'charge' | 'dodge' | 'counter' | 'spin' | 'zigzag' | 'patrol' | 'rush';

export interface TacticDef {
  id: TacticId;
  name: L10n;
  text: L10n;
}

export const TACTICS: TacticDef[] = [
  {
    id: 'charge',
    name: { uz: "To'g'ri hujum", ru: 'Атака по прямой', en: 'Straight charge' },
    text: {
      uz: "Robot raqibni ko'rishi bilan to'g'ri unga qarab to'liq tezlikda hujum qiladi. Raqib topilmasa, joyida aylanib qidiradi.",
      ru: 'Как только робот видит соперника, он атакует по прямой на полной скорости. Если цель не найдена — вращается на месте и ищет.',
      en: 'As soon as the robot sees the opponent it charges straight at full speed. If nothing is found it spins on the spot to search.',
    },
  },
  {
    id: 'dodge',
    name: { uz: 'Yondan aylanib hujum', ru: 'Обход с атакой сбоку', en: 'Flank attack' },
    text: {
      uz: "Raqib yaqinlashganda robot yoy bo'ylab yon tomonga chiqadi va pichoq bilan himoyalanmagan yonidan uradi.",
      ru: 'Когда соперник приближается, робот уходит по дуге в сторону и бьёт в бок, не защищённый ножом.',
      en: 'When the opponent gets close the robot swings out on an arc and hits the side that the blade does not protect.',
    },
  },
  {
    id: 'counter',
    name: { uz: 'Kutish va qarshi hujum', ru: 'Ожидание и контратака', en: 'Wait and counter' },
    text: {
      uz: "Robot markazda turib, raqibga yuzlanib kutadi. Raqib hujum masofasiga kirganda keskin qarshi zarba beradi.",
      ru: 'Робот стоит в центре, поворачиваясь к сопернику. Когда тот входит в дистанцию атаки — резкий встречный удар.',
      en: 'The robot holds the centre, turning to face the opponent. Once it enters attack range the robot strikes back hard.',
    },
  },
  {
    id: 'spin',
    name: { uz: 'Joyida radar', ru: 'Радар на месте', en: 'Radar on the spot' },
    text: {
      uz: "Robot joyidan siljimay tez aylanadi va atrofni skanerlaydi. Faqat raqib yaqin kelganda hujumga o'tadi.",
      ru: 'Робот не сходит с места и быстро вращается, сканируя всё вокруг. Атакует только когда соперник подошёл близко.',
      en: 'The robot stays put and spins quickly, scanning all around. It attacks only when the opponent comes close.',
    },
  },
  {
    id: 'zigzag',
    name: { uz: 'Zigzag', ru: 'Зигзаг', en: 'Zigzag' },
    text: {
      uz: "Robot ilon izi bo'lib oldinga yuradi: sensorlari kengroq maydonni ko'radi va uni nishonga olish qiyinlashadi.",
      ru: 'Робот едет вперёд змейкой: датчики охватывают больше площади, а попасть по нему труднее.',
      en: 'The robot weaves forward: its sensors sweep a wider area and it is harder to hit.',
    },
  },
  {
    id: 'patrol',
    name: { uz: 'Doira bo\'ylab patrul', ru: 'Патруль по кругу', en: 'Circle patrol' },
    text: {
      uz: "Robot ring chetiga yaqin doira bo'ylab yuradi va raqibni tashqi tomondan qidiradi.",
      ru: 'Робот ездит по кругу ближе к краю ринга и ищет соперника с внешней стороны.',
      en: 'The robot circles near the edge of the ring and looks for the opponent from the outside.',
    },
  },
  {
    id: 'rush',
    name: { uz: 'Startda otilish', ru: 'Рывок на старте', en: 'Opening rush' },
    text: {
      uz: "Start berilishi bilan robot to'liq tezlikda oldinga otiladi — raqib hali burilib ulgurmasidan uradi.",
      ru: 'Сразу после старта робот на полной скорости рвётся вперёд и бьёт, пока соперник не успел развернуться.',
      en: 'Right at the start the robot dashes forward at full speed and hits before the opponent has turned.',
    },
  },
];

export interface ControlConfig {
  tactic: TacticId;
  /** Hujum masofasi, sm (10..70) */
  attackCm: number;
  /** Uslub: 0 — ehtiyotkor (sekinroq, chegarada xavfsiz), 100 — tajovuzkor (to'liq tezlik) */
  style: number;
}

export const DEFAULT_CONTROL: ControlConfig = { tactic: 'charge', attackCm: 45, style: 70 };

const BODY: Record<TacticId, string> = {
  charge: `
  if (t.seen) { attack(t); return; }
  search(45);`,
  dodge: `
  if (st === 'arc') {
    if (now < until) { drive(side > 0 ? 100 : 30, side > 0 ? 30 : 100); return; }
    go('free', 0);
  }
  if (t.seen) {
    if (t.dist < ATTACK && now - lastArc > 1.6) { lastArc = now; side = -side; go('arc', 0.26); return; }
    attack(t); return;
  }
  search(45);`,
  counter: `
  if (t.seen) {
    if (t.dist < ATTACK) { attack(t); return; }
    face(t, 0); return;
  }
  search(35);`,
  spin: `
  if (t.seen && t.dist < ATTACK) { attack(t); return; }
  if (t.seen) { face(t, 0); return; }
  search(70);`,
  zigzag: `
  if (t.seen) { attack(t); return; }
  var phase = Math.floor(now / 0.45) % 2;
  drive(phase ? 85 : 35, phase ? 35 : 85);`,
  patrol: `
  if (t.seen && t.dist < ATTACK) { attack(t); return; }
  if (t.seen) { face(t, 55); return; }
  drive(80, 52);`,
  rush: `
  if (now < 0.55 && !t.seen) { robot.motors.set(100, 100); return; }
  if (t.seen) { attack(t); return; }
  search(50);`,
};

/** Taktikani robot API uchun JavaScript dasturiga aylantiradi. */
export function tacticProgram(config: ControlConfig): string {
  const attack = Math.max(10, Math.min(70, Math.round(config.attackCm)));
  const k = 0.55 + (Math.max(0, Math.min(100, config.style)) / 100) * 0.45;
  return `// Taktika: ${config.tactic} · hujum masofasi ${attack} sm
var ATTACK = ${attack};
var K = ${k.toFixed(3)};
var st = 'free', until = 0, side = 1, lastSeen = -9, lastArc = -9, now = 0;

function go(next, duration) { st = next; until = robot.time + duration; }
function drive(l, r) { robot.motors.set(l * K, r * K); }

// Raqib qayerda: ko'rayotgan sensorlar burchagining o'rtachasi va eng yaqin masofa
function look() {
  var info = robot.info.distanceSensors, n = 0, sum = 0, best = 999;
  for (var i = 0; i < info.length; i++) {
    var d = robot.sensors.distance[i];
    if (d < info[i].maxCm - 2) { n++; sum += info[i].angleDeg; if (d < best) best = d; }
  }
  return { seen: n > 0, dir: n ? sum / n : 0, dist: best };
}

// Raqibga burilib borish. speed = 0 bo'lsa, faqat joyida yuzlanadi
function face(t, speed) {
  if (t.dir > 8) { side = 1; drive(speed + 55, speed - 55); }
  else if (t.dir < -8) { side = -1; drive(speed - 55, speed + 55); }
  else drive(speed, speed);
}

function attack(t) {
  lastSeen = now;
  if (t.dir > 10) { side = 1; robot.motors.set(100, 45); }
  else if (t.dir < -10) { side = -1; robot.motors.set(45, 100); }
  else if (t.dist < ATTACK) robot.motors.set(100, 100);
  else drive(100, 100);
}

function search(speed) {
  var s = now - lastSeen < 0.3 ? speed + 20 : speed;
  drive(s * side, -s * side);
}

// Chegara: oldingi sensor sezsa — orqaga va burilish; orqa sensor sezsa — oldinga
function edge() {
  var line = robot.sensors.line, pos = robot.info.lineSensors, front = false, rear = false, left = false;
  for (var i = 0; i < line.length; i++) {
    if (!line[i]) continue;
    if (pos[i].x >= 0) { front = true; if (pos[i].y < 0) left = true; } else rear = true;
  }
  if (st === 'back') {
    if (now < until && !rear) { robot.motors.set(-100, -100); return true; }
    go('turn', 0.14 + robot.random() * 0.08);
  }
  if (st === 'turn') {
    if (now < until) { robot.motors.set(85 * side, -85 * side); return true; }
    go('free', 0);
  }
  if (front) { side = left ? 1 : -1; go('back', 0.2); robot.motors.set(-100, -100); return true; }
  if (rear) { robot.motors.set(100, 100); return true; }
  return false;
}

function onStart() {
  st = 'free'; until = 0; lastSeen = -9; lastArc = -9;
  side = robot.random() < 0.5 ? 1 : -1;
}

function onTick(dt) {
  now = robot.time;
  if (edge()) return;
  var t = look();
  if (t.seen) lastSeen = now;${BODY[config.tactic]}
}
`;
}
