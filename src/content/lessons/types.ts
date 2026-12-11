import type { BotKey } from '@/core/catalog';

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'note'; text: string }
  | { t: 'table'; head: string[]; rows: string[][] };

export type VizKey = 'push' | 'classes' | 'anatomy' | 'sensors' | 'states';

export type PracticeSpec =
  | { kind: 'match_played' }
  | { kind: 'mass'; minG: number }
  | { kind: 'robot_saved' }
  | { kind: 'sensors'; distance: number; line: number }
  | { kind: 'win'; bot: BotKey };

export interface LessonMeta {
  slug: string;
  tier: 'BEGINNER' | 'INTERMEDIATE' | 'PRO';
  order: number;
  minutes: number;
  viz: VizKey;
  /** Har bir savol uchun to'g'ri javob indeksi */
  answers: [number, number, number, number, number];
  practice: PracticeSpec;
  practiceHref: string;
}

export interface QuizItem {
  q: string;
  options: string[];
  explain: string;
}

export interface LessonText {
  title: string;
  summary: string;
  theory: Block[];
  /** Vizualizatsiya ichidagi yozuvlar */
  viz: Record<string, string>;
  vizIntro: string;
  codeIntro: string;
  /** Arduino C++ kodi (izohlari shu tilda) */
  code: string;
  quiz: [QuizItem, QuizItem, QuizItem, QuizItem, QuizItem];
  practiceTitle: string;
  practiceText: string;
  sources?: string[];
}
