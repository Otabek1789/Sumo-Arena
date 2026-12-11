'use client';

// Sinf uchun mini turnir: olimpik tizim. Har bir jang haqiqiy fizika dvigatelida, fonda hisoblanadi.

import { Play, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BOT_KEYS, botBuild, validateBuild, type BotKey, type RobotBuild } from '@/core/catalog';
import { BOT_CODE, type MatchInit, type MatchResult, type ReplayData } from '@/core/sim';
import { Prng } from '@/core/sim/prng';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import type { AbilityPick } from '@/core/control/abilities';
import { DEFAULT_CONTROL, tacticProgram } from '@/core/control/tactics';
import { latestBuild, useGame } from '@/stores/game';
import type { WorkerIn, WorkerOut } from '@/workers/sim.worker';
import { ReplayPlayer } from '../arena/ReplayPlayer';
import { Button } from '../ui/button';
import { LabCheck, LabNote, LabSeg, useLabText, type LabText } from './kit';

const TEXT: LabText<Record<string, string>> = {
  uz: {
    entrants: 'Ishtirokchilar', size: 'Turnir hajmi', four: '4 ta robot', eight: '8 ta robot', myRobots: 'Mening robotlarim (faol dastur bilan)',
    bots: 'Botlar', botEasy: 'Oson bot', botMedium: "O'rta bot", botHard: 'Qiyin bot', fill: "Bo'sh o'rinlar botlar bilan to'ldiriladi.",
    start: 'Turnirni boshlash', running: 'Janglar hisoblanmoqda…', again: 'Yangi turnir', semi: 'Yarim final', final: 'Final', quarter: 'Chorak final',
    champion: "G'olib", watch: "Jangni ko'rish", noValid: "Qoidalarga mos Mini robot yo'q — avval Garajda robot yig'ing.", vs: 'vs',
    noteTitle: 'Qanday ishlaydi', note: "Juftliklar qur'a bilan tuziladi. Har bir jang — 2 Yukogacha, ko'pi bilan 3 raund. Durangda ko'proq Yuko olgan, u ham teng bo'lsa qur'ada yuqorida turgan robot o'tadi. Barcha janglar o'sha fizika dvigatelida hisoblanadi, shuning uchun istalganini qayta ko'rish mumkin.",
  },
  ru: {
    entrants: 'Участники', size: 'Размер турнира', four: '4 робота', eight: '8 роботов', myRobots: 'Мои роботы (с активной программой)',
    bots: 'Боты', botEasy: 'Лёгкий бот', botMedium: 'Средний бот', botHard: 'Сложный бот', fill: 'Свободные места заполняются ботами.',
    start: 'Начать турнир', running: 'Идёт расчёт боёв…', again: 'Новый турнир', semi: 'Полуфинал', final: 'Финал', quarter: 'Четвертьфинал',
    champion: 'Победитель', watch: 'Смотреть бой', noValid: 'Нет мини-робота, соответствующего правилам — сначала соберите его в Гараже.', vs: 'против',
    noteTitle: 'Как это работает', note: 'Пары определяются жеребьёвкой. Каждый бой — до 2 Юко, максимум 3 раунда. При ничьей проходит робот с большим числом Юко, при равенстве — стоящий выше в сетке. Все бои считаются тем же физическим движком, поэтому любой можно пересмотреть.',
  },
  en: {
    entrants: 'Entrants', size: 'Bracket size', four: '4 robots', eight: '8 robots', myRobots: 'My robots (with the active program)',
    bots: 'Bots', botEasy: 'Easy bot', botMedium: 'Medium bot', botHard: 'Hard bot', fill: 'Empty slots are filled with bots.',
    start: 'Start tournament', running: 'Simulating matches…', again: 'New tournament', semi: 'Semi-final', final: 'Final', quarter: 'Quarter-final',
    champion: 'Champion', watch: 'Watch match', noValid: 'No rule-compliant Mini robot yet — build one in the Garage first.', vs: 'vs',
    noteTitle: 'How it works', note: 'Pairs are drawn at random. Each match is first to 2 Yuko, at most 3 rounds. On a draw the robot with more Yuko advances; if still level, the higher seed. Every match runs on the same physics engine, so any of them can be replayed.',
  },
};

interface Entrant {
  key: string;
  name: string;
  build: RobotBuild;
  code: string;
  abilities: AbilityPick[];
}

interface Bout {
  a: Entrant | null;
  b: Entrant | null;
  result: MatchResult | null;
  replay: ReplayData | null;
  winner: Entrant | null;
}

export default function Tournament() {
  const t = useLabText(TEXT);
  const hydrated = useHydrated();
  const robots = useGame((s) => s.robots);
  const [size, setSize] = useState<'4' | '8'>('4');
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [rounds, setRounds] = useState<Bout[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const [watch, setWatch] = useState<{ replay: ReplayData; names: [string, string] } | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<string, (r: { result: MatchResult; replay: ReplayData }) => void>());

  const botName: Record<BotKey, string> = { easy: t.botEasy, medium: t.botMedium, hard: t.botHard };
  const mine = useMemo<Entrant[]>(() => {
    if (!hydrated) return [];
    return robots
      .filter((r) => r.weightClass === 'MINI' && validateBuild(latestBuild(r)).valid)
      .map((r) => ({ key: `r:${r.id}`, name: r.name, build: latestBuild(r), code: tacticProgram(r.control ?? DEFAULT_CONTROL), abilities: r.control?.abilities ?? [] }));
  }, [hydrated, robots]);

  useEffect(() => {
    const w = new Worker(new URL('../../workers/sim.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    w.onmessage = (ev: MessageEvent<WorkerOut>) => {
      const msg = ev.data;
      if (msg.type === 'result') {
        pending.current.get(msg.id)?.({ result: msg.result, replay: msg.replay });
        pending.current.delete(msg.id);
      }
    };
    return () => w.terminate();
  }, []);

  const simulate = (a: Entrant, b: Entrant, seed: number) =>
    new Promise<{ result: MatchResult; replay: ReplayData }>((resolve) => {
      const id = `${seed}-${Math.random().toString(36).slice(2)}`;
      pending.current.set(id, resolve);
      const init: MatchInit = { weightClass: 'MINI', seed, builds: [structuredClone(a.build), structuredClone(b.build)], startDelaySec: 1, roundTimeSec: 45, abilities: [a.abilities, b.abilities] };
      workerRef.current?.postMessage({ type: 'run', id, init, codes: [a.code, b.code] } satisfies WorkerIn);
    });

  const start = async () => {
    const n = Number(size);
    const seed = (Date.now() & 0x7fffffff) || 1;
    const rng = new Prng(seed);
    const list: Entrant[] = mine.filter((e) => picked[e.key] !== false).slice(0, n);
    let i = 0;
    while (list.length < n) {
      const key = BOT_KEYS[(BOT_KEYS.length - 1 - (i % BOT_KEYS.length) + BOT_KEYS.length) % BOT_KEYS.length];
      const copy = Math.floor(i / BOT_KEYS.length);
      list.push({ key: `b:${key}:${i}`, name: copy ? `${botName[key]} ${copy + 1}` : botName[key], build: botBuild(key, 'MINI'), code: BOT_CODE[key], abilities: [] });
      i++;
    }
    for (let k = list.length - 1; k > 0; k--) {
      const j = rng.int(k + 1);
      [list[k], list[j]] = [list[j], list[k]];
    }
    const bracket: Bout[][] = [];
    let count = n / 2;
    while (count >= 1) {
      bracket.push(Array.from({ length: count }, () => ({ a: null, b: null, result: null, replay: null, winner: null })));
      count /= 2;
    }
    bracket[0].forEach((bout, k) => {
      bout.a = list[k * 2];
      bout.b = list[k * 2 + 1];
    });
    setRounds(bracket.map((r) => r.map((x) => ({ ...x }))));
    setWatch(null);
    setBusy(true);
    for (let r = 0; r < bracket.length; r++) {
      for (let k = 0; k < bracket[r].length; k++) {
        const bout = bracket[r][k];
        if (!bout.a || !bout.b) continue;
        const { result, replay } = await simulate(bout.a, bout.b, rng.int(0x7fffffff) + 1);
        bout.result = result;
        bout.replay = replay;
        bout.winner = result.winner === 1 ? bout.b : bout.a;
        if (r + 1 < bracket.length) {
          const next = bracket[r + 1][Math.floor(k / 2)];
          if (k % 2 === 0) next.a = bout.winner;
          else next.b = bout.winner;
        }
        setRounds(bracket.map((x) => x.map((y) => ({ ...y }))));
      }
    }
    setBusy(false);
  };

  const roundName = (r: number, total: number) => (r === total - 1 ? t.final : r === total - 2 ? t.semi : t.quarter);
  const champion = rounds && !busy ? rounds[rounds.length - 1][0].winner : null;

  return (
    <div className="space-y-4">
      {!rounds && (
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
          <LabSeg label={t.size} value={size} onChange={setSize} options={[{ value: '4', label: t.four }, { value: '8', label: t.eight }]} />
          <fieldset>
            <legend className="mb-2 text-sm font-bold">{t.myRobots}</legend>
            {mine.length === 0 ? (
              <p className="text-sm text-warn">{t.noValid}</p>
            ) : (
              <div className="space-y-1.5">
                {mine.map((e) => (
                  <LabCheck key={e.key} label={e.name} checked={picked[e.key] !== false} onChange={(v) => setPicked((p) => ({ ...p, [e.key]: v }))} />
                ))}
              </div>
            )}
          </fieldset>
          <p className="text-sm text-muted">{t.fill}</p>
          <Button size="lg" onClick={start} disabled={!hydrated}>
            <Trophy size={18} aria-hidden /> {t.start}
          </Button>
        </div>
      )}

      {rounds && (
        <>
          <div className="flex flex-wrap items-center gap-3" aria-live="polite">
            {busy && <p className="text-sm text-muted">{t.running}</p>}
            {champion && (
              <p className="animate-pop flex items-center gap-2 rounded-xl border border-primary bg-primary/12 px-4 py-2 font-display text-lg font-extrabold">
                <Trophy size={20} aria-hidden className="text-warn" /> {t.champion}: {champion.name}
              </p>
            )}
            {!busy && (
              <Button variant="secondary" size="sm" onClick={() => { setRounds(null); setWatch(null); }}>
                {t.again}
              </Button>
            )}
          </div>
          <div className="scrollbar-thin overflow-x-auto pb-2">
            <div className="flex min-w-max items-stretch gap-4">
              {rounds.map((round, r) => (
                <section key={r} className="flex w-60 flex-col justify-around gap-3">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-muted">{roundName(r, rounds.length)}</h3>
                  {round.map((bout, k) => (
                    <div key={k} className="rounded-xl border border-line bg-surface p-3">
                      {[bout.a, bout.b].map((e, side) => (
                        <p key={side} className={cn('flex items-center justify-between gap-2 py-0.5 text-sm', bout.winner && bout.winner === e ? 'font-bold text-ink' : 'text-muted')}>
                          <span className="truncate">{e?.name ?? '—'}</span>
                          <span className="font-mono">{bout.result ? bout.result.yuko[side] : ''}</span>
                        </p>
                      ))}
                      {bout.replay && bout.a && bout.b && (
                        <button
                          type="button"
                          onClick={() => setWatch({ replay: bout.replay as ReplayData, names: [bout.a?.name ?? '', bout.b?.name ?? ''] })}
                          className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-primary-strong hover:underline"
                        >
                          <Play size={12} aria-hidden /> {t.watch}
                        </button>
                      )}
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </div>
          {watch && (
            <div className="rounded-2xl border border-line bg-surface p-4">
              <h3 className="mb-3 font-bold">{watch.names[0]} {t.vs} {watch.names[1]}</h3>
              <ReplayPlayer key={watch.replay.result.hash + watch.names.join()} replay={watch.replay} names={watch.names} />
            </div>
          )}
        </>
      )}
      <LabNote title={t.noteTitle}>{t.note}</LabNote>
    </div>
  );
}
