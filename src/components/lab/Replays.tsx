'use client';

import { Play, Trash2 } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { useReplays } from '@/stores/replays';
import { ReplayPlayer } from '../arena/ReplayPlayer';
import { Button } from '../ui/button';
import { LabNote, useLabText, type LabText } from './kit';

const TEXT: LabText<Record<string, string>> = {
  uz: { empty: "Hali saqlangan jang yo'q. Arenada jang o'tkazing — oxirgi 8 ta jang shu yerda paydo bo'ladi.", watch: "Ko'rish", remove: "O'chirish", draw: 'Durang', noteTitle: 'Replay qanday ishlaydi', note: "Replay video emas: unda faqat boshlang'ich holat (seed, ikki robot) va har lahzadagi motor buyruqlari saqlanadi. Ko'rish paytida fizika qaytadan hisoblanadi va natija aynan takrorlanadi — bu deterministik simulyatsiya deyiladi. Shuning uchun jangni istalgan kameradan va sekinlashtirib ko'rish mumkin." },
  ru: { empty: 'Сохранённых боёв пока нет. Проведите бой на арене — последние 8 боёв появятся здесь.', watch: 'Смотреть', remove: 'Удалить', draw: 'Ничья', noteTitle: 'Как работает повтор', note: 'Повтор — не видео: в нём хранятся только начальное состояние (seed, два робота) и команды моторов в каждый момент. При просмотре физика считается заново и результат повторяется в точности — это называется детерминированной симуляцией. Поэтому бой можно смотреть с любой камеры и в замедлении.' },
  en: { empty: 'No saved matches yet. Fight in the arena — your last 8 matches will appear here.', watch: 'Watch', remove: 'Delete', draw: 'Draw', noteTitle: 'How replays work', note: 'A replay is not a video: it stores only the initial state (seed, two robots) and the motor commands at every instant. When you watch it the physics is recomputed and the outcome repeats exactly — this is called deterministic simulation. That is why you can watch from any camera and in slow motion.' },
};

export default function Replays() {
  const t = useLabText(TEXT);
  const locale = useLocale();
  const items = useReplays((s) => s.items);
  const remove = useReplays((s) => s.remove);
  const [id, setId] = useState<string | null>(null);
  const current = items.find((x) => x.id === id) ?? null;

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-muted">{t.empty}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((x) => (
            <li key={x.id} className={cn('flex items-center gap-3 rounded-xl border bg-surface p-4', x.id === id ? 'border-primary' : 'border-line')}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{x.names[0]} — {x.names[1]}</p>
                <p className="text-xs text-muted">
                  <span className="font-mono text-ink">{x.result.yuko[0]} : {x.result.yuko[1]}</span>
                  {x.result.winner === null ? ` · ${t.draw}` : ''} · {new Date(x.at).toLocaleString(locale)}
                </p>
              </div>
              <Button size="sm" onClick={() => setId(x.id)}>
                <Play size={14} aria-hidden /> {t.watch}
              </Button>
              <Button size="sm" variant="ghost" aria-label={`${t.remove}: ${x.names.join(' — ')}`} onClick={() => { if (id === x.id) setId(null); remove(x.id); }}>
                <Trash2 size={14} aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {current && <ReplayPlayer key={current.id} replay={current.replay} names={current.names} />}
      <LabNote title={t.noteTitle}>{t.note}</LabNote>
    </div>
  );
}
