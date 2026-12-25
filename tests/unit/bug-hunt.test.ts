import { describe, expect, it } from 'vitest';
import { CIRCUIT_LEVELS, generateCircuitLevel, simulateCircuit } from '../../src/game/ui/panels/circuitRouting';
import { classifyDebugError, HubDebugReactor } from '../../src/game/ui/editors/hubDebugReactions';

describe('Circuit Routing Bug Hunt & HUB Debugging Reactions', () => {
  it('validates Level 1 (Basic Connections)', () => {
    const l1 = CIRCUIT_LEVELS[0];
    expect(simulateCircuit(l1, l1.modules).solved).toBe(false);

    const fixed = l1.modules.map((m) => ({ ...m }));
    fixed[1] = { ...fixed[1], rot: 2 }; // S-W
    fixed[4] = { id: 'c1-4', kind: 'straight', rot: 1 }; // N-S
    fixed[7] = { id: 'c1-7', kind: 'corner', rot: 0 }; // N-E
    expect(simulateCircuit(l1, fixed).solved).toBe(true);
  });

  it('validates Level 2 (Direction & Orientation)', () => {
    const l2 = CIRCUIT_LEVELS[1];
    expect(simulateCircuit(l2, l2.modules).solved).toBe(false);

    const fixed = l2.modules.map((m) => ({ ...m }));
    fixed[1].rot = 0; // W-E
    fixed[2].rot = 2; // S-W
    fixed[5].rot = 1; // N-S
    expect(simulateCircuit(l2, fixed).solved).toBe(true);
  });

  it('validates Level 3 (Processing: bypass fails, Boost +1 succeeds)', () => {
    const l3 = CIRCUIT_LEVELS[2];
    // Initial board takes bypass (0 -> 1 -> 2 -> 3 -> 7 -> 11): reaches Output with Power 1 (not solved)
    const bypass = simulateCircuit(l3, l3.modules);
    expect(bypass.reachedOutput).toBe(true);
    expect(bypass.solved).toBe(false);

    // Rotate (0,2) to break bypass and place corner N-E at (1,1) to route through +1 Boost
    const fixed = l3.modules.map((m) => ({ ...m }));
    fixed[2] = { id: 'c3-2', kind: 'straight', rot: 1 };
    fixed[5] = { id: 'c3-5', kind: 'corner', rot: 0 };
    expect(simulateCircuit(l3, fixed).solved).toBe(true);
  });

  it('validates Level 4 (Conditions & Branching)', () => {
    const l4 = CIRCUIT_LEVELS[3];
    expect(simulateCircuit(l4, l4.modules).solved).toBe(false);

    const fixed = l4.modules.map((m) => ({ ...m }));
    fixed[2] = { id: 'c4-2', kind: 'straight', rot: 0 };
    fixed[3] = { id: 'c4-3', kind: 'corner', rot: 2 }; // S-W
    fixed[7] = { id: 'c4-7', kind: 'straight', rot: 1 }; // N-S
    expect(simulateCircuit(l4, fixed).solved).toBe(true);
  });

  it('validates Level 5 (The Backward Robot: connected-but-wrong vs fixed)', () => {
    const l5 = CIRCUIT_LEVELS[4];
    expect(simulateCircuit(l5, l5.modules).solved).toBe(false);

    // Connect path without fixing BACKWARD -> reachesOutput = true, solved = false!
    const wrongLogic = l5.modules.map((m) => ({ ...m }));
    wrongLogic[3].rot = 2; // S-W
    wrongLogic[7].rot = 1; // N-S
    const badRes = simulateCircuit(l5, wrongLogic);
    expect(badRes.reachedOutput).toBe(true);
    expect(badRes.solved).toBe(false);

    // Fix BACKWARD -> FORWARD
    const fixed = wrongLogic.map((m, i) => (i === 2 ? { ...m, op: 'forward' as const } : m));
    expect(simulateCircuit(l5, fixed).solved).toBe(true);

    // Procedural circuit generator creates 1-way input & output
    const gen = generateCircuitLevel(3);
    expect(gen.modules.some((m) => m.kind === 'input')).toBe(true);
    expect(gen.modules.some((m) => m.kind === 'output')).toBe(true);
  });

  it('progresses HUB reactions: joke 1 -> different joke 2 -> helpful hint on 3rd -> success recovery', () => {
    const reactor = new HubDebugReactor();
    const r1 = reactor.reactFailure('lvl-1', 'runtime_empty', { now: 10_000, cooldownMs: 0 });
    const r2 = reactor.reactFailure('lvl-1', 'runtime_empty', { now: 12_000, cooldownMs: 0 });
    const r3 = reactor.reactFailure('lvl-1', 'runtime_empty', { now: 14_000, cooldownMs: 0 });
    expect(r1).toBeTruthy();
    expect(r2).toBeTruthy();
    expect(r1).not.toBe(r2);
    expect(r3).toMatch(/Hint:/i);

    const win = reactor.reactSuccess('lvl-1');
    expect(win).toBeTruthy();
    expect(reactor.reactSuccess('lvl-1')).toBeNull();
  });

  it('classifies compile, unknown command, step limit, empty runtime, and logic errors', () => {
    expect(classifyDebugError('Missing closing bracket', true)).toBe('syntax');
    expect(classifyDebugError('Unknown command: dance')).toBe('unknown_command');
    expect(classifyDebugError('Execution step limit reached')).toBe('step_limit');
    expect(classifyDebugError('Pile is empty')).toBe('runtime_empty');
    expect(classifyDebugError('Delivered to wrong target')).toBe('logic_wrong');
  });
});
