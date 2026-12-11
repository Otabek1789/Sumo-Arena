'use client';

import { useEffect, useState } from 'react';
import { useGame } from '@/stores/game';

/**
 * Brauzerdagi saqlangan holat yuklab bo'linganini bildiradi.
 * Birinchi renderda doim false — shunda server va brauzer HTML'i bir xil chiqadi.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (useGame.persist.hasHydrated()) setHydrated(true);
    return useGame.persist.onFinishHydration(() => setHydrated(true));
  }, []);
  return hydrated;
}
