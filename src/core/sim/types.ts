import type { RobotBuild, WeightClass } from '../catalog/types';
import type { AbilityPick } from '../control/abilities';

/** Fizika va "miya" chastotasi: soniyasiga 120 tik */
export const TICK_HZ = 120;
export const DT = 1 / TICK_HZ;
export const SIM_VERSION = '0.1.0';

export type StartMode = 'random' | 'face' | 'side' | 'back';

export interface MatchInit {
  weightClass: WeightClass;
  /** 32-bitli musbat butun son */
  seed: number;
  builds: [RobotBuild, RobotBuild];
  /** Raund davomiyligi, soniya (standart 180) */
  roundTimeSec?: number;
  /** Start signalidan keyingi kutish, soniya (standart 5) */
  startDelaySec?: number;
  /** Eng ko'p raundlar soni (standart 3) */
  maxRounds?: number;
  /** G'alaba uchun kerakli Yuko (standart 2) */
  yukoToWin?: number;
  startMode?: StartMode;
  /** "Arkada" rejimi: har bir robotning maxsus qobiliyatlari (ko'pi bilan 2 tadan) */
  abilities?: [AbilityPick[], AbilityPick[]];
}

export interface BrainInfo {
  slot: 0 | 1;
  round: number;
  seed: number;
  weightClass: WeightClass;
  dohyoRadiusCm: number;
  borderWidthCm: number;
  distanceSensors: { angleDeg: number; maxCm: number; minCm: number }[];
  lineSensors: { x: number; y: number }[];
  opBudget: number;
}

/** Motor buyruqlarini bitta songa joylash: chap va o'ng -100..100 */
export function packMotors(left: number, right: number): number {
  return (left + 100) * 256 + (right + 100);
}
export function unpackLeft(p: number): number {
  return Math.floor(p / 256) - 100;
}
export function unpackRight(p: number): number {
  return (p % 256) - 100;
}
export const MOTORS_STOP = packMotors(0, 0);

export interface Brain {
  /** Har raund boshida chaqiriladi (onStart shu yerda bajariladi). Boshlang'ich motor buyrug'ini qaytaradi. */
  reset(info: BrainInfo): number;
  /** Har tikda: sensorlar → motor buyrug'i (packMotors formatida) */
  tick(distanceCm: number[], line: boolean[], timeSec: number): number;
  dispose(): void;
}

export type RoundEndReason = 'RING_OUT' | 'TIME_DECISION' | 'DRAW';

export interface RoundResult {
  index: number;
  winner: 0 | 1 | null;
  reason: RoundEndReason;
  ticks: number;
}

export interface MatchResult {
  winner: 0 | 1 | null;
  yuko: [number, number];
  rounds: RoundResult[];
  totalTicks: number;
  /** Butun jang davomidagi holat xeshi (determinizm tekshiruvi uchun) */
  hash: string;
  simVersion: string;
}

export type MatchPhase = 'countdown' | 'fight' | 'pause' | 'done';

export interface RobotSnapshot {
  p: [number, number, number];
  q: [number, number, number, number];
  motors: [number, number];
  distance: number[];
  line: boolean[];
}

export interface Snapshot {
  tick: number;
  phase: MatchPhase;
  round: number;
  /** Start kutishidan qolgan soniyalar (faqat countdown bosqichida) */
  countdownSec: number;
  timeLeftSec: number;
  yuko: [number, number];
  robots: [RobotSnapshot, RobotSnapshot];
}

export type SimEvent =
  | { type: 'countdown'; round: number }
  | { type: 'fight'; round: number }
  | { type: 'restart'; round: number }
  | { type: 'ability'; slot: 0 | 1; id: string }
  | { type: 'impact'; strength: number; x: number; y: number; z: number }
  | { type: 'round_end'; round: number; winner: 0 | 1 | null; reason: RoundEndReason }
  | { type: 'match_end'; winner: 0 | 1 | null };

/** Replay: boshlang'ich ma'lumot + har tikdagi motor buyruqlari. Raqib kodi kirmaydi. */
export interface ReplayData {
  simVersion: string;
  init: MatchInit;
  /** Har jang tiki uchun 4 bayt: [chap0, o'ng0, chap1, o'ng1] */
  commands: number[];
  result: MatchResult;
}
