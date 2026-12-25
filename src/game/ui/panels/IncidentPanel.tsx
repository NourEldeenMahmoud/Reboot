import { useEffect, useRef, useState } from 'react';
import { play } from '../../audio/sfx';
import { t, useLocale } from '../../i18n';
import {
  evaluateIncidentCode,
  INCIDENT_ORDER,
  INCIDENTS,
  pickSettlerReaction,
} from '../../incidents/incidents';
import { burst, pulseRing } from '../../scene/effects/vfxQueue';
import type { GameWorld } from '../../sim/world';
import { useGame } from '../../store';
import { focusOn } from '../actions';
import { Icon } from '../Icons';

export function IncidentPanel({ world }: { world: GameWorld }) {
  useLocale();
  const activeId = useGame((s) => s.activeIncident);
  const open = useGame((s) => s.incidentOpen);
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(false);
  const [stepLine, setStepLine] = useState<number>(-1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [settlerLine, setSettlerLine] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [solved, setSolved] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!activeId) return;
    const spec = INCIDENTS[activeId];
    setCode(spec.brokenCode);
    setRunning(false);
    setStepLine(-1);
    setErrorMsg(null);
    setAttempts(0);
    setShowHint(false);
    setSolved(false);
    setSettlerLine(pickSettlerReaction(activeId, 'problem'));
  }, [activeId]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!activeId || !open) return null;
  const spec = INCIDENTS[activeId];
  const lines = code.split('\n');

  const triggerWorldVfx = (ok: boolean) => {
    const b =
      world.buildings.find((x) => x.type === spec.buildingType) ??
      world.buildings.find((x) => x.type === 'hub');
    if (!b) return;
    focusOn(world, { kind: 'building', id: b.id });
    if (ok) {
      burst('sparkle', b.x, b.z);
      pulseRing(b.x, b.z, 'cyan', 10);
    } else {
      burst(activeId === 'runaway-irrigation' ? 'water' : 'sparks', b.x, b.z);
      pulseRing(b.x, b.z, 'amber', 8);
    }
  };

  const evaluateNow = () => {
    setRunning(false);
    setStepLine(-1);
    const res = evaluateIncidentCode(activeId, code);
    if (res.ok) {
      setErrorMsg(null);
      setSolved(true);
      play('complete');
      triggerWorldVfx(true);
      const line = pickSettlerReaction(activeId, 'success');
      setSettlerLine(line);
      world.flags.add(`incident_fixed_${activeId}`);
      world.say([{ speaker: 'mara', text: line }]);
      useGame.getState().bump();
      return;
    }
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (nextAttempts >= 2) setShowHint(true);
    play('error');
    triggerWorldVfx(false);
    setErrorMsg(t(res.errorKey, undefined, res.errorFallback));
    setSettlerLine(pickSettlerReaction(activeId, 'trying'));
  };

  const runCode = () => {
    if (running) return;
    setErrorMsg(null);
    setSolved(false);
    setRunning(true);
    play('run');
    let idx = 0;
    const tick = () => {
      if (idx >= lines.length) {
        evaluateNow();
        return;
      }
      setStepLine(idx);
      play('step');
      idx += 1;
      timerRef.current = window.setTimeout(tick, 240);
    };
    tick();
  };

  const stepCode = () => {
    if (running) return;
    setErrorMsg(null);
    setSolved(false);
    const next = stepLine + 1;
    if (next >= lines.length) {
      evaluateNow();
      return;
    }
    setStepLine(next);
    play('step');
  };

  const resetCode = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setRunning(false);
    setStepLine(-1);
    setCode(spec.brokenCode);
    setErrorMsg(null);
    setSolved(false);
    setSettlerLine(pickSettlerReaction(activeId, 'problem'));
    play('click');
  };

  const curIdx = INCIDENT_ORDER.indexOf(activeId);
  const nextIncident = curIdx >= 0 && curIdx + 1 < INCIDENT_ORDER.length ? INCIDENT_ORDER[curIdx + 1] : null;

  return (
    <aside className="terminal card bughunt-panel" role="dialog" aria-label={t(spec.titleKey, undefined, spec.titleFallback)}>
      <header className="term-head">
        <div>
          <small className="mg-kicker">
            {t('inc.kicker', undefined, 'WORLD INCIDENT')} · {t(spec.conceptKey, undefined, spec.conceptFallback)}
          </small>
          <h3>{t(spec.titleKey, undefined, spec.titleFallback)}</h3>
        </div>
        <button
          className="kit-sq kit-rust"
          onClick={() => {
            useGame.setState({ incidentOpen: false });
            play('click');
          }}
          aria-label={t('common.close', undefined, 'Close')}
        >
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="bughunt-body">
        <p className="bughunt-goal">{t(spec.summaryKey, undefined, spec.summaryFallback)}</p>
        <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
          <b>{t('inc.goalLabel', undefined, 'Goal:')}</b> {t(spec.goalKey, undefined, spec.goalFallback)}
        </p>

        {settlerLine && !errorMsg && !solved && (
          <div className="mg-feedback is-info" role="status">
            {settlerLine}
          </div>
        )}

        <textarea
          className="inc-code-editor"
          value={code}
          spellCheck={false}
          dir="auto"
          rows={6}
          onChange={(e) => {
            setCode(e.target.value);
            setErrorMsg(null);
            setSolved(false);
          }}
          aria-label={t('inc.editorAria', undefined, 'Incident program editor')}
        />

        {stepLine >= 0 && (
          <div className="inc-step-indicator">
            {t('inc.steppingLine', { line: stepLine + 1, text: lines[stepLine]?.trim() || '…' }, 'Stepping line {line}: {text}')}
          </div>
        )}

        {errorMsg && (
          <div className="term-err-box" role="alert">
            <strong>{errorMsg}</strong>
            {settlerLine && <small className="hub-dbg-line">{settlerLine}</small>}
          </div>
        )}

        {showHint && !solved && (
          <p className="mg-hint">{t(spec.hintKey, undefined, spec.hintFallback)}</p>
        )}

        {solved && settlerLine && (
          <div className="mg-feedback is-good" role="status">
            {settlerLine}
          </div>
        )}

        <div className="bughunt-actions">
          <button type="button" className="kit kit-teal" disabled={running} onClick={runCode}>
            {running ? t('bughunt.running', undefined, 'Running…') : t('term.run', undefined, 'Run')}
          </button>
          <button type="button" className="kit kit-cream" disabled={running} onClick={stepCode}>
            {t('term.step', undefined, 'Step')}
          </button>
          <button type="button" className="kit kit-cream" onClick={resetCode}>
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
          {solved && (
            <button
              type="button"
              className="kit kit-amber"
              onClick={() => {
                if (nextIncident) {
                  useGame.setState({ activeIncident: nextIncident, incidentOpen: true });
                } else {
                  useGame.setState({ activeIncident: null, incidentOpen: false });
                }
                play('click');
              }}
            >
              {nextIncident
                ? t('inc.nextIncident', undefined, 'Next Incident →')
                : t('inc.done', undefined, 'Resolve & Close')}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
