// RobotBuild → simulyatsiya uchun fizik model (SI birliklari: metr, kg, N).

import { derive } from '../catalog/derive';
import type { RobotBuild } from '../catalog/types';
import { DEG, dcos, dsin } from './dmath';
import { TICK_HZ } from './types';

const MM = 0.001;

export interface DistSensorPhys {
  x: number;
  y: number;
  z: number;
  /** Korpus koordinatalaridagi nur yo'nalishlari */
  rays: { dx: number; dz: number }[];
  min: number;
  max: number;
  noise: number;
  /** Necha tikda bir marta yangilanadi */
  every: number;
  angleDeg: number;
}

export interface WheelPhys {
  x: number;
  z: number;
  side: -1 | 1;
  normalN: number;
}

export interface RobotPhys {
  mass: number;
  com: [number, number, number];
  inertia: [number, number, number];
  chassis: { hx: number; hy: number; hz: number; cy: number };
  wheelRadius: number;
  wheelHalfWidth: number;
  wheels: WheelPhys[];
  blade: { x0: number; len: number; h: number; hz: number; mu: number } | null;
  skids: { x: number; y: number; r: number }[];
  stallForce: number;
  freeSpeed: number;
  mu: number;
  magnetForce: number;
  magnetX: number;
  dist: DistSensorPhys[];
  line: { x: number; z: number }[];
  opBudget: number;
  /** Chegaralovchi quti (korpus koordinatalarida) */
  box: { x0: number; x1: number; y1: number; hz: number };
  /** Markazdan eng uzoq nuqtagacha gorizontal masofa */
  radius: number;
}

export function buildPhys(build: RobotBuild): RobotPhys {
  const d = derive(build);
  const { chassis, wheel, blade, controller } = d.parts;

  const hx = (chassis.lengthMm / 2) * MM;
  const hz = (chassis.widthMm / 2) * MM;
  const hy = (chassis.heightMm / 2) * MM;
  const clearance = chassis.clearanceMm * MM;
  const mass = d.massG / 1000;

  const length = d.lengthMm * MM;
  const width = d.widthMm * MM;
  const height = d.heightMm * MM;
  const k = mass / 12;
  const inertia: [number, number, number] = [
    k * (height * height + width * width),
    k * (length * length + width * width),
    k * (length * length + height * height),
  ];

  const skidR = 3 * MM;
  const skids: { x: number; y: number; r: number }[] = [];
  if (!blade) skids.push({ x: hx - 4 * MM, y: skidR, r: skidR });
  if (build.motorCount !== 4) skids.push({ x: -(hx - 4 * MM), y: skidR + 0.5 * MM, r: skidR });

  const rayY = clearance + chassis.heightMm * MM * 0.35;
  const dist: DistSensorPhys[] = d.parts.distance.map((s) => {
    const half = s.part.fovDeg / 2;
    const offsets = [-half, -half / 2, 0, half / 2, half];
    return {
      x: s.x * MM,
      y: rayY,
      z: s.y * MM,
      rays: offsets.map((o) => {
        const a = (s.angleDeg + o) * DEG;
        return { dx: dcos(a), dz: dsin(a) };
      }),
      min: s.part.minMm * MM,
      max: s.part.maxMm * MM,
      noise: s.part.noiseMm * MM,
      every: Math.max(1, Math.round(TICK_HZ / s.part.rateHz)),
      angleDeg: s.angleDeg,
    };
  });

  const x0 = -hx;
  const x1 = hx + (blade ? blade.lengthMm * MM : 0);
  const halfW = width / 2;
  const far = Math.max(-x0, x1);

  return {
    mass,
    com: [d.comXMm * MM, d.comHMm * MM, 0],
    inertia,
    chassis: { hx, hy, hz, cy: clearance + hy },
    wheelRadius: d.wheelRadiusMm * MM,
    wheelHalfWidth: (wheel.widthMm / 2) * MM,
    wheels: d.wheels.map((w) => ({ x: w.x * MM, z: w.z * MM, side: w.side, normalN: w.normalN })),
    blade: blade
      ? { x0: hx, len: blade.lengthMm * MM, h: blade.heightMm * MM, hz: halfW, mu: blade.mu }
      : null,
    skids,
    stallForce: d.stallForcePerWheelN,
    freeSpeed: d.freeSpeedMs,
    mu: d.mu,
    magnetForce: d.magnetForceN,
    magnetX: d.magnetXMm * MM,
    dist,
    line: build.lineSensors.map((s) => ({ x: s.x * MM, z: s.y * MM })),
    opBudget: controller.opBudget,
    box: { x0, x1, y1: height, hz: halfW },
    radius: Math.sqrt(far * far + halfW * halfW),
  };
}
