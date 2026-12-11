import { describe, expect, it } from 'vitest';
import { botBuild, starterBuild } from '@/core/catalog';
import { TACTICS, tacticProgram } from '@/core/control/tactics';
import { createBrain } from '@/core/sandbox/brain';
import { Match, type MatchInit } from '@/core/sim';
import { engines } from './helpers';

async function run(tactic: (typeof TACTICS)[number]['id'], seed: number, withAbilities: boolean) {
  const { R, quickjs } = await engines();
  const init: MatchInit = {
    weightClass: 'MINI',
    seed,
    builds: [starterBuild('MINI'), botBuild('easy', 'MINI')],
    roundTimeSec: 20,
    startDelaySec: 0.5,
    abilities: withAbilities ? [[{ id: 'turbo', trigger: 'see' }, { id: 'anchor', trigger: 'edge' }], []] : undefined,
  };
  const m = new Match(R, init, [createBrain(quickjs, tacticProgram({ tactic, attackCm: 45, style: 70 })), createBrain(quickjs, tacticProgram({ tactic: 'spin', attackCm: 20, style: 40 }))]);
  const fired: string[] = [];
  while (m.phase !== 'done') {
    m.step();
    for (const e of m.drainEvents()) if (e.type === 'ability') fired.push(e.id);
  }
  const result = m.result!;
  m.dispose();
  return { result, fired };
}

describe('taktikalar va qobiliyatlar', () => {
  it('har bir taktika xatosiz ishlaydi va jang yakunlanadi', async () => {
    for (const t of TACTICS) {
      const { result } = await run(t.id, 11, false);
      expect(result.rounds.length).toBeGreaterThan(0);
    }
  });

  it('qobiliyat ishga tushadi va natija deterministik', async () => {
    const a = await run('charge', 321, true);
    const b = await run('charge', 321, true);
    expect(a.fired).toContain('turbo');
    expect(b.result.hash).toBe(a.result.hash);
    const plain = await run('charge', 321, false);
    expect(plain.result.hash).not.toBe(a.result.hash);
  });
});
