import type * as THREE from 'three';

export interface Parts3DPart {
  id: string;
  name: string;
  cat: string;
  mass?: number;
  build: () => THREE.Group;
}

export const Parts3D: {
  init(): void;
  PARTS: Parts3DPart[];
  byId(id: string): Parts3DPart | undefined;
  /** Detal modelini quradi (birlik: sm; pastki qismi y = 0 da) */
  build(id: string): THREE.Group;
  studio(renderer: THREE.WebGLRenderer, scene: THREE.Scene): { key: THREE.DirectionalLight; ground: THREE.Mesh };
};
