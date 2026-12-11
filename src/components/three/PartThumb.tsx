'use client';

// Detalning haqiqiy 3D modelidan kichik rasm (thumbnail) yasaydi.
// Bitta umumiy yashirin renderer ishlatiladi; natija keshlanadi.

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { cn } from '@/lib/cn';
import { partModel } from './realParts';

const cache = new Map<string, string>();
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; holder: THREE.Group } | null = null;

function getStudio() {
  if (studio) return studio;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(256, 256, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  // Kichik "studiya": yuqorida va yonlarda yorug'lik panellari
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x1b1e24, side: THREE.BackSide })));
  const panel = (w: number, h: number, c: number, x: number, y: number, z: number, rx: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    env.add(m);
  };
  panel(30, 12, 5, 0, 14.5, 0, Math.PI / 2, 0);
  panel(16, 10, 3.2, -26, 6, 8, 0, Math.PI / 2);
  panel(10, 10, 2, 24, 5, -12, 0, -Math.PI / 2);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.04).texture;
  pm.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(6, 12, 8);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
  const holder = new THREE.Group();
  scene.add(holder);
  studio = { renderer, scene, camera, holder };
  return studio;
}

function render(id: string): string {
  const hit = cache.get(id);
  if (hit) return hit;
  const { renderer, scene, camera, holder } = getStudio();
  const obj = partModel(id);
  holder.clear();
  holder.add(obj);
  const box = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() / 2 || 1;
  const dist = radius / Math.sin((camera.fov * Math.PI) / 360) * 1.05;
  camera.position.set(center.x + dist * 0.62, center.y + dist * 0.5, center.z + dist * 0.6);
  camera.lookAt(center);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  holder.clear();
  cache.set(id, url);
  return url;
}

export function PartThumb({ modelId, alt, className }: { modelId: string; alt: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(() => cache.get(modelId) ?? null);
  useEffect(() => {
    let alive = true;
    // Rasm chizish sahifani to'xtatib qo'ymasligi uchun keyingi kadrga suramiz
    const id = requestAnimationFrame(() => {
      try {
        const url = render(modelId);
        if (alive) setSrc(url);
      } catch {
        /* WebGL mavjud emas — rasm o'rnida bo'sh joy qoladi */
      }
    });
    return () => {
      alive = false;
      cancelAnimationFrame(id);
    };
  }, [modelId]);
  return (
    <span className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-[radial-gradient(circle_at_50%_35%,#2a2a33,#101014)]', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={alt} className="h-full w-full object-contain" /> : <span className="sr-only">{alt}</span>}
    </span>
  );
}
