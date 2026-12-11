'use client';

import { Languages } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { locales } from '@/i18n/routing';

const LABELS: Record<string, string> = { uz: "O'zbekcha", ru: 'Русский', en: 'English' };

export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations('nav');

  return (
    <label className="relative flex items-center">
      <span className="sr-only">{t('language')}</span>
      <Languages size={16} aria-hidden className="pointer-events-none absolute left-2.5 text-muted" />
      <select
        value={locale}
        onChange={(e) => router.replace(pathname, { locale: e.target.value })}
        className="h-9 cursor-pointer appearance-none rounded-lg border border-line bg-surface pl-8 pr-3 text-sm font-semibold uppercase text-ink hover:border-dim"
      >
        {locales.map((l) => (
          <option key={l} value={l} className="normal-case">
            {LABELS[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
