import type { LearnerProfile } from '../assistant/profile';
import type { GameWorld } from '../sim/world';

export const modes = ['Cards', 'Blocks', 'Guided', 'Code'] as const;
export type Mode = (typeof modes)[number];
export type Task = 'order' | 'loop' | 'variables' | 'conditions';
export function pilotTask(chapter?: string, id?: string): Task | null {
  if (chapter === '3' && id === 'order') return id;
  if (chapter === '4' && (id === 'loop' || id === 'variables' || id === 'conditions')) return id;
  return null;
}

export function preferred(profile: LearnerProfile, task: Task): Mode {
  const { experience, age_band: age } = profile;
  if (experience === 'programmer' || experience === 'knows_language') return 'Code';
  if (age === 'under_10') return task === 'order' && experience !== 'blocks' ? 'Cards' : 'Blocks';
  if (experience === 'blocks' || age === '14_17' || age === '18_plus')
    return task === 'order' ? 'Blocks' : task === 'conditions' ? 'Code' : 'Guided';
  return task === 'order' ? 'Cards' : task === 'loop' ? 'Blocks' : 'Guided';
}

// Progress is saved with the world. Chapter Select starts at the chapter's entry skill.
export function unlockedModes(
  profile: LearnerProfile,
  task: Task,
  flags: ReadonlySet<string>,
): readonly Mode[] {
  const child = profile.age_band === 'under_10' || profile.age_band === '10_13';
  if (!child || profile.experience === 'programmer' || profile.experience === 'knows_language') return modes;
  if (task === 'order') return profile.experience === 'blocks' ? ['Blocks'] : ['Cards'];
  if (task === 'loop') return flags.has('done_order') ? ['Cards', 'Blocks'] : ['Blocks'];
  if (!flags.has('done_loop')) return ['Blocks'];
  if (task === 'conditions' && flags.has('done_variables')) return ['Blocks', 'Guided', 'Code'];
  return ['Blocks', 'Guided'];
}

export const goals = {
  order: 'Put the four steps in delivery order. Where should Cart-1 go first?',
  loop: 'One trip carries 4. How many trips deliver 16?',
  variables: 'Start a counter before the loop. Add one after each drop and say the count.',
  conditions: 'Check the Hub before dropping. What should happen when it is full?',
};
export const tips = {
  order: 'Pick up at the scrap pile, then travel to the Hub before dropping.',
  loop: 'Repeat the whole trip, including the return to the Hub.',
  variables: 'Initialise trips once, outside Repeat. Replace the fixed message with the variable.',
  conditions: 'Put Stop under the full check and Drop under Else.',
};
export const instructions = {
  Cards: 'Move cards with the arrows.',
  Blocks: 'Drag matching blocks or use arrows. Tap a block to change it.',
  Guided: 'Complete the program using the highlighted choices.',
  Code: 'Edit the script directly. Run or step through it.',
};

const technicalGoals = {
  order: 'Sequence the route so Cart-1 delivers materials to the Hub.',
  loop: 'Deliver 16 materials using a counted loop. Capacity is 4 per trip.',
  variables: 'Initialise a trip counter, increment it on delivery and report its value.',
  conditions: 'Guard the drop operation against a full Hub.',
};
export function lessonGoal(task: Task, mode: Mode) {
  return mode === 'Code' ? technicalGoals[task] : goals[task];
}

export function suggestMode(mode: Mode, needsHelp: boolean, ready: boolean): Mode | null {
  if (needsHelp) return mode === 'Code' ? 'Guided' : mode === 'Guided' ? 'Blocks' : null;
  if (!ready) return null;
  return mode === 'Blocks' ? 'Guided' : mode === 'Guided' ? 'Code' : null;
}

// Only describe the visible pilot terminal to HUB. Never persist this across worlds.
export const visibleEditor = new WeakMap<GameWorld, { machine: string; task: Task; mode: Mode }>();

export function canStructure(source: string) {
  return source
    .split('\n')
    .every((line) =>
      /^(?: {4})*(?:#.*|go to (?:scrap pile|east scrap pile|hub)|pick up materials|drop all|wait 2 seconds|stop|say "Trip done!"|say trips|set trips to (?:0|1|trips \+ 1)|repeat \d+ times:|if hub is full:|else:)?$/.test(
        line,
      ),
    );
}
export function repeatRoute(source: string, count: number) {
  return (
    'repeat ' +
    count +
    ' times:\n' +
    source
      .split('\n')
      .map((l) => '    ' + l)
      .join('\n')
  );
}
export function guardDrop(indent: string, action: 'stop' | 'wait 2 seconds' = 'stop') {
  return ['if hub is full:', '    ' + action, 'else:', '    drop all'].map((s) => indent + s).join('\n');
}
export function swapSteps(source: string, a: number, b: number) {
  const rows = source.split('\n');
  if (
    !Number.isInteger(a) ||
    !Number.isInteger(b) ||
    !rows[a]?.trim() ||
    !rows[b]?.trim() ||
    [rows[a], rows[b]].some((l) => l.endsWith(':') || l.trimStart().startsWith('#')) ||
    rows[a].search(/\S/) !== rows[b].search(/\S/)
  )
    return source;
  [rows[a], rows[b]] = [rows[b], rows[a]];
  return rows.join('\n');
}
