import { BLOCK_COLOURS as colours } from '../../style/uiTheme';
import * as B from 'blockly/core';
import * as en from 'blockly/msg/en';
import { useEffect, useRef, useState } from 'react';
import type { Task } from '../learningPath';
import type { GameWorld } from '../sim/world';
import type { Machine, Program } from '../sim/types';
import { useGame } from '../store';
import { parts, places, toolbox, readStack, writeStack } from './blockProgram';
import './blockWorkspace.css';

B.setLocale(
  Object.fromEntries(
    Object.entries(en).filter((item): item is [string, string] => typeof item[1] === 'string'),
  ),
);
const dropdown = (options: string[][]) => ({ type: 'field_dropdown', name: 'VALUE', options });
const definitions = Object.entries(parts).map(([key, [label, group]]) => {
  const args0 =
    key === 'drive'
      ? [dropdown(places.map((p) => [p === 'hub' ? 'Hub' : p, p]))]
      : key === 'say'
        ? [
            dropdown([
              ['trips', 'trips'],
              ['Trip done!', '"Trip done!"'],
            ]),
          ]
        : key === 'set' || key === 'repeat'
          ? [
              {
                type: 'field_number',
                name: 'VALUE',
                value: key === 'set' ? 0 : 3,
                min: 0,
                max: key === 'set' ? 1 : 999,
                precision: 1,
              },
            ]
          : [];
  const body =
    key === 'repeat' || key === 'check'
      ? { message1: '%1', args1: [{ type: 'input_statement', name: 'BODY' }] }
      : {};
  const otherwise =
    key === 'check'
      ? { message2: 'else', message3: '%1', args3: [{ type: 'input_statement', name: 'OTHER' }] }
      : {};
  return {
    type: 'cart_' + key,
    colour: colours[group],
    message0: label,
    args0,
    ...body,
    ...otherwise,
    previousStatement: null,
    nextStatement: null,
    inputsInline: true,
  };
});
if (!B.Blocks.cart_run)
  B.common.defineBlocksWithJsonArray([
    { type: 'cart_run', message0: 'When Run', colour: colours.run, nextStatement: null, hat: 'cap' },
    ...definitions,
  ]);
type Props = { world: GameWorld; program: Program; machine: Machine; task: Task; preview: boolean };
const introKey = 'cart_block_intro';
// Keep the wrap operation undoable as one drag, including the previous stack.
function wrap(ws: B.WorkspaceSvg | null, task: Task) {
  if (!ws) return;
  const run = ws.getTopBlocks(false).find((b) => b.type === 'cart_run');
  const loop = task !== 'conditions';
  const first = loop ? run?.getNextBlock() : run?.getDescendants(false).find((b) => b.type === 'cart_drop');
  const parent = first?.previousConnection?.targetConnection;
  if (!parent || !first) return;
  B.Events.setGroup(true);
  try {
    const wrapper = ws.newBlock(loop ? 'cart_repeat' : 'cart_check');
    wrapper.initSvg();
    wrapper.render();
    const after = loop ? null : first.getNextBlock();
    after?.previousConnection?.disconnect();
    first.previousConnection?.disconnect();
    parent.connect(wrapper.previousConnection!);
    wrapper.getInput(loop ? 'BODY' : 'OTHER')!.connection!.connect(first.previousConnection!);
    if (after) wrapper.nextConnection!.connect(after.previousConnection!);
  } finally {
    B.Events.setGroup(false);
  }
}
export default function BlockWorkspace({ world, program, machine, task, preview }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<B.WorkspaceSvg | null>(null);
  const lineIds = useRef<string[]>([]);
  const [status, setStatus] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [canWrap, setCanWrap] = useState(false);
  const [show, setShow] = useState(!world.flags.has(introKey));
  const active =
    machine.runtime?.error?.line ??
    (machine.runtime && !machine.runtime.finished ? machine.runtime.currentLine : 0);
  useEffect(() => {
    const node = host.current!;
    const ws = B.inject(node, {
      renderer: 'zelos',
      toolbox: toolbox(task),
      sounds: false,
      media: import.meta.env.DEV ? '/node_modules/blockly/media/' : '/blockly-media/',
      grid: { spacing: 22, length: 2, colour: colours.grid, snap: false },
      zoom: {
        controls: false,
        wheel: false,
        startScale: 0.76,
        minScale: 0.42,
        maxScale: 1.15,
        scaleSpeed: 1.14,
      },
      move: { scrollbars: true, drag: true, wheel: true },
      trashcan: true,
      comments: false,
      collapse: false,
      disable: false,
      maxBlocks: 80,
    });
    handle.current = ws;
    let root: B.Block | undefined;
    const saved = program.blockDraft;
    try {
      if (saved && saved.source === program.source) {
        B.serialization.workspaces.load(saved.state, ws);
        root = ws.getTopBlocks(false).find((b) => b.type === 'cart_run');
      }
      if (!root) {
        ws.clear();
        root = B.serialization.blocks.append(readStack(program.source), ws);
      }
      root.setDeletable(false);
      root.setMovable(false);
      ws.clearUndo();
    } catch {
      queueMicrotask(() => {
        if (handle.current === ws) setInvalid(true);
      });
    }
    const sync = (edit: boolean) => {
      if (!root || root.isDisposed() || ws.isDragging()) return;
      const stack = B.serialization.blocks.save(root);
      if (!stack) return;
      const out = writeStack(stack);
      lineIds.current = out.ids;
      setCanWrap(
        task === 'conditions'
          ? out.source.includes('drop all') && !out.source.includes('if hub')
          : task !== 'order' && task !== 'variables' && !!out.source && !out.source.includes('repeat '),
      );

      setStatus(
        out.missing
          ? 'Fill the empty slots before running.'
          : ws.getTopBlocks(false).length > 1
            ? 'Loose blocks stay here. Only the stack under When Run will run.'
            : '',
      );
      if (edit) {
        if (out.source !== program.source) {
          program.isTemplate = false;
          world.setProgramSource(program.id, out.source);
        }
        program.blockDraft = {
          source: program.source,
          incomplete: out.missing,
          state: B.serialization.workspaces.save(ws),
        };
        useGame.getState().bump();
      }
    };
    queueMicrotask(() => {
      if (handle.current === ws) sync(false);
    });
    const update = (e: B.Events.Abstract) => {
      if (e.recordUndo || e.type === B.Events.BLOCK_DRAG) sync(true);
    };
    ws.addChangeListener(update);
    const resize = new ResizeObserver(() => B.svgResize(ws));
    resize.observe(node);
    return () => {
      resize.disconnect();
      ws.removeChangeListener(update);
      handle.current = null;
      ws.dispose();
    };
  }, [program, world, task]);
  useEffect(() => {
    handle.current?.highlightBlock(lineIds.current[active - 1] ?? null);
  }, [active, program.source]);
  const dismiss = () => {
    world.flags.add(introKey);
    setShow(false);
  };
  return (
    <div className="cart-lab">
      <div className="cart-tools">
        <button onClick={() => setShow(true)}>How to build</button>
        {canWrap && (
          <button onClick={() => wrap(handle.current, task)}>
            {task === 'conditions' ? 'Wrap drop in If / Else' : 'Wrap route in Repeat'}
          </button>
        )}
        <button onClick={() => handle.current?.undo(false)}>Undo</button>
        <button onClick={() => handle.current?.undo(true)}>Redo</button>
        <button aria-label="Zoom out" onClick={() => handle.current?.zoomCenter(-1)}>
          -
        </button>
        <button aria-label="Zoom in" onClick={() => handle.current?.zoomCenter(1)}>
          +
        </button>
        <button onClick={() => handle.current?.zoomToFit()}>Fit</button>
      </div>
      <div className="cart-surface">
        <div className="cart-board" ref={host} aria-label="Cart block workspace" />
        {show && !invalid && (
          <div className="cart-intro" role="dialog" aria-label="Meet your blocks">
            <strong>HUB &nbsp; / &nbsp; Meet your blocks</strong>
            <p>
              {task === 'variables'
                ? 'Cards taught Cart-1 the route. Blocks let it count each trip.'
                : 'Build a program by snapping the pieces together.'}
            </p>
            <ol>
              <li>Drag a block from the left.</li>
              <li>
                Snap it under <b>When Run</b> or inside a loop. Look for the matching outline.
              </li>
              <li>Drag it back to the tray to remove it. Use Undo to bring it back.</li>
            </ol>
            <button onClick={dismiss}>Got it</button>
          </div>
        )}
        {invalid && (
          <div className="cart-intro">
            This script cannot be shown as blocks. Choose another program or use the text editor if available.
            Your script is unchanged.
          </div>
        )}
      </div>
      {(status || machine.runtime?.error) && (
        <div className="cart-notice">{status || machine.runtime?.error?.message}</div>
      )}
      {preview && (
        <details className="code-peek" open>
          <summary>Live code</summary>
          <pre>
            {program.source.split('\n').map((s, i) => (
              <span key={i} className={active === i + 1 ? 'is-on' : ''}>
                {s}
                {'\n'}
              </span>
            ))}
          </pre>
        </details>
      )}
    </div>
  );
}
