'use client';

// AVTOMATIK YARATILGAN FAYL — qo'lda tahrirlamang (npm run lab:registry).
import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

export const EXPERIMENT_COMPONENTS: Record<string, ComponentType> = {
  'ArenaHazards': dynamic(() => import('./experiments/ArenaHazards'), { ssr: false }),
  'ArenaTactics': dynamic(() => import('./experiments/ArenaTactics'), { ssr: false }),
  'BladeShapes': dynamic(() => import('./experiments/BladeShapes'), { ssr: false }),
  'BlindSpots': dynamic(() => import('./experiments/BlindSpots'), { ssr: false }),
  'ClassSizes': dynamic(() => import('./experiments/ClassSizes'), { ssr: false }),
  'Crosstalk': dynamic(() => import('./experiments/Crosstalk'), { ssr: false }),
  'DohyoRules': dynamic(() => import('./experiments/DohyoRules'), { ssr: false }),
  'FourWheelDrive': dynamic(() => import('./experiments/FourWheelDrive'), { ssr: false }),
  'HeavyClass': dynamic(() => import('./experiments/HeavyClass'), { ssr: false }),
  'Mistakes': dynamic(() => import('./experiments/Mistakes'), { ssr: false }),
  'Radar': dynamic(() => import('./experiments/Radar'), { ssr: false }),
  'SensorCompare': dynamic(() => import('./experiments/SensorCompare'), { ssr: false }),
  'SoundSpeed': dynamic(() => import('./experiments/SoundSpeed'), { ssr: false }),
  'Tactics': dynamic(() => import('./experiments/Tactics'), { ssr: false }),
  'Tracks': dynamic(() => import('./experiments/Tracks'), { ssr: false }),
  'Weapons': dynamic(() => import('./experiments/Weapons'), { ssr: false }),
};

export const EXPERIMENT_FILES: Record<string, string> = {};
