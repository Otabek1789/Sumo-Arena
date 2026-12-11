'use client';

// Laboratoriya tajribalari uchun umumiy "qurilish bloklari".
// Har bir tajriba o'z matnlarini uch tilda o'zi bilan olib yuradi (useLabText).

import { useLocale } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type Lang = 'uz' | 'ru' | 'en';
export type LabText<T extends Record<string, string>> = { uz: T; ru: T; en: T };

/** Joriy tildagi matnlar; tarjimasi bo'lmagan kalit o'zbekchadan olinadi. */
export function useLabText<T extends Record<string, string>>(text: LabText<T>): T {
  const locale = useLocale() as Lang;
  return { ...text.uz, ...(text[locale] ?? {}) };
}

export function LabSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block text-xs font-semibold text-muted">
      <span className="flex justify-between gap-2">
        <span>{label}</span>
        <span className="font-mono text-ink">
          {Math.round(value * 100) / 100}
          {unit ? ` ${unit}` : ''}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-6 w-full cursor-pointer" />
    </label>
  );
}

export function LabSeg<V extends string>({ label, options, value, onChange }: { label: string; options: { value: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-xs font-semibold text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-surface p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn('flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold', value === o.value ? 'bg-primary text-white' : 'text-muted hover:text-ink')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function LabCheck({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-primary" />
      {label}
    </label>
  );
}

export function LabStat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn('font-mono text-lg font-bold', tone === 'ok' && 'text-ok', tone === 'warn' && 'text-warn', tone === 'bad' && 'text-primary-strong')}>{value}</p>
    </div>
  );
}

/** Tushuntirish matni bloki */
export function LabNote({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4 text-sm leading-relaxed text-ink/90">
      {title && <h3 className="mb-1 font-bold text-ink">{title}</h3>}
      {children}
    </div>
  );
}

/** Tajriba maketi: chapda sahna, o'ngda boshqaruv; pastda izoh */
export function LabLayout({ stage, controls, notes }: { stage: ReactNode; controls: ReactNode; notes?: ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-2xl border border-line bg-bg lg:sticky lg:top-20">{stage}</div>
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-4">{controls}</div>
      </div>
      {notes}
    </div>
  );
}

/**
 * Animatsiyali 2D sahna (canvas). draw har kadrda chaqiriladi:
 *   ctx — chizish konteksti (koordinatalar CSS piksellarda: 0..w, 0..h)
 *   t   — boshlanganidan beri o'tgan vaqt (s), dt — kadr oralig'i (s)
 * `aspect` — kenglikning balandlikka nisbati. `label` — ekran o'quvchilar uchun tavsif.
 */
export function LabCanvas({
  draw,
  aspect = 16 / 10,
  label,
  onPointer,
}: {
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => void;
  aspect?: number;
  label: string;
  onPointer?: (x: number, y: number, w: number, h: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const start = last;
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      drawRef.current(ctx, w, h, (now - start) / 1000, dt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const pointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onPointer || (e.type === 'pointermove' && e.buttons === 0)) return;
    const r = e.currentTarget.getBoundingClientRect();
    onPointer(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  };

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      onPointerDown={pointer}
      onPointerMove={pointer}
      className={cn('block w-full', onPointer && 'cursor-crosshair touch-none')}
      style={{ aspectRatio: String(aspect) }}
    />
  );
}

/** Sahnalarda ishlatiladigan ranglar (dizayn tizimi bilan mos) */
export const LAB = {
  bg: '#08080a',
  grid: '#1b1b22',
  line: '#2c2c37',
  ink: '#f5f5f6',
  muted: '#a3a3ae',
  dim: '#6f6f7c',
  primary: '#ff2d46',
  ok: '#34d399',
  warn: '#fbbf24',
  info: '#60a5fa',
  dohyo: '#0d0d10',
  border: '#f5f5f6',
} as const;
