'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CLASSES, type WeightClass } from '@/core/catalog';
import { cn } from '@/lib/cn';

const ORDER: WeightClass[] = ['MEGA', 'MINI', 'MICRO', 'NANO'];

/** Sinf tanlanadi: robot va dohyo bir xil masshtabda */
export function VizClasses({ v }: { v: Record<string, string> }) {
  const tc = useTranslations('classes');
  const [id, setId] = useState<WeightClass>('MINI');
  const c = CLASSES[id];
  const R = 130;
  const k = (R * 2) / c.dohyoDiameterMm;
  const robot = c.maxLengthMm * k;
  const border = c.borderWidthMm * k;
  const gap = (c.startLineGapMm / 2) * k;
  const rows: [string, string][] = [
    [v.robot, `${c.maxLengthMm / 10} × ${c.maxWidthMm / 10} sm`],
    [v.robotHeight, c.maxHeightMm ? `${c.maxHeightMm / 10} sm` : v.unlimited],
    [v.mass, c.maxMassG >= 1000 ? `${c.maxMassG / 1000} kg` : `${c.maxMassG} g`],
    [v.dohyo, `⌀ ${c.dohyoDiameterMm / 10} sm`],
    [v.border, `${c.borderWidthMm / 10} sm`],
    [v.height, `${c.dohyoHeightMm / 10} sm`],
    [v.ratio, `${Math.round((c.dohyoDiameterMm / c.maxLengthMm) * 10) / 10} ${v.times}`],
  ];
  return (
    <div>
      <div role="group" className="mb-4 flex flex-wrap gap-2">
        {ORDER.map((x) => (
          <button key={x} type="button" aria-pressed={id === x} onClick={() => setId(x)} className={cn('rounded-lg border px-4 py-2 text-sm font-bold', id === x ? 'border-primary bg-primary text-white' : 'border-line bg-surface-2 text-muted')}>
            {tc(`${x}.name`)}
          </button>
        ))}
      </div>
      <div className="grid items-center gap-5 sm:grid-cols-2">
        <svg viewBox="0 0 300 300" className="mx-auto w-full max-w-xs" role="img" aria-label={`${tc(`${id}.name`)}: ${rows.map((r) => r.join(' ')).join(', ')}`}>
          <circle cx="150" cy="150" r={R} fill="#f5f5f6" />
          <circle cx="150" cy="150" r={R - border} fill="#0d0d10" />
          <rect x={150 - gap - 2} y={150 - gap} width="4" height={gap * 2} fill="#8a4b22" />
          <rect x={150 + gap - 2} y={150 - gap} width="4" height={gap * 2} fill="#8a4b22" />
          <rect x={150 - gap - robot - 4} y={150 - robot / 2} width={robot} height={robot} rx="3" fill="#ff2d46" />
          <rect x={150 + gap + 4} y={150 - robot / 2} width={robot} height={robot} rx="3" fill="#a1a1aa" />
        </svg>
        <dl className="space-y-1.5 text-sm">
          {rows.map(([k2, val]) => (
            <div key={k2} className="flex justify-between gap-3 border-b border-line pb-1.5">
              <dt className="text-muted">{k2}</dt>
              <dd className="font-mono font-semibold">{val}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
