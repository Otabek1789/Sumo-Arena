// Robot build'idan fizik modelni keltirib chiqarish.
// Bu yerda FAQAT deterministik amallar (+ − × ÷, min/max) ishlatiladi:
// natija brauzerda ham, serverda ham bitma-bit bir xil bo'lishi shart.

import { CLASSES, LINE_SENSOR_SKU, MAX_BALLAST_G, MAX_MAGNETS, getPart, requirePart } from './parts';
import type {
  BatteryPart,
  BladePart,
  ChassisPart,
  ClassSpec,
  ControllerPart,
  DistanceSensorPart,
  DriverPart,
  MagnetPart,
  MotorPart,
  RobotBuild,
  WheelPart,
} from './types';

export const G = 9.81;
const WHEEL_GAP_MM = 1;
/** Motor nominalidan ruxsat etilgan eng katta kuchlanish nisbati */
export const MAX_OVERVOLT = 1.3;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export interface ResolvedParts {
  cls: ClassSpec;
  chassis: ChassisPart;
  motor: MotorPart;
  wheel: WheelPart;
  blade: BladePart | null;
  battery: BatteryPart;
  controller: ControllerPart;
  driver: DriverPart;
  magnet: MagnetPart | null;
  magnetCount: number;
  distance: { part: DistanceSensorPart; x: number; y: number; angleDeg: number }[];
}

export function resolveParts(build: RobotBuild): ResolvedParts {
  const cls = CLASSES[build.weightClass];
  const magnet = build.magnet ? requirePart(build.magnet, 'magnet') : null;
  return {
    cls,
    chassis: requirePart(build.chassis, 'chassis'),
    motor: requirePart(build.motor, 'motor'),
    wheel: requirePart(build.wheel, 'wheel'),
    blade: build.blade ? requirePart(build.blade, 'blade') : null,
    battery: requirePart(build.battery, 'battery'),
    controller: requirePart(build.controller, 'controller'),
    driver: requirePart(build.driver, 'driver'),
    magnet,
    magnetCount: magnet ? clamp(Math.floor(build.magnetCount), 0, MAX_MAGNETS) : 0,
    distance: build.distanceSensors.map((s) => ({
      part: requirePart(s.sku, 'distance'),
      x: s.x,
      y: s.y,
      angleDeg: s.angleDeg,
    })),
  };
}

export interface WheelGeom {
  /** mm, korpus koordinatalarida: x — oldinga, z — o'ngga */
  x: number;
  z: number;
  /** -1 chap, +1 o'ng */
  side: -1 | 1;
  /** Shu g'ildirakka tushadigan normal kuch, N (statik) */
  normalN: number;
}

export interface Derived {
  parts: ResolvedParts;
  massG: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  costCoins: number;
  comXMm: number;
  comHMm: number;
  wheelRadiusMm: number;
  wheels: WheelGeom[];
  /** Old tayanch (pichoq yoki old sirpang'ich) va orqa tayanch x koordinatalari, mm */
  frontSupportXMm: number;
  rearSupportXMm: number;
  wheelLoadShare: number;
  magnetForceN: number;
  magnetXMm: number;
  /** Yetaklovchi g'ildiraklardagi jami normal kuch, N */
  wheelNormalN: number;
  voltageFactor: number;
  currentFactor: number;
  /** Bitta g'ildirakdagi to'xtash kuchi, N */
  stallForcePerWheelN: number;
  /** Yuksiz tezlik, m/s */
  freeSpeedMs: number;
  mu: number;
  ballastG: number;
}

export function derive(build: RobotBuild): Derived {
  const parts = resolveParts(build);
  const { chassis, motor, wheel, blade, battery, controller, driver, magnet, magnetCount } = parts;

  const L = chassis.lengthMm;
  const W = chassis.widthMm;
  const H = chassis.heightMm;
  const c = chassis.clearanceMm;
  const r = wheel.diameterMm / 2;
  const n = build.motorCount === 4 ? 4 : 2;
  const bladeLen = blade ? blade.lengthMm : 0;

  // ── Geometriya ──────────────────────────────────────────────
  const wheelZ = W / 2 + WHEEL_GAP_MM + wheel.widthMm / 2;
  const axleRange = Math.max(0, L / 2 - r);
  const axleXs: number[] =
    n === 4 ? [axleRange, -axleRange] : [clamp(build.axleX, -1, 1) * axleRange];

  const frontSupportX = blade ? L / 2 + bladeLen * 0.7 : L / 2 - 4;
  const rearSupportX = -(L / 2 - 4);

  const lengthMm = L + bladeLen;
  const widthMm = W + 2 * (WHEEL_GAP_MM + wheel.widthMm);
  const heightMm = Math.max(c + H, wheel.diameterMm);

  // ── Massa va og'irlik markazi ───────────────────────────────
  const ballastG = clamp(build.ballastG, 0, MAX_BALLAST_G[build.weightClass]);
  const lineSensor = getPart(LINE_SENSOR_SKU);
  const lineMass = lineSensor ? lineSensor.massG : 0;

  let m = 0;
  let mx = 0;
  let mh = 0;
  const add = (mass: number, x: number, h: number) => {
    m += mass;
    mx += mass * x;
    mh += mass * h;
  };

  add(chassis.massG, 0, c + H / 2);
  for (const ax of axleXs) {
    add(2 * motor.massG, ax, r);
    add(2 * wheel.massG, ax, r);
  }
  if (blade) add(blade.massG, L / 2 + bladeLen / 3, blade.heightMm / 3);
  add(battery.massG, clamp(build.batteryX, -1, 1) * L * 0.35, c + H * 0.5);
  add(controller.massG, -L * 0.1, c + H * 0.8);
  add(driver.massG, 0, c + H * 0.6);
  for (const s of parts.distance) add(s.part.massG, clamp(s.x, -L / 2, L / 2), c + H * 0.6);
  for (const s of build.lineSensors) add(lineMass, clamp(s.x, -L / 2, L / 2 + bladeLen), c);
  const magnetX = L / 2 - L * 0.12;
  if (magnet && magnetCount > 0) add(magnet.massG * magnetCount, magnetX, c + 2);
  if (ballastG > 0) add(ballastG, clamp(build.ballastX, -1, 1) * L * 0.4, c + 3);

  const comX = m > 0 ? mx / m : 0;
  const comH = m > 0 ? mh / m : 0;

  // ── Statika: og'irlikning qancha qismi yetaklovchi g'ildiraklarda ──
  // Robot uchta tayanchda turadi: old tayanch, g'ildiraklar o'qi, orqa tayanch.
  const shareAt = (x: number): number => {
    if (n === 4) {
      const front = axleXs[0];
      if (x <= front) return 1;
      const span = frontSupportX - front;
      return span > 0.5 ? clamp((frontSupportX - x) / span, 0, 1) : 1;
    }
    const xw = axleXs[0];
    if (x >= xw) {
      const span = frontSupportX - xw;
      return span > 0.5 ? clamp((frontSupportX - x) / span, 0, 1) : 1;
    }
    const span = xw - rearSupportX;
    return span > 0.5 ? clamp((x - rearSupportX) / span, 0, 1) : 1;
  };

  const massKg = m / 1000;
  const weightN = massKg * G;
  const wheelLoadShare = shareAt(comX);
  const magnetForceN = magnet && parts.cls.magnetsAllowed ? magnet.forceN * magnetCount : 0;
  const wheelNormalN = weightN * wheelLoadShare + magnetForceN * shareAt(magnetX);

  const wheels: WheelGeom[] = [];
  if (n === 4) {
    // Ikki o'q orasida og'irlik COM holatiga qarab taqsimlanadi
    const front = axleXs[0];
    const rear = axleXs[1];
    const span = front - rear;
    const frontShare = span > 0.5 ? clamp((comX - rear) / span, 0, 1) : 0.5;
    const nf = (wheelNormalN * frontShare) / 2;
    const nr = (wheelNormalN * (1 - frontShare)) / 2;
    wheels.push({ x: front, z: -wheelZ, side: -1, normalN: nf });
    wheels.push({ x: front, z: wheelZ, side: 1, normalN: nf });
    wheels.push({ x: rear, z: -wheelZ, side: -1, normalN: nr });
    wheels.push({ x: rear, z: wheelZ, side: 1, normalN: nr });
  } else {
    wheels.push({ x: axleXs[0], z: -wheelZ, side: -1, normalN: wheelNormalN / 2 });
    wheels.push({ x: axleXs[0], z: wheelZ, side: 1, normalN: wheelNormalN / 2 });
  }

  // ── Elektr: kuchlanish va tok cheklovlari ───────────────────
  const voltageFactor = clamp(battery.voltage / motor.voltage, 0, MAX_OVERVOLT);
  const stallCurrent = motor.stallCurrentA * voltageFactor;
  const motorsPerChannel = n / 2;
  const batteryMaxA = (battery.capacityMah * battery.cRating) / 1000;
  const currentFactor = clamp(
    Math.min(driver.maxCurrentA / (stallCurrent * motorsPerChannel), batteryMaxA / (stallCurrent * n)),
    0,
    1,
  );

  const stallTorqueNm = (motor.stallTorqueMNm / 1000) * voltageFactor * currentFactor;
  const freeOmega = ((motor.rpm * 2 * Math.PI) / 60) * voltageFactor;
  const rM = r / 1000;

  let cost = chassis.price + n * (motor.price + wheel.price) + battery.price + controller.price + driver.price;
  if (blade) cost += blade.price;
  if (magnet) cost += magnet.price * magnetCount;
  for (const s of parts.distance) cost += s.part.price;
  cost += (lineSensor ? lineSensor.price : 0) * build.lineSensors.length;

  return {
    parts,
    massG: m,
    lengthMm,
    widthMm,
    heightMm,
    costCoins: cost,
    comXMm: comX,
    comHMm: comH,
    wheelRadiusMm: r,
    wheels,
    frontSupportXMm: frontSupportX,
    rearSupportXMm: rearSupportX,
    wheelLoadShare,
    magnetForceN,
    magnetXMm: magnetX,
    wheelNormalN,
    voltageFactor,
    currentFactor,
    stallForcePerWheelN: stallTorqueNm / rM,
    freeSpeedMs: freeOmega * rM,
    mu: wheel.mu,
    ballastG,
  };
}
