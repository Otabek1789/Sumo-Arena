// Boshlang'ich dastur: Blockly ish maydoni (JSON) va unga mos JavaScript.
// Generator (components/brain/blocks.ts) aynan shu ko'rinishdagi kod chiqaradi.

/** Bloklardan generatsiya qilingan kod boshiga qo'shiladigan yordamchi funksiyalar */
export const BLOCKS_PRELUDE = `function __dist(n) { var v = robot.sensors.distance[n - 1]; return v === undefined ? 999 : v; }
function __sees(n) { var i = robot.info.distanceSensors[n - 1]; return !!i && robot.sensors.distance[n - 1] < i.maxCm - 2; }
function __seesAny() { for (var i = 1; i <= robot.info.distanceSensors.length; i++) { if (__sees(i)) return true; } return false; }
function __line(n) { return robot.sensors.line[n - 1] === true; }
function __lineAny() { var l = robot.sensors.line; for (var i = 0; i < l.length; i++) { if (l[i]) return true; } return false; }
function* __wait(s) { var end = robot.time + s; while (robot.time < end) yield; }
`;

/** Start va sikl bloklari kodidan to'liq dastur yig'adi. */
export function assembleProgram(variables: string, startCode: string, loopCode: string): string {
  return `${BLOCKS_PRELUDE}${variables}
function* __main() {
${startCode}  while (true) {
${loopCode}    yield;
  }
}
var __co = null;
function onStart() { __co = __main(); }
function onTick(dt) { if (__co && __co.next().done) __co = null; }
`;
}

const num = (n: number) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });

export const STARTER_WORKSPACE = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: 'sumo_loop',
        x: 30,
        y: 30,
        inputs: {
          DO: {
            block: {
              type: 'controls_if',
              extraState: { elseIfCount: 1, hasElse: true },
              inputs: {
                IF0: { block: { type: 'sumo_line_any' } },
                DO0: {
                  block: {
                    type: 'sumo_drive',
                    fields: { DIR: 'BACK' },
                    inputs: { SPEED: num(80) },
                    next: {
                      block: {
                        type: 'sumo_wait',
                        inputs: { SEC: num(0.3) },
                        next: {
                          block: {
                            type: 'sumo_turn',
                            fields: { DIR: 'RIGHT' },
                            inputs: { SPEED: num(60) },
                            next: { block: { type: 'sumo_wait', inputs: { SEC: num(0.25) } } },
                          },
                        },
                      },
                    },
                  },
                },
                IF1: { block: { type: 'sumo_sees_any' } },
                DO1: { block: { type: 'sumo_drive', fields: { DIR: 'FWD' }, inputs: { SPEED: num(100) } } },
                ELSE: { block: { type: 'sumo_turn', fields: { DIR: 'RIGHT' }, inputs: { SPEED: num(40) } } },
              },
            },
          },
        },
      },
    ],
  },
};

export const STARTER_CODE = assembleProgram(
  '',
  '',
  `    if (__lineAny()) {
      robot.motors.set(-80, -80);
      yield* __wait(0.3);
      robot.motors.set(60, -60);
      yield* __wait(0.25);
    } else if (__seesAny()) {
      robot.motors.set(100, 100);
    } else {
      robot.motors.set(40, -40);
    }
`,
);

export const EMPTY_WORKSPACE = {
  blocks: {
    languageVersion: 0,
    blocks: [{ type: 'sumo_loop', x: 30, y: 30 }],
  },
};

export const EMPTY_CODE = assembleProgram('', '', '');
