import { describe, expect, it } from 'vitest';
import { botBuild, computeStats, starterBuild, validateBuild } from '@/core/catalog';
import { createBrain } from '@/core/sandbox/brain';
import { Match, createReplayMatch, type MatchInit } from '@/core/sim';
import { botMatch, engines } from './helpers';

describe('katalog', () => {
  it("boshlang'ich va bot robotlari sinf qoidalariga mos", () => {
    for (const cls of ['MINI', 'MEGA'] as const) {
      const builds = [starterBuild(cls), botBuild('easy', cls), botBuild('medium', cls), botBuild('hard', cls)];
      for (const b of builds) {
        const v = validateBuild(b);
        expect(v.issues.filter((i) => i.level === 'error')).toEqual([]);
        expect(v.valid).toBe(true);
      }
    }
  });

  it("og'ir robot sinf chegarasidan oshsa xato beradi", () => {
    const b = { ...starterBuild('MINI'), ballastG: 300, chassis: 'chs-mini-steel', wheel: 'whl-mini-silicone-wide' };
    const v = validateBuild(b);
    expect(v.valid).toBe(false);
    expect(v.issues.some((i) => i.code === 'overMass')).toBe(true);
  });

  it("ko'rsatkichlar mantiqan to'g'ri", () => {
    const s = computeStats(starterBuild('MINI'));
    expect(s.massG).toBeGreaterThan(200);
    expect(s.massG).toBeLessThanOrEqual(500);
    expect(s.maxSpeedMs).toBeGreaterThan(0.5);
    expect(s.pushForceN).toBeGreaterThan(0.5);
    expect(s.pushForceN).toBeLessThanOrEqual(s.tractionN + 0.05);
  });
});

describe('simulyatsiya', () => {
  it('jang yakunlanadi va robotlar barqaror turadi', async () => {
    const m = await botMatch('medium', 'easy', 12345);
    const r = m.runToEnd();
    expect(r.rounds.length).toBeGreaterThanOrEqual(2);
    expect(r.yuko[0] + r.yuko[1]).toBeGreaterThan(0);
    m.dispose();
  });

  it('determinizm: bir xil kirish → bir xil xesh', async () => {
    const hashes: string[] = [];
    for (let i = 0; i < 3; i++) {
      const m = await botMatch('hard', 'medium', 777);
      hashes.push(m.runToEnd().hash);
      m.dispose();
    }
    expect(hashes[1]).toBe(hashes[0]);
    expect(hashes[2]).toBe(hashes[0]);
  });

  it('boshqa seed → boshqa jang', async () => {
    const a = await botMatch('hard', 'medium', 1);
    const b = await botMatch('hard', 'medium', 2);
    const ha = a.runToEnd().hash;
    const hb = b.runToEnd().hash;
    a.dispose();
    b.dispose();
    expect(ha).not.toBe(hb);
  });

  it("replay: buyruqlar oqimidan qayta simulyatsiya aynan o'sha natijani beradi", async () => {
    const { R } = await engines();
    const m = await botMatch('medium', 'hard', 4242);
    const result = m.runToEnd();
    const replay = JSON.parse(JSON.stringify(m.toReplay()));
    m.dispose();
    const again = createReplayMatch(R, replay);
    const r2 = again.runToEnd();
    again.dispose();
    expect(r2.hash).toBe(result.hash);
    expect(r2.yuko).toEqual(result.yuko);
  });

  it('Mega sinfida ham jang yakunlanadi', async () => {
    const m = await botMatch('hard', 'medium', 99, { weightClass: 'MEGA' });
    const r = m.runToEnd();
    expect(r.rounds.length).toBeGreaterThanOrEqual(2);
    m.dispose();
  });
});

describe('sandbox', () => {
  const init = (code: string, seed = 5): Promise<{ match: Match; logs: () => { code?: string; msg: string }[] }> =>
    engines().then(({ R, quickjs }) => {
      const mi: MatchInit = {
        weightClass: 'MINI',
        seed,
        builds: [starterBuild('MINI'), botBuild('easy', 'MINI')],
        roundTimeSec: 5,
        startDelaySec: 0.5,
        maxRounds: 1,
      };
      const brain = createBrain(quickjs, code);
      const bot = createBrain(quickjs, 'function onTick(){ robot.motors.set(0,0); }');
      return { match: new Match(R, mi, [brain, bot]), logs: () => brain.logs };
    });

  it("cheksiz sikl jangni to'xtatib qo'ymaydi", async () => {
    const { match, logs } = await init('function onTick(){ while(true){} }');
    const r = match.runToEnd();
    expect(r.rounds.length).toBe(1);
    expect(logs().some((l) => l.code === 'budget')).toBe(true);
    match.dispose();
  });

  it('sintaksis xatosi logga yoziladi', async () => {
    const { match, logs } = await init('function onTick( {');
    match.runToEnd();
    expect(logs().some((l) => l.code === 'compile')).toBe(true);
    match.dispose();
  });

  it("tarmoq va brauzer API'lari mavjud emas", async () => {
    const { match, logs } = await init(
      'function onStart(){ robot.log(typeof fetch, typeof XMLHttpRequest, typeof window, typeof document, typeof require, typeof process, typeof WebSocket); }',
    );
    match.runToEnd();
    expect(logs()[0].msg).toBe('undefined undefined undefined undefined undefined undefined undefined');
    match.dispose();
  });

  it('Math.random deterministik', async () => {
    const code = 'function onStart(){ robot.log(Math.random(), Math.random()); }';
    const a = await init(code, 9);
    a.match.runToEnd();
    const b = await init(code, 9);
    b.match.runToEnd();
    expect(a.logs()[0].msg).toBe(b.logs()[0].msg);
    a.match.dispose();
    b.match.dispose();
  });
});
