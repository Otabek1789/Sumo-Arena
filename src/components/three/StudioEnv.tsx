'use client';

// "Studiya" muhiti: yorug'lik panellari bo'lgan xona atrof-muhit xaritasi sifatida ishlatiladi.
// Metall va plastik sirtlardagi akslar shundan keladi — detallar haqiqiydek ko'rinadi.

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';

export function StudioEnv({ intensity = 1 }: { intensity?: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x0c0e12);
    const room = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x15181d, side: THREE.BackSide }));
    env.add(room);
    const panel = (w: number, h: number, c: THREE.Color, x: number, y: number, z: number, rx: number, ry: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      env.add(m);
    };
    panel(30, 12, new THREE.Color(5, 5, 5), 0, 14.5, 0, Math.PI / 2, 0);
    panel(16, 10, new THREE.Color(3.2, 3.2, 3.4), -26, 6, 8, 0, Math.PI / 2);
    panel(10, 10, new THREE.Color(1.6, 1.8, 2.4), 24, 5, -12, 0, -Math.PI / 2);
    panel(20, 3, new THREE.Color(2.4, 1.2, 1.2), 0, 2, 29, 0, Math.PI);
    const pm = new THREE.PMREMGenerator(gl);
    const target = pm.fromScene(env, 0.04);
    pm.dispose();
    const prev = scene.environment;
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = prev;
      target.dispose();
      env.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    };
  }, [gl, scene, intensity]);

  return null;
}
