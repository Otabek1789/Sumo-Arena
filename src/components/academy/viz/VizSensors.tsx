'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';

const KINDS = { ir: { max: 30, fov: 8 }, tof: { max: 100, fov: 22 }, us: { max: 150, fov: 30 } } as const;
type Kind = keyof typeof KINDS;

/** Yuqoridan ko'rinish: masofa sensori konusi va chiziq sensorlari (1 px = 0,25 sm) */
export function VizSensors({ v }: { v: Record<string, string> }) {
  const [kind, setKind] = useState<Kind>('ir');
  const [ox, setOx] = useState(0);
  const [oy, setOy] = useState(20);
  const [heading, setHeading] = useState(0);
  const [ry, setRy] = useState(0);
  const S = 4; // px / sm
  const cx = 160;
  const R = 38.5 * S;
  const cy = 170;
  const robotY = cy - ry * S; // robot markazi
  const sensor = { x: cx, y: robotY - 5 * S };
  const opp = { x: cx + ox * S, y: robotY - (5 + oy) * S };
  const dx = (opp.x - sensor.x) / S;
  const dy = (sensor.y - opp.y) / S;
  const dist = Math.max(0, Math.hypot(dx, dy) - 5);
  const ang = (Math.atan2(dx, dy) * 180) / Math.PI - heading;
  const k = KINDS[kind];
  const halfWidth = (Math.atan2(5, Math.max(dist, 1)) * 180) / Math.PI;
  const seen = dist <= k.max && Math.abs(ang) <= k.fov / 2 + halfWidth;
  const len = k.max * S;
  const half = (k.fov / 2) * (Math.PI / 180);
  const dir = (heading * Math.PI) / 180;
  const p = (a: number) => `${sensor.x + Math.sin(a) * len},${sensor.y - Math.cos(a) * len}`;
  const lineAt = (sx: number) => {
    const px = cx + sx * S;
    const py = robotY - 5 * S;
    const d = Math.hypot(px - cx, py - cy);
    return d >= R - 2.5 * S && d <= R;
  };
  const left = lineAt(-4);
  const right = lineAt(4);

  return (
    <div className="grid gap-5 md:grid-cols-[1.1fr_1fr]">
      <svg viewBox="0 0 320 340" className="w-full rounded-xl bg-bg" role="img" aria-label={`${v.reading}: ${seen ? `${Math.round(dist)} ${v.cm}` : v.nothing}`}>
        <circle cx={cx} cy={cy} r={R} fill="#f5f5f6" />
        <circle cx={cx} cy={cy} r={R - 2.5 * S} fill="#0d0d10" />
        <path d={`M${sensor.x},${sensor.y} L${p(dir - half)} L${p(dir + half)} Z`} fill={seen ? 'rgb(255 45 70 / 0.4)' : 'rgb(96 165 250 / 0.22)'} />
        <rect x={opp.x - 5 * S} y={opp.y - 5 * S} width={10 * S} height={10 * S} rx="4" fill="#a1a1aa" />
        <g transform={`rotate(${heading} ${cx} ${robotY})`}>
          <rect x={cx - 5 * S} y={robotY - 5 * S} width={10 * S} height={10 * S} rx="4" fill="#ff2d46" />
          <rect x={cx - 4 * S - 3} y={robotY - 5 * S} width="6" height="6" fill={left ? '#ffffff' : '#facc15'} stroke="#000" />
          <rect x={cx + 4 * S - 3} y={robotY - 5 * S} width="6" height="6" fill={right ? '#ffffff' : '#facc15'} stroke="#000" />
        </g>
      </svg>
      <div className="space-y-3">
        <div role="group" aria-label={v.kind} className="flex gap-2">
          {(Object.keys(KINDS) as Kind[]).map((x) => (
            <button key={x} type="button" aria-pressed={kind === x} onClick={() => setKind(x)} className={cn('rounded-lg border px-3 py-1.5 text-sm font-bold', kind === x ? 'border-primary bg-primary text-white' : 'border-line bg-surface-2 text-muted')}>
              {v[x]}
            </button>
          ))}
        </div>
        {([[v.oppX, ox, -30, 30, setOx], [v.oppY, oy, 8, 60, setOy], [v.heading, heading, -60, 60, setHeading], [v.robotY, ry, 0, 34, setRy]] as const).map(([label, val, min, max, set]) => (
          <label key={label} className="block text-xs font-semibold text-muted">
            <span className="flex justify-between">{label}<span className="font-mono text-ink">{val}</span></span>
            <input type="range" min={min} max={max} value={val} onChange={(e) => set(Number(e.target.value))} className="mt-1 h-6 w-full" />
          </label>
        ))}
        <div className="rounded-xl border border-line bg-surface-2 p-3 text-sm" aria-live="polite">
          <p>{v.reading}: <b className={seen ? 'text-primary-strong' : 'text-muted'}>{seen ? `${Math.round(dist)} ${v.cm}` : v.nothing}</b></p>
          <p className="mt-1">{v.lineL}: <b>{left ? v.white : v.black}</b></p>
          <p>{v.lineR}: <b>{right ? v.white : v.black}</b></p>
        </div>
      </div>
    </div>
  );
}
