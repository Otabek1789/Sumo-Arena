// O'rnatilgan mashq botlari. Ular ham oddiy foydalanuvchi kabi robot API orqali,
// xuddi shu sandbox ichida ishlaydi — hech qanday yashirin ustunlik yo'q.

import type { BotKey } from '../catalog/presets';

/** Oson: bitta sensor, sekin motorlar, sodda mantiq. */
const EASY = `
var until = 0;
var next = 'search';
// Mega sinfida motorlar ancha tez — oson bot ehtiyotkorlik bilan yuradi
var k = robot.info.weightClass === 'MEGA' ? 0.35 : 1;

function onStart() {
  until = 0;
  next = 'search';
}

function onTick(dt) {
  var t = robot.time;
  var line = robot.sensors.line;
  var d = robot.sensors.distance[0];

  // Chegara: orqaga chekinish (boshlangan manyovr tugaguncha kutadi — shuning uchun sekin)
  if (t >= until && (line[0] || line[1])) {
    robot.motors.set(-80, -80);
    until = t + 0.35;
    next = 'turn';
    return;
  }
  if (t < until) return;
  if (next === 'turn') {
    robot.motors.set(60, -60);
    until = t + 0.25 + robot.random() * 0.3;
    next = 'search';
    return;
  }
  if (d < robot.info.distanceSensors[0].maxCm - 2) {
    robot.motors.set(90 * k, 90 * k);
  } else if (t % 2.4 < 1.7) {
    robot.motors.set(35 * k, -35 * k);
  } else {
    robot.motors.set(60 * k, 60 * k);
  }
}
`;

/** O'rta: ikki sensorli holat mashinasi — qidirish, nishonga olish, hujum, chegaradan qochish. */
const MEDIUM = `
var state = 'search';
var until = 0;
var dir = 1;
var since = 0;

function go(next, duration) {
  state = next;
  since = robot.time;
  until = robot.time + duration;
}

function onStart() {
  dir = robot.random() < 0.5 ? 1 : -1;
  go('search', 0);
}

function onTick(dt) {
  var t = robot.time;
  var s = robot.sensors;
  var info = robot.info.distanceSensors;
  var seeL = s.distance[0] < info[0].maxCm - 2;
  var seeR = s.distance[1] < info[1].maxCm - 2;

  if (state === 'back') {
    if (t < until) { robot.motors.set(-100, -100); return; }
    go('turn', 0.14 + robot.random() * 0.1);
  }
  if (state === 'turn') {
    if (t < until) { robot.motors.set(80 * dir, -80 * dir); return; }
    go('search', 0);
  }

  if (s.line[0] || s.line[1]) {
    // Chap sensor chiziqda bo'lsa o'ngga, o'ng sensor bo'lsa chapga buriladi
    dir = s.line[0] ? 1 : -1;
    go('back', 0.2);
    robot.motors.set(-100, -100);
    return;
  }

  if (seeL || seeR) {
    if (state !== 'attack') go('attack', 0);
    // Uzoq itarishib tura bersak — chekinib, boshqa burchakdan hujum qilamiz
    if (t - since > 2.5) { dir = -dir; go('back', 0.25); return; }
    if (seeL && seeR) robot.motors.set(100, 100);
    else if (seeL) { dir = -1; robot.motors.set(30, 100); }
    else { dir = 1; robot.motors.set(100, 30); }
  } else {
    if (state !== 'search') go('search', 0);
    // Bir oz aylanib qidiradi, topmasa oldinga siljiydi
    if ((t - since) % 1.6 < 1.1) robot.motors.set(40 * dir, -40 * dir);
    else robot.motors.set(70, 70);
  }
  robot.state = state;
}
`;

/** Qiyin: uchta ToF sensor, to'rtta chiziq sensori, yon tomondan aylanib o'tish va orqa chegarani nazorat qilish. */
const HARD = `
var state = 'open';
var until = 0;
var since = 0;
var dir = 1;
var lastSeen = -10;

function go(next, duration) {
  state = next;
  since = robot.time;
  until = robot.time + duration;
}

function onStart() {
  dir = robot.random() < 0.5 ? 1 : -1;
  lastSeen = -10;
  go('open', 0.25);
}

function onTick(dt) {
  var t = robot.time;
  var s = robot.sensors;
  var info = robot.info.distanceSensors;
  var seeF = s.distance[0] < info[0].maxCm - 2;
  var seeL = s.distance[1] < info[1].maxCm - 2;
  var seeR = s.distance[2] < info[2].maxCm - 2;
  var frontLine = s.line[0] || s.line[1];
  var rearLine = s.line[2] || s.line[3];

  // Old chegara: orqaga, keyin burilish
  if (frontLine && state !== 'back') {
    dir = s.line[0] ? 1 : -1;
    go('back', 0.15);
  }
  if (state === 'back') {
    if (t < until && !rearLine) { robot.motors.set(-100, -100); return; }
    go('turn', 0.12);
  }
  if (state === 'turn') {
    if (t < until) { robot.motors.set(90 * dir, -90 * dir); return; }
    go('search', 0);
  }
  // Uzoq itarishdan keyingi chekinish: yoy bo'ylab orqaga
  if (state === 'slip') {
    if (t < until && !rearLine) { robot.motors.set(dir > 0 ? -100 : -30, dir > 0 ? -30 : -100); return; }
    go('search', 0);
  }

  // Orqa chegara: bizni itarishyapti — yon tomonga sirg'alib chiqamiz
  if (rearLine) {
    if (seeF) robot.motors.set(100, 100);
    else robot.motors.set(dir > 0 ? 100 : 30, dir > 0 ? 30 : 100);
    return;
  }

  // Ochilish: to'g'ri bormasdan, yoy bo'ylab yon tomonga chiqish
  if (state === 'open') {
    if (t < until && !seeF) { robot.motors.set(dir > 0 ? 100 : 40, dir > 0 ? 40 : 100); return; }
    go('search', 0);
  }

  if (seeF) {
    lastSeen = t;
    if (state !== 'attack') go('attack', 0);
    if (t - since > 2) { dir = -dir; go('slip', 0.28); return; }
    if (seeL && !seeR) robot.motors.set(75, 100);
    else if (seeR && !seeL) robot.motors.set(100, 75);
    else robot.motors.set(100, 100);
  } else if (seeL) {
    lastSeen = t;
    dir = -1;
    robot.motors.set(-50, 90);
  } else if (seeR) {
    lastSeen = t;
    dir = 1;
    robot.motors.set(90, -50);
  } else {
    if (state !== 'search') go('search', 0);
    // Hozirgina ko'rgan bo'lsak tezroq, aks holda sensor ulgurishi uchun sekinroq aylanamiz
    var sp = t - lastSeen < 0.3 ? 70 : 45;
    if ((t - since) % 2 < 1.5) robot.motors.set(sp * dir, -sp * dir);
    else robot.motors.set(80, 80);
  }
  robot.state = state;
}
`;

export const BOT_CODE: Record<BotKey, string> = { easy: EASY, medium: MEDIUM, hard: HARD };
