'use client';

import * as Icons from 'lucide-react';
import { Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LESSONS } from '@/content/lessons';
import { BADGES, levelOf } from '@/core/progress';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { isLessonComplete, useGame } from '@/stores/game';
import { Card, ProgressBar } from '../ui/card';

export function ProfileView() {
  const t = useTranslations('auth');
  const tb = useTranslations('badges');
  const hydrated = useHydrated();
  const s = useGame();
  const lv = levelOf(hydrated ? s.xp : 0);
  const lessonsDone = hydrated ? LESSONS.filter((l) => isLessonComplete(s.lessons[l.slug])).length : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{t('progressTitle')}</h1>
          <p className="mt-1 text-muted">{t('progressText')}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5 sm:col-span-2">
          <p className="flex items-center gap-2 text-sm font-semibold"><Zap size={16} aria-hidden className="text-primary" /> {t('level', { level: lv.level })} · <span className="font-mono">{hydrated ? s.xp : 0} XP</span></p>
          <ProgressBar value={lv.progress} className="mt-3" label={t('levelProgress')} />
          <p className="mt-2 text-xs text-muted">{t('toNext', { xp: Math.max(0, lv.span - lv.into) })}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">{t('lessons')}</p>
          <p className="mt-1 font-mono text-2xl font-bold">{lessonsDone} <span className="text-sm font-normal text-muted">/ {LESSONS.length}</span></p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted">{t('wins')}</p>
          <p className="mt-1 font-mono text-2xl font-bold">{hydrated ? s.stats.wins : 0} <span className="text-sm font-normal text-muted">/ {hydrated ? s.stats.matches : 0}</span></p>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {[[t('robots'), hydrated ? s.robots.length : 0], [t('programs'), hydrated ? s.programs.length : 0]].map(([k, v]) => (
          <Card key={String(k)} className="p-5">
            <p className="text-sm text-muted">{k}</p>
            <p className="mt-1 font-mono text-2xl font-bold">{v}</p>
          </Card>
        ))}
      </div>

      <h2 className="mt-10 text-xl font-extrabold">{t('badges')}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {BADGES.map((b) => {
          const has = hydrated && !!s.badges[b.code];
          const Icon = (Icons as unknown as Record<string, Icons.LucideIcon>)[b.icon];
          return (
            <li key={b.code}>
              <Card className={cn('flex items-center gap-3 p-4', has ? 'border-primary-deep' : 'opacity-55')}>
                <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', has ? 'bg-primary text-white' : 'bg-surface-3 text-dim')}>
                  <Icon size={22} aria-hidden />
                </span>
                <span>
                  <span className="block text-sm font-bold">{tb(`${b.code}.name`)}</span>
                  <span className="block text-xs text-muted">{tb(`${b.code}.text`)}</span>
                  <span className="sr-only">{has ? t('earned') : t('locked')}</span>
                </span>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
