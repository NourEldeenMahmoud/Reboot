export type Port = 'N' | 'E' | 'S' | 'W';

export type ModuleKind =
  | 'empty'
  | 'input'
  | 'output'
  | 'straight'
  | 'corner'
  | 'branch'
  | 'process'
  | 'condition'
  | 'blocked';

export type ProcessOp = 'forward' | 'backward' | 'boost' | 'invert';
export type ConditionCheck = 'pathClear' | 'powerOk';

export interface CircuitSignal {
  command: string;
  direction: 'forward' | 'backward';
  power: number;
  pathClear: boolean;
  powerOk: boolean;
}

export interface CircuitModule {
  id: string;
  kind: ModuleKind;
  rot: 0 | 1 | 2 | 3;
  fixed?: boolean;
  configurable?: boolean;
  op?: ProcessOp;
  condition?: ConditionCheck;
  labelKey?: string;
  fallbackLabel?: string;
}

export interface CircuitStep {
  index: number;
  row: number;
  col: number;
  kind: ModuleKind;
  signal: CircuitSignal;
  branchTaken?: 'T' | 'F';
  status: 'ok' | 'blocked' | 'disconnected' | 'wrong-logic';
}

export interface CircuitLevelSpec {
  id: 1 | 2 | 3 | 4 | 5;
  titleKey: string;
  fallbackTitle: string;
  goalKey: string;
  fallbackGoal: string;
  hintKey: string;
  fallbackHint: string;
  rows: number;
  cols: number;
  initialSignal: CircuitSignal;
  modules: CircuitModule[];
  trayModules?: Array<Omit<CircuitModule, 'id'>>;
  validateOutput: (signal: CircuitSignal) => {
    ok: boolean;
    errorKey?: string;
    errorFallback?: string;
  };
}

const PORT_ORDER: Port[] = ['N', 'E', 'S', 'W'];
const OPPOSITE: Record<Port, Port> = { N: 'S', S: 'N', E: 'W', W: 'E' };
const DELTA: Record<Port, [number, number]> = {
  N: [-1, 0],
  E: [0, 1],
  S: [1, 0],
  W: [0, -1],
};

function rotatePort(p: Port, rot: 0 | 1 | 2 | 3): Port {
  return PORT_ORDER[(PORT_ORDER.indexOf(p) + rot) % 4];
}

/** Returns input ports accepted by a module at its current rotation. */
export function getModuleInputPorts(mod: CircuitModule): Port[] {
  switch (mod.kind) {
    case 'input':
    case 'empty':
    case 'blocked':
      return [];
    case 'output':
      return [rotatePort('W', mod.rot)];
    case 'straight':
    case 'process':
      return [rotatePort('W', mod.rot), rotatePort('E', mod.rot)];
    case 'corner':
      return [rotatePort('N', mod.rot), rotatePort('E', mod.rot)];
    case 'branch':
      return [rotatePort('W', mod.rot), rotatePort('E', mod.rot), rotatePort('S', mod.rot)];
    case 'condition':
      return [rotatePort('W', mod.rot)];
  }
}

/** Returns output ports (with optional T/F tag for condition modules) at current rotation. */
export function getModuleOutputPorts(mod: CircuitModule, entryPort?: Port): Array<{ port: Port; tag?: 'T' | 'F' }> {
  switch (mod.kind) {
    case 'empty':
    case 'blocked':
    case 'output':
      return [];
    case 'input':
      return [{ port: rotatePort('E', mod.rot) }];
    case 'straight':
    case 'process': {
      const ports = [rotatePort('W', mod.rot), rotatePort('E', mod.rot)];
      return ports.filter((p) => p !== entryPort).map((port) => ({ port }));
    }
    case 'corner': {
      const ports = [rotatePort('N', mod.rot), rotatePort('E', mod.rot)];
      return ports.filter((p) => p !== entryPort).map((port) => ({ port }));
    }
    case 'branch': {
      const ports = [rotatePort('W', mod.rot), rotatePort('E', mod.rot), rotatePort('S', mod.rot)];
      return ports.filter((p) => p !== entryPort).map((port) => ({ port }));
    }
    case 'condition':
      return [
        { port: rotatePort('E', mod.rot), tag: 'T' },
        { port: rotatePort('S', mod.rot), tag: 'F' },
      ];
  }
}

/** Returns all visual ports on a module for rendering connectors. */
export function getModuleVisualPorts(mod: CircuitModule): Array<{ port: Port; role: 'in' | 'out' | 'io' | 'T' | 'F' }> {
  switch (mod.kind) {
    case 'empty':
    case 'blocked':
      return [];
    case 'input':
      return [{ port: rotatePort('E', mod.rot), role: 'out' }];
    case 'output':
      return [{ port: rotatePort('W', mod.rot), role: 'in' }];
    case 'straight':
    case 'process':
      return [
        { port: rotatePort('W', mod.rot), role: 'io' },
        { port: rotatePort('E', mod.rot), role: 'io' },
      ];
    case 'corner':
      return [
        { port: rotatePort('N', mod.rot), role: 'io' },
        { port: rotatePort('E', mod.rot), role: 'io' },
      ];
    case 'branch':
      return [
        { port: rotatePort('W', mod.rot), role: 'io' },
        { port: rotatePort('E', mod.rot), role: 'io' },
        { port: rotatePort('S', mod.rot), role: 'io' },
      ];
    case 'condition':
      return [
        { port: rotatePort('W', mod.rot), role: 'in' },
        { port: rotatePort('E', mod.rot), role: 'T' },
        { port: rotatePort('S', mod.rot), role: 'F' },
      ];
  }
}

function applyModuleEffect(mod: CircuitModule, sig: CircuitSignal): { signal: CircuitSignal; branchTaken?: 'T' | 'F' } {
  const next = { ...sig };
  if (mod.kind === 'process') {
    if (mod.op === 'forward') next.direction = 'forward';
    else if (mod.op === 'backward') next.direction = 'backward';
    else if (mod.op === 'invert') next.direction = next.direction === 'forward' ? 'backward' : 'forward';
    else if (mod.op === 'boost') next.power += 1;
  } else if (mod.kind === 'condition') {
    const condOk = mod.condition === 'powerOk' ? next.powerOk : next.pathClear;
    return { signal: next, branchTaken: condOk ? 'T' : 'F' };
  }
  return { signal: next };
}

export interface CircuitSimResult {
  steps: CircuitStep[];
  visited: Set<number>;
  reachedOutput: boolean;
  solved: boolean;
  errorKey?: string;
  errorFallback?: string;
}

/** Simulates data & execution flow from the Input module through the network. */
export function simulateCircuit(level: CircuitLevelSpec, modules: CircuitModule[]): CircuitSimResult {
  const { rows, cols, initialSignal } = level;
  const startIdx = modules.findIndex((m) => m.kind === 'input');
  const visited = new Set<number>();
  const steps: CircuitStep[] = [];

  if (startIdx < 0) {
    return {
      steps,
      visited,
      reachedOutput: false,
      solved: false,
      errorKey: 'bughunt.err.noInput',
      errorFallback: 'No Input module found on the board.',
    };
  }

  let idx = startIdx;
  let entryPort: Port | undefined;
  let signal: CircuitSignal = { ...initialSignal };

  while (true) {
    if (visited.has(idx)) {
      return {
        steps,
        visited,
        reachedOutput: false,
        solved: false,
        errorKey: 'bughunt.err.loop',
        errorFallback: 'Execution looped back into an already visited module.',
      };
    }
    visited.add(idx);
    const mod = modules[idx];
    const r = Math.floor(idx / cols);
    const c = idx % cols;

    if (mod.kind === 'blocked') {
      steps.push({ index: idx, row: r, col: c, kind: mod.kind, signal, status: 'blocked' });
      return {
        steps,
        visited,
        reachedOutput: false,
        solved: false,
        errorKey: 'bughunt.err.blocked',
        errorFallback: 'Execution hit a blocked module.',
      };
    }

    const { signal: nextSig, branchTaken } = applyModuleEffect(mod, signal);
    signal = nextSig;

    if (mod.kind === 'output') {
      const check = level.validateOutput(signal);
      steps.push({
        index: idx,
        row: r,
        col: c,
        kind: mod.kind,
        signal,
        status: check.ok ? 'ok' : 'wrong-logic',
      });
      return {
        steps,
        visited,
        reachedOutput: true,
        solved: check.ok,
        errorKey: check.errorKey,
        errorFallback: check.errorFallback,
      };
    }

    steps.push({ index: idx, row: r, col: c, kind: mod.kind, signal, branchTaken, status: 'ok' });

    const outs = getModuleOutputPorts(mod, entryPort);
    const chosenOut = branchTaken ? outs.find((o) => o.tag === branchTaken) : outs[0];
    if (!chosenOut) {
      return {
        steps,
        visited,
        reachedOutput: false,
        solved: false,
        errorKey: 'bughunt.err.disconnected',
        errorFallback: 'Execution stopped: no valid outgoing connection.',
      };
    }

    // For branch modules, try all outgoing ports; if multiple connect, prefer one that isn't a dead-end.
    let nextIdx = -1;
    let nextEntry: Port | undefined;
    const candidates = branchTaken ? [chosenOut] : outs;
    const connected: Array<{ idx: number; entry: Port }> = [];
    for (const out of candidates) {
      const [dr, dc] = DELTA[out.port];
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const candIdx = nr * cols + nc;
      const cand = modules[candIdx];
      const neededIn = OPPOSITE[out.port];
      if (cand && getModuleInputPorts(cand).includes(neededIn)) {
        connected.push({ idx: candIdx, entry: neededIn });
      }
    }
    if (connected.length === 1) {
      nextIdx = connected[0].idx;
      nextEntry = connected[0].entry;
    } else if (connected.length > 1) {
      // Prefer a branch whose immediate neighbor also continues (not a dead-end)
      const nonDeadEnd = connected.find(({ idx: ci, entry: ce }) => {
        const cm = modules[ci];
        if (cm.kind === 'output') return true;
        const cr = Math.floor(ci / cols);
        const cc = ci % cols;
        return getModuleOutputPorts(cm, ce).some((co) => {
          const [cdr, cdc] = DELTA[co.port];
          const cnr = cr + cdr;
          const cnc = cc + cdc;
          if (cnr < 0 || cnr >= rows || cnc < 0 || cnc >= cols) return false;
          const cn = modules[cnr * cols + cnc];
          return cn && getModuleInputPorts(cn).includes(OPPOSITE[co.port]);
        });
      });
      const pick = nonDeadEnd ?? connected[0];
      nextIdx = pick.idx;
      nextEntry = pick.entry;
    }

    if (nextIdx < 0) {
      return {
        steps,
        visited,
        reachedOutput: false,
        solved: false,
        errorKey: 'bughunt.err.disconnected',
        errorFallback: 'Signal lost: next module is missing or not aligned.',
      };
    }

    idx = nextIdx;
    entryPort = nextEntry;
  }
}

export const CIRCUIT_LEVELS: CircuitLevelSpec[] = [
  // Level 1: Basic Connections
  {
    id: 1,
    titleKey: 'bughunt.c1.title',
    fallbackTitle: 'Level 1 of 5 · Basic Connections',
    goalKey: 'bughunt.c1.goal',
    fallbackGoal: 'Connect Input (Command) to Output (Activate) around the blocked modules.',
    hintKey: 'bughunt.c1.hint',
    fallbackHint: 'Place Straight and Corner connectors into the empty slots, then click placed modules to rotate them.',
    rows: 3,
    cols: 3,
    initialSignal: { command: 'activate', direction: 'forward', power: 1, pathClear: true, powerOk: true },
    trayModules: [
      { kind: 'straight', rot: 1 },
      { kind: 'corner', rot: 0 },
      { kind: 'straight', rot: 0 },
      { kind: 'corner', rot: 1 },
    ],
    modules: [
      { id: 'c1-0', kind: 'input', rot: 0, fixed: true, labelKey: 'bughunt.mod.cmd', fallbackLabel: 'CMD' },
      { id: 'c1-1', kind: 'corner', rot: 1, fixed: false }, // needs rot 2 (S-W)
      { id: 'c1-2', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c1-3', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c1-4', kind: 'empty', rot: 0 },
      { id: 'c1-5', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c1-6', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c1-7', kind: 'empty', rot: 0 },
      { id: 'c1-8', kind: 'output', rot: 0, fixed: true, labelKey: 'bughunt.mod.run', fallbackLabel: 'RUN' },
    ],
    validateOutput: () => ({ ok: true }),
  },
  // Level 2: Direction & Orientation
  {
    id: 2,
    titleKey: 'bughunt.c2.title',
    fallbackTitle: 'Level 2 of 5 · Direction & Orientation',
    goalKey: 'bughunt.c2.goal',
    fallbackGoal: 'Rotate the misaligned connectors to route the Door Open signal to Output.',
    hintKey: 'bughunt.c2.hint',
    fallbackHint: 'Click any unlocked connector on the board to rotate it 90° until the whole path lights up.',
    rows: 3,
    cols: 3,
    initialSignal: { command: 'open_door', direction: 'forward', power: 1, pathClear: true, powerOk: true },
    modules: [
      { id: 'c2-0', kind: 'input', rot: 0, fixed: true, labelKey: 'bughunt.mod.doorIn', fallbackLabel: 'SENSOR' },
      { id: 'c2-1', kind: 'straight', rot: 1 }, // needs rot 0
      { id: 'c2-2', kind: 'corner', rot: 0 },   // needs rot 2 (S-W)
      { id: 'c2-3', kind: 'corner', rot: 3 },   // needs rot 1 (E-S)
      { id: 'c2-4', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c2-5', kind: 'straight', rot: 0 }, // needs rot 1 (N-S)
      { id: 'c2-6', kind: 'corner', rot: 1 },   // needs rot 0 (N-E)
      { id: 'c2-7', kind: 'straight', rot: 1 }, // needs rot 0 (W-E)
      { id: 'c2-8', kind: 'output', rot: 1, fixed: true, labelKey: 'bughunt.mod.doorOut', fallbackLabel: 'DOOR' },
    ],
    validateOutput: () => ({ ok: true }),
  },
  // Level 3: Processing
  {
    id: 3,
    titleKey: 'bughunt.c3.title',
    fallbackTitle: 'Level 3 of 5 · Data Processing',
    goalKey: 'bughunt.c3.goal',
    fallbackGoal: 'Route the signal through the Power Boost (+1) module so Output receives Power 2.',
    hintKey: 'bughunt.c3.hint',
    fallbackHint: 'The top route bypasses the Boost module (Power 1). Route down through +1 Boost at the bottom!',
    rows: 3,
    cols: 4,
    initialSignal: { command: 'charge', direction: 'forward', power: 1, pathClear: true, powerOk: true },
    trayModules: [
      { kind: 'corner', rot: 0 },
      { kind: 'straight', rot: 1 },
    ],
    modules: [
      { id: 'c3-0', kind: 'input', rot: 0, fixed: true, labelKey: 'bughunt.mod.pwrIn', fallbackLabel: 'PWR 1' },
      { id: 'c3-1', kind: 'branch', rot: 0, fixed: true }, // W, E, S
      { id: 'c3-2', kind: 'straight', rot: 0 }, // bypass; rotate to break bypass
      { id: 'c3-3', kind: 'corner', rot: 2, fixed: true }, // S-W bypass
      { id: 'c3-4', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c3-5', kind: 'empty', rot: 0 }, // place corner N-E (rot 0)
      { id: 'c3-6', kind: 'process', rot: 0, fixed: true, op: 'boost', fallbackLabel: '+1 BOOST' }, // W-E
      { id: 'c3-7', kind: 'branch', rot: 1, fixed: true }, // N, S, W
      { id: 'c3-8', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c3-9', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c3-10', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c3-11', kind: 'output', rot: 1, fixed: true, labelKey: 'bughunt.mod.pwrOut', fallbackLabel: 'REQ 2' }, // input N
    ],
    validateOutput: (sig) =>
      sig.power >= 2
        ? { ok: true }
        : {
            ok: false,
            errorKey: 'bughunt.c3.errLow',
            errorFallback: `Output received Power ${sig.power}, but needs Power 2! Route through +1 Boost.`,
          },
  },
  // Level 4: Conditions & Branching
  {
    id: 4,
    titleKey: 'bughunt.c4.title',
    fallbackTitle: 'Level 4 of 5 · Conditions & Branching',
    goalKey: 'bughunt.c4.goal',
    fallbackGoal: 'Path Clear is TRUE. Route the True (T) branch from the Condition module to Output.',
    hintKey: 'bughunt.c4.hint',
    fallbackHint: 'The Condition module sends TRUE out of its T port (East). Connect T to Output!',
    rows: 3,
    cols: 4,
    initialSignal: { command: 'move', direction: 'forward', power: 1, pathClear: true, powerOk: true },
    trayModules: [
      { kind: 'straight', rot: 0 },
      { kind: 'corner', rot: 2 },
      { kind: 'straight', rot: 1 },
    ],
    modules: [
      { id: 'c4-0', kind: 'input', rot: 0, fixed: true, labelKey: 'bughunt.mod.radar', fallbackLabel: 'RADAR' },
      { id: 'c4-1', kind: 'condition', rot: 0, fixed: true, condition: 'pathClear', fallbackLabel: 'CLEAR?' },
      { id: 'c4-2', kind: 'empty', rot: 0 },
      { id: 'c4-3', kind: 'empty', rot: 0 },
      { id: 'c4-4', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c4-5', kind: 'straight', rot: 1, fixed: true }, // F branch leads to blocked
      { id: 'c4-6', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c4-7', kind: 'empty', rot: 0 },
      { id: 'c4-8', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c4-9', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c4-10', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c4-11', kind: 'output', rot: 1, fixed: true, labelKey: 'bughunt.mod.go', fallbackLabel: 'GO' },
    ],
    validateOutput: () => ({ ok: true }),
  },
  // Level 5: The Backward Robot (Complex Debugging)
  {
    id: 5,
    titleKey: 'bughunt.c5.title',
    fallbackTitle: 'Level 5 of 5 · The Backward Robot',
    goalKey: 'bughunt.c5.goal',
    fallbackGoal: 'The robot walks backward! Fix the misconfigured Direction module and reconnect the path to Move Forward.',
    hintKey: 'bughunt.c5.hint',
    fallbackHint: 'Click the BACKWARD module to switch it to FORWARD, and rotate the misaligned corner to reach MOVE.',
    rows: 3,
    cols: 4,
    initialSignal: { command: 'walk', direction: 'forward', power: 1, pathClear: true, powerOk: true },
    modules: [
      { id: 'c5-0', kind: 'input', rot: 0, fixed: true, labelKey: 'bughunt.mod.walk', fallbackLabel: 'WALK' },
      { id: 'c5-1', kind: 'condition', rot: 0, fixed: true, condition: 'pathClear', fallbackLabel: 'CLEAR?' },
      { id: 'c5-2', kind: 'process', rot: 0, fixed: true, configurable: true, op: 'backward', fallbackLabel: 'DIR' },
      { id: 'c5-3', kind: 'corner', rot: 0 }, // needs rot 2 (S-W)
      { id: 'c5-4', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c5-5', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c5-6', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c5-7', kind: 'straight', rot: 0 }, // needs rot 1 (N-S)
      { id: 'c5-8', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c5-9', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c5-10', kind: 'blocked', rot: 0, fixed: true },
      { id: 'c5-11', kind: 'output', rot: 1, fixed: true, labelKey: 'bughunt.mod.move', fallbackLabel: 'MOVE' }, // input N
    ],
    validateOutput: (sig) =>
      sig.direction === 'forward'
        ? { ok: true }
        : {
            ok: false,
            errorKey: 'bughunt.c5.errBack',
            errorFallback: 'Malfunction: Robot walked BACKWARD! Reconfigure the Direction module to FORWARD.',
          },
  },
];

function portsToConnector(a: Port, b: Port): { kind: 'straight' | 'corner'; rot: 0 | 1 | 2 | 3 } {
  const set = new Set([a, b]);
  if (set.has('W') && set.has('E')) return { kind: 'straight', rot: 0 };
  if (set.has('N') && set.has('S')) return { kind: 'straight', rot: 1 };
  if (set.has('N') && set.has('E')) return { kind: 'corner', rot: 0 };
  if (set.has('E') && set.has('S')) return { kind: 'corner', rot: 1 };
  if (set.has('S') && set.has('W')) return { kind: 'corner', rot: 2 };
  return { kind: 'corner', rot: 3 };
}

/** Procedurally generates a guaranteed-solvable Circuit Routing puzzle for difficulty 1..5. */
export function generateCircuitLevel(
  difficulty: 1 | 2 | 3 | 4 | 5,
  rng: () => number = Math.random,
): CircuitLevelSpec {
  const base = CIRCUIT_LEVELS[difficulty - 1];
  const rows = 3;
  const cols = difficulty <= 2 ? 3 : 4;
  const startRow = Math.floor(rng() * rows);
  const endRow = Math.floor(rng() * rows);

  const path: Array<[number, number]> = [[startRow, 0]];
  let r = startRow;
  for (let c = 1; c < cols - 1; c++) {
    path.push([r, c]);
    const targetR = c === cols - 2 ? endRow : Math.floor(rng() * rows);
    while (r !== targetR) {
      r += targetR > r ? 1 : -1;
      path.push([r, c]);
    }
  }
  path.push([endRow, cols - 1]);

  const pathSet = new Set(path.map(([pr, pc]) => `${pr},${pc}`));
  const modules: CircuitModule[] = Array.from({ length: rows * cols }, (_, idx) => {
    const cr = Math.floor(idx / cols);
    const cc = idx % cols;
    if (!pathSet.has(`${cr},${cc}`) && rng() < 0.5) {
      return { id: `gen-${difficulty}-${idx}`, kind: 'blocked', rot: 0, fixed: true };
    }
    return { id: `gen-${difficulty}-${idx}`, kind: 'empty', rot: 0 };
  });

  modules[startRow * cols] = {
    id: `gen-${difficulty}-in`,
    kind: 'input',
    rot: 0,
    fixed: true,
    labelKey: base.modules.find((m) => m.kind === 'input')?.labelKey,
    fallbackLabel: base.modules.find((m) => m.kind === 'input')?.fallbackLabel ?? 'IN',
  };
  modules[endRow * cols + (cols - 1)] = {
    id: `gen-${difficulty}-out`,
    kind: 'output',
    rot: 0,
    fixed: true,
    labelKey: base.modules.find((m) => m.kind === 'output')?.labelKey,
    fallbackLabel: base.modules.find((m) => m.kind === 'output')?.fallbackLabel ?? 'OUT',
  };

  let boostPlaced = false;
  let dirPlaced = false;
  for (let i = 1; i < path.length - 1; i++) {
    const [pr, pc] = path[i];
    const [prevR, prevC] = path[i - 1];
    const [nextR, nextC] = path[i + 1];
    const inPort: Port = prevR < pr ? 'N' : prevR > pr ? 'S' : prevC < pc ? 'W' : 'E';
    const outPort: Port = nextR < pr ? 'N' : nextR > pr ? 'S' : nextC < pc ? 'W' : 'E';
    const conn = portsToConnector(inPort, outPort);
    const idx = pr * cols + pc;

    if (difficulty === 3 && !boostPlaced && conn.kind === 'straight' && conn.rot === 0) {
      modules[idx] = { id: `gen-${difficulty}-${idx}`, kind: 'process', rot: 0, fixed: true, op: 'boost', fallbackLabel: '+1 BOOST' };
      boostPlaced = true;
    } else if (difficulty === 5 && !dirPlaced && conn.kind === 'straight' && conn.rot === 0) {
      modules[idx] = { id: `gen-${difficulty}-${idx}`, kind: 'process', rot: 0, fixed: true, configurable: true, op: 'backward', fallbackLabel: 'DIR' };
      dirPlaced = true;
    } else {
      const scrambledRot = ((conn.rot + 1 + Math.floor(rng() * 3)) % 4) as 0 | 1 | 2 | 3;
      modules[idx] = { id: `gen-${difficulty}-${idx}`, kind: conn.kind, rot: scrambledRot };
    }
  }

  return {
    ...base,
    rows,
    cols,
    modules,
    trayModules: undefined,
    validateOutput:
      difficulty === 3 && !boostPlaced
        ? () => ({ ok: true })
        : difficulty === 5 && !dirPlaced
          ? () => ({ ok: true })
          : base.validateOutput,
  };
}
