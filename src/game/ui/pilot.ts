import type { GameWorld } from '../sim/world';

import type { Mode, Task } from '../learningPath';
export type { Mode, Task } from '../learningPath';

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
  Blocks: 'Drag from the left tray. Snap blocks together under When Run.',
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
  if (mode === 'Blocks') {
    if (task === 'variables')
      return 'Set trips above Repeat. Change trips after drop all, then choose trips in the say block.';
    if (task === 'conditions') return 'Put stop inside if Hub is full and drop all inside else.';
    if (task === 'loop')
      return 'Wrap the route in Repeat. Each trip brings 4 materials. How many trips bring 16?';
  }
  return mode === 'Code' ? technicalGoals[task] : goals[task];
}

// Only describe the visible pilot terminal to HUB. Never persist this across worlds.
export const visibleEditor = new WeakMap<GameWorld, { machine: string; task: Task; mode: Mode }>();

export function canStructure(source: string) {
  return source
    .split('\n')
    .every((line) =>
      /^(?: {4})*(?:#.*|go to (?:scrap pile|east scrap pile|scraps|hub)|pick up materials|drop all|wait 2 seconds|stop|say "Trip done!"|say trips|set trips to (?:0|1|trips \+ 1)|repeat \d+ times:|if hub is full:|else:)?$/.test(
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
