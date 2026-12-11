'use client';

// Robotning 3D modeli: build ma'lumoti bo'yicha HAQIQIY ko'rinishdagi detallardan yig'iladi
// (Arduino Nano, N20 motor-reduktor, silikon g'ildirak, LiPo, HC-SR04 / Sharp / VL53L0X, TCRT5000 ...).
// Garaj, arena, bosh sahifa — hammasi shu komponentdan foydalanadi.
// Koordinatalar (metr): X — oldinga, Y — yuqoriga, Z — o'ngga; nol nuqta — korpus markazi, yer sathi.

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { derive, type RobotBuild } from '@/core/catalog';
import { grounded, modelIdFor, partModel, sizeOf, tint } from './realParts';

const MM = 0.001;

interface Props {
  build: RobotBuild;
  /** Sensor ko'rish konuslarini ko'rsatish */
  showSensors?: boolean;
  /** Og'irlik markazini ko'rsatish */
  showCom?: boolean;
  /** Arenada: joriy masofa ko'rsatkichlari (sm) va chiziq sensorlari holati */
  distance?: number[];
  line?: boolean[];
  /** Korpus qopqog'ini shaffof qilish (ichki tuzilishni ko'rish uchun) */
  xray?: boolean;
  /** Detallarni "yoyib" ko'rsatish, 0..1 */
  explode?: number;
}

interface Item {
  holder: THREE.Group;
  base: THREE.Vector3;
  ex: THREE.Vector3;
}

function stickerTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.font = 'bold 84px system-ui, "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 64, 70);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Robotni detallardan yig'adi. Birlik: santimetr (keyin 0.01 ga masshtablanadi). */
function assemble(build: RobotBuild) {
  const d = derive(build);
  const { chassis, wheel, blade, battery, controller, driver, magnet } = d.parts;
  const L = chassis.lengthMm / 10;
  const W = chassis.widthMm / 10;
  const H = chassis.heightMm / 10;
  const c = chassis.clearanceMm / 10;
  const r = d.wheelRadiusMm / 10;
  const big = build.weightClass === 'MEGA';
  const k = big ? 2 : 1; // elektronika va motor masshtabi

  const root = new THREE.Group();
  const items: Item[] = [];
  const put = (obj: THREE.Object3D, x: number, y: number, z: number, ex: [number, number, number]) => {
    const holder = new THREE.Group();
    holder.add(obj);
    holder.position.set(x, y, z);
    root.add(holder);
    items.push({ holder, base: new THREE.Vector3(x, y, z), ex: new THREE.Vector3(...ex) });
    return holder;
  };
  /** Obyektni berilgan o'lchamga keltiradi (0 — shu o'q bo'yicha o'zgartirilmaydi). */
  const fit = (obj: THREE.Object3D, sx: number, sy: number, sz: number) => {
    const s = sizeOf(obj);
    obj.scale.set(sx > 0 && s.x > 0 ? sx / s.x : 1, sy > 0 && s.y > 0 ? sy / s.y : 1, sz > 0 && s.z > 0 ? sz / s.z : 1);
    return obj;
  };

  // ── Asos plastinasi ──────────────────────────────────────────
  const plateT = Math.max(0.15, Math.min(0.3, H * 0.08));
  const plate = grounded(partModel('plate'));
  fit(plate, L, plateT, W);
  if (chassis.material === 'plastic') tint(plate, '#26272b');
  else if (chassis.material === 'steel') tint(plate, '#7d858f');
  put(plate, 0, c, 0, [0, 0, 0]);
  const floorY = c + plateT;

  // ── Motorlar va g'ildiraklar ─────────────────────────────────
  const wheelW = wheel.widthMm / 10;
  for (const w of d.wheels) {
    const wz = w.z / 10;
    const wx = w.x / 10;
    const wheelObj = grounded(partModel('wheel'));
    fit(wheelObj, r * 2, r * 2, wheelW);
    if (wheel.mu <= 1) tint(wheelObj, '#0c0c0e', { onlyLargest: true });
    put(wheelObj, wx, 0, wz, [0, 0, w.side * 3.2]);

    const motor = grounded(partModel('n20'));
    const ms = sizeOf(motor);
    const scale = Math.min(k * (motor.scale.x || 1), (r * 1.5) / Math.max(ms.y, 0.01));
    motor.scale.setScalar(scale);
    // Motor o'qi g'ildirak tomonga qaraydi
    if (w.side > 0) motor.rotation.y = 0;
    else motor.rotation.y = Math.PI;
    const mLen = ms.z * scale;
    put(motor, wx, Math.max(floorY, r - (ms.y * scale) / 2), wz - w.side * (wheelW / 2 + mLen / 2 + 0.05), [0, 0.6, w.side * 1.4]);
  }

  // ── Pichoq ───────────────────────────────────────────────────
  if (blade) {
    const wedge = grounded(partModel('wedge'));
    fit(wedge, blade.lengthMm / 10 + 0.4, blade.heightMm / 10, d.widthMm / 10);
    if (blade.mu > 0.3) tint(wedge, '#3a3d44', { onlyLargest: true });
    put(wedge, L / 2 + blade.lengthMm / 20 - 0.2, 0, 0, [2.6, 0, 0]);
  }

  // ── Batareya ─────────────────────────────────────────────────
  const lipo = grounded(partModel('lipo'));
  lipo.rotation.y = Math.PI / 2;
  const cap = Math.sqrt((battery.capacityMah * battery.cells) / 900);
  lipo.scale.setScalar(Math.min(1.9, Math.max(0.75, cap)));
  const lipoSize = sizeOf(lipo);
  if (lipoSize.z > W * 0.7) lipo.scale.multiplyScalar((W * 0.7) / lipoSize.z);
  put(lipo, Math.max(-1, Math.min(1, build.batteryX)) * L * 0.3, floorY, 0, [0, 1.2, 0]);
  const lipoTop = floorY + sizeOf(lipo).y;

  // ── Elektronika qavati (stoykalarda) ─────────────────────────
  const top = c + H;
  const boardY = Math.min(top - 0.9 * k, Math.max(lipoTop + 0.15, floorY + H * 0.45));
  const mcu = grounded(partModel(modelIdFor(controller)));
  mcu.rotation.y = Math.PI / 2;
  mcu.scale.setScalar(k * 0.95);
  put(mcu, -L * 0.2, boardY, W * 0.12, [0, 3.4, 0]);
  const drv = grounded(partModel(modelIdFor(driver)));
  drv.scale.setScalar(driver.maxCurrentA > 5 ? Math.min(1, (W * 0.42) / 4.3) : k * 0.95);
  put(drv, L * 0.18, boardY, -W * 0.22, [0, 3.4, -0.4]);
  const capacitor = grounded(partModel('cap'));
  capacitor.scale.setScalar(k * 0.9);
  put(capacitor, L * 0.2, boardY, W * 0.25, [0, 3.4, 0.3]);
  const sw = grounded(partModel('switch'));
  sw.scale.setScalar(k);
  put(sw, -L / 2 + 0.7 * k, top, W * 0.3, [-0.8, 5, 0.4]);
  const startmod = grounded(partModel('startmod'));
  startmod.scale.setScalar(k * 0.9);
  put(startmod, -L / 2 + 0.8 * k, boardY, -W * 0.3, [-0.8, 3.4, -0.4]);

  // ── Magnitlar ────────────────────────────────────────────────
  if (magnet) {
    const n = d.parts.magnetCount;
    for (let i = 0; i < n; i++) {
      const mag = grounded(partModel('magnet'));
      const ms = sizeOf(mag);
      mag.scale.setScalar((W * 0.11) / Math.max(ms.x, 0.01));
      put(mag, d.magnetXMm / 10, Math.max(0.02, c - 0.25), n === 1 ? 0 : (i / (n - 1) - 0.5) * W * 0.8, [0, -1.4, 0]);
    }
  }

  // ── Chiziq sensorlari (plastina ostida, pastga qaragan) ─────
  const linePos: THREE.Vector3[] = [];
  for (const ls of build.lineSensors) {
    const tcrt = grounded(partModel('tcrt'));
    tcrt.rotation.y = Math.PI / 2;
    tcrt.scale.setScalar(0.62 * k);
    const x = ls.x / 10;
    const z = ls.y / 10;
    put(tcrt, x, floorY, z, [0.8, 0.9, Math.sign(z) * 0.8]);
    linePos.push(new THREE.Vector3(x, 0.03, z));
  }

  // ── Korpus (qopqoq) ──────────────────────────────────────────
  const shell = grounded(partModel('shell'));
  fit(shell, L * 0.99, top - floorY, W * 0.99);
  const shellMats = tint(shell, build.color, { force: true });
  for (const m of shellMats) {
    m.metalness = chassis.material === 'plastic' ? 0.05 : 0.45;
    m.roughness = chassis.material === 'plastic' ? 0.42 : 0.3;
  }
  put(shell, 0, floorY, 0, [0, 6.5, 0]);

  // ── Masofa sensorlari (qopqoq ustida) ───────────────────────
  const sensors: { pos: THREE.Vector3; ang: number }[] = [];
  d.parts.distance.forEach((sens) => {
    const obj = grounded(partModel(modelIdFor(sens.part)));
    obj.scale.setScalar((sens.part.kind === 'ULTRASONIC' ? 0.8 : 1) * (big ? 1.3 : 1));
    const ang = (sens.angleDeg * Math.PI) / 180;
    // Modelning old tomoni +Z; robotda old tomon +X, musbat burchak — o'ngga (+Z)
    obj.rotation.y = Math.PI / 2 - ang;
    const x = sens.x / 10;
    const z = sens.y / 10;
    const s = sizeOf(obj);
    put(obj, x, top, z, [1.2, 7.6, 0]);
    sensors.push({ pos: new THREE.Vector3(x, top + s.y * 0.55, z), ang });
  });

  return { root, items, shellMats, sensors, linePos, d, top };
}

export function RobotModel({ build, showSensors = false, showCom = false, distance, line, xray = false, explode = 0 }: Props) {
  const model = useMemo(() => {
    try {
      return assemble(build);
    } catch {
      return null;
    }
  }, [build]);

  // Shaffoflik va "yoyilish" — modelni qayta qurmasdan
  useEffect(() => {
    if (!model) return;
    for (const m of model.shellMats) {
      m.transparent = xray;
      m.opacity = xray ? 0.16 : 1;
      m.depthWrite = !xray;
      m.needsUpdate = true;
    }
    for (const it of model.items) {
      it.holder.position.set(it.base.x + it.ex.x * explode, it.base.y + it.ex.y * explode, it.base.z + it.ex.z * explode);
    }
  }, [model, xray, explode]);

  const sticker = useMemo(() => (build.sticker ? stickerTexture(build.sticker, build.accent) : null), [build.sticker, build.accent]);

  if (!model) return null;
  const { d } = model;
  const L = d.parts.chassis.lengthMm * MM;
  const W = d.parts.chassis.widthMm * MM;
  const s = Math.min(L, W);
  const top = model.top * 0.01 + explode * 0.065;

  return (
    <group>
      <group scale={0.01}>
        <primitive object={model.root} />
      </group>

      {/* Aksent chiziqlar va holat diodi (qopqoq ustida) */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[-L * 0.05, top + 0.0003, k * W * 0.44]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[L * 0.78, W * 0.03]} />
          <meshStandardMaterial color={build.accent} emissive={build.accent} emissiveIntensity={0.7} transparent opacity={xray ? 0.35 : 1} />
        </mesh>
      ))}
      {sticker && (
        <mesh position={[-L * 0.12, top + 0.0005, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
          <planeGeometry args={[s * 0.36, s * 0.36]} />
          <meshBasicMaterial map={sticker} transparent depthWrite={false} opacity={xray ? 0.4 : 1} />
        </mesh>
      )}

      {/* Sensor ko'rish konuslari */}
      {(showSensors || distance) &&
        d.parts.distance.map((sens, i) => {
          const info = model.sensors[i];
          const cm = distance?.[i];
          const max = sens.part.maxMm * MM;
          const seen = cm !== undefined && cm * 0.01 < max - 0.02;
          const len = cm !== undefined ? cm * 0.01 : max;
          const half = ((sens.part.fovDeg / 2) * Math.PI) / 180;
          const tone = sens.part.kind === 'IR' ? '#f87171' : sens.part.kind === 'TOF' ? '#34d399' : '#60a5fa';
          return (
            <group key={i} position={[info.pos.x * 0.01, info.pos.y * 0.01 + explode * 0.076, info.pos.z * 0.01]} rotation={[0, -info.ang, 0]}>
              <mesh position={[len / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <coneGeometry args={[Math.tan(half) * len, len, 24, 1, true]} />
                <meshBasicMaterial color={seen ? '#ff2d46' : tone} transparent opacity={seen ? 0.3 : 0.08} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
            </group>
          );
        })}

      {/* Chiziq sensori signali: oq chiziq ustida yonadi */}
      {line &&
        model.linePos.map((p, i) =>
          line[i] ? (
            <mesh key={i} position={[p.x * 0.01, 0.0012, p.z * 0.01]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[s * 0.06, 16]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthWrite={false} />
            </mesh>
          ) : null,
        )}

      {/* Og'irlik markazi */}
      {showCom && (
        <group position={[d.comXMm * MM, d.comHMm * MM, 0]}>
          <mesh renderOrder={10}>
            <sphereGeometry args={[s * 0.045, 16, 16]} />
            <meshBasicMaterial color="#ff2d46" depthTest={false} transparent opacity={0.95} />
          </mesh>
          <mesh position={[0, -d.comHMm * MM * 0.5, 0]} renderOrder={10}>
            <cylinderGeometry args={[0.0004, 0.0004, d.comHMm * MM, 6]} />
            <meshBasicMaterial color="#ff2d46" depthTest={false} transparent opacity={0.7} />
          </mesh>
        </group>
      )}
    </group>
  );
}
