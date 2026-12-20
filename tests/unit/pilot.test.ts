import { editorPath, respond, readiness, newPath, pilotTask } from '../../src/game/learningPath';
import { CampaignDirector } from '../../src/game/content/missions';
import { expect, it } from 'vitest';
import { canStructure, repeatRoute, swapSteps, guardDrop } from '../../src/game/ui/pilot';
import { CART1_SHUFFLED } from '../../src/game/content/scenario';
import { LESSON_PROGRAMS } from '../../src/game/content/missions';
import { parseProgram } from '../../src/script';
it('limits editor changes to the four pilot objectives', () => {
  expect(pilotTask('3', 'order')).toBe('order');
  expect(pilotTask('3', 'repair')).toBeNull();
  expect(pilotTask('5', 'conditions')).toBeNull();
  expect(pilotTask('4', 'loop')).toBe('loop');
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

const child = { name: null, age_band: 'under_10', experience: 'first_time' } as const;
const clean = { runs: 1, errors: 0, helped: false, reused: true, completed: true };
it('requires a successful, independent application and tolerates one corrected mistake', () => {
  expect(readiness(clean)).toBe(100);
  expect(readiness({ ...clean, completed: false })).toBe(0);
  expect(readiness({ ...clean, helped: true })).toBe(65);
  expect(readiness({ ...clean, reused: false })).toBe(75);
  const path = newPath();
  for (const patch of [{ errors: 2 }, { helped: true }, { runs: 5 }, { completed: false }]) {
    path.evidence.loop = { ...clean, ...patch };
    expect(editorPath(child, 'variables', path).offer).toBeUndefined();
  }
  path.evidence.loop = { ...clean, errors: 1, runs: 2 };
  expect(editorPath(child, 'variables', path).offer).toBe('Preview');
});
it('keeps a child on Blocks and saves deferred and accepted choices across loads', () => {
  const d = new CampaignDirector();
  d.s.learningPath.evidence.loop = clean;
  respond(d.s.learningPath, child, 'variables', 'later');
  const loaded = new CampaignDirector();
  loaded.restore(d.serialize());
  expect(editorPath(child, 'variables', loaded.s.learningPath)).toMatchObject({
    later: true,
    preview: false,
  });
  respond(loaded.s.learningPath, child, 'variables', 'accept');
  d.restore(loaded.serialize());
  d.s.learningPath.evidence.variables = clean;
  expect(editorPath(child, 'conditions', d.s.learningPath)).toMatchObject({
    available: ['Blocks'],
    preview: true,
    offer: undefined,
  });
});
it('adjusts the starting mode and ceiling by experience, performance and opt-in', () => {
  const path = newPath();
  expect(editorPath(child, 'order', path).start).toBe('Cards');
  expect(editorPath({ ...child, experience: 'programmer' }, 'order', path).start).toBe('Code');
  expect(editorPath({ ...child, experience: 'blocks' }, 'order', path).start).toBe('Blocks');
  path.evidence.order = { ...clean, helped: true };
  expect(editorPath(child, 'loop', path).start).toBe('Cards');
  path.evidence.order = clean;
  expect(editorPath(child, 'loop', path)).toMatchObject({ start: 'Cards', offer: 'Blocks' });
  respond(path, child, 'loop', 'accept');
  expect(editorPath(child, 'loop', path)).toMatchObject({ start: 'Blocks', preview: false });
  path.evidence.loop = clean;
  expect(editorPath(child, 'variables', path).offer).toBe('Preview');
  const teen = { ...child, age_band: '14_17' } as const;
  expect(editorPath(teen, 'loop', path)).toMatchObject({ offer: 'Guided', start: 'Blocks' });
  respond(path, teen, 'loop', 'accept');
  expect(editorPath(teen, 'variables', path).start).toBe('Guided');
  path.evidence.variables = clean;
  expect(editorPath(teen, 'conditions', path).offer).toBe('Code');
  respond(path, teen, 'conditions', 'accept');
  expect(editorPath(teen, 'conditions', path).start).toBe('Code');
  expect(editorPath(child, 'conditions', path).available).toEqual(['Blocks']);
});

it('keeps Cards after declining Blocks, then teaches the counter visually', () => {
  const path = newPath();
  path.evidence.order = clean;
  respond(path, child, 'loop', 'later');
  expect(editorPath(child, 'loop', path)).toMatchObject({ available: ['Cards'], later: true });
  path.evidence.loop = clean;
  expect(editorPath(child, 'variables', path)).toMatchObject({
    start: 'Blocks',
    offer: undefined,
    preview: false,
  });
});
it('records assistance and failed attempts only in the active pilot objective', () => {
  const d = new CampaignDirector();
  d.s.missionIndex = 3;
  d.onCartRun(false, false);
  d.requestHint();
  d.onCartRun(true, true);
  expect(d.s.learningPath.evidence.loop).toMatchObject({
    runs: 2,
    errors: 1,
    helped: true,
    completed: false,
  });
  d.s.missionIndex = 4;
  d.onCartRun(false, false);
  expect(d.s.learningPath.evidence.loop?.errors).toBe(1);
});

it('never offers a second upgrade for the same achievement', () => {
  const path = newPath();
  path.evidence.variables = clean;
  const teen = { ...child, age_band: '14_17' } as const;
  respond(path, teen, 'conditions', 'accept');
  expect(editorPath(teen, 'conditions', path)).toMatchObject({ start: 'Guided', offer: undefined });
});
