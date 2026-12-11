// SumoArena uchun Blockly bloklari, asboblar paneli (toolbox) va JavaScript generatori.
// Bu modul faqat brauzerda, dinamik import orqali yuklanadi.

import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import { javascriptGenerator, Order } from 'blockly/javascript';
import { assembleProgram } from '@/core/blocks/starter';

export { Blockly };

type T = (key: string) => string;

let defined = false;

const HUE = { event: 45, motor: 350, sensor: 205, state: 280, util: 160 };

export function defineSumoBlocks(t: T): void {
  // Matnlar tilga bog'liq, shuning uchun har safar qayta aniqlaymiz
  const defs = [
    {
      type: 'sumo_start',
      message0: t('blocks.start'),
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      colour: HUE.event,
      tooltip: t('tips.start'),
    },
    {
      type: 'sumo_loop',
      message0: t('blocks.loop'),
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      colour: HUE.event,
      tooltip: t('tips.loop'),
    },
    {
      type: 'sumo_drive',
      message0: t('blocks.drive'),
      args0: [
        {
          type: 'field_dropdown',
          name: 'DIR',
          options: [
            [t('blocks.forward'), 'FWD'],
            [t('blocks.backward'), 'BACK'],
          ],
        },
        { type: 'input_value', name: 'SPEED', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: HUE.motor,
      tooltip: t('tips.drive'),
    },
    {
      type: 'sumo_turn',
      message0: t('blocks.turn'),
      args0: [
        {
          type: 'field_dropdown',
          name: 'DIR',
          options: [
            [t('blocks.left'), 'LEFT'],
            [t('blocks.right'), 'RIGHT'],
          ],
        },
        { type: 'input_value', name: 'SPEED', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: HUE.motor,
      tooltip: t('tips.turn'),
    },
    {
      type: 'sumo_motors',
      message0: t('blocks.motors'),
      args0: [
        { type: 'input_value', name: 'LEFT', check: 'Number' },
        { type: 'input_value', name: 'RIGHT', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: HUE.motor,
      tooltip: t('tips.motors'),
    },
    {
      type: 'sumo_stop',
      message0: t('blocks.stop'),
      previousStatement: null,
      nextStatement: null,
      colour: HUE.motor,
      tooltip: t('tips.stop'),
    },
    {
      type: 'sumo_wait',
      message0: t('blocks.wait'),
      args0: [{ type: 'input_value', name: 'SEC', check: 'Number' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: HUE.util,
      tooltip: t('tips.wait'),
    },
    {
      type: 'sumo_distance',
      message0: t('blocks.distance'),
      args0: [{ type: 'field_number', name: 'N', value: 1, min: 1, max: 6, precision: 1 }],
      output: 'Number',
      colour: HUE.sensor,
      tooltip: t('tips.distance'),
    },
    {
      type: 'sumo_sees',
      message0: t('blocks.sees'),
      args0: [{ type: 'field_number', name: 'N', value: 1, min: 1, max: 6, precision: 1 }],
      output: 'Boolean',
      colour: HUE.sensor,
      tooltip: t('tips.sees'),
    },
    {
      type: 'sumo_sees_any',
      message0: t('blocks.seesAny'),
      output: 'Boolean',
      colour: HUE.sensor,
      tooltip: t('tips.seesAny'),
    },
    {
      type: 'sumo_line',
      message0: t('blocks.line'),
      args0: [{ type: 'field_number', name: 'N', value: 1, min: 1, max: 4, precision: 1 }],
      output: 'Boolean',
      colour: HUE.sensor,
      tooltip: t('tips.line'),
    },
    {
      type: 'sumo_line_any',
      message0: t('blocks.lineAny'),
      output: 'Boolean',
      colour: HUE.sensor,
      tooltip: t('tips.lineAny'),
    },
    {
      type: 'sumo_time',
      message0: t('blocks.time'),
      output: 'Number',
      colour: HUE.util,
      tooltip: t('tips.time'),
    },
    {
      type: 'sumo_set_state',
      message0: t('blocks.setState'),
      args0: [{ type: 'field_input', name: 'STATE', text: 'qidirish' }],
      previousStatement: null,
      nextStatement: null,
      colour: HUE.state,
      tooltip: t('tips.setState'),
    },
    {
      type: 'sumo_state_is',
      message0: t('blocks.stateIs'),
      args0: [{ type: 'field_input', name: 'STATE', text: 'qidirish' }],
      output: 'Boolean',
      colour: HUE.state,
      tooltip: t('tips.stateIs'),
    },
    {
      type: 'sumo_log',
      message0: t('blocks.log'),
      args0: [{ type: 'input_value', name: 'VALUE' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: HUE.util,
      tooltip: t('tips.log'),
    },
  ];
  Blockly.common.defineBlocks(Blockly.common.createBlockDefinitionsFromJsonArray(defs));

  if (defined) return;
  defined = true;

  const g = javascriptGenerator;
  // Har bir sikl aylanishida navbat simulyatsiyaga qaytariladi: cheksiz sikl robotni "qotirib" qo'ymaydi
  g.INFINITE_LOOP_TRAP = 'yield;\n';

  const num = (block: Blockly.Block, name: string, fallback: string) =>
    g.valueToCode(block, name, Order.NONE) || fallback;
  const quote = (s: string) => JSON.stringify(String(s).slice(0, 40));

  g.forBlock['sumo_start'] = () => '';
  g.forBlock['sumo_loop'] = () => '';
  g.forBlock['sumo_drive'] = (block) => {
    const s = num(block, 'SPEED', '0');
    return block.getFieldValue('DIR') === 'BACK'
      ? `robot.motors.set(-(${s}), -(${s}));\n`
      : `robot.motors.set(${s}, ${s});\n`;
  };
  g.forBlock['sumo_turn'] = (block) => {
    const s = num(block, 'SPEED', '0');
    return block.getFieldValue('DIR') === 'LEFT'
      ? `robot.motors.set(-(${s}), ${s});\n`
      : `robot.motors.set(${s}, -(${s}));\n`;
  };
  g.forBlock['sumo_motors'] = (block) =>
    `robot.motors.set(${num(block, 'LEFT', '0')}, ${num(block, 'RIGHT', '0')});\n`;
  g.forBlock['sumo_stop'] = () => 'robot.motors.stop();\n';
  g.forBlock['sumo_wait'] = (block) => `yield* __wait(${num(block, 'SEC', '0')});\n`;
  g.forBlock['sumo_distance'] = (block) => [`__dist(${Number(block.getFieldValue('N'))})`, Order.FUNCTION_CALL];
  g.forBlock['sumo_sees'] = (block) => [`__sees(${Number(block.getFieldValue('N'))})`, Order.FUNCTION_CALL];
  g.forBlock['sumo_sees_any'] = () => ['__seesAny()', Order.FUNCTION_CALL];
  g.forBlock['sumo_line'] = (block) => [`__line(${Number(block.getFieldValue('N'))})`, Order.FUNCTION_CALL];
  g.forBlock['sumo_line_any'] = () => ['__lineAny()', Order.FUNCTION_CALL];
  g.forBlock['sumo_time'] = () => ['robot.time', Order.MEMBER];
  g.forBlock['sumo_set_state'] = (block) => `robot.state = ${quote(block.getFieldValue('STATE'))};\n`;
  g.forBlock['sumo_state_is'] = (block) => [`(robot.state === ${quote(block.getFieldValue('STATE'))})`, Order.ATOMIC];
  g.forBlock['sumo_log'] = (block) => `robot.log(${g.valueToCode(block, 'VALUE', Order.NONE) || "''"});\n`;
}

const shadowNum = (n: number) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });

export function sumoToolbox(t: T) {
  return {
    kind: 'categoryToolbox',
    contents: [
      {
        kind: 'category',
        name: t('cats.events'),
        colour: String(HUE.event),
        contents: [
          { kind: 'block', type: 'sumo_loop' },
          { kind: 'block', type: 'sumo_start' },
        ],
      },
      {
        kind: 'category',
        name: t('cats.motors'),
        colour: String(HUE.motor),
        contents: [
          { kind: 'block', type: 'sumo_drive', inputs: { SPEED: shadowNum(80) } },
          { kind: 'block', type: 'sumo_turn', inputs: { SPEED: shadowNum(50) } },
          { kind: 'block', type: 'sumo_motors', inputs: { LEFT: shadowNum(60), RIGHT: shadowNum(60) } },
          { kind: 'block', type: 'sumo_stop' },
          { kind: 'block', type: 'sumo_wait', inputs: { SEC: shadowNum(0.3) } },
        ],
      },
      {
        kind: 'category',
        name: t('cats.sensors'),
        colour: String(HUE.sensor),
        contents: [
          { kind: 'block', type: 'sumo_sees_any' },
          { kind: 'block', type: 'sumo_sees' },
          { kind: 'block', type: 'sumo_distance' },
          { kind: 'block', type: 'sumo_line_any' },
          { kind: 'block', type: 'sumo_line' },
          { kind: 'block', type: 'sumo_time' },
        ],
      },
      {
        kind: 'category',
        name: t('cats.logic'),
        colour: '210',
        contents: [
          { kind: 'block', type: 'controls_if' },
          { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
          { kind: 'block', type: 'logic_compare' },
          { kind: 'block', type: 'logic_operation' },
          { kind: 'block', type: 'logic_negate' },
          { kind: 'block', type: 'logic_boolean' },
        ],
      },
      {
        kind: 'category',
        name: t('cats.loops'),
        colour: '120',
        contents: [
          { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: shadowNum(3) } },
          { kind: 'block', type: 'controls_whileUntil' },
        ],
      },
      {
        kind: 'category',
        name: t('cats.math'),
        colour: '230',
        contents: [
          { kind: 'block', type: 'math_number' },
          { kind: 'block', type: 'math_arithmetic', inputs: { A: shadowNum(1), B: shadowNum(1) } },
          { kind: 'block', type: 'math_random_int', inputs: { FROM: shadowNum(1), TO: shadowNum(10) } },
        ],
      },
      {
        kind: 'category',
        name: t('cats.state'),
        colour: String(HUE.state),
        contents: [
          { kind: 'block', type: 'sumo_set_state' },
          { kind: 'block', type: 'sumo_state_is' },
          { kind: 'block', type: 'sumo_log', inputs: { VALUE: { shadow: { type: 'text', fields: { TEXT: 'salom' } } } } },
        ],
      },
      { kind: 'category', name: t('cats.variables'), colour: '330', custom: 'VARIABLE' },
    ],
  };
}

/** Ish maydonidan to'liq dastur kodini generatsiya qiladi. */
export function generateProgram(workspace: Blockly.Workspace): string {
  const g = javascriptGenerator;
  g.init(workspace);
  let start = '';
  let loop = '';
  for (const block of workspace.getTopBlocks(true)) {
    if (!block.isEnabled()) continue;
    if (block.type === 'sumo_start') start += g.statementToCode(block, 'DO');
    else if (block.type === 'sumo_loop') loop += g.statementToCode(block, 'DO');
  }
  // finish() o'zgaruvchi e'lonlarini qaytaradi (var x, y;)
  const variables = g.finish('').trim();
  // statementToCode allaqachon 2 bo'shliq bilan suradi; sikl tanasi yana bir daraja ichkarida
  return assembleProgram(variables ? `${variables}\n` : '', start, g.prefixLines(loop, '  '));
}

export function sumoTheme(): Blockly.Theme {
  return Blockly.Theme.defineTheme('sumo-dark', {
    name: 'sumo-dark',
    base: Blockly.Themes.Classic,
    componentStyles: {
      workspaceBackgroundColour: '#0c0c10',
      toolboxBackgroundColour: '#111115',
      toolboxForegroundColour: '#f5f5f6',
      flyoutBackgroundColour: '#15151b',
      flyoutForegroundColour: '#d4d4d8',
      flyoutOpacity: 0.97,
      scrollbarColour: '#3a3a47',
      scrollbarOpacity: 0.6,
      insertionMarkerColour: '#ffffff',
      insertionMarkerOpacity: 0.3,
      cursorColour: '#ffffff',
    },
    fontStyle: { family: 'var(--font-body), system-ui, sans-serif', weight: '600', size: 11 },
  });
}
