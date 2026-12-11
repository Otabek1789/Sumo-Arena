'use client';

import { BookOpen, Blocks, FlaskConical, Swords, UserRound, Wrench, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { levelOf } from '@/core/progress';
import { useGame } from '@/stores/game';
import { Logo } from '../ui/logo';
import { LocaleSwitcher } from './LocaleSwitcher';

const NAV = [
  { href: '/academy', key: 'academy', icon: BookOpen },
  { href: '/garage', key: 'garage', icon: Wrench },
  { href: '/brain', key: 'brain', icon: Blocks },
  { href: '/arena', key: 'arena', icon: Swords },
  { href: '/lab', key: 'lab', icon: FlaskConical },
] as const;

export function Header() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const hydrated = useHydrated();
  const xp = useGame((s) => s.xp);
  const level = levelOf(xp).level;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        {t('skip')}
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
          <a href="/" className="flex items-center gap-2.5 rounded-lg pr-2" aria-label="Sumo Lab">
            <Logo />
            <span className="font-display text-base font-extrabold tracking-wide">
              SUMO<span className="text-primary">ARENA</span>
            </span>
          </a>

          <nav aria-label={t('main')} className="ml-2 hidden items-center gap-0.5 lg:flex">
            {NAV.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
                    active ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
                  )}
                >
                  <item.icon size={16} aria-hidden className={active ? 'text-primary' : undefined} />
                  {t(item.key)}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {hydrated && (
              <Link
                href="/profile"
                className="hidden items-center gap-3 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm sm:flex"
                aria-label={t('profile')}
              >
                <span className="flex items-center gap-1 font-semibold">
                  <Zap size={14} aria-hidden className="text-primary" />
                  {t('level', { level })}
                </span>
              </Link>
            )}
            <LocaleSwitcher />
          </div>
        </div>
      </header>

      {/* Mobil: pastki navigatsiya */}
      <nav
        aria-label={t('main')}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-bg/95 backdrop-blur-md lg:hidden"
      >
        {[...NAV, { href: '/profile', key: 'profile', icon: UserRound } as const].map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
                active ? 'text-primary' : 'text-muted',
              )}
            >
              <item.icon size={20} aria-hidden />
              {t(item.key)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
