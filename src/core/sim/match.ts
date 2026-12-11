// Jang boshqaruvchisi: raundlar, start kutishi, Yuko hisobi, replay yozuvi.

import { CLASSES } from '../catalog/parts';
import type { ClassSpec } from '../catalog/types';
import { abilityDef, sanitizePicks, type AbilityDef, type AbilityFx, type TriggerId } from '../control/abilities';
import { PI, type Vec3 } from './dmath';
import { buildPhys, type RobotPhys } from './model';
import { Prng, deriveSeed } from './prng';
import {
  MOTORS_STOP,
  SIM_VERSION,
  TICK_HZ,
  unpackLeft,
  unpackRight,
  type Brain,
  type BrainInfo,
  type MatchInit,
  type MatchPhase,
  type MatchResult,
  type ReplayData,
  type RoundResult,
  type SimEvent,
  type Snapshot,
} from './types';
import { RoundWorld, neutralFx, type Pose, type Rapier, type RobotFx } from './world';

interface AbilityState {
  def: AbilityDef;
  trigger: TriggerId;
  uses: number;
  activeUntil: number;
  afterUntil: number;
  readyAt: number;
}

function applyFx(out: RobotFx, fx: AbilityFx): void {
  if (fx.speed) out.speed *= fx.speed;
  if (fx.force) out.force *= fx.force;
  if (fx.grip) out.grip *= fx.grip;
  if (fx.range) out.range *= fx.range;
  if (fx.anchor) out.anchor = true;
  if (fx.stealth) out.stealth = true;
}

const PAUSE_TICKS = Math.round(TICK_HZ * 1.5);
/** Shuncha vaqt hech qaysi robot joyidan siljimasa, raund qayta boshlanadi (haqiqiy qoidalardagi kabi) */
const STALEMATE_TICKS = TICK_HZ * 8;
/** Bir raundda ruxsat etilgan qayta boshlashlar soni; undan keyin raund durang */
const MAX_RESTARTS = 2;

export class Match {
  readonly init: MatchInit;
  phase: MatchPhase = 'countdown';
  round = 0;
  tick = 0;
  yuko: [number, number] = [0, 0];
  result: MatchResult | null = null;
  /** Yozib olingan motor buyruqlari (replay uchun) */
  readonly commands: number[] = [];

  private readonly R: Rapier;
  private readonly cls: ClassSpec;
  private readonly phys: [RobotPhys, RobotPhys];
  private readonly brains: [Brain, Brain];
  private readonly roundTicks: number;
  private readonly delayTicks: number;
  private readonly maxRounds: number;
  private readonly yukoToWin: number;
  private world!: RoundWorld;
  private phaseTick = 0;
  private cmd: [number, number, number, number] = [0, 0, 0, 0];
  private rounds: RoundResult[] = [];
  private events: SimEvent[] = [];
  private hash = 0x811c9dc5;
  private readonly impactAt: Vec3 = { x: 0, y: 0, z: 0 };
  private restarts = 0;
  private abilities: [AbilityState[], AbilityState[]] = [[], []];
  private stunUntil: [number, number] = [-1, -1];
  private pushTicks = 0;
  private anchorTick = 0;
  private anchor: [number, number, number, number] = [0, 0, 0, 0];

  constructor(R: Rapier, init: MatchInit, brains: [Brain, Brain]) {
    this.R = R;
    this.init = init;
    this.cls = CLASSES[init.weightClass];
    this.phys = [buildPhys(init.builds[0]), buildPhys(init.builds[1])];
    this.brains = brains;
    this.roundTicks = Math.round((init.roundTimeSec ?? 180) * TICK_HZ);
    this.delayTicks = Math.max(1, Math.round((init.startDelaySec ?? 5) * TICK_HZ));
    this.maxRounds = init.maxRounds ?? 3;
    this.yukoToWin = init.yukoToWin ?? 2;
    this.beginRound();
  }

  private startPoses(): [Pose, Pose] {
    const rng = new Prng(deriveSeed(this.init.seed, 100 + this.round * 8 + this.restarts));
    const gap = this.cls.startLineGapMm / 2000;
    const radius = this.cls.dohyoDiameterMm / 2000;
    let mode = this.init.startMode ?? 'random';
    if (mode === 'random') {
      const r = rng.next();
      mode = r < 0.5 ? 'face' : r < 0.8 ? 'side' : 'back';
    }
    const jitter = 0.3;
    // Haqiqiy musobaqadagi kabi robotlar o'z yarmida, start chizig'i ortida istalgan joyga qo'yiladi.
    // 0-robot chapda (x < 0), 1-robot o'ngda (x > 0)
    const base0 = mode === 'face' ? 0 : mode === 'back' ? PI : PI / 2;
    const base1 = mode === 'face' ? PI : mode === 'back' ? 0 : -PI / 2;
    const near0 = gap + this.phys[0].radius;
    const near1 = gap + this.phys[1].radius;
    const far = radius * 0.5;
    const lateral = radius * 0.3;
    const depth = rng.next();
    return [
      { x: -(near0 + (far - near0) * depth), z: rng.range(-lateral, lateral), yaw: base0 + rng.range(-jitter, jitter) },
      { x: near1 + (far - near1) * depth, z: rng.range(-lateral, lateral), yaw: base1 + rng.range(-jitter, jitter) },
    ];
  }

  private beginRound(): void {
    if (this.world) this.world.free();
    const s = this.init.seed;
    this.world = new RoundWorld(this.R, this.cls, this.phys, this.startPoses(), [
      deriveSeed(s, 2000 + this.round * 16 + this.restarts * 2),
      deriveSeed(s, 2001 + this.round * 16 + this.restarts * 2),
    ]);
    this.phase = 'countdown';
    this.phaseTick = 0;
    this.cmd = [0, 0, 0, 0];
    this.stunUntil = [-1, -1];
    this.pushTicks = 0;
    const picks = this.init.abilities;
    this.abilities = [0, 1].map((i) =>
      sanitizePicks(picks ? picks[i] : []).map((p) => {
        const def = abilityDef(p.id) as AbilityDef;
        return { def, trigger: p.trigger, uses: def.uses, activeUntil: -1, afterUntil: -1, readyAt: 0 };
      }),
    ) as [AbilityState[], AbilityState[]];
    this.events.push({ type: 'countdown', round: this.round });
  }

  private brainInfo(slot: 0 | 1): BrainInfo {
    const p = this.phys[slot];
    return {
      slot,
      round: this.round,
      seed: deriveSeed(this.init.seed, 3000 + this.round * 16 + this.restarts * 2 + slot),
      weightClass: this.init.weightClass,
      dohyoRadiusCm: this.cls.dohyoDiameterMm / 20,
      borderWidthCm: this.cls.borderWidthMm / 10,
      distanceSensors: p.dist.map((s) => ({ angleDeg: s.angleDeg, maxCm: s.max * 100, minCm: s.min * 100 })),
      lineSensors: p.line.map((s) => ({ x: Math.round(s.x * 1000), y: Math.round(s.z * 1000) })),
      opBudget: p.opBudget,
    };
  }

  private setCmd(slot: number, packed: number): void {
    this.cmd[slot * 2] = unpackLeft(packed);
    this.cmd[slot * 2 + 1] = unpackRight(packed);
  }

  /** Simulyatsiyani bir tikka (1/120 s) suradi. */
  step(): void {
    if (this.phase === 'done') return;
    const w = this.world;

    if (this.phase === 'countdown') {
      w.step(this.cmd, false);
      this.phaseTick++;
      if (this.phaseTick >= this.delayTicks) {
        this.phase = 'fight';
        this.phaseTick = 0;
        this.anchorTick = 0;
        this.setAnchor();
        this.setCmd(0, this.brains[0].reset(this.brainInfo(0)));
        this.setCmd(1, this.brains[1].reset(this.brainInfo(1)));
        this.events.push({ type: 'fight', round: this.round });
      }
    } else if (this.phase === 'fight') {
      const time = this.phaseTick / TICK_HZ;
      const readings = [w.readSensors(0), w.readSensors(1)];
      if (this.abilities[0].length || this.abilities[1].length) this.updateAbilities(time, readings);
      for (let i = 0; i < 2; i++) {
        this.setCmd(i, this.brains[i].tick(readings[i].distance, readings[i].line, time));
      }
      this.commands.push(this.cmd[0], this.cmd[1], this.cmd[2], this.cmd[3]);
      w.step(this.cmd, true);
      this.phaseTick++;

      const strength = w.detectImpact(this.impactAt);
      if (strength > 0) {
        this.events.push({ type: 'impact', strength, x: this.impactAt.x, y: this.impactAt.y, z: this.impactAt.z });
      }
      this.checkRoundEnd();
    } else if (this.phase === 'pause') {
      // pause: raund tugadi, robotlar to'xtaydi (yiqilish animatsiyasi tugashi uchun)
      w.step(this.cmd, false);
      this.phaseTick++;
      if (this.phaseTick >= PAUSE_TICKS) this.afterPause();
    }

    this.hash = this.world.hashInto(this.hash);
    this.tick++;
  }

  /** Qobiliyatlarni ishga tushirish shartlarini tekshiradi va joriy ta'sirlarni hisoblaydi. */
  private updateAbilities(time: number, readings: { distance: number[]; line: boolean[] }[]): void {
    const w = this.world;
    const scale = w.dohyoRadius / 0.385;
    const gap = w.gap();
    this.pushTicks = gap < 0.012 * scale ? this.pushTicks + 1 : 0;
    for (let i = 0; i < 2; i++) {
      const slot = i as 0 | 1;
      const sees = readings[i].distance.some((d, k) => d < this.phys[i].dist[k].max * 100 - 2);
      const cond: Record<TriggerId, boolean> = {
        start: this.phaseTick === 0,
        see: sees,
        near: gap < 0.15 * scale,
        push: this.pushTicks >= TICK_HZ * 0.4,
        edge: readings[i].line.some(Boolean),
      };
      const fx = neutralFx();
      for (const a of this.abilities[i]) {
        if (a.uses > 0 && time >= a.readyAt && time >= a.activeUntil && cond[a.trigger]) {
          a.uses--;
          a.activeUntil = time + a.def.dur;
          a.readyAt = a.activeUntil + a.def.cooldown;
          if (a.def.after) a.afterUntil = a.activeUntil + a.def.after.dur;
          if (a.def.instant === 'stun' && gap < 0.12 * scale) this.stunUntil[1 - i] = time + 1;
          if (a.def.instant === 'recenter') w.kickToCenter(i);
          this.events.push({ type: 'ability', slot, id: a.def.id });
        }
        if (time < a.activeUntil) applyFx(fx, a.def.fx);
        else if (a.def.after && time < a.afterUntil) applyFx(fx, a.def.after.fx);
      }
      fx.stun = time < this.stunUntil[i];
      Object.assign(w.fx[i], fx);
    }
  }

  private setAnchor(): void {
    const a = this.world.bodies[0].translation();
    const b = this.world.bodies[1].translation();
    this.anchor = [a.x, a.z, b.x, b.z];
  }

  /** Ikkala robot ham uzoq vaqt joyidan siljimasa true qaytaradi. */
  private isStalemate(): boolean {
    const a = this.world.bodies[0].translation();
    const b = this.world.bodies[1].translation();
    const limit = this.world.dohyoRadius * 0.08;
    const d0 = (a.x - this.anchor[0]) * (a.x - this.anchor[0]) + (a.z - this.anchor[1]) * (a.z - this.anchor[1]);
    const d1 = (b.x - this.anchor[2]) * (b.x - this.anchor[2]) + (b.z - this.anchor[3]) * (b.z - this.anchor[3]);
    if (d0 > limit * limit || d1 > limit * limit) {
      this.anchorTick = this.phaseTick;
      this.setAnchor();
      return false;
    }
    return this.phaseTick - this.anchorTick > STALEMATE_TICKS;
  }

  private checkRoundEnd(): void {
    const w = this.world;
    const out0 = w.isOut(0);
    const out1 = w.isOut(1);
    let ended = false;
    let winner: 0 | 1 | null = null;
    let reason: RoundResult['reason'] = 'RING_OUT';

    if (!out0 && !out1 && this.phaseTick < this.roundTicks && this.isStalemate()) {
      if (this.restarts < MAX_RESTARTS) {
        this.restarts++;
        this.events.push({ type: 'restart', round: this.round });
        this.beginRound();
        return;
      }
      ended = true;
      reason = 'DRAW';
    }

    if (ended) {
      // tiqilib qolish: yuqorida hal qilindi
    } else if (out0 || out1) {
      ended = true;
      if (out0 && out1) {
        reason = 'DRAW';
      } else {
        winner = out0 ? 1 : 0;
      }
    } else if (this.phaseTick >= this.roundTicks) {
      // Vaqt tugadi: markazga yaqinroq robot ustun deb topiladi (platformadagi soddalashtirish;
      // haqiqiy musobaqada hakamlar qaror qiladi yoki qo'shimcha raund o'tkaziladi)
      ended = true;
      const d0 = w.centerDistance(0);
      const d1 = w.centerDistance(1);
      if (Math.abs(d0 - d1) < 0.01) {
        reason = 'DRAW';
      } else {
        reason = 'TIME_DECISION';
        winner = d0 < d1 ? 0 : 1;
      }
    }
    if (!ended) return;

    if (winner !== null) this.yuko[winner]++;
    this.rounds.push({ index: this.round, winner, reason, ticks: this.phaseTick });
    this.events.push({ type: 'round_end', round: this.round, winner, reason });
    this.phase = 'pause';
    this.phaseTick = 0;
    this.cmd = [0, 0, 0, 0];
  }

  private afterPause(): void {
    const decided = this.yuko[0] >= this.yukoToWin || this.yuko[1] >= this.yukoToWin;
    if (decided || this.round + 1 >= this.maxRounds) {
      const winner: 0 | 1 | null = this.yuko[0] === this.yuko[1] ? null : this.yuko[0] > this.yuko[1] ? 0 : 1;
      this.phase = 'done';
      this.result = {
        winner,
        yuko: [this.yuko[0], this.yuko[1]],
        rounds: this.rounds,
        totalTicks: this.tick + 1,
        hash: (this.world.hashInto(this.hash) >>> 0).toString(16).padStart(8, '0'),
        simVersion: SIM_VERSION,
      };
      this.events.push({ type: 'match_end', winner });
      return;
    }
    this.round++;
    this.restarts = 0;
    this.beginRound();
  }

  /** Jangni oxirigacha (yoki tik limiti tugaguncha) ishlatadi. */
  runToEnd(maxTicks = 10_000_000): MatchResult {
    while (this.phase !== 'done' && maxTicks-- > 0) this.step();
    if (!this.result) throw new Error('Match did not finish within the tick limit');
    return this.result;
  }

  snapshot(): Snapshot {
    const w = this.world;
    return {
      tick: this.tick,
      phase: this.phase,
      round: this.round,
      countdownSec: this.phase === 'countdown' ? (this.delayTicks - this.phaseTick) / TICK_HZ : 0,
      timeLeftSec:
        this.phase === 'fight' ? Math.max(0, (this.roundTicks - this.phaseTick) / TICK_HZ) : this.roundTicks / TICK_HZ,
      yuko: [this.yuko[0], this.yuko[1]],
      robots: [w.snapshotRobot(0, [this.cmd[0], this.cmd[1]]), w.snapshotRobot(1, [this.cmd[2], this.cmd[3]])],
    };
  }

  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  toReplay(): ReplayData {
    if (!this.result) throw new Error('Match is not finished');
    return { simVersion: SIM_VERSION, init: this.init, commands: this.commands.slice(), result: this.result };
  }

  dispose(): void {
    this.world.free();
    this.brains[0].dispose();
    this.brains[1].dispose();
  }
}

/** Replay'dagi buyruqlarni ketma-ket qaytaradigan "miya" (foydalanuvchi kodi bajarilmaydi). */
class ReplayBrain implements Brain {
  private i = 0;
  constructor(
    private readonly commands: number[],
    private readonly slot: number,
  ) {}
  reset(): number {
    return MOTORS_STOP;
  }
  tick(): number {
    const base = this.i * 4 + this.slot * 2;
    this.i++;
    if (base + 1 >= this.commands.length) return MOTORS_STOP;
    return (this.commands[base] + 100) * 256 + (this.commands[base + 1] + 100);
  }
  dispose(): void {}
}

/** Replay'ni qayta simulyatsiya qiluvchi jang obyektini yaratadi. */
export function createReplayMatch(R: Rapier, replay: ReplayData): Match {
  return new Match(R, replay.init, [new ReplayBrain(replay.commands, 0), new ReplayBrain(replay.commands, 1)]);
}
