'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { CLASSES, type RobotBuild, type WeightClass } from '@/core/catalog';
import type { Snapshot } from '@/core/sim';
import { RobotModel } from '../three/RobotModel';
import { StudioEnv } from '../three/StudioEnv';

export type CameraMode = 'dynamic' | 'top' | 'side' | 'free';

export interface Impact {
  id: number;
  x: number;
  y: number;
  z: number;
  strength: number;
  at: number;
}

interface SceneProps {
  weightClass: WeightClass;
  builds: [RobotBuild, RobotBuild];
  frame: RefObject<Snapshot | null>;
  impacts: RefObject<Impact[]>;
  camera: CameraMode;
  showSensors: boolean;
  /** Sensor ko'rsatkichlari (past chastotada yangilanadi) */
  sensors: { distance: number[]; line: boolean[] }[] | null;
}

function Dohyo({ weightClass }: { weightClass: WeightClass }) {
  const c = CLASSES[weightClass];
  const R = c.dohyoDiameterMm / 2000;
  const H = c.dohyoHeightMm / 1000;
  const border = c.borderWidthMm / 1000;
  const gap = c.startLineGapMm / 2000;
  const lineLen = c.startLineGapMm / 1000;
  const lineW = lineLen * 0.1;
  return (
    <group>
      {/* Dohyo tanasi */}
      <mesh position={[0, -H / 2, 0]} receiveShadow>
        <cylinderGeometry args={[R, R, H, 96]} />
        <meshStandardMaterial color="#0d0d10" roughness={0.55} metalness={0.25} />
      </mesh>
      {/* Oq chegara chizig'i */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0004, 0]} receiveShadow>
        <ringGeometry args={[R - border, R, 96]} />
        <meshStandardMaterial color="#f5f5f6" roughness={0.6} />
      </mesh>
      {/* Start chiziqlari (shikiri-sen) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * gap, 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[lineW, lineLen]} />
          <meshStandardMaterial color="#8a4b22" roughness={0.8} />
        </mesh>
      ))}
      {/* Pol */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -H, 0]} receiveShadow>
        <circleGeometry args={[R * 6, 64]} />
        <meshStandardMaterial color="#17171c" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -H + 0.0005, 0]}>
        <ringGeometry args={[R * 1.35, R * 1.37, 96]} />
        <meshBasicMaterial color="#ff2d46" transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

function Robots({ builds, frame, showSensors, sensors }: Pick<SceneProps, 'builds' | 'frame' | 'showSensors' | 'sensors'>) {
  const refs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    const snap = frame.current;
    if (!snap) return;
    for (let i = 0; i < 2; i++) {
      const g = refs[i].current;
      const r = snap.robots[i];
      if (!g) continue;
      g.position.set(r.p[0], r.p[1], r.p[2]);
      g.quaternion.set(r.q[0], r.q[1], r.q[2], r.q[3]);
    }
  });
  return (
    <>
      {builds.map((b, i) => (
        <group key={i} ref={refs[i]}>
          <RobotModel
            build={b}
            distance={showSensors && sensors ? sensors[i].distance : undefined}
            line={showSensors && sensors ? sensors[i].line : undefined}
          />
        </group>
      ))}
    </>
  );
}

function Sparks({ impacts, scale }: { impacts: RefObject<Impact[]>; scale: number }) {
  const POOL = 6;
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const now = performance.now();
    const list = impacts.current ?? [];
    for (let i = 0; i < POOL; i++) {
      const mesh = rings.current[i];
      if (!mesh) continue;
      const imp = list[list.length - 1 - i];
      const age = imp ? (now - imp.at) / 450 : 2;
      if (!imp || age > 1) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(imp.x, Math.max(imp.y, 0.01), imp.z);
      const s = scale * (0.25 + age * (0.7 + Math.min(imp.strength, 4) * 0.25));
      mesh.scale.set(s, s, s);
      (mesh.material as THREE.MeshBasicMaterial).opacity = (1 - age) * 0.9;
    }
  });
  return (
    <>
      {Array.from({ length: POOL }).map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            rings.current[i] = m;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.6, 1, 32]} />
          <meshBasicMaterial color="#ffd27a" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  );
}

function CameraRig({ mode, frame, impacts, R }: { mode: CameraMode; frame: RefObject<Snapshot | null>; impacts: RefObject<Impact[]>; R: number }) {
  const { camera } = useThree();
  const target = useRef(new THREE.Vector3(0, 0, 0));
  const want = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    if (mode === 'free') return;
    const snap = frame.current;
    let mx = 0;
    let mz = 0;
    let spread = R * 0.4;
    if (snap) {
      const a = snap.robots[0].p;
      const b = snap.robots[1].p;
      mx = (a[0] + b[0]) / 2;
      mz = (a[2] + b[2]) / 2;
      spread = Math.hypot(a[0] - b[0], a[2] - b[2]);
    }
    if (mode === 'top') {
      want.set(0, R * 3.3, 0.0001);
      look.set(0, 0, 0);
    } else if (mode === 'side') {
      want.set(0, R * 0.9, R * 2.7);
      look.set(0, 0, 0);
    } else {
      // Dinamik: robotlar o'rtasini kuzatadi, ular yaqinlashganda yaqinlashadi
      const d = R * 0.9 + spread * 1.1;
      want.set(mx * 0.6, d * 0.75, mz * 0.6 + d * 1.15);
      look.set(mx * 0.7, 0, mz * 0.7);
    }
    const k = 1 - Math.exp(-dt * 4);
    camera.position.lerp(want, k);
    target.current.lerp(look, k);

    // Zarba paytida kamera silkinishi
    const list = impacts.current ?? [];
    const last = list[list.length - 1];
    if (last) {
      const age = (performance.now() - last.at) / 260;
      if (age < 1) {
        const amp = R * 0.012 * Math.min(last.strength, 4) * (1 - age);
        camera.position.x += (Math.random() - 0.5) * amp;
        camera.position.y += (Math.random() - 0.5) * amp;
      }
    }
    camera.lookAt(target.current);
  });
  return null;
}

export default function ArenaScene(props: SceneProps) {
  const c = CLASSES[props.weightClass];
  const R = c.dohyoDiameterMm / 2000;
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [0, R * 1.6, R * 2.6], fov: 38, near: R * 0.02, far: R * 60 }}>
      <color attach="background" args={['#08080b']} />
      <StudioEnv intensity={0.45} />
      <fog attach="fog" args={['#08080b', R * 6, R * 16]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[R * 1.5, R * 4, R * 1.2]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-R * 1.6}
        shadow-camera-right={R * 1.6}
        shadow-camera-top={R * 1.6}
        shadow-camera-bottom={-R * 1.6}
        shadow-camera-near={R * 0.5}
        shadow-camera-far={R * 10}
      />
      <spotLight position={[-R * 2, R * 3, -R * 2]} intensity={R * R * 5} angle={0.5} penumbra={0.9} color="#ff4d63" />
      <Dohyo weightClass={props.weightClass} />
      <Robots builds={props.builds} frame={props.frame} showSensors={props.showSensors} sensors={props.sensors} />
      <Sparks impacts={props.impacts} scale={R * 0.35} />
      <CameraRig mode={props.camera} frame={props.frame} impacts={props.impacts} R={R} />
      {props.camera === 'free' && (
        <OrbitControls makeDefault enablePan={false} minDistance={R * 0.8} maxDistance={R * 6} maxPolarAngle={Math.PI / 2 - 0.03} target={[0, 0, 0]} />
      )}
    </Canvas>
  );
}
