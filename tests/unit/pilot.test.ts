import { expect, it } from 'vitest';
import {
  pilotTask,
  unlockedModes,
  suggestMode,
  preferred,
  canStructure,
  repeatRoute,
  swapSteps,
  guardDrop,
} from '../../src/game/ui/pilot';
import { CART1_SHUFFLED } from '../../src/game/content/scenario';
import { LESSON_PROGRAMS } from '../../src/game/content/missions';
import { parseProgram } from '../../src/script';
it('limits editor changes to the four pilot objectives', () => {
  expect(pilotTask('3', 'order')).toBe('order');
  expect(pilotTask('3', 'repair')).toBeNull();
  expect(pilotTask('5', 'conditions')).toBeNull();
  expect(pilotTask('4', 'loop')).toBe('loop');
});
it('only unlocks child editors on completed goals, including restored progress', () => {
  const child = { name: null, age_band: 'under_10', experience: 'first_time' } as const;
  const flags = new Set(['used_loops', 'text_editing', 'used_variables']);
  expect(unlockedModes(child, 'order', flags)).toEqual(['Cards']);
  expect(unlockedModes({ ...child, experience: 'blocks' }, 'order', flags)).toEqual(['Blocks']);
  expect(unlockedModes(child, 'loop', flags)).toEqual(['Blocks']);
  flags.add('done_order');
  expect(unlockedModes(child, 'loop', flags)).toEqual(['Cards', 'Blocks']);
  flags.add('done_loop');
  expect(unlockedModes(child, 'variables', flags)).toEqual(['Blocks', 'Guided']);
  expect(unlockedModes(child, 'conditions', flags)).not.toContain('Code');
  flags.add('done_variables');
  expect(unlockedModes(child, 'conditions', new Set(flags))).toContain('Code');
  expect(unlockedModes({ ...child, experience: 'programmer' }, 'order', new Set())).toContain('Code');
});
it('selects by experience before age', () => {
  const tasks = ['order', 'loop', 'variables', 'conditions'] as const;
  for (const [age_band, experience, modes] of [
    ['under_10', 'first_time', ['Cards', 'Blocks', 'Blocks', 'Blocks']],
    ['14_17', 'first_time', ['Blocks', 'Guided', 'Guided', 'Code']],
    ['under_10', 'programmer', ['Code', 'Code', 'Code', 'Code']],
  ] as const)
    expect(tasks.map((t) => preferred({ age_band, experience, name: null }, t))).toEqual(modes);
});
it('retains comments, rejects unsupported scripts and keeps nested steps in their scope', () => {
  expect(canStructure(LESSON_PROGRAMS.variables)).toBe(true);
  expect(canStructure('while hub is full:\n    stop')).toBe(false);
  expect(swapSteps(LESSON_PROGRAMS.variables, 1, 2)).toBe(LESSON_PROGRAMS.variables);
  expect(swapSteps(LESSON_PROGRAMS.variables, 0, 3)).toBe(LESSON_PROGRAMS.variables);
});
it('emits executable loops and guards from the chapter templates', () => {
  const route = swapSteps(swapSteps(CART1_SHUFFLED, 0, 3), 1, 2);
  expect(route).toBe('go to scrap pile\npick up materials\ngo to hub\ndrop all');
  const loop = repeatRoute(route, 4);
  const guarded = LESSON_PROGRAMS.conditions.replace('    drop all', guardDrop('    '));
  for (const source of [loop, guarded]) {
    expect(canStructure(source)).toBe(true);
    expect(parseProgram(source).diagnostics).toEqual([]);
  }
  expect(parseProgram(guarded).program.concepts.has('conditionals')).toBe(true);
});

it('offers help on a difficult run and challenges only after progress', () => {
  expect(suggestMode('Code', true, false)).toBe('Guided');
  expect(suggestMode('Guided', true, true)).toBe('Blocks');
  expect(suggestMode('Blocks', false, false)).toBeNull();
  expect(suggestMode('Blocks', false, true)).toBe('Guided');
});
