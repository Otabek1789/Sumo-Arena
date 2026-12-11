'use client';

// Bosh sahifa qahramoni: 3D sahna butun fonni egallaydi, matn va bosqichlar uning ustidagi shisha panellarda.

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type * as THREE from 'three';
import { starterBuild, type RobotBuild } from '@/core/catalog';
import { cn } from '@/lib/cn';
import { RobotModel } from '../three/RobotModel';
import { StudioEnv } from '../three/StudioEnv';

const HERO_BUILD: RobotBuild = {
  ...starterBuild('MINI'),
  chassis: 'chs-mini-alu',
  wheel: 'whl-mini-silicone',
  blade: 'bld-mini-steel',
  color: '#c2410c',
  accent: '#f5f5f6',
  sticker: null,
  distanceSensors: [{ sku: 'dst-us-hcsr04', x: 30, y: 0, angleDeg: 0 }],
  lineSensors: [
    { x: 40, y: -30 },
    { x: 40, y: 30 },
  ],
};

export type HeroStage = 'overview' | 'inside' | 'parts' | 'sensors';

/**
 * Tasvirni ekranda suradi: robot doim matn panelidan chetda (keng ekranda o'ngroqda, telefonda pastroqda) turadi.
 * Kamera esa aynan robot atrofida aylanadi, shuning uchun aylantirganda robot joyidan siljimaydi.
 */
function ViewShift() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useEffect(() => {
    const wide = size.width >= 900;
    const dx = wide ? -size.width * 0.17 : 0;
    const dy = wide ? -size.height * 0.04 : -size.height * 0.2;
    camera.setViewOffset(size.width, size.height, dx, dy, size.width, size.height);
    camera.updateProjectionMatrix();
    return () => {
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
  }, [camera, size.width, size.height]);
  return null;
}

function Scene({ stage }: { stage: HeroStage }) {
  const group = useRef<THREE.Group>(null);
  const explode = useRef(0);
  const [value, setValue] = useState(0);
  useFrame((_, dt) => {
    if (group.current && stage !== 'sensors') group.current.rotation.y += dt * 0.22;
    const target = stage === 'parts' ? 0.55 : 0;
    const next = explode.current + (target - explode.current) * Math.min(1, dt * 5);
    if (Math.abs(next - explode.current) > 0.0005) {
      explode.current = next;
      setValue(next);
    }
  });
  return (
    <>
      <color attach="background" args={['#07070a']} />
      <fog attach="fog" args={['#07070a', 0.7, 1.9]} />
      <StudioEnv intensity={0.9} />
      <ViewShift />
      <ambientLight intensity={0.35} />
      <directionalLight position={[0.4, 0.9, 0.5]} intensity={2.4} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-0.3} shadow-camera-right={0.3} shadow-camera-top={0.3} shadow-camera-bottom={-0.3} shadow-camera-near={0.1} shadow-camera-far={3} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.385, 128]} />
        <meshStandardMaterial color="#1b1b1f" roughness={0.62} metalness={0.15} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0005, 0]}>
        <ringGeometry args={[0.36, 0.385, 128]} />
        <meshStandardMaterial color="#f5f5f6" roughness={0.6} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.05, 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.01, 0.1]} />
          <meshStandardMaterial color="#c98a55" roughness={0.8} />
        </mesh>
      ))}
      <group ref={group} rotation={[0, -0.7, 0]}>
        <RobotModel build={HERO_BUILD} xray={stage === 'inside' || stage === 'parts'} explode={value} showSensors={stage === 'sensors'} showCom={stage === 'inside'} />
      </group>
      <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={0.5} maxPolarAngle={1.4} target={[0, 0.02, 0]} />
    </>
  );
}

interface Props {
  labels: Record<HeroStage, { title: string; text: string }>;
  stagesTitle: string;
  alt: string;
  info: { title: string; rows: [string, string][] };
  children: ReactNode;
}

export default function HeroRobot({ labels, stagesTitle, alt, info, children }: Props) {
  const [stage, setStage] = useState<HeroStage>('overview');
  const stages = Object.keys(labels) as HeroStage[];
  const glass = 'rounded-3xl border border-white/10 bg-[#0d0d12]/72 shadow-2xl backdrop-blur-xl';
  return (
    <div className="relative min-h-[640px] overflow-hidden rounded-[28px] border border-line lg:h-[calc(100dvh-7rem)] lg:max-h-[860px]">
      <div className="absolute inset-0" role="img" aria-label={alt}>
        <Canvas shadows dpr={[1, 2]} camera={{ position: [0.21, 0.15, 0.27], fov: 34, near: 0.01, far: 5 }}>
          <Scene stage={stage} />
        </Canvas>
      </div>

      <div className="pointer-events-none relative flex h-full min-h-[640px] flex-col justify-between gap-4 p-4 sm:p-8 lg:flex-row">
        <div className="flex flex-col justify-between gap-4">
          <div className={cn(glass, 'pointer-events-auto max-w-xl p-6 sm:p-8')}>{children}</div>
          <div className={cn(glass, 'pointer-events-auto hidden w-fit min-w-80 px-5 py-4 sm:block')}>
            <p className="flex items-center justify-between gap-6 text-sm font-bold">
              {info.title}
              <span className="font-mono text-xs text-dim">
                {stages.indexOf(stage) + 1} / {stages.length}
              </span>
            </p>
            <dl className="mt-2 flex gap-8">
              {info.rows.map(([k, v]) => (
                <div key={k}>
                  <dt className="font-mono text-[10px] uppercase tracking-widest text-dim">{k}</dt>
                  <dd className="font-mono text-sm font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className={cn(glass, 'pointer-events-auto h-fit w-full p-3 lg:w-72')}>
          <p className="px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-widest text-dim">{stagesTitle}</p>
          <ol className="grid grid-cols-2 gap-1 lg:grid-cols-1">
            {stages.map((id, i) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={stage === id}
                  onClick={() => setStage(id)}
                  className={cn('flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors', stage === id ? 'bg-white/10' : 'hover:bg-white/5')}
                >
                  <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold', stage === id ? 'bg-ink text-black' : 'border border-white/20 text-muted')}>
                    0{i + 1}
                  </span>
                  <span>
                    <span className="block text-sm font-bold">{labels[id].title}</span>
                    <span className="block text-xs text-muted">{labels[id].text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
