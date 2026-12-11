'use client';

import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { partsOf, type Locale, type Part, type PartCategory, type WeightClass } from '@/core/catalog';
import { cn } from '@/lib/cn';
import { PartThumb } from '../three/PartThumb';
import { modelIdFor } from '../three/realParts';

type T = ReturnType<typeof useTranslations>;

/** Detalning asosiy xususiyatlari (qisqa yorliqlar) */
export function specChips(p: Part, t: T): string[] {
  const out: string[] = [`${p.massG} ${t('units.g')}`];
  switch (p.category) {
    case 'chassis':
      out.push(`${p.lengthMm}×${p.widthMm}×${p.heightMm} ${t('units.mm')}`, t(`materials.${p.material}`));
      break;
    case 'motor':
      out.push(`${p.rpm} ${t('units.rpm')}`, `${p.stallTorqueMNm} ${t('units.mNm')}`, `${p.voltage} ${t('units.v')}`, `${p.stallCurrentA} ${t('units.a')}`);
      break;
    case 'wheel':
      out.push(`⌀ ${p.diameterMm} ${t('units.mm')}`, `${t('specs.width')} ${p.widthMm} ${t('units.mm')}`, `μ ${p.mu}`);
      break;
    case 'blade':
      out.push(`${t('specs.length')} ${p.lengthMm} ${t('units.mm')}`, `μ ${p.mu}`);
      break;
    case 'distance':
      out.push(`${p.minMm / 10}–${p.maxMm / 10} ${t('units.cm')}`, `${p.fovDeg}°`, `${p.rateHz} ${t('units.hz')}`);
      break;
    case 'controller':
      out.push(`${p.clockMHz} ${t('units.mhz')}`, t('specs.sensorsMax', { n: p.maxDistanceSensors }));
      break;
    case 'driver':
      out.push(`${p.maxCurrentA} ${t('units.a')}`, `≤ ${p.maxVoltage} ${t('units.v')}`);
      break;
    case 'battery':
      out.push(`${p.voltage} ${t('units.v')}`, `${p.capacityMah} ${t('units.mah')}`, `${Math.round((p.capacityMah * p.cRating) / 100) / 10} ${t('units.a')}`);
      break;
    case 'magnet':
      out.push(`${p.forceN} ${t('units.n')}`);
      break;
    default:
      break;
  }
  return out;
}

interface Props<C extends PartCategory> {
  category: C;
  weightClass: WeightClass;
  selected: string | null;
  onSelect: (sku: string | null) => void;
  allowNone?: boolean;
  legend: string;
}

/** Detal variantlari: har biri haqiqiy 3D model rasmi va xususiyatlari bilan. Hamma detal tekin. */
export function PartList<C extends PartCategory>({ category, weightClass, selected, onSelect, allowNone, legend }: Props<C>) {
  const t = useTranslations('garage');
  const locale = useLocale() as Locale;
  const parts = partsOf(category, weightClass);

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold text-ink">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {allowNone && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-pressed={selected === null}
            className={cn(
              'flex min-h-24 items-center justify-center rounded-2xl border border-dashed px-3 py-2.5 text-sm font-semibold',
              selected === null ? 'border-primary bg-primary/10 text-ink' : 'border-line bg-surface-2 text-muted hover:border-dim',
            )}
          >
            {t('none')}
          </button>
        )}
        {parts.map((p) => {
          const active = selected === p.sku;
          return (
            <button
              key={p.sku}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(p.sku)}
              className={cn(
                'group relative flex gap-3 rounded-2xl border p-2.5 text-left transition-colors',
                active ? 'border-primary bg-primary/10' : 'border-line bg-surface-2 hover:border-dim',
              )}
            >
              <PartThumb modelId={modelIdFor(p)} alt="" className="h-20 w-20" />
              <span className="min-w-0 flex-1">
                <span className="block pr-6 text-sm font-bold leading-tight">{p.name[locale]}</span>
                <span className="mt-1 line-clamp-2 block text-xs text-muted">{p.desc[locale]}</span>
                <span className="mt-1.5 flex flex-wrap gap-1">
                  {specChips(p, t).map((c) => (
                    <span key={c} className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[10.5px] text-muted">
                      {c}
                    </span>
                  ))}
                </span>
              </span>
              {active && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white">
                  <Check size={13} aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
