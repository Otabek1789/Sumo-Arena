'use client';

// "Sonar" bo'limi tajribalari uchun umumiy yordamchilar (tajriba emas — meta fayli yo'q).

import { useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/cn';
import { LAB } from '../kit';

export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** "{a}" ko'rinishidagi o'rinbosarlarni qiymatlar bilan almashtiradi */
export const tpl = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** '#rrggbb' rangni shaffoflik bilan qaytaradi */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1)})`;
}

const RM = '(prefers-reduced-motion: reduce)';
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(RM);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}

export function txt(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string = LAB.muted, align: CanvasTextAlign = 'left', size = 11, bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** HC-SR04 ning yuqoridan ko'rinishi; ang = 0 bo'lsa o'ngga qaraydi */
export function drawSensor(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  ctx.fillStyle = '#1e4fa3';
  ctx.beginPath();
  ctx.roundRect(-5, -24, 8, 48, 2);
  ctx.fill();
  for (const dy of [-12, 12]) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(3, dy - 9, 9, 18, 2);
    ctx.fill();
    ctx.fillStyle = '#3a3a46';
    ctx.fillRect(10, dy - 7, 2, 14);
  }
  ctx.restore();
}

/** Kichik savol: javob darhol tekshiriladi */
export function LabQuiz({ question, options, correct, right, wrong }: { question: string; options: string[]; correct: number; right: string; wrong: string }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <p className="text-sm font-bold text-ink">{question}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o, i) => (
          <button
            key={o}
            type="button"
            aria-pressed={pick === i}
            onClick={() => setPick(i)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-sm font-semibold',
              pick === i ? (i === correct ? 'border-ok text-ok' : 'border-primary text-primary-strong') : 'border-line text-muted hover:text-ink',
            )}
          >
            {o}
          </button>
        ))}
      </div>
      <p role="status" aria-live="polite" className={cn('mt-2 min-h-5 text-sm leading-relaxed', pick === correct ? 'text-ok' : 'text-warn')}>
        {pick === null ? '' : pick === correct ? right : wrong}
      </p>
    </div>
  );
}
