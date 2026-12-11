'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useHydrated } from '@/lib/useHydrated';
import { useGame } from '@/stores/game';

/** Saqlangan holat yuklangach, boshlang'ich robot va dasturni yaratadi (agar hali bo'lmasa). */
export function AppInit() {
  const t = useTranslations('defaults');
  const hydrated = useHydrated();
  const ensureDefaults = useGame((s) => s.ensureDefaults);
  const robotName = t('robotName');
  const programName = t('programName');

  useEffect(() => {
    if (hydrated) ensureDefaults(robotName, programName);
  }, [hydrated, ensureDefaults, robotName, programName]);

  return null;
}
