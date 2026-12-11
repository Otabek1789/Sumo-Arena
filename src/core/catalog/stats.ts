import { MAX_OVERVOLT, clamp, derive, type Derived } from './derive';
import { CLASSES, MAX_BALLAST_G, MAX_MAGNETS, getPart } from './parts';
import type { BuildIssue, RobotBuild, RobotStats, WeightClass } from './types';

/** Radar-diagramma uchun sinf bo'yicha "eng yaxshi" qiymatlar (100 ball) */
const RADAR_REF: Record<WeightClass, { speed: number; accel: number; push: number; traction: number }> = {
  MINI: { speed: 2.2, accel: 14, push: 7, traction: 7.5 },
  MEGA: { speed: 5.5, accel: 90, push: 320, traction: 380 },
  MICRO: { speed: 1.5, accel: 12, push: 1.4, traction: 1.5 },
  NANO: { speed: 1, accel: 10, push: 0.35, traction: 0.4 },
};

function pct(v: number, ref: number): number {
  return Math.round(clamp((v / ref) * 100, 0, 100));
}

export function statsFromDerived(build: RobotBuild, d: Derived): RobotStats {
  const massKg = d.massG / 1000;
  const motorForceN = d.stallForcePerWheelN * d.wheels.length;
  const tractionN = d.mu * d.wheelNormalN;
  const pushForceN = Math.min(motorForceN, tractionN);
  const accelerationMs2 = massKg > 0 ? pushForceN / massKg : 0;
  const ref = RADAR_REF[build.weightClass];

  // Barqarorlik: og'irlik markazi qanchalik past va tayanch bazasi qanchalik keng
  const base = Math.min(d.lengthMm, d.widthMm);
  const stabilityRaw = base > 0 ? 1 - d.comHMm / (0.45 * base) : 0;
  const stability = Math.round(clamp(stabilityRaw * (d.parts.blade ? 1 : 0.8) * 100, 0, 100));

  const dohyo = CLASSES[build.weightClass].dohyoDiameterMm;
  let sensing = 0;
  for (const s of d.parts.distance) sensing += 12 + 12 * clamp(s.part.maxMm / dohyo, 0, 1);
  sensing += 7 * build.lineSensors.length;

  return {
    massG: Math.round(d.massG * 10) / 10,
    lengthMm: Math.round(d.lengthMm * 10) / 10,
    widthMm: Math.round(d.widthMm * 10) / 10,
    heightMm: Math.round(d.heightMm * 10) / 10,
    costCoins: d.costCoins,
    comXMm: Math.round(d.comXMm * 10) / 10,
    comHMm: Math.round(d.comHMm * 10) / 10,
    wheelLoadShare: Math.round(d.wheelLoadShare * 100) / 100,
    maxSpeedMs: Math.round(d.freeSpeedMs * 100) / 100,
    accelerationMs2: Math.round(accelerationMs2 * 10) / 10,
    motorForceN: Math.round(motorForceN * 10) / 10,
    tractionN: Math.round(tractionN * 10) / 10,
    pushForceN: Math.round(pushForceN * 10) / 10,
    currentFactor: Math.round(d.currentFactor * 100) / 100,
    voltageFactor: Math.round(d.voltageFactor * 100) / 100,
    radar: {
      speed: pct(d.freeSpeedMs, ref.speed),
      acceleration: pct(accelerationMs2, ref.accel),
      push: pct(pushForceN, ref.push),
      traction: pct(tractionN, ref.traction),
      stability,
      sensing: Math.round(clamp(sensing, 0, 100)),
    },
  };
}

export function computeStats(build: RobotBuild): RobotStats {
  return statsFromDerived(build, derive(build));
}

/** Build'ni tanlangan sinf qoidalari va muhandislik cheklovlari bo'yicha tekshiradi. */
export function validateBuild(build: RobotBuild): { issues: BuildIssue[]; valid: boolean; stats: RobotStats | null } {
  const issues: BuildIssue[] = [];
  const cls = CLASSES[build.weightClass];
  const err = (code: string, params?: BuildIssue['params']) => issues.push({ level: 'error', code, params });
  const warn = (code: string, params?: BuildIssue['params']) => issues.push({ level: 'warning', code, params });

  if (!cls.buildable) err('classNotAvailable');

  // Detallar mavjudligi va sinfga mosligi
  const required: [string, string][] = [
    [build.chassis, 'chassis'],
    [build.motor, 'motor'],
    [build.wheel, 'wheel'],
    [build.battery, 'battery'],
    [build.controller, 'controller'],
    [build.driver, 'driver'],
  ];
  if (build.blade) required.push([build.blade, 'blade']);
  if (build.magnet) required.push([build.magnet, 'magnet']);
  for (const s of build.distanceSensors) required.push([s.sku, 'distance']);

  let partsOk = true;
  for (const [sku, category] of required) {
    const p = getPart(sku);
    if (!p || p.category !== category) {
      err('unknownPart', { sku });
      partsOk = false;
    } else if (!p.classes.includes(build.weightClass)) {
      err('partWrongClass', { sku });
      partsOk = false;
    }
  }
  if (!partsOk) return { issues, valid: false, stats: null };

  const d = derive(build);
  const stats = statsFromDerived(build, d);
  const { chassis, motor, battery, controller, driver } = d.parts;

  // Sinf cheklovlari
  if (d.massG > cls.maxMassG) err('overMass', { mass: stats.massG, max: cls.maxMassG });
  if (d.lengthMm > cls.maxLengthMm) err('overLength', { value: stats.lengthMm, max: cls.maxLengthMm });
  if (d.widthMm > cls.maxWidthMm) err('overWidth', { value: stats.widthMm, max: cls.maxWidthMm });
  if (cls.maxHeightMm !== null && d.heightMm > cls.maxHeightMm) {
    err('overHeight', { value: stats.heightMm, max: cls.maxHeightMm });
  }
  if (build.magnet && build.magnetCount > 0 && !cls.magnetsAllowed) err('magnetsForbidden');
  if (build.magnetCount > MAX_MAGNETS) err('tooManyMagnets', { max: MAX_MAGNETS });
  if (build.ballastG < 0 || build.ballastG > MAX_BALLAST_G[build.weightClass]) {
    err('ballastRange', { max: MAX_BALLAST_G[build.weightClass] });
  }
  if (build.motorCount === 4 && build.weightClass !== 'MEGA') err('fourMotorsMegaOnly');

  // Elektr
  if (battery.voltage > motor.voltage * MAX_OVERVOLT) {
    err('overVoltageMotor', { battery: battery.voltage, motor: motor.voltage });
  }
  if (battery.voltage > driver.maxVoltage) {
    err('overVoltageDriver', { battery: battery.voltage, max: driver.maxVoltage });
  }
  if (battery.voltage < motor.voltage * 0.75) {
    warn('underVoltage', { battery: battery.voltage, motor: motor.voltage });
  }
  if (d.currentFactor < 0.98) {
    warn('currentLimited', { percent: Math.round(d.currentFactor * 100) });
  }

  // Sensorlar
  if (build.distanceSensors.length > controller.maxDistanceSensors) {
    err('tooManyDistance', { max: controller.maxDistanceSensors });
  }
  if (build.lineSensors.length > controller.maxLineSensors) {
    err('tooManyLine', { max: controller.maxLineSensors });
  }
  const halfL = chassis.lengthMm / 2;
  const halfW = chassis.widthMm / 2;
  const bladeLen = d.parts.blade ? d.parts.blade.lengthMm : 0;
  for (const s of build.distanceSensors) {
    if (Math.abs(s.x) > halfL || Math.abs(s.y) > halfW) {
      err('sensorOutside');
      break;
    }
  }
  for (const s of build.lineSensors) {
    if (s.x < -halfL || s.x > halfL + bladeLen || Math.abs(s.y) > halfW) {
      err('sensorOutside');
      break;
    }
  }
  if (build.distanceSensors.length === 0) warn('noDistance');
  if (build.lineSensors.length === 0) warn('noLine');

  // Muhandislik maslahatlari
  if (!d.parts.blade) warn('noBlade');
  if (d.wheelLoadShare < 0.45) warn('lowWheelLoad', { percent: Math.round(d.wheelLoadShare * 100) });
  if (stats.motorForceN < stats.tractionN * 0.8) warn('motorLimited');
  if (cls.maxMassG - d.massG > cls.maxMassG * 0.12) {
    warn('underMass', { free: Math.round(cls.maxMassG - d.massG) });
  }

  return { issues, valid: !issues.some((i) => i.level === 'error'), stats };
}
