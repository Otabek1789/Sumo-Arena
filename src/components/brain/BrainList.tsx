'use client';

import { Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { useGame } from '@/stores/game';
import { Button, buttonClass } from '../ui/button';
import { Card, Chip } from '../ui/card';

export function BrainList() {
  const t = useTranslations('brain');
  const tc = useTranslations('common');
  const td = useTranslations('defaults');
  const hydrated = useHydrated();
  const router = useRouter();
  const programs = useGame((s) => s.programs);
  const activeId = useGame((s) => s.activeProgramId);
  const createProgram = useGame((s) => s.createProgram);
  const duplicateProgram = useGame((s) => s.duplicateProgram);
  const deleteProgram = useGame((s) => s.deleteProgram);
  const setActiveProgram = useGame((s) => s.setActiveProgram);

  const create = (template: 'starter' | 'empty') => {
    const id = createProgram(td('newProgram'), template);
    router.push(`/brain/${id}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{t('title')}</h1>
          <p className="mt-1 max-w-2xl text-muted">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => create('empty')}>
            <Plus size={16} aria-hidden /> {t('newEmpty')}
          </Button>
          <Button onClick={() => create('starter')}>
            <Plus size={16} aria-hidden /> {t('newStarter')}
          </Button>
        </div>
      </div>

      {!hydrated ? (
        <p className="mt-10 text-muted">{tc('loading')}</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {programs.map((p) => {
            const active = p.id === activeId;
            const last = p.versions[p.versions.length - 1];
            return (
              <li key={p.id}>
                <Card className={cn('flex h-full flex-col p-5', active && 'border-primary-deep')}>
                  <h2 className="truncate text-lg font-bold">{p.name}</h2>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Chip>{t('modeBlocks')}</Chip>
                    <Chip>{tc('version', { v: last.v })}</Chip>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Link href={`/brain/${p.id}`} className={buttonClass('primary', 'sm')}>
                      <Pencil size={14} aria-hidden /> {t('edit')}
                    </Link>
                    <Button size="sm" variant="secondary" aria-pressed={active} onClick={() => setActiveProgram(p.id)}>
                      <Star size={14} aria-hidden className={active ? 'fill-warn text-warn' : undefined} />
                      {active ? t('active') : t('makeActive')}
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={`${tc('duplicate')}: ${p.name}`} onClick={() => duplicateProgram(p.id, `${p.name} (${tc('copySuffix')})`)}>
                      <Copy size={14} aria-hidden />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`${tc('delete')}: ${p.name}`}
                      disabled={programs.length <= 1}
                      onClick={() => {
                        if (window.confirm(tc('confirmDelete'))) deleteProgram(p.id);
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
