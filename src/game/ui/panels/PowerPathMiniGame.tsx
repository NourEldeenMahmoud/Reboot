import { useEffect, useState } from 'react';
import { play } from '../../audio/sfx';
import { useI18n } from '../../i18n';
import { Icon } from '../Icons';

export type Port = 'N' | 'E' | 'S' | 'W';
export type TileKind = 'empty' | 'source' | 'exit' | 'straight' | 'corner' | 'blocked' | 'op-add1' | 'op-sub1' | 'socket';
export type ChipOp = 'add1' | 'sub1' | 'mul2';

export interface PowerTile {
  kind: TileKind;
  rot: 0 | 1 | 2 | 3;
  fixed?: boolean;
  chip?: ChipOp | null;
}

export interface PowerLevelSpec {
  id: number;
  titleKey: string;
  fallbackTitle: string;
  rows: number;
  cols: number;
  sourceRow: number;
  sourceCol: number;
  sourcePort: Port;
  exitRow: number;
  exitCol: number;
  exitPort: Port;
  target: number;
  hintKey: string;
  fallbackHint: string;
  tiles: PowerTile[];
  trayTiles?: Array<{ kind: 'straight' | 'corner'; rot: 0 | 1 | 2 | 3 }>;
  availableChips?: ChipOp[];
}

const PORT_ORDER: Port[] = ['N', 'E', 'S', 'W'];
const OPPOSITE: Record<Port, Port> = { N: 'S', S: 'N', E: 'W', W: 'E' };
const DELTA: Record<Port, [number, number]> = {
  N: [-1, 0],
  E: [0, 1],
  S: [1, 0],
  W: [0, -1],
};

/** Base ports at rot = 0. */
function basePorts(kind: TileKind): Port[] {
  switch (kind) {
    case 'source':
      return ['E'];
    case 'exit':
      return ['W'];
    case 'straight':
    case 'op-add1':
    case 'op-sub1':
    case 'socket':
      return ['W', 'E'];
    case 'corner':
      return ['N', 'E'];
    case 'empty':
    case 'blocked':
      return [];
  }
}

export function getTilePorts(tile: PowerTile): Port[] {
  const base = basePorts(tile.kind);
  return base.map((p) => PORT_ORDER[(PORT_ORDER.indexOf(p) + tile.rot) % 4]);
}

export function applyOp(val: number, tile: PowerTile): number {
  if (tile.kind === 'op-add1' || tile.chip === 'add1') return val + 1;
  if (tile.kind === 'op-sub1' || tile.chip === 'sub1') return val - 1;
  if (tile.chip === 'mul2') return val * 2;
  return val;
}

export function opPolarity(tile: PowerTile): 'pos' | 'neg' | null {
  if (tile.kind === 'op-add1' || tile.chip === 'add1' || tile.chip === 'mul2') return 'pos';
  if (tile.kind === 'op-sub1' || tile.chip === 'sub1') return 'neg';
  return null;
}

export function chipPolarity(op: ChipOp): 'pos' | 'neg' {
  return op === 'sub1' ? 'neg' : 'pos';
}

export interface PowerSimResult {
  visited: Set<string>;
  reachedExit: boolean;
  finalValue: number | null;
  solved: boolean;
}

export function simulatePowerPath(level: PowerLevelSpec, tiles: PowerTile[]): PowerSimResult {
  const { rows, cols, sourceRow, sourceCol, sourcePort, exitRow, exitCol, exitPort, target } = level;
  const visited = new Set<string>();
  const startTile = tiles[sourceRow * cols + sourceCol];
  if (!startTile || !getTilePorts(startTile).includes(sourcePort)) {
    return { visited, reachedExit: false, finalValue: null, solved: false };
  }

  let r = sourceRow;
  let c = sourceCol;
  let entryPort: Port = sourcePort;
  let value = 1;

  while (true) {
    const key = `${r},${c}`;
    if (visited.has(key)) break;
    visited.add(key);

    const tile = tiles[r * cols + c];
    if (!tile) break;
    const ports = getTilePorts(tile);

    if (tile.kind === 'source') {
      if (!ports.includes(sourcePort)) break;
      value = applyOp(value, tile);
      const [dr, dc] = DELTA[sourcePort];
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) break;
      const neighbor = tiles[nr * cols + nc];
      const neededEntry = OPPOSITE[sourcePort];
      if (!neighbor || !getTilePorts(neighbor).includes(neededEntry)) break;
      r = nr;
      c = nc;
      entryPort = neededEntry;
      continue;
    }

    if (!ports.includes(entryPort)) break;

    value = applyOp(value, tile);

    // Check if this tile exits directly into the generator.
    if (
      (tile.kind === 'exit' && r === exitRow && c === exitCol) ||
      (r === exitRow && c === exitCol && ports.includes(exitPort) && exitPort !== entryPort)
    ) {
      return {
        visited,
        reachedExit: true,
        finalValue: value,
        solved: value === target,
      };
    }

    const nextPort = ports.find((p) => p !== entryPort);
    if (!nextPort) break;
    const [dr, dc] = DELTA[nextPort];
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) break;

    const neighbor = tiles[nr * cols + nc];
    const neededEntry = OPPOSITE[nextPort];
    if (!neighbor || !getTilePorts(neighbor).includes(neededEntry)) break;

    r = nr;
    c = nc;
    entryPort = neededEntry;
  }

  return { visited, reachedExit: false, finalValue: null, solved: false };
}

export const POWER_LEVELS: PowerLevelSpec[] = [
  {
    id: 1,
    titleKey: 'mg.pow.lvl1',
    fallbackTitle: 'Level 1 of 3 · Establish the Connection',
    rows: 3,
    cols: 3,
    sourceRow: 0,
    sourceCol: 0,
    sourcePort: 'E',
    exitRow: 2,
    exitCol: 2,
    exitPort: 'W',
    target: 1,
    hintKey: 'mg.pow.hint1',
    fallbackHint: 'Place Straight and Corner tiles from the tray into the empty grid, then click placed tiles to rotate 90° from IN 1 to GEN.',
    trayTiles: [
      { kind: 'corner', rot: 2 },
      { kind: 'straight', rot: 1 },
      { kind: 'corner', rot: 0 },
      { kind: 'corner', rot: 1 },
      { kind: 'straight', rot: 1 },
    ],
    tiles: [
      { kind: 'source', rot: 0, fixed: true },
      { kind: 'empty', rot: 0 },
      { kind: 'empty', rot: 0 },
      { kind: 'blocked', rot: 0, fixed: true },
      { kind: 'empty', rot: 0 },
      { kind: 'empty', rot: 0 },
      { kind: 'blocked', rot: 0, fixed: true },
      { kind: 'empty', rot: 0 },
      { kind: 'exit', rot: 0, fixed: true },
    ],
  },
  {
    id: 2,
    titleKey: 'mg.pow.lvl2',
    fallbackTitle: 'Level 2 of 3 · Choose the Correct Route',
    rows: 3,
    cols: 3,
    sourceRow: 1,
    sourceCol: 0,
    sourcePort: 'W',
    exitRow: 1,
    exitCol: 2,
    exitPort: 'E',
    target: 2,
    hintKey: 'mg.pow.hint2',
    fallbackHint: 'Place Corner tiles to route downward through the fixed +1 tile at the bottom so the signal arrives with 2!',
    trayTiles: [
      { kind: 'corner', rot: 2 },
      { kind: 'corner', rot: 0 },
      { kind: 'corner', rot: 3 },
      { kind: 'corner', rot: 1 },
      { kind: 'straight', rot: 0 },
    ],
    tiles: [
      { kind: 'corner', rot: 1, fixed: true },   // (0,0) E-S
      { kind: 'straight', rot: 0, fixed: true }, // (0,1) W-E
      { kind: 'corner', rot: 2, fixed: true },   // (0,2) S-W
      { kind: 'empty', rot: 0 },                 // (1,0)
      { kind: 'blocked', rot: 0, fixed: true },  // (1,1) blocked middle
      { kind: 'empty', rot: 0 },                 // (1,2)
      { kind: 'empty', rot: 0 },                 // (2,0)
      { kind: 'op-add1', rot: 0, fixed: true },  // (2,1) fixed +1 (W-E)
      { kind: 'empty', rot: 0 },                 // (2,2)
    ],
  },
  {
    id: 3,
    titleKey: 'mg.pow.lvl3',
    fallbackTitle: 'Level 3 of 3 · Order Matters',
    rows: 2,
    cols: 3,
    sourceRow: 0,
    sourceCol: 0,
    sourcePort: 'W',
    exitRow: 1,
    exitCol: 0,
    exitPort: 'W',
    target: 4,
    hintKey: 'mg.pow.hint3',
    fallbackHint: 'Electricity flows from Socket 1 (top) to Socket 2 (bottom). Try +1 first (1 + 1 = 2), then ×2 (2 × 2 = 4)!',
    availableChips: ['add1', 'mul2'],
    tiles: [
      { kind: 'straight', rot: 0, fixed: true },          // (0,0) W-E
      { kind: 'socket', rot: 0, fixed: true, chip: null },// (0,1) Socket 1
      { kind: 'corner', rot: 2, fixed: true },            // (0,2) S-W
      { kind: 'straight', rot: 0, fixed: true },          // (1,0) W-E -> exit W
      { kind: 'socket', rot: 0, fixed: true, chip: null },// (1,1) Socket 2
      { kind: 'corner', rot: 3, fixed: true },            // (1,2) W-N
    ],
  },
];

function chipLabel(op: ChipOp): string {
  if (op === 'add1') return '+1';
  if (op === 'sub1') return '-1';
  return '×2';
}

function portsToTileKind(a: Port, b: Port): { kind: 'straight' | 'corner'; rot: 0 | 1 | 2 | 3 } {
  const set = new Set([a, b]);
  if (set.has('W') && set.has('E')) return { kind: 'straight', rot: 0 };
  if (set.has('N') && set.has('S')) return { kind: 'straight', rot: 1 };
  if (set.has('N') && set.has('E')) return { kind: 'corner', rot: 0 };
  if (set.has('E') && set.has('S')) return { kind: 'corner', rot: 1 };
  if (set.has('S') && set.has('W')) return { kind: 'corner', rot: 2 };
  return { kind: 'corner', rot: 3 };
}

/** Procedurally generates a guaranteed-solvable Power Path puzzle for level 1, 2, or 3. */
export function generatePowerLevel(levelNum: 1 | 2 | 3, rng: () => number = Math.random): PowerLevelSpec {
  const rows = 3;
  const cols = levelNum === 1 ? 3 : 4;
  const sourceRow = Math.floor(rng() * rows);
  const exitRow = Math.floor(rng() * rows);

  // Carve a monotonic-col path from (sourceRow, 0) -> (sourceRow, 1) -> ... -> (exitRow, cols-1)
  const path: Array<[number, number]> = [[sourceRow, 0]];
  let r = sourceRow;
  for (let c = 1; c < cols - 1; c++) {
    path.push([r, c]);
    const targetR = c === cols - 2 ? exitRow : Math.floor(rng() * rows);
    while (r !== targetR) {
      r += targetR > r ? 1 : -1;
      path.push([r, c]);
    }
  }
  path.push([exitRow, cols - 1]);

  const pathSet = new Set(path.map(([pr, pc]) => `${pr},${pc}`));
  const tiles: PowerTile[] = Array.from({ length: rows * cols }, (_, idx) => {
    const cr = Math.floor(idx / cols);
    const cc = idx % cols;
    if (!pathSet.has(`${cr},${cc}`) && rng() < 0.45) {
      return { kind: 'blocked', rot: 0, fixed: true };
    }
    return { kind: 'empty', rot: 0 };
  });

  // One-way source & exit
  tiles[sourceRow * cols] = { kind: 'source', rot: 0, fixed: true };
  tiles[exitRow * cols + (cols - 1)] = { kind: 'exit', rot: 0, fixed: true };

  const trayTiles: Array<{ kind: 'straight' | 'corner'; rot: 0 | 1 | 2 | 3 }> = [];
  const straightIndices: number[] = [];

  for (let i = 1; i < path.length - 1; i++) {
    const [pr, pc] = path[i];
    const [prevR, prevC] = path[i - 1];
    const [nextR, nextC] = path[i + 1];
    const inPort: Port = prevR < pr ? 'N' : prevR > pr ? 'S' : prevC < pc ? 'W' : 'E';
    const outPort: Port = nextR < pr ? 'N' : nextR > pr ? 'S' : nextC < pc ? 'W' : 'E';
    const spec = portsToTileKind(inPort, outPort);
    const idx = pr * cols + pc;
    if (spec.kind === 'straight') straightIndices.push(idx);
    if (levelNum === 3) {
      tiles[idx] = { kind: spec.kind, rot: spec.rot, fixed: true };
    } else {
      trayTiles.push({ kind: spec.kind, rot: ((spec.rot + Math.floor(rng() * 4)) % 4) as 0 | 1 | 2 | 3 });
    }
  }

  // Shuffle tray
  for (let i = trayTiles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [trayTiles[i], trayTiles[j]] = [trayTiles[j], trayTiles[i]];
  }

  if (levelNum === 2) {
    const useNeg = rng() < 0.45;
    if (straightIndices.length > 0) {
      const pickIdx = straightIndices[0];
      tiles[pickIdx] = { kind: useNeg ? 'op-sub1' : 'op-add1', rot: ((1 + Math.floor(rng() * 3)) % 4) as 0 | 1 | 2 | 3 };
      // Remove one straight from tray since this slot is fixed
      const sIdx = trayTiles.findIndex((t) => t.kind === 'straight');
      if (sIdx >= 0) trayTiles.splice(sIdx, 1);
      return {
        ...POWER_LEVELS[1],
        rows,
        cols,
        sourceRow,
        sourceCol: 0,
        sourcePort: 'E',
        exitRow,
        exitCol: cols - 1,
        exitPort: 'W',
        target: useNeg ? 0 : 2,
        tiles,
        trayTiles,
      };
    }
  }

  if (levelNum === 3 && straightIndices.length >= 2) {
    tiles[straightIndices[0]] = { kind: 'socket', rot: 0, fixed: true, chip: null };
    tiles[straightIndices[1]] = { kind: 'socket', rot: 0, fixed: true, chip: null };
    const useSub = rng() < 0.5;
    return {
      ...POWER_LEVELS[2],
      rows,
      cols,
      sourceRow,
      sourceCol: 0,
      sourcePort: 'E',
      exitRow,
      exitCol: cols - 1,
      exitPort: 'W',
      target: useSub ? 1 : 4,
      availableChips: useSub ? ['mul2', 'sub1'] : ['add1', 'mul2'],
      tiles,
    };
  }

  return {
    ...POWER_LEVELS[0],
    id: levelNum,
    rows,
    cols,
    sourceRow,
    sourceCol: 0,
    sourcePort: 'E',
    exitRow,
    exitCol: cols - 1,
    exitPort: 'W',
    target: 1,
    tiles,
    trayTiles,
  };
}

// TODO(polish): Spider-Man (2018) Circuit/Wires polish — add animated current pulse traveling
// along connected wires, clearer 1-way IN/GEN terminal artwork, and snappier drag-and-drop feedback.
export function PowerPathMiniGame({ onFinish, onClose }: { onFinish: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const [levelIdx, setLevelIdx] = useState(0);
  const [level, setLevel] = useState<PowerLevelSpec>(() => generatePowerLevel(1));
  const [tiles, setTiles] = useState<PowerTile[]>(() => level.tiles.map((x) => ({ ...x })));
  const [tray, setTray] = useState<Array<{ kind: 'straight' | 'corner'; rot: 0 | 1 | 2 | 3 }>>(
    () => level.trayTiles?.map((x) => ({ ...x })) ?? [],
  );
  const [selectedTrayIdx, setSelectedTrayIdx] = useState<number | null>(() => (level.trayTiles?.length ? 0 : null));
  const [selectedChip, setSelectedChip] = useState<ChipOp | null>('add1');
  const [chipRots, setChipRots] = useState<Record<ChipOp, 0 | 1 | 2 | 3>>({ add1: 0, sub1: 0, mul2: 0 });
  const [dragItem, setDragItem] = useState<
    | { kind: 'tray-tile'; index: number }
    | { kind: 'board-tile'; index: number }
    | { kind: 'chip'; op: ChipOp }
    | null
  >(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setShowHint(true), 30_000);
    return () => window.clearTimeout(id);
  }, [levelIdx]);

  const sim = simulatePowerPath(level, tiles);

  const loadLevel = (idx: number) => {
    const next = generatePowerLevel(((idx % 3) + 1) as 1 | 2 | 3);
    setLevelIdx(idx);
    setLevel(next);
    setTiles(next.tiles.map((x) => ({ ...x })));
    setTray(next.trayTiles?.map((x) => ({ ...x })) ?? []);
    setSelectedTrayIdx(next.trayTiles?.length ? 0 : null);
    setSelectedChip(next.availableChips?.[0] ?? null);
    setChipRots({ add1: 0, sub1: 0, mul2: 0 });
    setShowHint(false);
  };

  const clickTile = (idx: number) => {
    if (sim.solved) return;
    const tile = tiles[idx];
    if (tile.kind === 'socket') {
      const next = tiles.map((x) => ({ ...x }));
      if (tile.chip) {
        next[idx].rot = ((next[idx].rot + 1) % 4) as 0 | 1 | 2 | 3;
        setTiles(next);
        const res = simulatePowerPath(level, next);
        if (res.solved) play('complete');
        else if (res.reachedExit) play('error');
        else play('click');
        return;
      }
      if (!selectedChip) return;
      for (let i = 0; i < next.length; i++) {
        if (next[i].chip === selectedChip) next[i].chip = null;
      }
      next[idx].chip = selectedChip;
      next[idx].rot = chipRots[selectedChip];
      const other = level.availableChips?.find((c) => c !== selectedChip && !next.some((t) => t.chip === c)) ?? null;
      setSelectedChip(other);
      setTiles(next);
      const res = simulatePowerPath(level, next);
      if (res.solved) play('complete');
      else if (res.reachedExit) play('error');
      else play('select');
      return;
    }

    if (tile.fixed || tile.kind === 'blocked') {
      play('error');
      return;
    }

    if (tile.kind === 'empty') {
      if (selectedTrayIdx === null || !tray[selectedTrayIdx]) return;
      const chosen = tray[selectedTrayIdx];
      const nextTiles = tiles.map((x, i) => (i === idx ? { kind: chosen.kind, rot: chosen.rot } : x));
      const nextTray = tray.filter((_, i) => i !== selectedTrayIdx);
      setTiles(nextTiles);
      setTray(nextTray);
      setSelectedTrayIdx(nextTray.length > 0 ? 0 : null);
      const res = simulatePowerPath(level, nextTiles);
      if (res.solved) play('complete');
      else if (res.reachedExit) play('error');
      else play('select');
      return;
    }

    const next = tiles.map((x, i) => (i === idx ? { ...x, rot: ((x.rot + 1) % 4) as 0 | 1 | 2 | 3 } : x));
    setTiles(next);
    const res = simulatePowerPath(level, next);
    if (res.solved) play('complete');
    else if (res.reachedExit) play('error');
    else play('click');
  };

  const returnTileToTray = (idx: number) => {
    if (sim.solved) return;
    const tile = tiles[idx];
    if (tile.kind === 'socket' && tile.chip) {
      const removed = tile.chip;
      const next = tiles.map((x, i) => (i === idx ? { ...x, chip: null } : x));
      setTiles(next);
      setSelectedChip(removed);
      play('click');
      return;
    }
    if (tile.fixed || (tile.kind !== 'straight' && tile.kind !== 'corner')) return;
    const nextTiles = tiles.map((x, i) => (i === idx ? { kind: 'empty' as const, rot: 0 as const } : x));
    const nextTray = [...tray, { kind: tile.kind, rot: tile.rot }];
    setTiles(nextTiles);
    setTray(nextTray);
    if (selectedTrayIdx === null) setSelectedTrayIdx(nextTray.length - 1);
    play('click');
  };

  const resetLevel = () => {
    setTiles(level.tiles.map((x) => ({ ...x })));
    setTray(level.trayTiles?.map((x) => ({ ...x })) ?? []);
    setSelectedTrayIdx(level.trayTiles?.length ? 0 : null);
    setSelectedChip(level.availableChips?.[0] ?? null);
    play('click');
  };

  const usedChips = new Set(tiles.map((x) => x.chip).filter((c): c is ChipOp => Boolean(c)));

  return (
    <>
      <header className="mg-head">
        <div className="mg-head-title-wrap">
          <img
            src="/assets/minigames/circuit/module_chip.png"
            alt=""
            className="mg-head-icon"
            aria-hidden
          />
          <div>
            <small className="mg-kicker">{t('mg.pow.kicker', undefined, 'Generator · Power Path')}</small>
            <h3>{t('mg.pow.title', undefined, 'Power Path')}</h3>
          </div>
        </div>
        <button className="kit-sq kit-rust" onClick={onClose} aria-label={t('common.close', undefined, 'Close')}>
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="mg-body">
        <div className="mg-stage-bar">
          <span className="mg-stage-pill">{t(level.titleKey, undefined, level.fallbackTitle)}</span>
          <span className={`mg-target-pill ${sim.solved ? 'is-ok' : sim.reachedExit ? 'is-bad' : ''}`}>
            {t('mg.pow.readout', { cur: sim.finalValue ?? '—', target: level.target }, 'Signal: {cur} / Target: {target}')}
          </span>
        </div>

        <p className="mg-intro">
          {level.availableChips
            ? t('mg.pow.instrChips', undefined, 'Place +1 and ×2 into the empty sockets in the right order so the Generator receives 4.')
            : t('mg.pow.instrRotate', undefined, 'Select a tile from the tray and click an empty slot to place it. Click placed tiles to rotate 90° (right-click to remove).')}
        </p>

        {level.trayTiles && (
          <div
            className="pow-chip-tray"
            role="group"
            aria-label={t('mg.pow.tilesAria', undefined, 'Available route tiles')}
            onDragOver={(e) => {
              if (!sim.solved && dragItem?.kind === 'board-tile') e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (!sim.solved && dragItem?.kind === 'board-tile') {
                returnTileToTray(dragItem.index);
                setDragItem(null);
              }
            }}
          >
            {tray.map((item, tIdx) => {
              const ports = getTilePorts({ kind: item.kind, rot: item.rot });
              const isSel = selectedTrayIdx === tIdx;
              return (
                <button
                  key={tIdx}
                  type="button"
                  draggable={!sim.solved}
                  onDragStart={() => setDragItem({ kind: 'tray-tile', index: tIdx })}
                  onDragEnd={() => setDragItem(null)}
                  className={`pow-tray-tile ${isSel ? 'is-selected' : ''}`}
                  onClick={() => {
                    setSelectedTrayIdx(isSel ? null : tIdx);
                    play('click');
                  }}
                  aria-pressed={isSel}
                  aria-label={`Tray ${item.kind} ${tIdx + 1}`}
                >
                  {ports.map((p) => (
                    <span key={p} className={`pow-port port-${p}`} aria-hidden />
                  ))}
                  <span className="pow-hub" aria-hidden />
                </button>
              );
            })}
          </div>
        )}

        {level.availableChips && (
          <div className="pow-chip-tray" role="group" aria-label={t('mg.pow.chipsAria', undefined, 'Arithmetic chips')}>
            {level.availableChips.map((op) => {
              const placed = usedChips.has(op);
              const isSel = selectedChip === op && !placed;
              const pol = chipPolarity(op);
              const rot = chipRots[op];
              const ports = getTilePorts({ kind: 'straight', rot });
              return (
                <button
                  key={op}
                  type="button"
                  disabled={placed}
                  draggable={!placed && !sim.solved}
                  onDragStart={() => setDragItem({ kind: 'chip', op })}
                  onDragEnd={() => setDragItem(null)}
                  className={`pow-tray-tile is-chip is-${pol} ${isSel ? 'is-selected' : ''} ${placed ? 'is-placed' : ''}`}
                  onClick={() => {
                    if (isSel) {
                      setChipRots((prev) => ({ ...prev, [op]: ((prev[op] + 1) % 4) as 0 | 1 | 2 | 3 }));
                    } else {
                      setSelectedChip(op);
                    }
                    play('click');
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (!placed) {
                      setChipRots((prev) => ({ ...prev, [op]: ((prev[op] + 1) % 4) as 0 | 1 | 2 | 3 }));
                      play('click');
                    }
                  }}
                  aria-pressed={isSel}
                  aria-label={chipLabel(op)}
                >
                  {ports.map((p) => (
                    <span key={p} className={`pow-port port-${p}`} aria-hidden />
                  ))}
                  <span className={`pow-chip-badge is-${pol}`}>{chipLabel(op)}</span>
                </button>
              );
            })}
          </div>
        )}

        <div
          className={`pow-grid ${sim.reachedExit && !sim.solved ? 'is-spark' : ''}`}
          style={{ gridTemplateColumns: `repeat(${level.cols}, 1fr)` }}
        >
          {tiles.map((tile, idx) => {
            const r = Math.floor(idx / level.cols);
            const c = idx % level.cols;
            const ports = getTilePorts(tile);
            const lit = sim.visited.has(`${r},${c}`);
            const isSource = r === level.sourceRow && c === level.sourceCol;
            const isExit = r === level.exitRow && c === level.exitCol;
            return (
              <button
                key={idx}
                type="button"
                draggable={!sim.solved && !tile.fixed && tile.kind !== 'blocked' && tile.kind !== 'empty'}
                onDragStart={() => setDragItem({ kind: 'board-tile', index: idx })}
                onDragEnd={() => setDragItem(null)}
                onDragOver={(e) => {
                  if (sim.solved || !dragItem) return;
                  if (dragItem.kind === 'chip' && tile.kind === 'socket') e.preventDefault();
                  else if (
                    (dragItem.kind === 'tray-tile' || dragItem.kind === 'board-tile') &&
                    !tile.fixed &&
                    tile.kind !== 'blocked' &&
                    tile.kind !== 'socket'
                  ) {
                    e.preventDefault();
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (sim.solved || !dragItem) return;
                  if (dragItem.kind === 'chip' && tile.kind === 'socket') {
                    const next = tiles.map((x) => ({ ...x }));
                    for (let i = 0; i < next.length; i++) {
                      if (next[i].chip === dragItem.op) next[i].chip = null;
                    }
                    next[idx].chip = dragItem.op;
                    next[idx].rot = chipRots[dragItem.op];
                    setTiles(next);
                    const res = simulatePowerPath(level, next);
                    if (res.solved) play('complete');
                    else if (res.reachedExit) play('error');
                    else play('select');
                  } else if (dragItem.kind === 'tray-tile' && tile.kind === 'empty') {
                    const chosen = tray[dragItem.index];
                    if (chosen) {
                      const nextTiles = tiles.map((x, i) => (i === idx ? { kind: chosen.kind, rot: chosen.rot } : x));
                      const nextTray = tray.filter((_, i) => i !== dragItem.index);
                      setTiles(nextTiles);
                      setTray(nextTray);
                      setSelectedTrayIdx(nextTray.length > 0 ? 0 : null);
                      const res = simulatePowerPath(level, nextTiles);
                      if (res.solved) play('complete');
                      else if (res.reachedExit) play('error');
                      else play('select');
                    }
                  } else if (dragItem.kind === 'board-tile' && dragItem.index !== idx && !tile.fixed && tile.kind !== 'blocked') {
                    const srcTile = tiles[dragItem.index];
                    const nextTiles = tiles.map((x, i) => {
                      if (i === idx) return srcTile;
                      if (i === dragItem.index) return tile;
                      return x;
                    });
                    setTiles(nextTiles);
                    const res = simulatePowerPath(level, nextTiles);
                    if (res.solved) play('complete');
                    else if (res.reachedExit) play('error');
                    else play('select');
                  }
                  setDragItem(null);
                }}
                className={`pow-tile kind-${tile.kind} ${opPolarity(tile) ? `is-${opPolarity(tile)}` : ''} ${lit ? 'is-lit' : ''} ${tile.fixed ? 'is-fixed' : ''}`}
                onClick={() => clickTile(idx)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  returnTileToTray(idx);
                }}
                aria-label={`Tile ${r + 1},${c + 1} ${tile.kind}`}
              >
                {ports.map((p) => (
                  <span key={p} className={`pow-port port-${p}`} aria-hidden />
                ))}
                {tile.kind !== 'blocked' && tile.kind !== 'empty' && <span className="pow-hub" aria-hidden />}
                {tile.kind === 'op-add1' && <span className="pow-badge is-pos">+1</span>}
                {tile.kind === 'op-sub1' && <span className="pow-badge is-neg">-1</span>}
                {tile.kind === 'socket' && (
                  <span className={`pow-badge ${tile.chip ? `is-filled is-${chipPolarity(tile.chip)}` : 'is-empty'}`}>
                    {tile.chip ? chipLabel(tile.chip) : '?'}
                  </span>
                )}
                {tile.kind === 'blocked' && <span className="pow-blocked">✕</span>}
                {isSource && <small className="pow-io pow-in">IN 1</small>}
                {isExit && <small className="pow-io pow-out">GEN</small>}
              </button>
            );
          })}
        </div>

        <div
          className={`mg-feedback ${sim.solved ? 'is-good' : sim.reachedExit ? 'is-warn' : 'is-info'}`}
          role="status"
        >
          {sim.solved
            ? levelIdx === POWER_LEVELS.length - 1
              ? t(
                  'mg.pow.hubExplain',
                  undefined,
                  'HUB: "Changing the order of operations changed the result! Generator online — camp lights are coming back!"',
                )
              : t('mg.pow.levelDone', { target: level.target }, 'Signal reached the Generator with {target}!')
            : sim.reachedExit
              ? t(
                  'mg.pow.wrongVal',
                  { cur: sim.finalValue ?? 0, target: level.target },
                  'Sparks! Signal arrived with {cur}, but the Generator needs {target}.',
                )
              : t('mg.pow.noPath', undefined, 'Route the glowing path from IN (1) to GEN.')}
        </div>

        {showHint && !sim.solved && (
          <p className="mg-hint">
            <b>{t('mg.hintPrefix', undefined, 'Hint:')}</b> {t(level.hintKey, undefined, level.fallbackHint)}
          </p>
        )}

        <div className="mg-actions">
          <button type="button" className="kit kit-cream" onClick={resetLevel}>
            {t('common.reset', undefined, 'Reset')}
          </button>
          <button
            type="button"
            className="kit kit-cream"
            onClick={() => {
              setShowHint((h) => !h);
              play('click');
            }}
          >
            {showHint ? t('mg.hideHint', undefined, 'Hide hint') : t('mg.needHint', undefined, 'Need a hint?')}
          </button>
          {sim.solved && levelIdx < POWER_LEVELS.length - 1 && (
            <button type="button" className="kit kit-amber kit-lg" onClick={() => loadLevel(levelIdx + 1)}>
              {t('mg.pow.nextCircuit', undefined, 'Next Circuit →')}
            </button>
          )}
          {sim.solved && levelIdx === POWER_LEVELS.length - 1 && (
            <button type="button" className="kit kit-amber kit-lg" onClick={onFinish}>
              {t('mg.pow.startGen', undefined, 'Power Up Camp!')}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
