import { useState } from 'react';
import { useGame } from '../store';
import type { GameWorld } from '../sim/world';
import type { Machine, Program } from '../sim/types';
import { guardDrop, repeatRoute, swapSteps, type Task } from './pilot';
import './pilot.css';

const actions = ['go to scrap pile', 'pick up materials', 'go to hub', 'drop all'];
const counters = [
  'set trips to 0',
  'set trips to 1',
  'set trips to trips + 1',
  'say trips',
  'say "Trip done!"',
];
const labels: Record<string, string> = {
  'go to scrap pile': 'Drive to scrap pile',
  'go to hub': 'Drive to Hub',
  'pick up materials': 'Collect materials',
  'drop all': 'Unload cargo',
  'set trips to 0': 'Start trips at 0',
  'set trips to 1': 'Start trips at 1',
  'set trips to trips + 1': 'Add 1 to trips',
  'say trips': 'Read trips aloud',
  'say "Trip done!"': 'Say “Trip done!”',
  'wait 2 seconds': 'Wait 2 seconds',
  stop: 'Stop',
};
export function PilotEditor({
  world,
  program,
  machine,
  task,
  guided,
  preview = true,
}: {
  world: GameWorld;
  program: Program;
  machine: Machine;
  task: Task;
  guided: boolean;
  preview?: boolean;
}) {
  const [history, setHistory] = useState<string[]>([]);
  const source = program.source;
  const rows = source.split('\n');
  const rt = machine.runtime;
  const active = rt?.error?.line ?? (rt && !rt.finished ? rt.currentLine : 0);
  const commit = (next: string) => {
    if (next === source) return;
    setHistory((h) => [...h.slice(-29), source]);
    program.isTemplate = false;
    world.setProgramSource(program.id, next);
    useGame.getState().bump();
  };
  const replace = (i: number, line: string) => commit(rows.map((l, j) => (i === j ? line : l)).join('\n'));
  const hasLoop = rows.some((l) => l.trim().startsWith('repeat '));
  const guard = rows.some((l) => l.trim() === 'if hub is full:');
  const commands =
    task === 'variables'
      ? ['go to east scrap pile', ...actions, ...counters]
      : task === 'conditions'
        ? [...actions, 'stop', 'wait 2 seconds']
        : actions;
  return (
    <div className={'pilot-work ' + (guided ? 'guided' : 'blocks')}>
      <div className="pilot-tools">
        {task !== 'order' && !hasLoop && (
          <button onClick={() => commit(repeatRoute(source, 2))}>+ Repeat route</button>
        )}
        {task === 'variables' && (
          <>
            <button onClick={() => commit('set trips to 0\n' + source)}>+ Start counter</button>
            <button
              onClick={() => {
                const lines = [...rows];
                const i = lines.findIndex((l) => l.trim() === 'drop all');
                lines.splice(
                  i < 0 ? lines.length : i + 1,
                  0,
                  (hasLoop ? '    ' : '') + 'set trips to trips + 1',
                );
                commit(lines.join('\n'));
              }}
            >
              + Count trip
            </button>
          </>
        )}
        {task === 'conditions' && !guard && (
          <select
            aria-label="If Hub is full"
            value=""
            disabled={!rows.some((l) => l.trim() === 'drop all')}
            onChange={(e) => {
              const i = rows.findIndex((l) => l.trim() === 'drop all');
              replace(
                i,
                guardDrop(rows[i].match(/^ */)![0], e.target.value === 'stop' ? 'stop' : 'wait 2 seconds'),
              );
            }}
          >
            <option value="" disabled>
              If Hub is full, choose an action...
            </option>
            <option value="stop">Stop, else drop</option>
            <option value="wait">Wait 2 seconds, else drop</option>
          </select>
        )}
        <button
          disabled={!history.length}
          onClick={() => {
            world.setProgramSource(program.id, history[history.length - 1]);
            setHistory(history.slice(0, -1));
            useGame.getState().bump();
          }}
        >
          ↶ Undo
        </button>
      </div>
      {rows.map((raw, i) => {
        const line = raw.trim(),
          indent = raw.slice(0, raw.length - line.length);
        if (!line || line.startsWith('#')) return <small key={i}>{line}</small>;
        const header = line.endsWith(':');
        const repeat = line.match(/^repeat (\d+)/);
        const options = [...new Set([...commands, line])];
        const move = (j: number) => commit(swapSteps(source, i, j));
        const remove = () => commit(rows.filter((_, j) => j !== i).join('\n'));
        const kind = header ? 'flow' : line.startsWith('set') || line.startsWith('say') ? 'memory' : 'action';
        const prefix =
          guided && line.startsWith('set trips to ')
            ? 'set trips to '
            : guided && line.startsWith('go to ')
              ? 'go to '
              : guided && line.startsWith('say ')
                ? 'say '
                : '';
        return (
          <div
            key={i}
            className={'pilot-row ' + kind + (active === i + 1 ? ' current' : '')}
            style={{ marginLeft: indent.length * 4 }}
            draggable={!guided && !header}
            onDragStart={(e) => e.dataTransfer.setData('application/x-reboot-step', String(i))}
            onDragOver={(e) => {
              if (!guided && !header) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const from = e.dataTransfer.getData('application/x-reboot-step');
              if (!guided && from !== '') move(Number(from));
            }}
          >
            <span>{guided ? i + 1 : header ? '↳' : '⠿'}</span>
            {repeat ? (
              <>
                repeat{' '}
                <select
                  aria-label="Trip count"
                  value={repeat[1]}
                  onChange={(e) => replace(i, indent + 'repeat ' + e.target.value + ' times:')}
                >
                  {[...new Set(['1', '2', '3', '4', '5', '6', '8', repeat[1]])].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>{' '}
                times:
              </>
            ) : header ? (
              line
            ) : (
              <>
                {prefix}
                <select
                  aria-label={'Step ' + (i + 1)}
                  value={line}
                  onChange={(e) => replace(i, indent + e.target.value)}
                >
                  {options
                    .filter((v) => v.startsWith(prefix))
                    .map((v) => (
                      <option key={v} value={v}>
                        {guided ? v.slice(prefix.length) : (labels[v] ?? v)}
                      </option>
                    ))}
                </select>
                {[-1, 1].map((d) => (
                  <button
                    key={d}
                    aria-label={'Move step ' + (i + 1) + (d < 0 ? ' up' : ' down')}
                    disabled={swapSteps(source, i, i + d) === source}
                    onClick={() => move(i + d)}
                  >
                    {d < 0 ? '↑' : '↓'}
                  </button>
                ))}
                <button aria-label={'Remove step ' + (i + 1)} onClick={remove}>
                  &times;
                </button>
              </>
            )}
          </div>
        );
      })}
      <select
        aria-label="Add step"
        value=""
        onChange={(e) => commit(source + (source ? '\n' : '') + (hasLoop ? '    ' : '') + e.target.value)}
      >
        <option value="" disabled>
          + Add step
        </option>
        {commands.map((c) => (
          <option key={c} value={c}>
            {guided ? c : labels[c]}
          </option>
        ))}
      </select>
      {rt?.error && <p role="alert">{rt.error.message}</p>}
      {preview && (
        <details open className="code-peek">
          <summary>Live code</summary>
          <pre>
            {rows.map((line, i) => (
              <span key={i} className={active === i + 1 ? 'is-on' : ''}>
                {line}
                {'\n'}
              </span>
            ))}
          </pre>
        </details>
      )}
    </div>
  );
}
