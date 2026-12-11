'use client';

import { useState } from 'react';

type Key = 'chassis' | 'motor' | 'wheel' | 'blade' | 'battery' | 'controller' | 'driver' | 'distance' | 'line';

/** Robotning yuqoridan ko'rinishi: detal bosilganda izohi chiqadi */
export function VizAnatomy({ v }: { v: Record<string, string> }) {
  const [sel, setSel] = useState<Key | null>(null);
  const part = (key: Key, node: React.ReactNode) => (
    <g
      role="button"
      tabIndex={0}
      aria-label={v[`names_${key}`]}
      aria-pressed={sel === key}
      onClick={() => setSel(key)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(key))}
      style={{ cursor: 'pointer', opacity: sel && sel !== key ? 0.45 : 1, transition: 'opacity 0.2s' }}
      stroke={sel === key ? '#ffffff' : 'none'}
      strokeWidth="2"
    >
      {node}
    </g>
  );
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[1fr_1fr]">
      <svg viewBox="0 0 300 260" className="mx-auto w-full max-w-sm rounded-xl bg-bg">
        {part('wheel', <><rect x="92" y="28" width="56" height="22" rx="6" fill="#27272a" /><rect x="92" y="210" width="56" height="22" rx="6" fill="#27272a" /></>)}
        {part('chassis', <rect x="60" y="52" width="150" height="156" rx="8" fill="#1f2937" />)}
        {part('blade', <path d="M210 44 L250 44 L250 216 L210 216 Z" fill="#d4d4d8" />)}
        {part('motor', <><rect x="100" y="56" width="40" height="30" rx="4" fill="#a16207" /><rect x="100" y="174" width="40" height="30" rx="4" fill="#a16207" /></>)}
        {part('battery', <rect x="70" y="100" width="46" height="60" rx="4" fill="#2563eb" />)}
        {part('controller', <rect x="124" y="96" width="34" height="68" rx="3" fill="#065f46" />)}
        {part('driver', <rect x="164" y="112" width="26" height="36" rx="3" fill="#7c3aed" />)}
        {part('distance', <><rect x="192" y="74" width="14" height="24" rx="2" fill="#ef4444" /><rect x="192" y="162" width="14" height="24" rx="2" fill="#ef4444" /></>)}
        {part('line', <><rect x="232" y="50" width="12" height="12" rx="2" fill="#facc15" /><rect x="232" y="198" width="12" height="12" rx="2" fill="#facc15" /></>)}
      </svg>
      <div className="min-h-28 rounded-xl border border-line bg-surface-2 p-4" aria-live="polite">
        {sel ? (
          <>
            <h3 className="font-bold text-primary-strong">{v[`names_${sel}`]}</h3>
            <p className="mt-1 text-sm text-muted">{v[sel]}</p>
          </>
        ) : (
          <p className="text-sm text-muted">{v.hint}</p>
        )}
      </div>
    </div>
  );
}
