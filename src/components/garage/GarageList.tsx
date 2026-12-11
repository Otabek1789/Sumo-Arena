'use client';

import { Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { BUILDABLE_CLASSES, CLASSES, validateBuild, type WeightClass } from '@/core/catalog';
import { Link, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { latestBuild, useGame } from '@/stores/game';
import { Button, buttonClass } from '../ui/button';
import { Card, Chip } from '../ui/card';

export function GarageList() {
  const t = useTranslations('garage');
  const tc = useTranslations('common');
  const td = useTranslations('defaults');
  const tcl = useTranslations('classes');
  const hydrated = useHydrated();
  const router = useRouter();
  const robots = useGame((s) => s.robots);
  const activeId = useGame((s) => s.activeRobotId);
  const createRobot = useGame((s) => s.createRobot);
  const duplicateRobot = useGame((s) => s.duplicateRobot);
  const deleteRobot = useGame((s) => s.deleteRobot);
  const setActiveRobot = useGame((s) => s.setActiveRobot);
  const [cls, setCls] = useState<WeightClass>('MINI');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{t('title')}</h1>
          <p className="mt-1 max-w-2xl text-muted">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <fieldset className="flex rounded-lg border border-line bg-surface p-1">
            <legend className="sr-only">{t('chooseClass')}</legend>
            {BUILDABLE_CLASSES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cls === c}
                onClick={() => setCls(c)}
                className={cn('rounded-md px-3 py-1.5 text-sm font-semibold', cls === c ? 'bg-surface-3 text-ink' : 'text-muted')}
              >
                {tcl(`${c}.name`)}
              </button>
            ))}
          </fieldset>
          <Button
            onClick={() => {
              const id = createRobot(td('newRobot'), cls);
              router.push(`/garage/${id}`);
            }}
          >
            <Plus size={16} aria-hidden /> {t('newRobot')}
          </Button>
        </div>
      </div>

      {!hydrated ? (
        <p className="mt-10 text-muted">{tc('loading')}</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {robots.map((r) => {
            const build = latestBuild(r);
            const check = validateBuild(build);
            const s = check.stats;
            const active = r.id === activeId;
            return (
              <li key={r.id}>
                <Card className={cn('flex h-full flex-col p-5', active && 'border-primary-deep')}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold">{r.name}</h2>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <Chip>{tcl(`${r.weightClass}.name`)}</Chip>
                        <Chip>{tc('version', { v: r.versions[r.versions.length - 1].v })}</Chip>
                        {!check.valid && <Chip className="border-primary-deep text-primary-strong">{t('invalidShort')}</Chip>}
                      </div>
                    </div>
                    <span
                      aria-hidden
                      className="h-10 w-10 shrink-0 rounded-lg border border-line"
                      style={{ background: `linear-gradient(135deg, ${build.color} 60%, ${build.accent} 60%)` }}
                    />
                  </div>
                  {s && (
                    <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-surface-2 p-2">
                        <dt className="text-muted">{t('mass')}</dt>
                        <dd className="font-mono text-sm font-bold">
                          {s.massG}/{CLASSES[r.weightClass].maxMassG}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-surface-2 p-2">
                        <dt className="text-muted">{t('stat.speed')}</dt>
                        <dd className="font-mono text-sm font-bold">{s.maxSpeedMs}</dd>
                      </div>
                      <div className="rounded-lg bg-surface-2 p-2">
                        <dt className="text-muted">{t('stat.push')}</dt>
                        <dd className="font-mono text-sm font-bold">{s.pushForceN}</dd>
                      </div>
                    </dl>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
                    <Link href={`/garage/${r.id}`} className={buttonClass('primary', 'sm')}>
                      <Pencil size={14} aria-hidden /> {t('edit')}
                    </Link>
                    <Button size="sm" variant="secondary" aria-pressed={active} onClick={() => setActiveRobot(r.id)}>
                      <Star size={14} aria-hidden className={active ? 'fill-warn text-warn' : undefined} />
                      {active ? t('active') : t('makeActive')}
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`${tc('duplicate')}: ${r.name}`} onClick={() => duplicateRobot(r.id, `${r.name} (${tc('copySuffix')})`)}>
                      <Copy size={14} aria-hidden />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`${tc('delete')}: ${r.name}`}
                      disabled={robots.length <= 1}
                      onClick={() => {
                        if (window.confirm(tc('confirmDelete'))) deleteRobot(r.id);
                      }}
                    >
                      <Trash2 size={14} aria-hidden />
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
