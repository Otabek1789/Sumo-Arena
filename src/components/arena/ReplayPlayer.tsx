'use client';

// Replay'ni ko'rsatuvchi ixcham pleyer: buyruqlar oqimidan fizika qayta hisoblanadi.

import { Camera, Pause, Play, RotateCcw } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReplayData, Snapshot } from '@/core/sim';
import { cn } from '@/lib/cn';
import type { WorkerIn, WorkerOut } from '@/workers/sim.worker';
import { Button } from '../ui/button';
import type { CameraMode, Impact } from './ArenaScene';

const ArenaScene = dynamic(() => import('./ArenaScene'), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-surface-2" /> });

const SPEEDS = [0.25, 0.5, 1, 2, 4];
const CAMERAS: CameraMode[] = ['dynamic', 'top', 'side', 'free'];

export function ReplayPlayer({ replay, names }: { replay: ReplayData; names: [string, string] }) {
  const t = useTranslations('arena');
  const workerRef = useRef<Worker | null>(null);
  const frameRef = useRef<Snapshot | null>(null);
  const impactsRef = useRef<Impact[]>([]);
  const count = useRef(0);
  const [hud, setHud] = useState<{ round: number; yuko: [number, number]; countdown: number; phase: Snapshot['phase'] } | null>(null);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [camera, setCamera] = useState<CameraMode>('dynamic');
  const [done, setDone] = useState(false);

  const send = (m: WorkerIn) => workerRef.current?.postMessage(m);

  const play = useCallback(() => {
    setDone(false);
    setPaused(false);
    workerRef.current?.postMessage({ type: 'replay', replay } satisfies WorkerIn);
    workerRef.current?.postMessage({ type: 'speed', value: speed } satisfies WorkerIn);
    // speed: faqat boshlanishdagi qiymat kerak
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay]);

  useEffect(() => {
    const w = new Worker(new URL('../../workers/sim.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    w.onmessage = (ev: MessageEvent<WorkerOut>) => {
      const msg = ev.data;
      if (msg.type === 'frame') {
        frameRef.current = msg.snap;
        const now = performance.now();
        for (const e of msg.events) {
          if (e.type === 'impact') {
            impactsRef.current.push({ id: now, x: e.x, y: e.y, z: e.z, strength: e.strength, at: now });
            if (impactsRef.current.length > 12) impactsRef.current.shift();
          }
        }
        if (count.current++ % 6 === 0 || msg.events.length) {
          setHud({ round: msg.snap.round, yuko: msg.snap.yuko, countdown: msg.snap.countdownSec, phase: msg.snap.phase });
        }
      } else if (msg.type === 'end') {
        setDone(true);
      }
    };
    play();
    return () => {
      w.terminate();
      workerRef.current = null;
    };
  }, [play]);

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl border border-line">
        <div className="h-[48dvh] min-h-[300px]" role="img" aria-label={t('sceneLabel')}>
          <ArenaScene weightClass={replay.init.weightClass} builds={replay.init.builds} frame={frameRef} impacts={impactsRef} camera={camera} showSensors={false} sensors={null} />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between gap-2 p-3 text-sm font-bold">
          <span className="rounded-lg border border-primary-deep bg-bg/80 px-3 py-1.5 backdrop-blur">{names[0]} · {hud?.yuko[0] ?? 0}</span>
          <span className="rounded-lg border border-line bg-bg/80 px-3 py-1.5 backdrop-blur">{t('round', { n: (hud?.round ?? 0) + 1 })}</span>
          <span className="rounded-lg border border-line bg-bg/80 px-3 py-1.5 backdrop-blur">{hud?.yuko[1] ?? 0} · {names[1]}</span>
        </div>
        {hud?.phase === 'countdown' && !done && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-7xl font-extrabold text-glow">{Math.ceil(hud.countdown)}</p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {done ? (
          <Button size="sm" onClick={play}>
            <RotateCcw size={15} aria-hidden /> {t('restartMatch')}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={paused}
            onClick={() => {
              send({ type: 'pause', value: !paused });
              setPaused(!paused);
            }}
          >
            {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
            {paused ? t('resume') : t('pause')}
          </Button>
        )}
        <fieldset className="flex items-center rounded-lg border border-line bg-surface p-1">
          <legend className="sr-only">{t('speed')}</legend>
          {SPEEDS.map((v) => (
            <button key={v} type="button" aria-pressed={speed === v} onClick={() => { setSpeed(v); send({ type: 'speed', value: v }); }} className={cn('rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold', speed === v ? 'bg-primary text-white' : 'text-muted hover:text-ink')}>
              {v}×
            </button>
          ))}
        </fieldset>
        <fieldset className="flex items-center rounded-lg border border-line bg-surface p-1">
          <legend className="sr-only">{t('camera')}</legend>
          <Camera size={14} aria-hidden className="mx-1.5 text-muted" />
          {CAMERAS.map((c) => (
            <button key={c} type="button" aria-pressed={camera === c} onClick={() => setCamera(c)} className={cn('rounded-md px-2.5 py-1.5 text-xs font-semibold', camera === c ? 'bg-surface-3 text-ink' : 'text-muted hover:text-ink')}>
              {t(`cameras.${c}`)}
            </button>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
