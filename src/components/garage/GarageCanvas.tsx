'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { CLASSES, type RobotBuild } from '@/core/catalog';
import { RobotModel } from '../three/RobotModel';
import { StudioEnv } from '../three/StudioEnv';

function LimitFrame({ length, width, over }: { length: number; width: number; over: boolean }) {
  const geometry = useMemo(() => {
    const hx = length / 2;
    const hz = width / 2;
    const pts = [
      [-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz], [-hx, -hz],
    ].map(([x, z]) => new THREE.Vector3(x, 0.0004, z));
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [length, width]);
  return (
    <primitive
      object={
        new THREE.Line(
          geometry,
          new THREE.LineBasicMaterial({ color: over ? '#ff2d46' : '#f5f5f6', transparent: true, opacity: over ? 1 : 0.55 }),
        )
      }
    />
  );
}

export default function GarageCanvas({
  build,
  showSensors,
  showCom,
  over,
  offsetX,
  xray = false,
  explode = 0,
}: {
  build: RobotBuild;
  showSensors: boolean;
  showCom: boolean;
  over: boolean;
  /** Sinf chegarasi ramkasi robotning haqiqiy markaziga mos tushishi uchun siljish (m) */
  offsetX: number;
  xray?: boolean;
  explode?: number;
}) {
  const cls = CLASSES[build.weightClass];
  const scale = cls.maxLengthMm / 1000;
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [scale * 1.7, scale * 1.3, scale * 1.9], fov: 35, near: scale * 0.05, far: scale * 60 }}
    >
      <color attach="background" args={['#0b0b0f']} />
      <StudioEnv intensity={0.9} />
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[scale * 2, scale * 4, scale * 1.5]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-scale * 2}
        shadow-camera-right={scale * 2}
        shadow-camera-top={scale * 2}
        shadow-camera-bottom={-scale * 2}
        shadow-camera-near={scale * 0.1}
        shadow-camera-far={scale * 12}
      />
      <pointLight position={[-scale * 2, scale * 1.2, -scale * 2]} intensity={scale * scale * 3} color="#ff2d46" />

      {/* Dohyo sirtining bir bo'lagi */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[scale * 2.4, 64]} />
        <meshStandardMaterial color="#111114" roughness={0.9} />
      </mesh>
      <gridHelper args={[scale * 4, 16, '#2c2c37', '#1b1b22']} position={[0, 0.0002, 0]} />

      <group position={[offsetX, 0, 0]}>
        <LimitFrame length={cls.maxLengthMm / 1000} width={cls.maxWidthMm / 1000} over={over} />
      </group>
      <RobotModel build={build} showSensors={showSensors} showCom={showCom} xray={xray} explode={explode} />

      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={scale * 1.2}
        maxDistance={scale * 6}
        maxPolarAngle={Math.PI / 2 - 0.05}
        target={[offsetX, scale * 0.15, 0]}
      />
    </Canvas>
  );
}
