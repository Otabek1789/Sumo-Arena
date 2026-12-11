'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';

/** Holat mashinasi: sensor signallari → holat → motorlar */
export function VizStates({ v }: { v: Record<string, string> }) {
  const [line, setLine] = useState(false);
  const [opp, setOpp] = useState(false);
  const state = line ? 'escape' : opp ? 'attack' : 'search';
  const motors = { search: [40, -40], attack: [100, 100], escape: [-80, -80] }[state];
  const box = (id: 'search' | 'attack' | 'escape', x: number) => (
    <g>
      <rect x={x} y="40" width="110" height="70" rx="12" fill={state === id ? '#ff2d46' : '#191920'} stroke={state === id ? '#ffffff' : '#2c2c37'} strokeWidth="2" style={{ transition: 'fill 0.25s' }} />
      <text x={x + 55} y="70" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f5f5f6">{v[id]}</text>
      <text x={x + 55} y="90" textAnchor="middle" fontSize="8.5" fill={state === id ? '#fff' : '#a3a3ae'}>{v[`${id}Text`]}</text>
    </g>
  );
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        {([[v.line, line, setLine], [v.opponent, opp, setOpp]] as const).map(([label, on, set]) => (
          <button key={label} type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className={cn('flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold', on ? 'border-primary bg-primary/15 text-ink' : 'border-line bg-surface-2 text-muted')}>
            <span className={cn('h-3 w-3 rounded-full', on ? 'bg-primary' : 'bg-surface-3')} />
            {label}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 400 150" className="w-full rounded-xl bg-bg" role="img" aria-label={`${v[state]}: ${v[`${state}Text`]}`}>
        {box('search', 15)}
        {box('attack', 145)}
        {box('escape', 275)}
        <path d="M125 65 H145 M145 85 H125 M255 65 H275 M275 85 H255" stroke="#6f6f7c" strokeWidth="2" />
      </svg>
      <p className="mt-3 text-sm" aria-live="polite">
        {v.motors}: <span className="font-mono font-bold">{v.left} {motors[0]} · {v.right} {motors[1]}</span>
      </p>
      {line && opp && <p className="mt-1 text-sm text-warn">{v.priority}</p>}
    </div>
  );
}
