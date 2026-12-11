'use client';

import { Camera, Eye, Pause, Play, RotateCcw, Settings2, Swords, Trophy } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOT_KEYS, botBuild, computeStats, validateBuild, type BotKey, type Locale, type RobotBuild, type WeightClass } from '@/core/catalog';
import type { BrainLog } from '@/core/sandbox/brain';
import { abilityDef } from '@/core/control/abilities';
import { DEFAULT_CONTROL, tacticProgram } from '@/core/control/tactics';
import { BOT_CODE, type MatchInit, type MatchResult, type ReplayData, type Snapshot } from '@/core/sim';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { latestBuild, latestProgram, useGame } from '@/stores/game';
import { useReplays } from '@/stores/replays';
import type { WorkerIn, WorkerOut } from '@/workers/sim.worker';
import { Button, buttonClass } from '../ui/button';
import { Card, Chip } from '../ui/card';
import type { CameraMode, Impact } from './ArenaScene';

const ArenaScene = dynamic(() => import('./ArenaScene'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-surface-2" />,
});

/** "Dastur" ro'yxatidagi maxsus qiymat: ustaxonada tanlangan taktika */
const TACTIC = '__tactic__';

type Opponent = { kind: 'bot'; key: BotKey } | { kind: 'own'; robotId: string; programId: string };

interface Hud {
  phase: Snapshot['phase'];
  round: number;
  countdown: number;
  timeLeft: number;
  yuko: [number, number];
  sensors: { distance: number[]; line: boolean[] }[];
  motors: [number, number][];
}

interface Banner {
  kind: 'go' | 'round' | 'restart';
  winner?: 0 | 1 | null;
  reason?: string;
  at: number;
}

const SPEEDS = [0.25, 0.5, 1, 2, 4];
const CAMERAS: CameraMode[] = ['dynamic', 'top', 'side', 'free'];

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] || 1;
}

function fmtTime(sec: number): string {
  const s = Math.ceil(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function MotorBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-10 text-muted">{label}</span>
      <div className="relative h-2 flex-1 rounded-full bg-surface-3">
        <span className="absolute inset-y-0 left-1/2 w-px bg-dim" />
        <span
          className={cn('absolute inset-y-0 rounded-full', value >= 0 ? 'bg-ok' : 'bg-primary')}
          style={value >= 0 ? { left: '50%', width: `${value / 2}%` } : { right: '50%', width: `${-value / 2}%` }}
        />
      </div>
      <span className="w-9 text-right font-mono">{value}</span>
    </div>
  );
}

export function ArenaView() {
  const t = useTranslations('arena');
  const tc = useTranslations('common');
  const tcl = useTranslations('classes');
  const locale = useLocale() as Locale;
  const hydrated = useHydrated();
  const params = useSearchParams();
  const robots = useGame((s) => s.robots);
  const programs = useGame((s) => s.programs);
  const activeRobotId = useGame((s) => s.activeRobotId);
  const activeProgramId = useGame((s) => s.activeProgramId);
  const recordMatch = useGame((s) => s.recordMatch);

  const [robotId, setRobotId] = useState<string | null>(null);
  const [programId, setProgramId] = useState<string | null>(null);
  const [opponent, setOpponent] = useState<Opponent>(() => {
    const bot = params.get('bot');
    return { kind: 'bot', key: BOT_KEYS.includes(bot as BotKey) ? (bot as BotKey) : 'easy' };
  });
  const [fastStart, setFastStart] = useState(false);
  const [arcade, setArcade] = useState(true);
  const [abilityNote, setAbilityNote] = useState<{ text: string; at: number } | null>(null);

  const [stage, setStage] = useState<'setup' | 'fight'>('setup');
  const [builds, setBuilds] = useState<[RobotBuild, RobotBuild] | null>(null);
  const [names, setNames] = useState<[string, string]>(['', '']);
  const [hud, setHud] = useState<Hud | null>(null);
  const [logs, setLogs] = useState<BrainLog[]>([]);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [camera, setCamera] = useState<CameraMode>('dynamic');
  const [showSensors, setShowSensors] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [isReplay, setIsReplay] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const frameRef = useRef<Snapshot | null>(null);
  const impactsRef = useRef<Impact[]>([]);
  const frameCount = useRef(0);
  const lastInit = useRef<{ init: MatchInit; codes: [string, string] } | null>(null);
  const lastReplay = useRef<ReplayData | null>(null);
  const opponentRef = useRef<Opponent>(opponent);
  const logBox = useRef<HTMLDivElement>(null);
  const localeRef = useRef<Locale>('uz');
  const namesRef = useRef<[string, string]>(['', '']);

  useEffect(() => {
    if (!hydrated) return;
    setRobotId((cur) => cur ?? activeRobotId ?? robots[0]?.id ?? null);
    setProgramId((cur) => cur ?? TACTIC);
  }, [hydrated, activeRobotId, activeProgramId, robots, programs]);

  localeRef.current = locale;
  const robot = robots.find((r) => r.id === robotId) ?? null;
  const program = programs.find((p) => p.id === programId) ?? null;
  const useTactic = programId === TACTIC || !program;
  const myBuild = robot ? latestBuild(robot) : null;
  const myCheck = useMemo(() => (myBuild ? validateBuild(myBuild) : null), [myBuild]);
  const weightClass: WeightClass = robot?.weightClass ?? 'MINI';

  const oppRobot = opponent.kind === 'own' ? robots.find((r) => r.id === opponent.robotId) : null;
  const oppProgram = opponent.kind === 'own' ? programs.find((p) => p.id === opponent.programId) : null;
  const oppBuild = opponent.kind === 'bot' ? botBuild(opponent.key, weightClass) : oppRobot ? latestBuild(oppRobot) : null;
  const oppStats = useMemo(() => {
    try {
      return oppBuild ? computeStats(oppBuild) : null;
    } catch {
      return null;
    }
  }, [oppBuild]);
  const oppValid =
    opponent.kind === 'bot' || (!!oppRobot && oppRobot.weightClass === weightClass && validateBuild(latestBuild(oppRobot)).valid);

  const handleMessage = useCallback(
    (ev: MessageEvent<WorkerOut>) => {
      const msg = ev.data;
      if (msg.type === 'ready') {
        setEngineReady(true);
      } else if (msg.type === 'frame') {
        frameRef.current = msg.snap;
        const now = performance.now();
        for (const e of msg.events) {
          if (e.type === 'impact') {
            impactsRef.current.push({ id: now + Math.random(), x: e.x, y: e.y, z: e.z, strength: e.strength, at: now });
            if (impactsRef.current.length > 12) impactsRef.current.shift();
          } else if (e.type === 'fight') {
            setBanner({ kind: 'go', at: now });
          } else if (e.type === 'round_end') {
            setBanner({ kind: 'round', winner: e.winner, reason: e.reason, at: now });
          } else if (e.type === 'restart') {
            setBanner({ kind: 'restart', at: now });
          } else if (e.type === 'ability') {
            const def = abilityDef(e.id);
            if (def) setAbilityNote({ text: `${namesRef.current[e.slot]}: ${def.name[localeRef.current]}`, at: now });
          }
        }
        if (msg.logReset) setLogs([]);
        if (msg.logs[0].length) setLogs((prev) => [...prev, ...msg.logs[0]].slice(-200));
        // HUD soniyasiga ~12 marta yangilanadi (har kadrda React'ni qayta chizmaslik uchun)
        if (frameCount.current++ % 5 === 0 || msg.events.length) {
          const s = msg.snap;
          setHud({
            phase: s.phase,
            round: s.round,
            countdown: s.countdownSec,
            timeLeft: s.timeLeftSec,
            yuko: s.yuko,
            sensors: s.robots.map((r) => ({ distance: r.distance, line: r.line })),
            motors: s.robots.map((r) => r.motors),
          });
        }
      } else if (msg.type === 'end') {
        setResult(msg.result);
        if (!lastReplay.current || lastReplay.current.result.hash !== msg.replay.result.hash) {
          useReplays.getState().add(namesRef.current, msg.replay);
        }
        lastReplay.current = msg.replay;
      } else if (msg.type === 'error') {
        setError(msg.message);
      }
    },
    [],
  );

  // Jang natijasini bir marta hisobga olish
  const recorded = useRef(false);
  useEffect(() => {
    if (!result || recorded.current || isReplay) return;
    recorded.current = true;
    const opp = opponentRef.current;
    if (opp.kind === 'bot') recordMatch(opp.key, weightClass, result.winner === 0);
  }, [result, isReplay, recordMatch, weightClass]);

  useEffect(() => {
    logBox.current?.scrollTo({ top: logBox.current.scrollHeight });
  }, [logs]);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  const send = (m: WorkerIn) => workerRef.current?.postMessage(m);

  const ensureWorker = () => {
    if (!workerRef.current) {
      const w = new Worker(new URL('../../workers/sim.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = handleMessage;
      w.onerror = (e) => setError(e.message || 'Worker error');
      workerRef.current = w;
    }
  };

  const resetView = () => {
    setResult(null);
    setBanner(null);
    setLogs([]);
    setHud(null);
    setError(null);
    setPaused(false);
    setEngineReady(false);
    frameRef.current = null;
    impactsRef.current = [];
    recorded.current = false;
  };

  const start = (seed?: number) => {
    if (!myBuild || !oppBuild || !robot) return;
    const oppCode =
      opponent.kind === 'bot'
        ? BOT_CODE[opponent.key]
        : opponent.programId === TACTIC || !oppProgram
          ? tacticProgram(oppRobot?.control ?? DEFAULT_CONTROL)
          : latestProgram(oppProgram).code;
    const init: MatchInit = {
      weightClass,
      seed: seed ?? randomSeed(),
      builds: [structuredClone(myBuild), structuredClone(oppBuild)],
      startDelaySec: fastStart ? 1.5 : 5,
      roundTimeSec: 180,
      abilities: arcade ? [robot.control?.abilities ?? [], opponent.kind === 'own' ? (oppRobot?.control?.abilities ?? []) : []] : undefined,
    };
    const myCode = useTactic || !program ? tacticProgram(robot.control ?? DEFAULT_CONTROL) : latestProgram(program).code;
    const codes: [string, string] = [myCode, oppCode];
    lastInit.current = { init, codes };
    opponentRef.current = opponent;
    setBuilds(init.builds);
    const pair: [string, string] = [robot.name, opponent.kind === 'bot' ? t(`bots.${opponent.key}.name`) : (oppRobot?.name ?? '')];
    namesRef.current = pair;
    setNames(pair);
    resetView();
    setIsReplay(false);
    setStage('fight');
    ensureWorker();
    send({ type: 'start', init, codes });
    send({ type: 'speed', value: speed });
  };

  const watchReplay = () => {
    const replay = lastReplay.current;
    if (!replay) return;
    resetView();
    setIsReplay(true);
    send({ type: 'replay', replay });
    send({ type: 'speed', value: speed });
  };

  const backToSetup = () => {
    send({ type: 'stop' });
    setStage('setup');
    resetView();
  };

  if (!hydrated) return <p className="p-8 text-muted">{tc('loading')}</p>;

  // ───────────────────────── Sozlash bosqichi ─────────────────────────
  if (stage === 'setup') {
    const sameClassRobots = robots.filter((r) => r.weightClass === weightClass);
    const canStart = !!myBuild && !!myCheck?.valid && oppValid;
    const myStats = myCheck?.stats;
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-extrabold">{t('title')}</h1>
        <p className="mt-1 max-w-2xl text-muted">{t('subtitle')}</p>

        <div className="mt-8 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr]">
          <Card className="p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">{t('you')}</p>
            <label className="mt-3 block text-sm font-semibold">
              {t('robot')}
              <select value={robotId ?? ''} onChange={(e) => setRobotId(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-line bg-surface-2 px-3">
                {robots.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {tcl(`${r.weightClass}.name`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm font-semibold">
              {t('program')}
              <select value={programId ?? TACTIC} onChange={(e) => setProgramId(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-line bg-surface-2 px-3">
                <option value={TACTIC}>{t('robotTactic')}</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {myStats && (
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  [t('stat.mass'), `${myStats.massG} g`],
                  [t('stat.speed'), `${myStats.maxSpeedMs} m/s`],
                  [t('stat.push'), `${myStats.pushForceN} N`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-surface-2 p-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-mono text-sm font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {myCheck && !myCheck.valid && (
              <p role="alert" className="mt-3 rounded-lg border border-primary-deep bg-primary/10 p-3 text-sm text-primary-strong">
                {t('invalidRobot')}{' '}
                <Link href={`/garage/${robotId}`} className="underline">
                  {t('fixInGarage')}
                </Link>
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={robotId ? `/garage/${robotId}` : '/garage'} className={buttonClass('secondary', 'sm')}>
                {t('editRobot')}
              </Link>
              <Link href={program ? `/brain/${program.id}` : '/brain'} className={buttonClass('secondary', 'sm')}>
                {t('editProgram')}
              </Link>
            </div>
          </Card>

          <div className="flex items-center justify-center font-display text-3xl font-extrabold text-dim" aria-hidden>
            VS
          </div>

          <Card className="p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-muted">{t('opponent')}</p>
            <fieldset className="mt-3 space-y-2">
              <legend className="sr-only">{t('opponent')}</legend>
              {BOT_KEYS.map((k) => {
                const active = opponent.kind === 'bot' && opponent.key === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setOpponent({ kind: 'bot', key: k })}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left',
                      active ? 'border-primary bg-primary/10' : 'border-line bg-surface-2 hover:border-dim',
                    )}
                  >
                    <span>
                      <span className="block text-sm font-bold">{t(`bots.${k}.name`)}</span>
                      <span className="block text-xs text-muted">{t(`bots.${k}.text`)}</span>
                    </span>
                    <span className="flex gap-0.5" aria-hidden>
                      {[0, 1, 2].map((i) => (
                        <span key={i} className={cn('h-2.5 w-2.5 rounded-full', i <= BOT_KEYS.indexOf(k) ? 'bg-primary' : 'bg-surface-3')} />
                      ))}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={opponent.kind === 'own'}
                disabled={sameClassRobots.length === 0}
                onClick={() => setOpponent({ kind: 'own', robotId: sameClassRobots[0].id, programId: TACTIC })}
                className={cn(
                  'w-full rounded-xl border px-3 py-2.5 text-left disabled:opacity-40',
                  opponent.kind === 'own' ? 'border-primary bg-primary/10' : 'border-line bg-surface-2 hover:border-dim',
                )}
              >
                <span className="block text-sm font-bold">{t('ownOpponent')}</span>
                <span className="block text-xs text-muted">{t('ownOpponentText')}</span>
              </button>
              {opponent.kind === 'own' && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-muted">
                    {t('robot')}
                    <select
                      value={opponent.robotId}
                      onChange={(e) => setOpponent({ ...opponent, robotId: e.target.value })}
                      className="mt-1 h-10 w-full rounded-lg border border-line bg-surface-2 px-2 text-sm text-ink"
                    >
                      {sameClassRobots.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-muted">
                    {t('program')}
                    <select
                      value={opponent.programId}
                      onChange={(e) => setOpponent({ ...opponent, programId: e.target.value })}
                      className="mt-1 h-10 w-full rounded-lg border border-line bg-surface-2 px-2 text-sm text-ink"
                    >
                      <option value={TACTIC}>{t('robotTactic')}</option>
                      {programs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </fieldset>
            {oppStats && (
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  [t('stat.mass'), `${oppStats.massG} g`],
                  [t('stat.speed'), `${oppStats.maxSpeedMs} m/s`],
                  [t('stat.push'), `${oppStats.pushForceN} N`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-surface-2 p-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-mono text-sm font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Card>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button size="lg" disabled={!canStart} onClick={() => start()}>
            <Swords size={18} aria-hidden /> {t('start')}
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={fastStart} onChange={(e) => setFastStart(e.target.checked)} className="h-4 w-4 accent-primary" />
            {t('fastStart')}
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={arcade} onChange={(e) => setArcade(e.target.checked)} className="h-4 w-4 accent-primary" />
            {t('arcade')}
          </label>
        </div>

        <Card className="mt-8 p-5">
          <h2 className="font-bold">{t('rulesTitle')}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>{t('rules.r1')}</li>
            <li>{t('rules.r2')}</li>
            <li>{t('rules.r3')}</li>
            <li>{t('rules.r4')}</li>
          </ul>
        </Card>
      </div>
    );
  }

  // ───────────────────────── Jang bosqichi ─────────────────────────
  const me = hud?.sensors[0];
  const bannerFresh = banner && performance.now() - banner.at < 1600;
  const won = result ? result.winner === 0 : false;

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <Card className="relative overflow-hidden">
            <div className="h-[56dvh] min-h-[340px]" role="img" aria-label={t('sceneLabel')}>
              {builds && (
                <ArenaScene
                  weightClass={weightClass}
                  builds={builds}
                  frame={frameRef}
                  impacts={impactsRef}
                  camera={camera}
                  showSensors={showSensors}
                  sensors={hud?.sensors ?? null}
                />
              )}
            </div>

            {/* Hisob va vaqt */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
              <div className="rounded-xl border border-primary-deep bg-bg/80 px-3 py-2 backdrop-blur">
                <p className="max-w-36 truncate text-sm font-bold">{names[0]}</p>
                <div className="mt-1 flex gap-1.5" aria-label={t('yukoOf', { n: hud?.yuko[0] ?? 0 })}>
                  {[0, 1].map((i) => (
                    <span key={i} className={cn('h-3 w-3 rounded-full border border-primary', (hud?.yuko[0] ?? 0) > i && 'bg-primary')} />
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-bg/80 px-4 py-2 text-center backdrop-blur">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                  {t('round', { n: (hud?.round ?? 0) + 1 })}
                  {isReplay ? ` · ${t('replay')}` : ''}
                </p>
                <p className="font-mono text-xl font-bold" aria-live="off">
                  {hud ? fmtTime(hud.timeLeft) : '3:00'}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg/80 px-3 py-2 text-right backdrop-blur">
                <p className="max-w-36 truncate text-sm font-bold">{names[1]}</p>
                <div className="mt-1 flex justify-end gap-1.5" aria-label={t('yukoOf', { n: hud?.yuko[1] ?? 0 })}>
                  {[0, 1].map((i) => (
                    <span key={i} className={cn('h-3 w-3 rounded-full border border-ink', (hud?.yuko[1] ?? 0) > i && 'bg-ink')} />
                  ))}
                </div>
              </div>
            </div>

            {/* Markaziy yozuvlar */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-live="assertive">
              {!engineReady && !error && <p className="rounded-xl bg-bg/80 px-4 py-2 text-muted">{t('loadingEngine')}</p>}
              {engineReady && hud?.phase === 'countdown' && !result && (
                <p key={Math.ceil(hud.countdown)} className="animate-pop text-glow font-display text-8xl font-extrabold">
                  {Math.ceil(hud.countdown)}
                </p>
              )}
              {bannerFresh && banner.kind === 'go' && hud?.phase === 'fight' && (
                <p className="animate-pop text-glow font-display text-5xl font-extrabold text-primary">{t('go')}</p>
              )}
              {abilityNote && performance.now() - abilityNote.at < 1800 && (
                <p key={abilityNote.at} className="animate-pop absolute bottom-6 rounded-full border border-warn/60 bg-bg/85 px-4 py-1.5 text-sm font-bold text-warn backdrop-blur">✦ {abilityNote.text}</p>
              )}
              {bannerFresh && banner.kind === 'restart' && (
                <p className="animate-pop rounded-xl bg-bg/85 px-5 py-3 text-center font-display text-xl font-extrabold">{t('restart')}</p>
              )}
              {hud?.phase === 'pause' && banner?.kind === 'round' && !result && (
                <div className="animate-pop rounded-2xl border border-line bg-bg/85 px-6 py-4 text-center backdrop-blur">
                  <p className="font-display text-2xl font-extrabold">
                    {banner.winner === null || banner.winner === undefined ? t('roundDraw') : t('yukoFor', { name: names[banner.winner] })}
                  </p>
                  <p className="mt-1 text-sm text-muted">{t(`reasons.${banner.reason}`)}</p>
                </div>
              )}
            </div>

            {error && (
              <p role="alert" className="absolute inset-x-4 bottom-4 rounded-xl border border-primary-deep bg-bg/90 p-3 text-sm text-primary-strong">
                {t('engineError')}: {error}
              </p>
            )}
          </Card>

          {/* Boshqaruv */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              aria-pressed={paused}
              disabled={!!result}
              onClick={() => {
                send({ type: 'pause', value: !paused });
                setPaused(!paused);
              }}
            >
              {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
              {paused ? t('resume') : t('pause')}
            </Button>
            <fieldset className="flex items-center rounded-lg border border-line bg-surface p-1">
              <legend className="sr-only">{t('speed')}</legend>
              {SPEEDS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={speed === v}
                  onClick={() => {
                    setSpeed(v);
                    send({ type: 'speed', value: v });
                  }}
                  className={cn('rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold', speed === v ? 'bg-primary text-white' : 'text-muted hover:text-ink')}
                >
                  {v}×
                </button>
              ))}
            </fieldset>
            <fieldset className="flex items-center rounded-lg border border-line bg-surface p-1">
              <legend className="sr-only">{t('camera')}</legend>
              <Camera size={14} aria-hidden className="mx-1.5 text-muted" />
              {CAMERAS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={camera === c}
                  onClick={() => setCamera(c)}
                  className={cn('rounded-md px-2.5 py-1.5 text-xs font-semibold', camera === c ? 'bg-surface-3 text-ink' : 'text-muted hover:text-ink')}
                >
                  {t(`cameras.${c}`)}
                </button>
              ))}
            </fieldset>
            <Button size="sm" variant="secondary" aria-pressed={showSensors} onClick={() => setShowSensors((v) => !v)}>
              <Eye size={15} aria-hidden /> {t('sensors')}
            </Button>
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => lastInit.current && start(lastInit.current.init.seed)}>
                <RotateCcw size={15} aria-hidden /> {t('restartMatch')}
              </Button>
              <Button size="sm" variant="ghost" onClick={backToSetup}>
                <Settings2 size={15} aria-hidden /> {t('setup')}
              </Button>
            </div>
          </div>

          {/* Yakuniy natija */}
          {result && (
            <Card className={cn('animate-rise mt-4 p-5', won && !isReplay ? 'border-primary shadow-glow' : '')}>
              <div className="flex flex-wrap items-center gap-4">
                <span className={cn('flex h-14 w-14 items-center justify-center rounded-2xl', won ? 'bg-primary text-white' : 'bg-surface-3 text-muted')}>
                  <Trophy size={28} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl font-extrabold">
                    {result.winner === null ? t('matchDraw') : won ? t('youWin') : t('youLose')}
                  </h2>
                  <p className="text-sm text-muted">
                    {t('score')}: <span className="font-mono font-bold text-ink">{result.yuko[0]} : {result.yuko[1]}</span> ·{' '}
                    {result.rounds.map((r) => `${(r.ticks / 120).toFixed(1)} s`).join(' / ')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => start()}>
                    <Swords size={16} aria-hidden /> {t('rematch')}
                  </Button>
                  <Button variant="secondary" onClick={watchReplay}>
                    <Play size={16} aria-hidden /> {t('watchReplay')}
                  </Button>
                </div>
              </div>
              <p className="mt-3 text-xs text-dim">
                {t('seedInfo', { seed: lastInit.current?.init.seed ?? 0, hash: result.hash })}
              </p>
            </Card>
          )}
        </div>

        {/* O'ng panel: sensorlar va log */}
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-3 text-sm font-bold">{t('telemetry')}</h2>
            <div className="space-y-1.5">
              <MotorBar label={t('motorL')} value={hud?.motors[0][0] ?? 0} />
              <MotorBar label={t('motorR')} value={hud?.motors[0][1] ?? 0} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(me?.distance ?? []).map((d, i) => {
                const max = builds ? builds[0].distanceSensors[i] : null;
                return (
                  <div key={i} className="rounded-lg bg-surface-2 p-2 text-xs">
                    <p className="text-muted">{t('distanceN', { n: i + 1 })}</p>
                    <p className="font-mono text-base font-bold">
                      {d} <span className="text-xs font-normal text-muted">sm</span>
                    </p>
                    {max && <span className="sr-only">{max.angleDeg}°</span>}
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(me?.line ?? []).map((on, i) => (
                <Chip key={i} className={on ? 'border-ink bg-ink text-black' : ''}>
                  {t('lineN', { n: i + 1 })}: {on ? t('lineOn') : t('lineOff')}
                </Chip>
              ))}
            </div>
          </Card>

          <Card className="flex h-72 flex-col p-4">
            <h2 className="mb-2 text-sm font-bold">{t('log')}</h2>
            <div ref={logBox} className="scrollbar-thin flex-1 overflow-y-auto rounded-lg bg-bg p-2 font-mono text-xs" aria-live="off">
              {logs.length === 0 ? (
                <p className="text-dim">{t('logEmpty')}</p>
              ) : (
                logs.map((l, i) => (
                  <p key={i} className={l.level === 'error' ? 'text-primary-strong' : 'text-ink'}>
                    <span className="text-dim">{l.t.toFixed(2)}s</span>{' '}
                    {l.code === 'budget' ? t('errors.budget') : l.code === 'compile' ? `${t('errors.compile')}: ${l.msg}` : l.msg}
                  </p>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
