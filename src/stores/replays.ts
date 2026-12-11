'use client';

// Saqlangan replaylar (faqat shu brauzerda). Replay = seed + robotlar + motor buyruqlari oqimi.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MatchResult, ReplayData } from '@/core/sim';

export interface SavedReplay {
  id: string;
  at: number;
  names: [string, string];
  result: MatchResult;
  replay: ReplayData;
}

interface ReplayStore {
  items: SavedReplay[];
  add: (names: [string, string], replay: ReplayData) => void;
  remove: (id: string) => void;
}

const MAX_ITEMS = 8;
/** Juda uzun janglar saqlanmaydi (brauzer xotirasi cheklangan) */
const MAX_COMMANDS = 120_000;

export const useReplays = create<ReplayStore>()(
  persist(
    (set) => ({
      items: [],
      add: (names, replay) => {
        if (replay.commands.length > MAX_COMMANDS) return;
        const item: SavedReplay = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), names, result: replay.result, replay };
        set((s) => ({ items: [item, ...s.items].slice(0, MAX_ITEMS) }));
      },
      remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
    }),
    { name: 'sumoarena-replays-v1', version: 1 },
  ),
);
