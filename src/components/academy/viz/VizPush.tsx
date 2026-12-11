'use client';

import { useState } from 'react';

type V = Record<string, string>;

function Range({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs font-semibold text-muted">
      <span className="flex justify-between">
        {label}
        <span className="font-mono text-ink">
          {value} {unit}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-6 w-full" />
    </label>
  );
}

/** Ikki robot itarishuvi: F = μ·m·g */
export function VizPush({ v }: { v: V }) {
  const [m1, setM1] = useState(300);
  const [mu1, setMu1] = useState(0.9);
  const [m2, setM2] = useState(300);
  const [mu2, setMu2] = useState(0.9);
  const f1 = Math.round(mu1 * (m1 / 1000) * 9.81 * 100) / 100;
  const f2 = Math.round(mu2 * (m2 / 1000) * 9.81 * 100) / 100;
  const diff = f1 - f2;
  const shift = Math.max(-90, Math.min(90, diff * 45));
  const verdict = Math.abs(diff) < 0.05 ? v.equal : diff > 0 ? v.redWins : v.whiteWins;
  const size = (m: number) => 44 + (m / 500) * 30;

  return (
    <div>
      <svg viewBox="0 0 400 150" className="w-full rounded-xl bg-bg" role="img" aria-label={verdict}>
        <rect x="0" y="118" width="400" height="32" fill="#141418" />
        <rect x="0" y="116" width="14" height="4" fill="#f5f5f6" />
        <rect x="386" y="116" width="14" height="4" fill="#f5f5f6" />
        <g style={{ transform: `translateX(${shift}px)`, transition: 'transform 0.5s ease-out' }}>
          <rect x={200 - size(m1)} y={118 - size(m1) * 0.6} width={size(m1)} height={size(m1) * 0.6} rx="5" fill="#ff2d46" />
          <rect x={200} y={118 - size(m2) * 0.6} width={size(m2)} height={size(m2) * 0.6} rx="5" fill="#e4e4e7" />
          <text x={200 - size(m1) / 2} y={118 - size(m1) * 0.6 - 8} textAnchor="middle" fontSize="12" fontWeight="700" fill="#ff5468">{f1} N →</text>
          <text x={200 + size(m2) / 2} y={118 - size(m2) * 0.6 - 8} textAnchor="middle" fontSize="12" fontWeight="700" fill="#e4e4e7">← {f2} N</text>
        </g>
      </svg>
      <p className="mt-3 text-center text-sm font-bold" aria-live="polite">{verdict}</p>
      <p className="text-center font-mono text-xs text-muted">{v.formula}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <fieldset className="space-y-2 rounded-xl border border-primary-deep p-3">
          <legend className="px-1 text-sm font-bold text-primary-strong">{v.red}</legend>
          <Range label={v.mass} value={m1} min={100} max={500} step={10} unit="g" onChange={setM1} />
          <Range label={v.mu} value={mu1} min={0.5} max={1.5} step={0.1} unit="" onChange={setMu1} />
        </fieldset>
        <fieldset className="space-y-2 rounded-xl border border-line p-3">
          <legend className="px-1 text-sm font-bold">{v.white}</legend>
          <Range label={v.mass} value={m2} min={100} max={500} step={10} unit="g" onChange={setM2} />
          <Range label={v.mu} value={mu2} min={0.5} max={1.5} step={0.1} unit="" onChange={setMu2} />
        </fieldset>
      </div>
    </div>
  );
}
