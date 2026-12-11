'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import type HeroRobot from './HeroRobot';

const Lazy = dynamic(() => import('./HeroRobot'), {
  ssr: false,
  loading: () => <div className="aspect-square w-full animate-pulse rounded-3xl border border-line bg-surface" />,
});

export function HeroRobotLoader(props: ComponentProps<typeof HeroRobot>) {
  return <Lazy {...props} />;
}
