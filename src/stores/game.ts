'use client';

// O'yin holati: robotlar, dasturlar, progress. Brauzerda (localStorage) saqlanadi;
// foydalanuvchi tizimga kirgan bo'lsa, server bilan sinxronlanadi (components/layout/SyncManager).

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EMPTY_CODE, EMPTY_WORKSPACE, STARTER_CODE, STARTER_WORKSPACE } from '@/core/blocks/starter';
import {
  CLASSES,
  STARTER_SKUS,
  getPart,
  starterBuild,
  validateBuild,
  type BotKey,
  type RobotBuild,
  type WeightClass,
} from '@/core/catalog';
import type { AbilityPick } from '@/core/control/abilities';
import { DEFAULT_CONTROL, type ControlConfig } from '@/core/control/tactics';
import { BOT_REWARD, COINS, QUIZ_PASS, XP, levelOf } from '@/core/progress';

export interface RobotVersion {
  v: number;
  build: RobotBuild;
  note?: string;
  createdAt: number;
}

export interface RobotControl extends ControlConfig {
  abilities: AbilityPick[];
}

export const defaultControl = (): RobotControl => ({ ...DEFAULT_CONTROL, abilities: [] });

export interface SavedRobot {
  id: string;
  name: string;
  weightClass: WeightClass;
  /** Ustaxonada tanlangan taktika va maxsus qobiliyatlar */
  control?: RobotControl;
  versions: RobotVersion[];
  createdAt: number;
  updatedAt: number;
}

export interface ProgramVersion {
  v: number;
  workspace: unknown;
  code: string;
  createdAt: number;
}

export interface SavedProgram {
  id: string;
  name: string;
  mode: 'blocks';
  versions: ProgramVersion[];
  createdAt: number;
  updatedAt: number;
}

export interface LessonState {
  theory: boolean;
  quizBest: number | null;
  practice: boolean;
  completedAt: number | null;
}

export interface Toast {
  id: number;
  kind: 'xp' | 'coins' | 'badge' | 'level' | 'info' | 'error';
  /** i18n kaliti (toasts.*) yoki tayyor matn */
  key: string;
  params?: Record<string, string | number>;
}

/** Saqlanadigan (va server bilan sinxronlanadigan) qism */
export interface SaveData {
  robots: SavedRobot[];
  programs: SavedProgram[];
  owned: string[];
  coins: number;
  xp: number;
  badges: Record<string, number>;
  rewards: Record<string, number>;
  lessons: Record<string, LessonState>;
  stats: { matches: number; wins: number; botWins: Record<BotKey, number> };
  activeRobotId: string | null;
  activeProgramId: string | null;
  updatedAt: number;
}

interface Actions {
  ensureDefaults: (robotName: string, programName: string) => void;
  createRobot: (name: string, weightClass: WeightClass) => string;
  saveRobotVersion: (id: string, build: RobotBuild, note?: string) => void;
  renameRobot: (id: string, name: string) => void;
  duplicateRobot: (id: string, name: string) => string | null;
  deleteRobot: (id: string) => void;
  restoreRobotVersion: (id: string, v: number) => void;
  setActiveRobot: (id: string) => void;
  setRobotControl: (id: string, patch: Partial<RobotControl>) => void;

  createProgram: (name: string, template: 'starter' | 'empty') => string;
  saveProgramVersion: (id: string, workspace: unknown, code: string) => void;
  renameProgram: (id: string, name: string) => void;
  duplicateProgram: (id: string, name: string) => string | null;
  deleteProgram: (id: string) => void;
  setActiveProgram: (id: string) => void;

  buyPart: (sku: string) => boolean;
  markTheory: (slug: string) => void;
  submitQuiz: (slug: string, correct: number, total: number) => void;
  completePractice: (slug: string) => void;
  recordMatch: (bot: BotKey, weightClass: WeightClass, won: boolean) => void;

  replaceSave: (data: SaveData) => void;
  resetAll: () => void;
  dismissToast: (id: number) => void;
}

export interface GameStore extends SaveData, Actions {
  toasts: Toast[];
}

const MAX_VERSIONS = 12;
const MAX_ITEMS = 20;

function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function emptySave(): SaveData {
  return {
    robots: [],
    programs: [],
    owned: [...STARTER_SKUS],
    coins: COINS.start,
    xp: 0,
    badges: {},
    rewards: {},
    lessons: {},
    stats: { matches: 0, wins: 0, botWins: { easy: 0, medium: 0, hard: 0 } },
    activeRobotId: null,
    activeProgramId: null,
    updatedAt: 0,
  };
}

const emptyLesson = (): LessonState => ({ theory: false, quizBest: null, practice: false, completedAt: null });

/** Hamma detal tekin: egalik ro'yxati doim to'liq katalog */
export const ALL_OWNED: string[] = [...STARTER_SKUS];

export function isLessonComplete(l: LessonState | undefined): boolean {
  return !!l && l.theory && l.practice && l.quizBest !== null && l.quizBest >= QUIZ_PASS;
}

export function latestBuild(robot: SavedRobot): RobotBuild {
  return robot.versions[robot.versions.length - 1].build;
}

export function latestProgram(program: SavedProgram): ProgramVersion {
  return program.versions[program.versions.length - 1];
}

/** Boshlang'ich darajadagi darslar (nishon uchun). content/lessons bilan mos bo'lishi kerak. */
export const BEGINNER_LESSON_SLUGS = [
  'robot-sumo-nima',
  'sinflar-va-dohyo',
  'robot-tuzilishi',
  'sensorlar',
  'birinchi-dastur',
];

let toastId = 1;

export const useGame = create<GameStore>()(
  persist(
    (set, get) => {
      /** Mukofot berish: har bir kalit uchun faqat bir marta. Toast'larni ham qo'shadi. */
      const grant = (s: GameStore, key: string | null, xp: number, coins: number): Partial<GameStore> => {
        if (key && s.rewards[key]) return {};
        const toasts = [...s.toasts];
        const before = levelOf(s.xp).level;
        const after = levelOf(s.xp + xp).level;
        if (xp > 0) toasts.push({ id: toastId++, kind: 'xp', key: 'xp', params: { amount: xp } });
        if (after > before) toasts.push({ id: toastId++, kind: 'level', key: 'level', params: { level: after } });
        return {
          xp: s.xp + xp,
          coins: s.coins + coins,
          rewards: key ? { ...s.rewards, [key]: Date.now() } : s.rewards,
          toasts,
        };
      };

      const withBadges = (s: GameStore): Partial<GameStore> => {
        const earned: string[] = [];
        const has = (c: string) => !!s.badges[c] || earned.includes(c);
        const check = (code: string, cond: boolean) => {
          if (cond && !has(code)) earned.push(code);
        };
        const lessons = Object.values(s.lessons);
        check('first_lesson', lessons.some(isLessonComplete));
        check('first_robot', s.robots.some((r) => r.versions.length > 1));
        check('first_program', s.programs.some((p) => p.versions.length > 1));
        check('first_win', s.stats.wins > 0);
        check('beat_medium', s.stats.botWins.medium > 0);
        check('beat_hard', s.stats.botWins.hard > 0);
        check('perfect_quiz', lessons.some((l) => l.quizBest === 5));
        check(
          'full_weight',
          s.robots.some((r) => {
            const v = validateBuild(latestBuild(r));
            return v.valid && !!v.stats && v.stats.massG >= CLASSES[r.weightClass].maxMassG * 0.97;
          }),
        );
        check(
          'academy_beginner',
          BEGINNER_LESSON_SLUGS.every((slug) => isLessonComplete(s.lessons[slug])),
        );
        if (earned.length === 0) return {};
        const badges = { ...s.badges };
        const toasts = [...s.toasts];
        for (const code of earned) {
          badges[code] = Date.now();
          toasts.push({ id: toastId++, kind: 'badge', key: 'badge', params: { code } });
        }
        return { badges, toasts };
      };

      /** O'zgarishni qo'llaydi, nishonlarni tekshiradi va o'zgarish vaqtini yangilaydi. */
      const commit = (fn: (s: GameStore) => Partial<GameStore>) =>
        set((s) => {
          const next = { ...s, ...fn(s) };
          return { ...next, ...withBadges(next), updatedAt: Date.now() };
        });

      const lessonPatch = (s: GameStore, slug: string, patch: Partial<LessonState>): Partial<GameStore> => {
        const cur = { ...(s.lessons[slug] ?? emptyLesson()), ...patch };
        let extra: Partial<GameStore> = {};
        if (isLessonComplete(cur) && !cur.completedAt) {
          cur.completedAt = Date.now();
          extra = grant({ ...s, ...extra } as GameStore, `lesson:${slug}`, XP.lessonBonus, COINS.lessonBonus);
        }
        return { ...extra, lessons: { ...s.lessons, [slug]: cur } };
      };

      return {
        ...emptySave(),
        toasts: [],

        ensureDefaults: (robotName, programName) => {
          const s = get();
          if (s.robots.length === 0) {
            const id = get().createRobot(robotName, 'MINI');
            set({ activeRobotId: id });
          }
          if (get().programs.length === 0) {
            const id = get().createProgram(programName, 'starter');
            set({ activeProgramId: id });
          }
          const cur = get();
          if (!cur.robots.some((r) => r.id === cur.activeRobotId)) set({ activeRobotId: cur.robots[0]?.id ?? null });
          if (!cur.programs.some((p) => p.id === cur.activeProgramId)) {
            set({ activeProgramId: cur.programs[0]?.id ?? null });
          }
        },

        createRobot: (name, weightClass) => {
          const id = uid();
          const now = Date.now();
          commit((s) => ({
            robots: [
              ...s.robots,
              {
                id,
                name: name.slice(0, 40),
                weightClass,
                versions: [{ v: 1, build: starterBuild(weightClass), createdAt: now }],
                createdAt: now,
                updatedAt: now,
              },
            ].slice(-MAX_ITEMS),
            activeRobotId: s.activeRobotId ?? id,
          }));
          return id;
        },

        saveRobotVersion: (id, build, note) =>
          commit((s) => {
            const now = Date.now();
            const robots = s.robots.map((r) => {
              if (r.id !== id) return r;
              const v = r.versions[r.versions.length - 1].v + 1;
              return {
                ...r,
                weightClass: build.weightClass,
                versions: [...r.versions, { v, build, note, createdAt: now }].slice(-MAX_VERSIONS),
                updatedAt: now,
              };
            });
            return { robots, ...grant(s, 'first-robot-save', XP.firstRobot, 0) };
          }),

        renameRobot: (id, name) =>
          commit((s) => ({
            robots: s.robots.map((r) => (r.id === id ? { ...r, name: name.slice(0, 40), updatedAt: Date.now() } : r)),
          })),

        duplicateRobot: (id, name) => {
          const src = get().robots.find((r) => r.id === id);
          if (!src) return null;
          const newId = uid();
          const now = Date.now();
          commit((s) => ({
            robots: [
              ...s.robots,
              {
                id: newId,
                name: name.slice(0, 40),
                weightClass: src.weightClass,
                versions: [{ v: 1, build: structuredClone(latestBuild(src)), createdAt: now }],
                createdAt: now,
                updatedAt: now,
              },
            ].slice(-MAX_ITEMS),
          }));
          return newId;
        },

        deleteRobot: (id) =>
          commit((s) => {
            const robots = s.robots.filter((r) => r.id !== id);
            return { robots, activeRobotId: s.activeRobotId === id ? (robots[0]?.id ?? null) : s.activeRobotId };
          }),

        restoreRobotVersion: (id, v) => {
          const robot = get().robots.find((r) => r.id === id);
          const version = robot?.versions.find((x) => x.v === v);
          if (!robot || !version) return;
          get().saveRobotVersion(id, structuredClone(version.build), `v${v}`);
        },

        setActiveRobot: (id) => commit(() => ({ activeRobotId: id })),

        setRobotControl: (id, patch) =>
          commit((s) => ({
            robots: s.robots.map((r) => (r.id === id ? { ...r, control: { ...(r.control ?? defaultControl()), ...patch }, updatedAt: Date.now() } : r)),
          })),

        createProgram: (name, template) => {
          const id = uid();
          const now = Date.now();
          commit((s) => ({
            programs: [
              ...s.programs,
              {
                id,
                name: name.slice(0, 40),
                mode: 'blocks' as const,
                versions: [
                  {
                    v: 1,
                    workspace: template === 'starter' ? STARTER_WORKSPACE : EMPTY_WORKSPACE,
                    code: template === 'starter' ? STARTER_CODE : EMPTY_CODE,
                    createdAt: now,
                  },
                ],
                createdAt: now,
                updatedAt: now,
              },
            ].slice(-MAX_ITEMS),
            activeProgramId: s.activeProgramId ?? id,
          }));
          return id;
        },

        saveProgramVersion: (id, workspace, code) =>
          commit((s) => {
            const now = Date.now();
            const programs = s.programs.map((p) => {
              if (p.id !== id) return p;
              const v = p.versions[p.versions.length - 1].v + 1;
              return {
                ...p,
                versions: [...p.versions, { v, workspace, code, createdAt: now }].slice(-MAX_VERSIONS),
                updatedAt: now,
              };
            });
            return { programs, ...grant(s, 'first-program-save', XP.firstProgram, 0) };
          }),

        renameProgram: (id, name) =>
          commit((s) => ({
            programs: s.programs.map((p) =>
              p.id === id ? { ...p, name: name.slice(0, 40), updatedAt: Date.now() } : p,
            ),
          })),

        duplicateProgram: (id, name) => {
          const src = get().programs.find((p) => p.id === id);
          if (!src) return null;
          const newId = uid();
          const now = Date.now();
          const last = latestProgram(src);
          commit((s) => ({
            programs: [
              ...s.programs,
              {
                id: newId,
                name: name.slice(0, 40),
                mode: 'blocks' as const,
                versions: [{ v: 1, workspace: structuredClone(last.workspace), code: last.code, createdAt: now }],
                createdAt: now,
                updatedAt: now,
              },
            ].slice(-MAX_ITEMS),
          }));
          return newId;
        },

        deleteProgram: (id) =>
          commit((s) => {
            const programs = s.programs.filter((p) => p.id !== id);
            return {
              programs,
              activeProgramId: s.activeProgramId === id ? (programs[0]?.id ?? null) : s.activeProgramId,
            };
          }),

        setActiveProgram: (id) => commit(() => ({ activeProgramId: id })),

        buyPart: (sku) => {
          const s = get();
          const part = getPart(sku);
          if (!part || s.owned.includes(sku) || s.coins < part.price) return false;
          commit((st) => ({ coins: st.coins - part.price, owned: [...st.owned, sku] }));
          return true;
        },

        markTheory: (slug) =>
          commit((s) => {
            if (s.lessons[slug]?.theory) return {};
            const g = grant(s, `theory:${slug}`, XP.theory, 0);
            return { ...g, ...lessonPatch({ ...s, ...g } as GameStore, slug, { theory: true }) };
          }),

        submitQuiz: (slug, correct) =>
          commit((s) => {
            const prev = s.lessons[slug]?.quizBest ?? 0;
            const best = Math.max(prev, correct);
            // XP faqat avvalgi eng yaxshi natijadan oshgan qismi uchun beriladi
            const gained = Math.max(0, best - prev) * XP.quizPerCorrect;
            const g = gained > 0 ? grant(s, null, gained, 0) : {};
            return { ...g, ...lessonPatch({ ...s, ...g } as GameStore, slug, { quizBest: best }) };
          }),

        completePractice: (slug) =>
          commit((s) => {
            if (s.lessons[slug]?.practice) return {};
            const g = grant(s, `practice:${slug}`, XP.practice, COINS.practice);
            return { ...g, ...lessonPatch({ ...s, ...g } as GameStore, slug, { practice: true }) };
          }),

        recordMatch: (bot, weightClass, won) =>
          commit((s) => {
            const stats = {
              matches: s.stats.matches + 1,
              wins: s.stats.wins + (won ? 1 : 0),
              botWins: { ...s.stats.botWins, [bot]: s.stats.botWins[bot] + (won ? 1 : 0) },
            };
            if (!won) return { stats };
            const r = BOT_REWARD[bot];
            const firstKey = `firstwin:${bot}:${weightClass}`;
            const first = !s.rewards[firstKey];
            const g = first
              ? grant(s, firstKey, r.xp + r.firstBonusXp, r.coins + r.firstBonusCoins)
              : grant(s, null, r.xp, r.coins);
            return { stats, ...g };
          }),

        replaceSave: (data) => set({ ...data }),
        resetAll: () => set({ ...emptySave(), toasts: [] }),
        dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      };
    },
    {
      name: 'sumoarena-save-v1',
      version: 1,
      partialize: (s): SaveData => ({
        robots: s.robots,
        programs: s.programs,
        owned: s.owned,
        coins: s.coins,
        xp: s.xp,
        badges: s.badges,
        rewards: s.rewards,
        lessons: s.lessons,
        stats: s.stats,
        activeRobotId: s.activeRobotId,
        activeProgramId: s.activeProgramId,
        updatedAt: s.updatedAt,
      }),
    },
  ),
);

export function selectSave(s: GameStore): SaveData {
  return {
    robots: s.robots,
    programs: s.programs,
    owned: s.owned,
    coins: s.coins,
    xp: s.xp,
    badges: s.badges,
    rewards: s.rewards,
    lessons: s.lessons,
    stats: s.stats,
    activeRobotId: s.activeRobotId,
    activeProgramId: s.activeProgramId,
    updatedAt: s.updatedAt,
  };
}
