/// <reference lib="webworker" />
// Simulyatsiya Web Worker'i: fizika (Rapier) va foydalanuvchi kodi (QuickJS sandbox) asosiy oqimdan
// tashqarida ishlaydi. Asosiy oqimga faqat kadrlar (robot holati, hodisalar, loglar) yuboriladi.

import RAPIER from '@dimforge/rapier3d-deterministic-compat';
import variant from '@jitl/quickjs-singlefile-browser-release-sync';
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';
import { createBrain, type BrainLog, type LoggedBrain } from '@/core/sandbox/brain';
import { Match, TICK_HZ, createReplayMatch, type MatchInit, type MatchResult, type ReplayData, type SimEvent, type Snapshot } from '@/core/sim';

export type WorkerIn =
  | { type: 'start'; init: MatchInit; codes: [string, string] }
  | { type: 'replay'; replay: ReplayData }
  /** Jangni ko'rsatmasdan, eng yuqori tezlikda oxirigacha hisoblash (turnir uchun) */
  | { type: 'run'; id: string; init: MatchInit; codes: [string, string] }
  | { type: 'speed'; value: number }
  | { type: 'pause'; value: boolean }
  | { type: 'stop' };

export type WorkerOut =
  | { type: 'ready' }
  | { type: 'frame'; snap: Snapshot; events: SimEvent[]; logs: [BrainLog[], BrainLog[]]; logReset: boolean }
  | { type: 'end'; result: MatchResult; replay: ReplayData }
  | { type: 'result'; id: string; result: MatchResult; replay: ReplayData }
  | { type: 'error'; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const post = (m: WorkerOut) => ctx.postMessage(m);

let quickjs: QuickJSWASMModule | null = null;
let engines: Promise<void> | null = null;
let match: Match | null = null;
let brains: [LoggedBrain, LoggedBrain] | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let speed = 1;
let paused = false;
let acc = 0;
let sent: [number, number] = [0, 0];
let lastTime = 0;

function loadEngines(): Promise<void> {
  if (!engines) {
    engines = (async () => {
      await RAPIER.init();
      quickjs = await newQuickJSWASMModuleFromVariant(variant);
    })();
  }
  return engines;
}

function cleanup(): void {
  if (timer) clearInterval(timer);
  timer = null;
  if (match) {
    try {
      match.dispose();
    } catch {
      /* allaqachon bo'shatilgan */
    }
  }
  match = null;
  brains = null;
}

const FRAME_MS = 1000 / 60;

function frame(): void {
  const m = match;
  if (!m) return;
  const now = performance.now();
  // Haqiqiy o'tgan vaqt bo'yicha: taymer kechiksa ham jang real tezlikda ketadi
  const elapsed = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;
  if (!paused) {
    acc += speed * TICK_HZ * elapsed;
    let steps = Math.floor(acc);
    acc -= steps;
    // Sekin qurilmada navbat to'planib qolmasligi uchun chegara
    if (steps > 60) {
      steps = 60;
      acc = 0;
    }
    try {
      for (let i = 0; i < steps && m.phase !== 'done'; i++) m.step();
    } catch (e) {
      post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
      cleanup();
      return;
    }
  }

  const snap = m.snapshot();
  const events = m.drainEvents();
  const logs: [BrainLog[], BrainLog[]] = [[], []];
  // Har raund (va qayta boshlash) boshida loglar tozalanadi
  let logReset = false;
  if (events.some((e) => e.type === 'fight')) {
    sent = [0, 0];
    logReset = true;
  }
  if (brains) {
    for (let i = 0; i < 2; i++) {
      const all = brains[i].logs;
      if (all.length < sent[i]) sent[i] = 0;
      if (all.length > sent[i]) {
        logs[i] = all.slice(sent[i]);
        sent[i] = all.length;
      }
    }
  }
  post({ type: 'frame', snap, events, logs, logReset });

  if (m.phase === 'done' && m.result) {
    post({ type: 'end', result: m.result, replay: m.toReplay() });
    if (timer) clearInterval(timer);
    timer = null;
  }
}

ctx.onmessage = async (ev: MessageEvent<WorkerIn>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'start' || msg.type === 'replay') {
      cleanup();
      await loadEngines();
      if (!quickjs) throw new Error('Sandbox failed to load');
      acc = 0;
      sent = [0, 0];
      lastTime = performance.now();
      paused = false;
      if (msg.type === 'start') {
        brains = [createBrain(quickjs, msg.codes[0]), createBrain(quickjs, msg.codes[1])];
        match = new Match(RAPIER, msg.init, brains);
      } else {
        brains = null;
        match = createReplayMatch(RAPIER, msg.replay);
      }
      post({ type: 'ready' });
      timer = setInterval(frame, FRAME_MS);
    } else if (msg.type === 'run') {
      await loadEngines();
      if (!quickjs) throw new Error('Sandbox failed to load');
      const m = new Match(RAPIER, msg.init, [createBrain(quickjs, msg.codes[0]), createBrain(quickjs, msg.codes[1])]);
      try {
        const result = m.runToEnd();
        post({ type: 'result', id: msg.id, result, replay: m.toReplay() });
      } finally {
        m.dispose();
      }
    } else if (msg.type === 'speed') {
      speed = Math.max(0.1, Math.min(8, msg.value));
    } else if (msg.type === 'pause') {
      paused = msg.value;
    } else if (msg.type === 'stop') {
      cleanup();
    }
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
    cleanup();
  }
};
