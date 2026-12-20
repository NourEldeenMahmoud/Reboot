import type { serialization } from 'blockly/core';
import type { Task } from '../learningPath';

type Piece = serialization.blocks.State;
export const parts = {
  drive: ['drive to %1', 'motion'],
  collect: ['pick up materials', 'cargo'],
  drop: ['drop all', 'cargo'],
  repeat: ['repeat %1 times', 'control'],
  check: ['if Hub is full', 'control'],
  stop: ['stop', 'control'],
  wait: ['wait 2 seconds', 'control'],
  set: ['set trips to %1', 'memory'],
  count: ['change trips by 1', 'memory'],
  say: ['say %1', 'speech'],
} as const;
type Kind = keyof typeof parts;
const literals: Partial<Record<Kind, string>> = {
  collect: 'pick up materials',
  drop: 'drop all',
  stop: 'stop',
  wait: 'wait 2 seconds',
  count: 'set trips to trips + 1',
  check: 'if hub is full:',
};
export const places = ['scrap pile', 'hub', 'building site', 'scraps', 'east scrap pile'];
export function toolbox(task: Task) {
  const focus: Kind[] =
    task === 'order'
      ? []
      : task === 'variables'
        ? ['set', 'count', 'say', 'repeat']
        : task === 'conditions'
          ? ['check', 'stop', 'wait', 'repeat']
          : ['repeat'];
  return {
    kind: 'flyoutToolbox',
    contents: [...focus, 'drive', 'collect', 'drop'].map((k) => ({ kind: 'block', type: 'cart_' + k })),
  };
}
function piece(line: string): Piece {
  const literal = Object.entries(literals).find(([, v]) => v === line);
  if (literal) return { type: 'cart_' + literal[0] };
  const make = (key: Kind, value: string | number) => ({ type: 'cart_' + key, fields: { VALUE: value } });
  if (line.startsWith('go to ') && places.includes(line.slice(6))) return make('drive', line.slice(6));
  if (line.startsWith('say ')) return make('say', line.slice(4));
  if (line.startsWith('set trips to ')) return make('set', Number(line.slice(13)));
  if (line.startsWith('repeat ')) return make('repeat', Number(line.split(' ')[1]));
  throw Error('Unsupported instruction');
}

// The editor owns only the subset taught by Cart-1. Preserve comment lines with their step.
export function readStack(source: string): Piece {
  const rows = source.trimEnd().split('\n');
  let i = 0;
  function chain(depth: number): Piece | undefined {
    let first: Piece | undefined, last: Piece | undefined;
    let prefix = '';
    while (i < rows.length) {
      const row = rows[i],
        text = row.trim();
      if (!text) {
        i++;
        continue;
      }
      const indent = row.search(/\S/);
      if (indent < depth || text === 'else:') break;
      if (indent !== depth) throw Error('Unexpected indentation');
      i++;
      if (text.startsWith('#')) {
        prefix += row + '\n';
        continue;
      }
      const step = piece(text);
      if (prefix) {
        step.data = prefix;
        prefix = '';
      }
      if (last) last.next = { block: step };
      else first = step;
      last = step;
      if (text.endsWith(':')) {
        step.inputs = { BODY: { block: chain(depth + 4) } };
        if (step.type === 'cart_check' && rows[i] === ' '.repeat(depth) + 'else:') {
          i++;
          step.inputs.OTHER = { block: chain(depth + 4) };
        }
      }
    }
    return first;
  }
  const body = chain(0);
  if (i < rows.length) throw Error('Incomplete block');
  return {
    type: 'cart_run',
    x: 26,
    y: 20,
    deletable: false,
    movable: false,
    next: body ? { block: body } : undefined,
  };
}
export function writeStack(root: Piece) {
  const rows: string[] = [],
    ids: string[] = [];
  let missing = false;
  function push(text: string, b: Piece) {
    rows.push(text);
    ids.push(b.id ?? '');
  }
  function emit(b: Piece | undefined, pad: string) {
    while (b) {
      if (b.data)
        for (const comment of b.data.trimEnd().split('\n'))
          if (comment.trimStart().startsWith('#')) push(comment, b);
      const kind = b.type.slice(5) as Kind;
      const value = b.fields?.VALUE;
      const line =
        literals[kind] ??
        (kind === 'drive'
          ? 'go to ' + value
          : kind === 'repeat'
            ? 'repeat ' + value + ' times:'
            : kind === 'set'
              ? 'set trips to ' + value
              : 'say ' + value);
      push(pad + line, b);
      if (kind === 'repeat' || kind === 'check') {
        const body = b.inputs?.BODY?.block;
        if (!body) missing = true;
        emit(body, pad + '    ');
        if (kind === 'check') {
          push(pad + 'else:', b);
          const other = b.inputs?.OTHER?.block;
          if (!other) missing = true;
          emit(other, pad + '    ');
        }
      }
      b = b.next?.block;
    }
  }
  emit(root.next?.block, '');
  return { source: rows.join('\n'), ids, missing: missing || !rows.length };
}
