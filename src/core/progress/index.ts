import type { BotKey } from '../catalog/presets';

/** Har bir daraja uchun kerakli jami XP (indeks = daraja − 1) */
export const LEVEL_XP = [0, 80, 200, 360, 560, 800, 1100, 1450, 1850, 2300, 2800, 3400];

export function levelOf(xp: number): { level: number; into: number; span: number; progress: number } {
  let level = 1;
  for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) level = i + 1;
  const base = LEVEL_XP[level - 1];
  const next = LEVEL_XP[level] ?? base + 800;
  const span = next - base;
  const into = xp - base;
  return { level, into, span, progress: Math.max(0, Math.min(1, into / span)) };
}

export const XP = {
  theory: 10,
  quizPerCorrect: 5,
  practice: 30,
  lessonBonus: 20,
  firstRobot: 15,
  firstProgram: 15,
} as const;

export const COINS = {
  start: 200,
  practice: 40,
  lessonBonus: 30,
} as const;

/** Testdan o'tish uchun kerakli to'g'ri javoblar soni (5 tadan) */
export const QUIZ_PASS = 4;

export const BOT_REWARD: Record<BotKey, { xp: number; coins: number; firstBonusXp: number; firstBonusCoins: number }> = {
  easy: { xp: 10, coins: 8, firstBonusXp: 30, firstBonusCoins: 40 },
  medium: { xp: 20, coins: 15, firstBonusXp: 60, firstBonusCoins: 90 },
  hard: { xp: 40, coins: 30, firstBonusXp: 120, firstBonusCoins: 200 },
};

export interface BadgeDef {
  code: string;
  /** lucide-react ikonka nomi */
  icon: 'BookOpen' | 'Wrench' | 'Blocks' | 'Trophy' | 'Swords' | 'Flame' | 'Target' | 'GraduationCap' | 'Scale' | 'ShoppingBag';
}

export const BADGES: BadgeDef[] = [
  { code: 'first_lesson', icon: 'BookOpen' },
  { code: 'first_robot', icon: 'Wrench' },
  { code: 'first_program', icon: 'Blocks' },
  { code: 'first_win', icon: 'Trophy' },
  { code: 'beat_medium', icon: 'Swords' },
  { code: 'beat_hard', icon: 'Flame' },
  { code: 'perfect_quiz', icon: 'Target' },
  { code: 'full_weight', icon: 'Scale' },
  { code: 'academy_beginner', icon: 'GraduationCap' },
];
