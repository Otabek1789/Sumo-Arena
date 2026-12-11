import { describe, it } from 'vitest';
import { botMatch } from './helpers';
import { computeStats, botBuild, starterBuild } from '@/core/catalog';
import type { BotKey } from '@/core/catalog';

// Diagnostika: DIAG=1 bilan ishga tushiriladi (oddiy test yugurishida o'tkazib yuboriladi)
describe.runIf(process.env.DIAG === '1')('diag', () => {
  it('stats', () => {
    for (const cls of ['MINI', 'MEGA'] as const) {
      for (const [n, b] of [['starter', starterBuild(cls)], ['easy', botBuild('easy', cls)], ['medium', botBuild('medium', cls)], ['hard', botBuild('hard', cls)]] as const) {
        const s = computeStats(b);
        console.log(cls, n, JSON.stringify({ m: s.massG, v: s.maxSpeedMs, a: s.accelerationMs2, push: s.pushForceN, mot: s.motorForceN, tr: s.tractionN, share: s.wheelLoadShare, cf: s.currentFactor, com: [s.comXMm, s.comHMm] }));
      }
    }
  });
  it('matrix', { timeout: 900000 }, async () => {
    const pairs: [BotKey, BotKey][] = [['easy', 'easy'], ['medium', 'easy'], ['hard', 'easy'], ['hard', 'medium'], ['medium', 'medium'], ['hard', 'hard']];
    for (const cls of (process.env.CLS ? [process.env.CLS] : ['MINI', 'MEGA']) as ('MINI' | 'MEGA')[]) {
      for (const [a, b] of pairs) {
        let wa = 0, wb = 0, dr = 0; const durs: string[] = [];
        const t0 = Date.now();
        for (let seed = 1; seed <= 5; seed++) {
          const m = await botMatch(a, b, seed * 7919, { weightClass: cls, roundTimeSec: 25 });
          const r = m.runToEnd();
          if (r.winner === 0) wa++; else if (r.winner === 1) wb++; else dr++;
          durs.push(r.rounds.map((x) => `${(x.ticks / 120).toFixed(1)}${x.reason === 'RING_OUT' ? '' : x.reason === 'DRAW' ? 'D' : 'T'}${x.winner ?? '-'}`).join('/'));
          m.dispose();
        }
        console.log(cls, a, 'vs', b, `=> ${wa}:${wb} draws ${dr} (${Date.now() - t0}ms)`, durs.join(' | '));
      }
    }
  });
});
