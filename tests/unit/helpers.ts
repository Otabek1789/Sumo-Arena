import RAPIER from '@dimforge/rapier3d-deterministic-compat';
import variant from '@jitl/quickjs-singlefile-mjs-release-sync';
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';
import { botBuild, type BotKey } from '@/core/catalog';
import { createBrain } from '@/core/sandbox/brain';
import { BOT_CODE, Match, type MatchInit } from '@/core/sim';

let quickjs: QuickJSWASMModule | null = null;
let rapierReady = false;

export async function engines(): Promise<{ R: typeof RAPIER; quickjs: QuickJSWASMModule }> {
  if (!rapierReady) {
    await RAPIER.init();
    rapierReady = true;
  }
  if (!quickjs) quickjs = await newQuickJSWASMModuleFromVariant(variant);
  return { R: RAPIER, quickjs };
}

export async function botMatch(a: BotKey, b: BotKey, seed: number, extra: Partial<MatchInit> = {}): Promise<Match> {
  const { R, quickjs } = await engines();
  const weightClass = extra.weightClass ?? 'MINI';
  const init: MatchInit = {
    weightClass,
    seed,
    builds: [botBuild(a, weightClass), botBuild(b, weightClass)],
    roundTimeSec: 60,
    startDelaySec: 1,
    ...extra,
  };
  return new Match(R, init, [createBrain(quickjs, BOT_CODE[a]), createBrain(quickjs, BOT_CODE[b])]);
}
