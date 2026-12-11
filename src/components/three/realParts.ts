// Katalogdagi detallarni haqiqiy ko'rinishdagi 3D modellarga bog'laydi (parts3d.js, birlik: sm).

import * as THREE from 'three';
import type { Part } from '@/core/catalog';
import { Parts3D } from './parts3d';

/** Katalog SKU → 3D model identifikatori */
export function modelIdFor(part: Part): string {
  switch (part.category) {
    case 'chassis': return 'plate';
    case 'motor': return 'n20';
    case 'wheel': return 'wheel';
    case 'blade': return 'wedge';
    case 'distance': return part.kind === 'IR' ? 'sharp' : part.kind === 'TOF' ? 'vl53' : 'hcsr04';
    case 'line': return 'tcrt';
    case 'controller': return part.mcu === 'ESP32' ? 'esp32' : 'nano';
    case 'driver': return part.maxCurrentA > 5 ? 'l298n' : 'tb6612';
    case 'battery': return 'lipo';
    case 'magnet': return 'magnet';
  }
}

const cache = new Map<string, THREE.Group>();

/** Detal modeli nusxasi (geometriya va materiallar umumiy — arzon). */
export function partModel(id: string): THREE.Group {
  let proto = cache.get(id);
  if (!proto) {
    proto = Parts3D.build(id);
    cache.set(id, proto);
  }
  return proto.clone(true);
}

const box = new THREE.Box3();
const size = new THREE.Vector3();

export function sizeOf(obj: THREE.Object3D): THREE.Vector3 {
  box.setFromObject(obj);
  return box.getSize(size).clone();
}

/**
 * Obyektni ushlagichga o'rab, pastki markazini (0,0,0) ga keltiradi.
 * So'ng ushlagichni istalgan joyga qo'yish va masshtablash mumkin.
 */
export function grounded(obj: THREE.Object3D): THREE.Group {
  const holder = new THREE.Group();
  obj.updateMatrixWorld(true);
  box.setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  obj.position.x -= c.x;
  obj.position.z -= c.z;
  obj.position.y -= box.min.y;
  holder.add(obj);
  return holder;
}

/** Materiallarni nusxalab, rangini o'zgartiradi (faqat shu nusxa uchun). */
export function tint(obj: THREE.Object3D, color: string, opts: { onlyLargest?: boolean; force?: boolean } = {}): THREE.MeshStandardMaterial[] {
  const out: THREE.MeshStandardMaterial[] = [];
  let largest: THREE.Mesh | null = null;
  let best = 0;
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    const s = m.geometry.boundingBox?.getSize(size) ?? size.set(0, 0, 0);
    const vol = s.x * s.y * s.z;
    if (vol > best) {
      best = vol;
      largest = m;
    }
  });
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    if (opts.onlyLargest && m !== largest) return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    if (mat.color && (opts.force || !mat.map)) mat.color = new THREE.Color(color);
    m.material = mat;
    out.push(mat);
  });
  return out;
}
