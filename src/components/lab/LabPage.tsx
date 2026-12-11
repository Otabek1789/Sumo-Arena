'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { buttonClass } from '../ui/button';
import { Card } from '../ui/card';
import type { Lang } from './kit';
import { LAB_COMPONENTS } from './components';
import { LAB_ITEMS, SECTIONS, labItem } from './registry';

export function LabIndex() {
  const t = useTranslations('nav');
  const tl = useTranslations('lab');
  const locale = useLocale() as Lang;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">{t('lab')}</h1>
      <p className="mt-1 max-w-2xl text-muted">{tl('subtitle', { n: LAB_ITEMS.length })}</p>
      {SECTIONS.map((s) => {
        const items = LAB_ITEMS.filter((x) => x.section === s.id);
        if (items.length === 0) return null;
        return (
          <section key={s.id} className="mt-10" aria-labelledby={`sec-${s.id}`}>
            <h2 id={`sec-${s.id}`} className="text-xl font-extrabold">{s.title[locale]}</h2>
            <p className="mt-1 text-sm text-muted">{s.text[locale]}</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((x, i) => (
                <li key={x.id}>
                  <Link href={`/lab/${x.id}`} className="group block h-full">
                    <Card className="flex h-full items-start gap-3 p-4 transition-colors group-hover:border-primary-deep group-hover:bg-surface-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 font-mono text-sm font-bold text-primary">{String(i + 1).padStart(2, '0')}</span>
                      <span>
                        <span className="block font-bold">{x.title[locale]}</span>
                        <span className="block text-sm text-muted">{x.short[locale]}</span>
                      </span>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function LabExperiment({ id }: { id: string }) {
  const t = useTranslations('nav');
  const tl = useTranslations('lab');
  const locale = useLocale() as Lang;
  const item = labItem(id);
  const Component = LAB_COMPONENTS[id];
  if (!item || !Component) return <p className="p-8 text-muted">{tl('notFound')}</p>;
  const siblings = LAB_ITEMS.filter((x) => x.section === item.section);
  const idx = siblings.findIndex((x) => x.id === id);
  const section = SECTIONS.find((s) => s.id === item.section);

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <Link href="/lab" className={buttonClass('ghost', 'sm', '-ml-2 mb-3')}>
          <ArrowLeft size={16} aria-hidden /> {t('lab')}
        </Link>
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{section?.title[locale]}</p>
        <nav aria-label={section?.title[locale]}>
          <ul className="space-y-1">
            {siblings.map((x, i) => (
              <li key={x.id}>
                <Link
                  href={`/lab/${x.id}`}
                  aria-current={x.id === id ? 'page' : undefined}
                  className={cn('flex gap-2 rounded-lg px-3 py-2 text-sm', x.id === id ? 'bg-primary/12 font-bold text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink')}
                >
                  <span className="font-mono text-xs text-dim">{String(i + 1).padStart(2, '0')}</span>
                  {x.title[locale]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className="min-w-0">
        <Link href="/lab" className={buttonClass('ghost', 'sm', '-ml-2 lg:hidden')}>
          <ArrowLeft size={16} aria-hidden /> {t('lab')}
        </Link>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">{section?.title[locale]}</p>
        <h1 className="mt-1 text-3xl font-extrabold">{item.title[locale]}</h1>
        <p className="mt-1 text-muted">{item.short[locale]}</p>
        <div className="mt-6">
          <Component />
        </div>
        <div className="mt-8 flex justify-between gap-3">
          {idx > 0 ? (
            <Link href={`/lab/${siblings[idx - 1].id}`} className={buttonClass('ghost')}>
              <ArrowLeft size={16} aria-hidden /> {siblings[idx - 1].title[locale]}
            </Link>
          ) : <span />}
          {idx < siblings.length - 1 && (
            <Link href={`/lab/${siblings[idx + 1].id}`} className={buttonClass('secondary')}>
              {siblings[idx + 1].title[locale]} <ArrowRight size={16} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
