// Foydalanuvchi (va bot) kodini QuickJS-WASM ichida bajaradigan "miya".
// - Tarmoq, DOM, fayl tizimi yo'q: kod faqat biz bergan `robot` obyektini ko'radi.
// - Vaqt limiti devor soati bilan emas, bajarilgan amallar soni bilan o'lchanadi
//   (deterministik: natija kompyuter tezligiga bog'liq emas).
// - Math.random seed asosida ishlaydi, Date.now o'yin vaqtini qaytaradi.

import type { QuickJSContext, QuickJSRuntime, QuickJSWASMModule } from 'quickjs-emscripten-core';
import { MOTORS_STOP, type Brain, type BrainInfo } from '../sim/types';

export interface BrainLog {
  /** Raund ichidagi vaqt, soniya */
  t: number;
  level: 'log' | 'error';
  /** 'budget' — amallar limiti oshdi; 'compile' — kodda sintaksis xatosi; 'runtime' — bajarish xatosi */
  code?: 'budget' | 'compile' | 'runtime' | 'memory';
  msg: string;
}

export interface BrainOptions {
  /** Bir raundda saqlanadigan eng ko'p log yozuvlari */
  maxLogs?: number;
}

const MEMORY_LIMIT = 16 * 1024 * 1024;
const STACK_LIMIT = 512 * 1024;
export { MAX_CODE_BYTES } from './limits';
import { MAX_CODE_BYTES } from './limits';
/** Ketma-ket shuncha tik xato bersa, robot shu raundda o'chiriladi */
const MAX_CONSECUTIVE_ERRORS = 240;

function harness(info: BrainInfo): string {
  return `(function () {
  var seed = ${info.seed >>> 0};
  function rnd() {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  Math.random = rnd;
  var L = 0, R = 0;
  function cl(v) {
    v = +v;
    if (!(v === v)) return 0;
    v = Math.round(v);
    return v > 100 ? 100 : v < -100 ? -100 : v;
  }
  function str(x) {
    if (typeof x === 'string') return x;
    if (typeof x === 'object' && x !== null) { try { return JSON.stringify(x); } catch (e) { return String(x); } }
    return String(x);
  }
  var robot = {
    sensors: { distance: [], line: [] },
    motors: {
      set: function (l, r) { L = cl(l); R = cl(r); },
      stop: function () { L = 0; R = 0; },
      get left() { return L; },
      get right() { return R; }
    },
    time: 0,
    state: 'start',
    info: ${JSON.stringify(info)},
    random: rnd,
    log: function () {
      var a = [];
      for (var i = 0; i < arguments.length; i++) a.push(str(arguments[i]));
      __log(a.join(' '));
    }
  };
  globalThis.robot = robot;
  globalThis.console = { log: robot.log, warn: robot.log, error: robot.log };
  globalThis.Date = { now: function () { return Math.round(robot.time * 1000); } };
  globalThis.__s = function () {
    L = 0; R = 0;
    if (typeof onStart === 'function') onStart();
    return (L + 100) * 256 + (R + 100);
  };
  globalThis.__t = function (d, l, t, dt) {
    robot.sensors.distance = d;
    robot.sensors.line = l;
    robot.time = t;
    if (typeof onTick === 'function') onTick(dt);
    return (L + 100) * 256 + (R + 100);
  };
})();`;
}

class QuickJsBrain implements Brain {
  readonly logs: BrainLog[] = [];
  private runtime: QuickJSRuntime | null = null;
  private ctx: QuickJSContext | null = null;
  private interrupts = 0;
  private budget = 100;
  private tickBudget = 4;
  private dead = false;
  private errorStreak = 0;
  private lastError = '';
  private time = 0;
  private last = MOTORS_STOP;
  private readonly maxLogs: number;

  constructor(
    private readonly quickjs: QuickJSWASMModule,
    private readonly code: string,
    opts: BrainOptions,
  ) {
    this.maxLogs = opts.maxLogs ?? 300;
  }

  private pushLog(entry: BrainLog): void {
    if (this.logs.length < this.maxLogs) {
      entry.msg = entry.msg.length > 300 ? entry.msg.slice(0, 300) + '…' : entry.msg;
      this.logs.push(entry);
    }
  }

  private fail(code: BrainLog['code'], msg: string): void {
    // Bir xil xato ketma-ket takrorlansa, logni to'ldirmaymiz
    if (msg !== this.lastError) {
      this.pushLog({ t: this.time, level: 'error', code, msg });
      this.lastError = msg;
    }
    this.errorStreak++;
    if (this.errorStreak >= MAX_CONSECUTIVE_ERRORS) this.dead = true;
  }

  private destroy(): void {
    try {
      this.ctx?.dispose();
    } catch {
      /* VM xotirasi buzilgan bo'lishi mumkin — e'tiborsiz qoldiramiz */
    }
    try {
      this.runtime?.dispose();
    } catch {
      /* yuqoridagi kabi */
    }
    this.ctx = null;
    this.runtime = null;
  }

  /** evalCode natijasini songa aylantiradi; xato bo'lsa null qaytaradi va logga yozadi. */
  private run(code: string, phase: 'compile' | 'runtime'): number | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    this.interrupts = 0;
    let result;
    try {
      result = ctx.evalCode(code, 'robot.js');
    } catch (e) {
      this.dead = true;
      this.pushLog({ t: this.time, level: 'error', code: 'memory', msg: String(e) });
      return null;
    }
    if (result.error) {
      const interrupted = this.interrupts > this.budget;
      let msg = 'Error';
      try {
        const dumped = ctx.dump(result.error) as { name?: string; message?: string; lineNumber?: number } | string;
        if (typeof dumped === 'string') msg = dumped;
        else if (dumped && typeof dumped === 'object') {
          msg = `${dumped.name ?? 'Error'}: ${dumped.message ?? ''}`;
        }
      } catch {
        /* dump muvaffaqiyatsiz — umumiy xabar qoladi */
      }
      result.error.dispose();
      if (interrupted) this.fail('budget', 'CPU');
      else this.fail(phase, msg);
      return null;
    }
    const value = ctx.getNumber(result.value);
    result.value.dispose();
    return value;
  }

  reset(info: BrainInfo): number {
    this.destroy();
    this.logs.length = 0;
    this.dead = false;
    this.errorStreak = 0;
    this.lastError = '';
    this.time = 0;
    this.last = MOTORS_STOP;
    this.tickBudget = Math.max(1, info.opBudget);

    if (this.code.length > MAX_CODE_BYTES) {
      this.dead = true;
      this.pushLog({ t: 0, level: 'error', code: 'compile', msg: 'Code is too large' });
      return MOTORS_STOP;
    }

    const runtime = this.quickjs.newRuntime();
    runtime.setMemoryLimit(MEMORY_LIMIT);
    runtime.setMaxStackSize(STACK_LIMIT);
    runtime.setInterruptHandler(() => ++this.interrupts > this.budget);
    const ctx = runtime.newContext();
    this.runtime = runtime;
    this.ctx = ctx;

    const logFn = ctx.newFunction('__log', (h) => {
      this.pushLog({ t: this.time, level: 'log', msg: ctx.getString(h) });
    });
    ctx.setProp(ctx.global, '__log', logFn);
    logFn.dispose();

    // Yuklash bosqichida byudjet kengroq
    this.budget = 200;
    if (this.run(harness(info), 'compile') === null && this.dead) return MOTORS_STOP;
    this.errorStreak = 0;
    const loaded = this.run(`${this.code}\n;0`, 'compile');
    if (loaded === null) {
      this.dead = true;
      return MOTORS_STOP;
    }
    const started = this.run('__s()', 'runtime');
    this.errorStreak = 0;
    this.budget = this.tickBudget;
    if (started !== null) this.last = started;
    return this.last;
  }

  tick(distanceCm: number[], line: boolean[], timeSec: number): number {
    if (this.dead || !this.ctx) return MOTORS_STOP;
    this.time = timeSec;
    const v = this.run(`__t([${distanceCm.join(',')}],[${line.join(',')}],${timeSec},${1 / 120})`, 'runtime');
    if (v === null) {
      // Xato bo'lgan tikda robot to'xtaydi
      return MOTORS_STOP;
    }
    this.errorStreak = 0;
    this.lastError = '';
    this.last = v;
    return v;
  }

  dispose(): void {
    this.destroy();
  }
}

export interface LoggedBrain extends Brain {
  readonly logs: BrainLog[];
}

export function createBrain(quickjs: QuickJSWASMModule, code: string, opts: BrainOptions = {}): LoggedBrain {
  return new QuickJsBrain(quickjs, code, opts);
}

/** Kodni bajarmasdan sintaksisini tekshiradi. Xato bo'lsa matnini qaytaradi. */
export function checkSyntax(quickjs: QuickJSWASMModule, code: string): string | null {
  const runtime = quickjs.newRuntime();
  runtime.setMemoryLimit(MEMORY_LIMIT);
  let calls = 0;
  runtime.setInterruptHandler(() => ++calls > 50);
  const ctx = runtime.newContext();
  try {
    // Funksiya ichiga o'rab kompilyatsiya qilamiz: kod bajarilmaydi, faqat tahlil qilinadi
    const res = ctx.evalCode(`(function(){\n${code}\n});0`, 'robot.js');
    if (res.error) {
      const d = ctx.dump(res.error) as { name?: string; message?: string };
      res.error.dispose();
      return `${d?.name ?? 'Error'}: ${d?.message ?? ''}`;
    }
    res.value.dispose();
    return null;
  } finally {
    ctx.dispose();
    runtime.dispose();
  }
}
