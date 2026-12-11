'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { PARTS, type Locale, type Part, type PartCategory } from '@/core/catalog';
import { cn } from '@/lib/cn';
import { specChips } from '../garage/PartList';
import { PartThumb } from '../three/PartThumb';
import { modelIdFor } from '../three/realParts';
import { LabNote, useLabText, type LabText } from './kit';

const TEXT: LabText<Record<string, string>> = {
  uz: { all: 'Hammasi', price: 'Narxi', free: 'bepul', coins: 'tanga', classes: 'Sinflar', compare: "Solishtirish ko'rsatkichi", noteTitle: 'Detal tanlash — doim murosa', note: "Har bir detalda yutuq bilan birga to'lov ham bor: kuchli motor og'irroq va ko'proq tok talab qiladi, keng shina robot enini oshiradi, po'lat shassi boshqa detallarga kam gramm qoldiradi. Garajda detalni almashtirganda radar-diagramma qanday o'zgarishini kuzating." },
  ru: { all: 'Все', price: 'Цена', free: 'бесплатно', coins: 'монет', classes: 'Классы', compare: 'Показатель для сравнения', noteTitle: 'Выбор детали — всегда компромисс', note: 'У каждой детали вместе с выигрышем есть цена: мощный мотор тяжелее и требует больше тока, широкая шина увеличивает ширину робота, стальное шасси оставляет меньше граммов остальным деталям. Меняя деталь в Гараже, следите за радар-диаграммой.' },
  en: { all: 'All', price: 'Price', free: 'free', coins: 'coins', classes: 'Classes', compare: 'Comparison metric', noteTitle: 'Choosing a part is always a trade-off', note: 'Every part has a cost along with its benefit: a strong motor is heavier and draws more current, a wide tyre widens the robot, a steel chassis leaves fewer grams for everything else. Swap a part in the Garage and watch how the radar chart changes.' },
};

const CATS: PartCategory[] = ['chassis', 'motor', 'wheel', 'blade', 'distance', 'line', 'controller', 'driver', 'battery', 'magnet'];

/** Toifa ichida solishtirish uchun asosiy son */
function metric(p: Part): number {
  switch (p.category) {
    case 'motor': return p.stallTorqueMNm;
    case 'wheel': return p.mu;
    case 'distance': return p.maxMm;
    case 'battery': return (p.capacityMah * p.cRating) / 1000;
    case 'driver': return p.maxCurrentA;
    case 'controller': return p.clockMHz;
    case 'magnet': return p.forceN;
    case 'blade': return p.lengthMm;
    default: return p.massG;
  }
}

export default function PartsLibrary() {
  const t = useLabText(TEXT);
  const tg = useTranslations('garage');
  const locale = useLocale() as Locale;
  const [cat, setCat] = useState<PartCategory | 'all'>('all');
  const list = PARTS.filter((p) => cat === 'all' || p.category === cat);

  return (
    <div className="space-y-4">
      <div role="group" aria-label={tg('tabsLabel')} className="flex flex-wrap gap-1.5">
        {(['all', ...CATS] as const).map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cn('rounded-lg border px-3 py-1.5 text-sm font-semibold', cat === c ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-muted hover:text-ink')}>
            {c === 'all' ? t.all : tg(`cat.${c}`)}
          </button>
        ))}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => {
          const peers = PARTS.filter((x) => x.category === p.category);
          const max = Math.max(...peers.map(metric));
          return (
            <li key={p.sku} className="flex flex-col rounded-2xl border border-line bg-surface p-4">
              <PartThumb modelId={modelIdFor(p)} alt="" className="mb-3 aspect-[4/3] w-full" />
              <p className="text-[11px] font-bold uppercase tracking-widest text-primary">{tg(`cat.${p.category}`)}</p>
              <h3 className="mt-1 font-bold">{p.name[locale]}</h3>
              <p className="mt-1 flex-1 text-sm text-muted">{p.desc[locale]}</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {specChips(p, tg).map((c) => (
                  <li key={c} className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] text-muted">{c}</li>
                ))}
              </ul>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`${t.compare}: ${Math.round((metric(p) / max) * 100)}%`}>
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (metric(p) / max) * 100)}%` }} />
              </div>
              <p className="mt-2 flex justify-between text-xs text-muted">
                <span>{t.classes}: {p.classes.join(', ')}</span>
                <span>{t.free}</span>
              </p>
            </li>
          );
        })}
      </ul>
      <LabNote title={t.noteTitle}>{t.note}</LabNote>
    </div>
  );
}
