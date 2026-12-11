'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import { EXPERIMENT_METAS } from './registry.generated';
import { EXPERIMENT_COMPONENTS } from './registry.components.generated';

// Fayl nomi (PascalCase) → tajriba identifikatori (meta.id) bo'yicha bog'lash
const byId: Record<string, ComponentType> = {};
for (const [name, component] of Object.entries(EXPERIMENT_COMPONENTS)) {
  const kebab = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const meta = EXPERIMENT_METAS.find((m) => m.id === kebab);
  if (meta) byId[meta.id] = component;
}

export const LAB_COMPONENTS: Record<string, ComponentType> = {
  ...byId,
  tournament: dynamic(() => import('./Tournament'), { ssr: false }),
  parts: dynamic(() => import('./PartsLibrary'), { ssr: false }),
  replays: dynamic(() => import('./Replays'), { ssr: false }),
};
