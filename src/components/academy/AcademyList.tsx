'use client';

import { CircleCheck, Clock, Lock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { LESSONS, lessonText } from '@/content/lessons';
import type { Locale } from '@/core/catalog';
import { levelOf } from '@/core/progress';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { isLessonComplete, useGame } from '@/stores/game';
import { Card, Chip, ProgressBar } from '../ui/card';

const UPCOMING = ['INTERMEDIATE', 'PRO'] as const;

export function AcademyList() {
  const t = useTranslations('academy');
  const locale = useLocale() as Locale;
  const hydrated = useHydrated();
  const lessons = useGame((s) => s.lessons);
  const xp = useGame((s) => s.xp);
  const lv = levelOf(hydrated ? xp : 0);
  const doneCount = hydrated ? LESSONS.filter((l) => isLessonComplete(lessons[l.slug])).length : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">{t('title')}</h1>
      <p className="mt-1 max-w-2xl text-muted">{t('subtitle')}</p>

      <Card className="mt-6 grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">{t('levelLine', { level: lv.level })} · <span className="font-mono">{hydrated ? xp : 0} XP</span></p>
          <ProgressBar value={lv.progress} className="mt-2" label={t('levelProgress')} />
        </div>
        <div>
          <p className="text-sm font-semibold">{t('courseLine', { done: doneCount, total: LESSONS.length })}</p>
          <ProgressBar value={doneCount / LESSONS.length} className="mt-2" label={t('courseProgress')} />
        </div>
      </Card>

      <h2 className="mt-10 text-xl font-extrabold">{t('tiers.BEGINNER')}</h2>
      <ol className="mt-4 space-y-3">
        {LESSONS.map((l) => {
          const text = lessonText(l.slug, locale);
          const st = lessons[l.slug];
          const done = hydrated && isLessonComplete(st);
          const started = hydrated && !!st?.theory;
          return (
            <li key={l.slug}>
              <Link href={`/academy/${l.slug}`} className="group block">
                <Card className={cn('flex items-center gap-4 p-4 transition-colors group-hover:border-primary-deep group-hover:bg-surface-2 sm:p-5', done && 'border-ok/40')}>
                  <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold', done ? 'bg-ok/15 text-ok' : 'bg-primary/12 text-primary')}>
                    {done ? <CircleCheck size={24} aria-hidden /> : l.order}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold">{text?.title}</span>
                    <span className="block text-sm text-muted">{text?.summary}</span>
                  </span>
                  <span className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
                    <Chip><Clock size={12} aria-hidden /> {t('minutes', { n: l.minutes })}</Chip>
                    {done ? <Chip className="border-ok/50 text-ok">{t('done')}</Chip> : started ? <Chip className="border-warn/50 text-warn">{t('inProgress')}</Chip> : null}
                  </span>
                </Card>
              </Link>
            </li>
          );
        })}
      </ol>

      {UPCOMING.map((tier) => (
        <section key={tier} className="mt-10">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-muted">
            <Lock size={18} aria-hidden /> {t(`tiers.${tier}`)}
          </h2>
          <p className="mt-1 text-sm text-dim">{t(`upcoming.${tier}`)}</p>
        </section>
      ))}
    </div>
  );
}
