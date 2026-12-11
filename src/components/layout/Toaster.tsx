'use client';

import { Award, Coins, Info, TrendingUp, TriangleAlert, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useGame, type Toast } from '@/stores/game';

const ICONS = { xp: Zap, coins: Coins, badge: Award, level: TrendingUp, info: Info, error: TriangleAlert };

function ToastItem({ toast }: { toast: Toast }) {
  const t = useTranslations('toasts');
  const tb = useTranslations('badges');
  const dismiss = useGame((s) => s.dismissToast);
  const Icon = ICONS[toast.kind];

  useEffect(() => {
    const id = setTimeout(() => dismiss(toast.id), 4200);
    return () => clearTimeout(id);
  }, [toast.id, dismiss]);

  const text =
    toast.kind === 'badge'
      ? t('badge', { name: tb(`${toast.params?.code}.name`) })
      : t(toast.key, toast.params as Record<string, string | number>);

  return (
    <div className="animate-rise pointer-events-auto flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm font-semibold shadow-xl">
      <Icon size={18} aria-hidden className={toast.kind === 'coins' ? 'text-warn' : 'text-primary'} />
      {text}
    </div>
  );
}

export function Toaster() {
  const toasts = useGame((s) => s.toasts);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:pr-6"
    >
      {toasts.slice(-4).map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
