import { useEffect, useRef, useState } from 'react';
import { play } from '../../audio/sfx';
import { t, useLocale } from '../../i18n';
import { burst, pulseRing } from '../../scene/effects/vfxQueue';
import type { GameWorld } from '../../sim/world';
import { useGame } from '../../store';
import { hubDebugReactor } from '../editors/hubDebugReactions';
import { Icon } from '../Icons';
import {
  generateCircuitLevel,
  getModuleVisualPorts,
  simulateCircuit,
  type CircuitLevelSpec,
  type CircuitModule,
  type CircuitSimResult,
} from './circuitRouting';

export type BugHuntLevelId = 1 | 2 | 3 | 4 | 5;

function describeModule(mod: CircuitModule): string {
  switch (mod.kind) {
    case 'input':
      return t('bughunt.desc.input', undefined, 'Input Source: Sends the starting command/data into the network.');
    case 'output':
      return t('bughunt.desc.output', undefined, 'Output Destination: Receives the final signal to run the machine.');
    case 'straight':
      return t('bughunt.desc.straight', undefined, 'Straight Connector: Passes data straight across (click to rotate).');
    case 'corner':
      return t('bughunt.desc.corner', undefined, 'Corner Connector: Turns data 90° (click to rotate).');
    case 'branch':
      return t('bughunt.desc.branch', undefined, 'Branch: Splits data between multiple connected paths.');
    case 'process':
      if (mod.configurable) {
        return t(
          'bughunt.desc.processCfg',
          undefined,
          'Direction Module (Configurable): Click to toggle between FORWARD and BACKWARD.',
        );
      }
      return t('bughunt.desc.process', undefined, 'Processing Module: Transforms the signal (+1 Power) as it passes through.');
    case 'condition':
      return t(
        'bughunt.desc.condition',
        undefined,
        'Condition Module: Checks if the path is clear. Sends TRUE out of T and FALSE out of F.',
      );
    case 'blocked':
      return t('bughunt.desc.blocked', undefined, 'Blocked Slot: Prevents data from passing through.');
    case 'empty':
      return t('bughunt.desc.empty', undefined, 'Empty Slot: Select a connector from the tray and click here to place it.');
  }
}

// TODO(polish): Spider-Man (2018) Circuit Routing polish — add a dedicated demo trigger button,
// animated data-flow particles along solved paths, and custom SVG/pixel art for each module type.
export function BugHuntPanel({ world }: { world: GameWorld }) {
  useLocale();
  const state = useGame((s) => s.bugHunt);
  const [levelId, setLevelId] = useState<BugHuntLevelId>(state?.level ?? 1);
  const [level, setLevel] = useState<CircuitLevelSpec>(() => generateCircuitLevel(state?.level ?? 1));

  const [modules, setModules] = useState<CircuitModule[]>(() => level.modules.map((m) => ({ ...m })));
  const [tray, setTray] = useState<Array<Omit<CircuitModule, 'id'>>>(
    () => level.trayModules?.map((m) => ({ ...m })) ?? [],
  );
  const [selectedTrayIdx, setSelectedTrayIdx] = useState<number | null>(
    () => (level.trayModules?.length ? 0 : null),
  );
  const [inspected, setInspected] = useState<CircuitModule | null>(null);
  const [running, setRunning] = useState(false);
  const [execCursor, setExecCursor] = useState<number>(-1);
  const [litIndices, setLitIndices] = useState<Set<number>>(() => new Set());
  const [lastSim, setLastSim] = useState<CircuitSimResult | null>(null);
  const [techError, setTechError] = useState<string | null>(null);
  const [hubLine, setHubLine] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const runTimer = useRef<number | null>(null);

  useEffect(() => {
    if (state?.level && state.level !== levelId) {
      loadLevel(state.level);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.level]);

  useEffect(() => {
    return () => {
      if (runTimer.current !== null) window.clearTimeout(runTimer.current);
    };
  }, []);

  if (!state) return null;

  const stopPlayback = () => {
    if (runTimer.current !== null) {
      window.clearTimeout(runTimer.current);
      runTimer.current = null;
    }
    setRunning(false);
  };

  function loadLevel(lvl: BugHuntLevelId) {
    stopPlayback();
    const spec = generateCircuitLevel(lvl);
    setLevelId(lvl);
    setLevel(spec);
    setModules(spec.modules.map((m) => ({ ...m })));
    setTray(spec.trayModules?.map((m) => ({ ...m })) ?? []);
    setSelectedTrayIdx(spec.trayModules?.length ? 0 : null);
    setInspected(null);
    setExecCursor(-1);
    setLitIndices(new Set());
    setLastSim(null);
    setTechError(null);
    setHubLine(null);
    setSolved(false);
    setShowHint(false);
    hubDebugReactor.reset(`bughunt-${lvl}`);
  }

  const clearRunFeedback = () => {
    setExecCursor(-1);
    setLitIndices(new Set());
    setLastSim(null);
    setTechError(null);
    setHubLine(null);
    setSolved(false);
  };

  const triggerCartFeedback = (ok: boolean) => {
    const cart = world.machines.find((m) => m.name === 'Cart-1') ?? world.machines[0];
    if (!cart) return;
    if (ok) {
      world.setPath(cart, world.snapWalkable(cart.x + 6, cart.z));
      pulseRing(cart.x, cart.z, 'cyan', 8);
      burst('sparkle', cart.x, cart.z);
    } else {
      pulseRing(cart.x, cart.z, 'amber', 5);
    }
  };

  const finishEvaluation = (sim: CircuitSimResult) => {
    stopPlayback();
    setLastSim(sim);
    if (sim.solved) {
      setTechError(null);
      setSolved(true);
      play('complete');
      const winLine =
        hubDebugReactor.reactSuccess(`bughunt-${levelId}`) ??
        t('bughunt.winLine', undefined, 'Execution path verified! The machine is back online.');
      setHubLine(winLine);
      world.flags.add(`bughunt_l${levelId}_done`);
      triggerCartFeedback(true);
      useGame.getState().bump();
      return;
    }
    play('error');
    triggerCartFeedback(false);
    const errMsg = t(sim.errorKey ?? 'bughunt.err.failed', undefined, sim.errorFallback ?? 'Execution failed.');
    setTechError(errMsg);
    const reaction = hubDebugReactor.reactFailure(
      `bughunt-${levelId}`,
      sim.reachedOutput ? 'logic_wrong' : 'syntax',
      { cooldownMs: 0, customHint: t(level.hintKey, undefined, level.fallbackHint) },
    );
    if (reaction) setHubLine(reaction);
  };

  const runNetwork = () => {
    if (running) return;
    clearRunFeedback();
    const sim = simulateCircuit(level, modules);
    setRunning(true);
    play('run');

    let stepIdx = 0;
    const lit = new Set<number>();
    const tick = () => {
      if (stepIdx >= sim.steps.length) {
        finishEvaluation(sim);
        return;
      }
      const st = sim.steps[stepIdx];
      lit.add(st.index);
      setLitIndices(new Set(lit));
      setExecCursor(st.index);
      play('step');
      stepIdx += 1;
      runTimer.current = window.setTimeout(tick, 280);
    };
    tick();
  };

  const stepNetwork = () => {
    if (running) return;
    const sim = simulateCircuit(level, modules);
    const nextCount = litIndices.size + 1;
    if (nextCount > sim.steps.length) {
      finishEvaluation(sim);
      return;
    }
    const lit = new Set<number>();
    for (let i = 0; i < nextCount; i++) lit.add(sim.steps[i].index);
    setLitIndices(lit);
    setExecCursor(sim.steps[nextCount - 1].index);
    play('step');
    if (nextCount >= sim.steps.length) {
      runTimer.current = window.setTimeout(() => finishEvaluation(sim), 220);
    }
  };

  const clickModule = (idx: number) => {
    if (running) return;
    const mod = modules[idx];
    setInspected(mod);
    clearRunFeedback();

    if (mod.kind === 'process' && mod.configurable) {
      const nextOp = mod.op === 'backward' ? 'forward' : 'backward';
      setModules((prev) => prev.map((m, i) => (i === idx ? { ...m, op: nextOp } : m)));
      play('select');
      return;
    }

    if (mod.fixed || mod.kind === 'blocked' || mod.kind === 'input' || mod.kind === 'output') {
      play('click');
      return;
    }

    if (mod.kind === 'empty') {
      if (selectedTrayIdx === null || !tray[selectedTrayIdx]) return;
      const chosen = tray[selectedTrayIdx];
      setModules((prev) =>
        prev.map((m, i) => (i === idx ? { ...chosen, id: m.id } : m)),
      );
      const nextTray = tray.filter((_, i) => i !== selectedTrayIdx);
      setTray(nextTray);
      setSelectedTrayIdx(nextTray.length > 0 ? 0 : null);
      play('select');
      return;
    }

    setModules((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, rot: ((m.rot + 1) % 4) as 0 | 1 | 2 | 3 } : m)),
    );
    play('click');
  };

  const returnToTray = (idx: number) => {
    if (running) return;
    const mod = modules[idx];
    if (mod.fixed || mod.kind === 'empty' || mod.kind === 'blocked' || mod.kind === 'input' || mod.kind === 'output') {
      return;
    }
    if (!level.trayModules) return;
    clearRunFeedback();
    setModules((prev) =>
      prev.map((m, i) => (i === idx ? { id: m.id, kind: 'empty', rot: 0 } : m)),
    );
    setTray((prev) => [...prev, { kind: mod.kind, rot: mod.rot, op: mod.op }]);
    if (selectedTrayIdx === null) setSelectedTrayIdx(tray.length);
    play('click');
  };

  const close = () => {
    stopPlayback();
    useGame.setState({ bugHunt: null });
    play('click');
  };

  const liveSim = simulateCircuit(level, modules);
  const displayLit = running || litIndices.size > 0 ? litIndices : liveSim.visited;

  return (
    <aside
      className="terminal card bughunt-panel circuit-panel"
      role="dialog"
      aria-label={t('bughunt.title', undefined, 'Bug Hunt')}
    >
      <header className="term-head">
        <div className="mg-head-title-wrap">
          <img
            src="/assets/minigames/circuit/module_chip.png"
            alt=""
            className="mg-head-icon"
            aria-hidden
          />
          <div>
            <small className="mg-kicker">{t('bughunt.kicker', { level: levelId }, 'BUG HUNT · CIRCUIT {level}/5')}</small>
            <h3>{t('bughunt.title', undefined, 'MERIDIAN Circuit Repair')}</h3>
          </div>
        </div>
        <button className="kit-sq kit-rust" onClick={close} aria-label={t('common.close', undefined, 'Close')}>
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="bughunt-body">
        <div className="bughunt-tabs" role="tablist">
          {([1, 2, 3, 4, 5] as BugHuntLevelId[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              role="tab"
              aria-selected={levelId === lvl}
              className={`kit kit-sm ${levelId === lvl ? 'kit-amber' : 'kit-cream'}`}
              onClick={() => loadLevel(lvl)}
            >
              {t('bughunt.lvlBtn', { lvl }, 'Lvl {lvl}')}
              {world.flags.has(`bughunt_l${lvl}_done`) ? ' ✓' : ''}
            </button>
          ))}
        </div>

        <div className="mg-stage-bar">
          <span className="mg-stage-pill">{t(level.titleKey, undefined, level.fallbackTitle)}</span>
          <span className={`mg-target-pill ${solved ? 'is-ok' : lastSim && !lastSim.solved ? 'is-bad' : ''}`}>
            {solved
              ? t('bughunt.status.ok', undefined, 'ONLINE')
              : liveSim.reachedOutput
                ? t('bughunt.status.linked', undefined, 'LINKED')
                : t('bughunt.status.broken', undefined, 'BROKEN')}
          </span>
        </div>

        <p className="bughunt-goal">{t(level.goalKey, undefined, level.fallbackGoal)}</p>

        {level.trayModules && (
          <div className="pow-chip-tray" role="group" aria-label={t('bughunt.trayAria', undefined, 'Available modules')}>
            {tray.map((item, tIdx) => {
              const ports = getModuleVisualPorts({ ...item, id: `tray-${tIdx}` });
              const isSel = selectedTrayIdx === tIdx;
              return (
                <button
                  key={tIdx}
                  type="button"
                  className={`pow-tray-tile ${isSel ? 'is-selected' : ''}`}
                  onClick={() => {
                    setSelectedTrayIdx(isSel ? null : tIdx);
                    play('click');
                  }}
                  aria-pressed={isSel}
                  aria-label={`${item.kind} module ${tIdx + 1}`}
                >
                  {ports.map((p) => (
                    <span key={p.port} className={`pow-port port-${p.port}`} aria-hidden />
                  ))}
                  <span className="pow-hub" aria-hidden />
                </button>
              );
            })}
            {tray.length === 0 && (
              <small className="muted">{t('bughunt.trayEmpty', undefined, 'All modules placed — click to rotate or right-click to remove.')}</small>
            )}
          </div>
        )}

        <div
          className={`pow-grid circuit-grid ${lastSim && !lastSim.solved ? 'is-spark' : ''}`}
          style={{ gridTemplateColumns: `repeat(${level.cols}, 1fr)` }}
        >
          {modules.map((mod, idx) => {
            const ports = getModuleVisualPorts(mod);
            const isLit = displayLit.has(idx);
            const isExec = execCursor === idx;
            const label = mod.labelKey ? t(mod.labelKey, undefined, mod.fallbackLabel ?? '') : mod.fallbackLabel;
            const badgeText =
              mod.kind === 'process' && mod.configurable
                ? mod.op === 'backward'
                  ? 'BACKWARD'
                  : 'FORWARD'
                : mod.kind === 'process' && mod.op === 'boost'
                  ? '+1'
                  : mod.kind === 'condition'
                    ? 'CLEAR?'
                    : null;

            return (
              <button
                key={mod.id}
                type="button"
                className={`pow-tile kind-${mod.kind} ${mod.fixed ? 'is-fixed' : ''} ${mod.configurable ? 'is-configurable' : ''} ${isLit ? 'is-lit' : ''} ${isExec ? 'is-exec' : ''} ${solved && isLit ? 'is-solved' : ''}`}
                onClick={() => clickModule(idx)}
                onMouseEnter={() => setInspected(mod)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  returnToTray(idx);
                }}
                aria-label={`${mod.kind} ${label ?? ''}`}
              >
                {ports.map((p) => (
                  <span
                    key={p.port}
                    className={`pow-port port-${p.port} ${p.role === 'T' ? 'is-true' : p.role === 'F' ? 'is-false' : ''}`}
                    aria-hidden
                  >
                    {(p.role === 'T' || p.role === 'F') && <em className="port-tag">{p.role}</em>}
                  </span>
                ))}
                {mod.kind === 'blocked' && (
                  <span className="pow-block-x" aria-hidden>
                    ✕
                  </span>
                )}
                {(mod.kind === 'process' || mod.kind === 'condition') && (
                  <img
                    src="/assets/minigames/circuit/module_chip.png"
                    alt=""
                    className="pow-tile-art"
                    aria-hidden
                  />
                )}
                {mod.kind !== 'empty' && mod.kind !== 'blocked' && <span className="pow-hub" aria-hidden />}
                {badgeText && (
                  <span className={`pow-chip-badge ${mod.op === 'backward' ? 'is-bad' : ''}`}>{badgeText}</span>
                )}
                {(mod.kind === 'input' || mod.kind === 'output') && label && (
                  <span className="pow-io-tag">{label}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="circuit-inspector" role="status">
          {inspected
            ? describeModule(inspected)
            : t('bughunt.inspectHint', undefined, 'Hover or click a module to inspect it. Click unlocked modules to rotate.')}
        </div>

        {showHint && (
          <p className="mg-hint">
            <b>{t('mg.hintPrefix', undefined, 'Hint:')}</b> {t(level.hintKey, undefined, level.fallbackHint)}
          </p>
        )}

        {techError && (
          <div className="term-err-box" role="alert">
            <strong>{techError}</strong>
            {hubLine && (
              <small className="hub-dbg-line">
                <b>HUB:</b> {hubLine}
              </small>
            )}
          </div>
        )}

        {solved && hubLine && (
          <div className="mg-feedback is-good" role="status">
            <b>HUB:</b> {hubLine}
          </div>
        )}

        <div className="bughunt-actions">
          <button type="button" className="kit kit-teal" disabled={running} onClick={runNetwork}>
            {running ? t('bughunt.running', undefined, 'Running…') : t('bughunt.testBtn', undefined, 'Test')}
          </button>
          <button type="button" className="kit kit-cream" disabled={running} onClick={stepNetwork}>
            {t('term.step', undefined, 'Step')}
          </button>
          <button type="button" className="kit kit-cream" onClick={() => loadLevel(levelId)}>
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
            {showHint ? t('mg.hideHint', undefined, 'Hide hint') : t('mg.needHint', undefined, 'Hint')}
          </button>
          {solved && levelId < 5 && (
            <button
              type="button"
              className="kit kit-amber"
              onClick={() => loadLevel((levelId + 1) as BugHuntLevelId)}
            >
              {t('bughunt.nextLevel', undefined, 'Next Level →')}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
