import { useEffect, useRef, useState } from 'react';
import { play } from '../../audio/sfx';
import {
  CYBER_INCIDENT_ORDER,
  CYBER_INCIDENTS,
  evaluateCyberFix,
  pickCyberReaction,
  protectionTierForSolved,
  type NetworkDevice,
} from '../../cyber/cyberDefense';
import { t, useLocale } from '../../i18n';
import { burst, pulseRing } from '../../scene/effects/vfxQueue';
import type { GameWorld } from '../../sim/world';
import { useGame } from '../../store';
import { focusOn } from '../actions';
import { Icon } from '../Icons';

type CyberTab = 'scanner' | 'logs' | 'response';

const TIER_NAMES: Record<1 | 2 | 3 | 4, { key: string; fallback: string }> = {
  1: { key: 'cyber.tier.1', fallback: 'Tier 1: Basic Protection' },
  2: { key: 'cyber.tier.2', fallback: 'Tier 2: Active Monitoring' },
  3: { key: 'cyber.tier.3', fallback: 'Tier 3: Advanced Defense' },
  4: { key: 'cyber.tier.4', fallback: 'Tier 4: Network Management' },
};

export function CyberDefensePanel({ world }: { world: GameWorld }) {
  useLocale();
  const open = useGame((s) => s.cyberOpen);
  const activeId = useGame((s) => s.cyberIncidentId) ?? CYBER_INCIDENT_ORDER[0];
  const [tab, setTab] = useState<CyberTab>('scanner');
  const [devices, setDevices] = useState<NetworkDevice[]>(() => CYBER_INCIDENTS[activeId].devices.map((d) => ({ ...d })));
  const [code, setCode] = useState(() => CYBER_INCIDENTS[activeId].brokenCode);
  const [running, setRunning] = useState(false);
  const [stepLine, setStepLine] = useState(-1);
  const [err, setErr] = useState<string | null>(null);
  const [settlerLine, setSettlerLine] = useState<string>(() => pickCyberReaction('problem'));
  const [showHint, setShowHint] = useState(false);
  const [solved, setSolved] = useState(false);
  const timerRef = useRef<number | null>(null);

  const solvedCount = CYBER_INCIDENT_ORDER.filter((id) => world.flags.has(`cyber_fixed_${id}`)).length;
  const tier = protectionTierForSolved(solvedCount);

  useEffect(() => {
    const spec = CYBER_INCIDENTS[activeId];
    setDevices(spec.devices.map((d) => ({ ...d })));
    setCode(spec.brokenCode);
    setRunning(false);
    setStepLine(-1);
    setErr(null);
    setShowHint(false);
    setSolved(world.flags.has(`cyber_fixed_${activeId}`));
    setSettlerLine(pickCyberReaction('problem'));
  }, [activeId, world.flags]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!open) return null;
  const spec = CYBER_INCIDENTS[activeId];
  const lines = code.split('\n');

  const toggleBlockDevice = (devId: string) => {
    setDevices((prev) =>
      prev.map((d) => {
        if (d.id !== devId || d.status === 'trusted') return d;
        const nextStatus = d.status === 'blocked' ? 'suspicious' : 'blocked';
        return { ...d, status: nextStatus };
      }),
    );
    play('click');
  };

  const evaluateNow = () => {
    setRunning(false);
    setStepLine(-1);
    const res = evaluateCyberFix(activeId, code);
    const b = world.buildings.find((x) => x.type === spec.targetBuilding) ?? world.buildings[0];
    if (res.ok) {
      setErr(null);
      setSolved(true);
      setDevices((prev) => prev.map((d) => (d.kind === 'unknown' ? { ...d, status: 'blocked' } : { ...d, status: 'trusted' })));
      world.flags.add(`cyber_fixed_${activeId}`);
      const line = pickCyberReaction('success');
      setSettlerLine(line);
      world.say([{ speaker: 'teo', text: line }]);
      if (b) {
        focusOn(world, { kind: 'building', id: b.id });
        burst('sparkle', b.x, b.z);
        pulseRing(b.x, b.z, 'cyan', 11);
      }
      play('complete');
      useGame.getState().bump();
      return;
    }
    setErr(t(res.errKey, undefined, res.errFallback));
    setSettlerLine(pickCyberReaction('investigate'));
    if (b) burst('sparks', b.x, b.z);
    play('error');
  };

  const runCode = () => {
    if (running) return;
    setErr(null);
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
      timerRef.current = window.setTimeout(tick, 220);
    };
    tick();
  };

  const stepCode = () => {
    if (running) return;
    setErr(null);
    const next = stepLine + 1;
    if (next >= lines.length) {
      evaluateNow();
      return;
    }
    setStepLine(next);
    play('step');
  };

  const curIdx = CYBER_INCIDENT_ORDER.indexOf(activeId);
  const nextId = curIdx >= 0 && curIdx + 1 < CYBER_INCIDENT_ORDER.length ? CYBER_INCIDENT_ORDER[curIdx + 1] : null;

  return (
    <aside className="terminal card bughunt-panel cyber-panel" role="dialog" aria-label={t('cyber.panelTitle', undefined, 'Cyber Defense')}>
      <header className="term-head">
        <div>
          <small className="mg-kicker">
            {t(TIER_NAMES[tier].key, undefined, TIER_NAMES[tier].fallback)} · {spec.severity.toUpperCase()}
          </small>
          <h3>{t(spec.titleKey, undefined, spec.titleFallback)}</h3>
        </div>
        <button
          className="kit-sq kit-rust"
          onClick={() => {
            useGame.setState({ cyberOpen: false });
            play('click');
          }}
          aria-label={t('common.close', undefined, 'Close')}
        >
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="bughunt-body">
        <div className="cyber-incidents-strip">
          {CYBER_INCIDENT_ORDER.map((id, idx) => (
            <button
              key={id}
              type="button"
              className={`kit kit-sm ${id === activeId ? 'kit-amber' : 'kit-cream'}`}
              onClick={() => {
                useGame.setState({ cyberIncidentId: id });
                play('click');
              }}
            >
              #{idx + 1}
              {world.flags.has(`cyber_fixed_${id}`) ? ' ✓' : ''}
            </button>
          ))}
        </div>

        <p className="bughunt-goal">{t(spec.summaryKey, undefined, spec.summaryFallback)}</p>
        <div className="cyber-meta">
          <span>
            <b>{t('cyber.concept', undefined, 'Concept:')}</b> {t(spec.conceptKey, undefined, spec.conceptFallback)}
          </span>
          <span>
            <b>{t('cyber.source', undefined, 'Suspected Source:')}</b> {spec.attribution}
          </span>
        </div>

        <div className="bughunt-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'scanner'}
            className={`kit kit-sm ${tab === 'scanner' ? 'kit-teal' : 'kit-cream'}`}
            onClick={() => setTab('scanner')}
          >
            {t('cyber.tab.scanner', undefined, 'Network Scanner')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'logs'}
            className={`kit kit-sm ${tab === 'logs' ? 'kit-teal' : 'kit-cream'}`}
            onClick={() => setTab('logs')}
          >
            {t('cyber.tab.logs', undefined, 'Logs & Integrity')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'response'}
            className={`kit kit-sm ${tab === 'response' ? 'kit-teal' : 'kit-cream'}`}
            onClick={() => setTab('response')}
          >
            {t('cyber.tab.response', undefined, 'Response Code')}
          </button>
        </div>

        {tab === 'scanner' && (
          <div className="cyber-list">
            {devices.map((d) => (
              <div key={d.id} className={`cyber-dev status-${d.status}`}>
                <div>
                  <b>{d.name}</b>
                  <small className="muted">
                    {' '}
                    · {d.ip} · {d.status.toUpperCase()}
                  </small>
                </div>
                {d.status !== 'trusted' && (
                  <button type="button" className="kit kit-sm kit-rust" onClick={() => toggleBlockDevice(d.id)}>
                    {d.status === 'blocked'
                      ? t('cyber.unblock', undefined, 'Unblock')
                      : t('cyber.isolate', undefined, 'Block / Isolate')}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'logs' && (
          <div className="cyber-list">
            {spec.integrityCheck && (
              <div className="term-err-box">
                <strong>
                  {t(
                    'cyber.integrityMismatch',
                    spec.integrityCheck,
                    `Integrity Mismatch (${spec.integrityCheck.item}): Recorded ${spec.integrityCheck.recorded} vs Actual ${spec.integrityCheck.actual}`,
                  )}
                </strong>
              </div>
            )}
            {spec.logs.map((l) => (
              <div key={l.id} className={`cyber-log ${l.suspicious ? 'is-suspicious' : ''}`}>
                <small>{l.time}</small> <b>{l.source} → {l.target}:</b> <span>{l.detail}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'response' && (
          <>
            <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
              <b>{t('inc.goalLabel', undefined, 'Goal:')}</b> {t(spec.goalKey, undefined, spec.goalFallback)}
            </p>
            <textarea
              className="inc-code-editor"
              value={code}
              spellCheck={false}
              dir="auto"
              rows={6}
              onChange={(e) => {
                setCode(e.target.value);
                setErr(null);
              }}
              aria-label={t('cyber.editorAria', undefined, 'Cyber defense code editor')}
            />
            {stepLine >= 0 && (
              <div className="inc-step-indicator">
                {t('inc.steppingLine', { line: stepLine + 1, text: lines[stepLine]?.trim() || '…' }, 'Stepping line {line}: {text}')}
              </div>
            )}
            {err && (
              <div className="term-err-box" role="alert">
                <strong>{err}</strong>
                <small className="hub-dbg-line">{settlerLine}</small>
              </div>
            )}
            {showHint && !solved && <p className="mg-hint">{t(spec.hintKey, undefined, spec.hintFallback)}</p>}
            {solved && (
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
              <button
                type="button"
                className="kit kit-cream"
                onClick={() => {
                  setCode(spec.brokenCode);
                  setErr(null);
                  setSolved(false);
                  play('click');
                }}
              >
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
              {solved && nextId && (
                <button
                  type="button"
                  className="kit kit-amber"
                  onClick={() => {
                    useGame.setState({ cyberIncidentId: nextId });
                    play('click');
                  }}
                >
                  {t('inc.nextIncident', undefined, 'Next Incident →')}
                </button>
              )}
            </div>
          </>
        )}

        {tab !== 'response' && (
          <div className="mg-feedback is-info" role="status">
            {settlerLine}
          </div>
        )}
      </div>
    </aside>
  );
}
