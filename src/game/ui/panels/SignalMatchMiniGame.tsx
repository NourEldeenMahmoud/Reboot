import { useEffect, useState } from 'react';
import { play } from '../../audio/sfx';
import { useI18n } from '../../i18n';
import { Icon } from '../Icons';
import {
  generateSignalLevel,
  RECONSTRUCTION_LEVELS,
  reconstructSignal,
  validateReconstruction,
  type FragmentKind,
  type ReconstructionEval,
  type SignalFragment,
  type SignalReconstructionLevel,
} from './signalReconstruction';

function SpectrumBar({
  lines,
  maskedOut = [],
  variant = 'target',
}: {
  lines: readonly number[];
  maskedOut?: readonly number[];
  variant?: 'target' | 'reconstructed' | 'mini';
}) {
  return (
    <div className={`spec-bar is-${variant}`} aria-hidden>
      {lines.map((pos) => (
        <span key={`line-${pos}`} className="spec-line" style={{ left: `${pos}%` }}>
          {variant !== 'mini' && <em className="spec-pos">{pos}</em>}
        </span>
      ))}
      {maskedOut.map((pos) => (
        <span key={`mask-${pos}`} className="spec-line is-masked" style={{ left: `${pos}%` }}>
          {variant !== 'mini' && <em className="spec-pos">✕{pos}</em>}
        </span>
      ))}
    </div>
  );
}

function kindBadgeLabel(kind: FragmentKind): string {
  if (kind === 'mask') return '− MASK';
  if (kind === 'overlap') return '⊕ OVERLAP';
  return '+ ADD';
}

// TODO(polish): Spider-Man (2018) Spectrograph polish — add drag-and-drop fragment placement,
// smoother additive/masking line animations, richer audio cues, and tighter visual alignment ticks.
export function SignalMatchMiniGame({ onFinish, onClose }: { onFinish: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const [levelIdx, setLevelIdx] = useState(0);
  const [level, setLevel] = useState<SignalReconstructionLevel>(() => generateSignalLevel(1));

  const [slots, setSlots] = useState<Array<SignalFragment | null>>(() => new Array(level.slotCount).fill(null));
  const [selectedFragId, setSelectedFragId] = useState<string | null>(() => level.fragments[0]?.id ?? null);
  const [inspected, setInspected] = useState<SignalFragment | null>(() => level.fragments[0] ?? null);
  const [analysis, setAnalysis] = useState<ReconstructionEval | null>(null);
  const [scanning, setScanning] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setShowHint(true), 30_000);
    return () => window.clearTimeout(id);
  }, [levelIdx]);

  const placedIds = new Set(slots.filter((f): f is SignalFragment => Boolean(f)).map((f) => f.id));
  const reconstructed = reconstructSignal(slots);
  const solved = analysis?.status === 'correct';

  const loadLevel = (idx: number) => {
    const next = generateSignalLevel(((idx % 5) + 1) as 1 | 2 | 3 | 4 | 5);
    setLevelIdx(idx);
    setLevel(next);
    setSlots(new Array(next.slotCount).fill(null));
    setSelectedFragId(next.fragments[0]?.id ?? null);
    setInspected(next.fragments[0] ?? null);
    setAnalysis(null);
    setScanning(false);
    setShowHint(false);
    play('click');
  };

  const selectFragment = (frag: SignalFragment) => {
    if (solved) return;
    setSelectedFragId((prev) => (prev === frag.id ? null : frag.id));
    setInspected(frag);
    play('click');
  };

  const clickSlot = (slotIdx: number) => {
    if (solved) return;
    const current = slots[slotIdx];
    const selectedFrag = level.fragments.find((f) => f.id === selectedFragId) ?? null;

    // If a fragment is selected and not already placed elsewhere, place or replace into this slot.
    if (selectedFrag && (!placedIds.has(selectedFrag.id) || current?.id === selectedFrag.id)) {
      if (current?.id === selectedFrag.id) {
        // Clicking the same fragment removes it
        setSlots((prev) => prev.map((f, i) => (i === slotIdx ? null : f)));
        setAnalysis(null);
        play('click');
        return;
      }
      setSlots((prev) => prev.map((f, i) => (i === slotIdx ? selectedFrag : f)));
      const nextAvail = level.fragments.find((f) => f.id !== selectedFrag.id && !placedIds.has(f.id)) ?? null;
      setSelectedFragId(nextAvail?.id ?? null);
      setAnalysis(null);
      play('select');
      return;
    }

    // Otherwise, clicking a filled slot removes its fragment.
    if (current) {
      setSlots((prev) => prev.map((f, i) => (i === slotIdx ? null : f)));
      setSelectedFragId(current.id);
      setInspected(current);
      setAnalysis(null);
      play('click');
    }
  };

  const analyzeSignal = () => {
    if (scanning) return;
    setScanning(true);
    play('run');
    window.setTimeout(() => {
      const res = validateReconstruction(level, slots);
      setAnalysis(res);
      setScanning(false);
      if (res.status === 'correct') {
        play('complete');
      } else {
        play('error');
      }
    }, 450);
  };

  const resetLevel = () => {
    setSlots(new Array(level.slotCount).fill(null));
    setSelectedFragId(level.fragments[0]?.id ?? null);
    setInspected(level.fragments[0] ?? null);
    setAnalysis(null);
    play('click');
  };

  return (
    <>
      <header className="mg-head">
        <div className="mg-head-title-wrap">
          <img
            src="/assets/minigames/signal/optical_sensor.png"
            alt=""
            className="mg-head-icon"
            aria-hidden
          />
          <div>
            <small className="mg-kicker">{t('mg.sig.kicker', undefined, 'Scout Buggy · Signal Analysis')}</small>
            <h3>{t('mg.sig.title', undefined, 'Signal Reconstruction')}</h3>
          </div>
        </div>
        <button className="kit-sq kit-rust" onClick={onClose} aria-label={t('common.close', undefined, 'Close')}>
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="mg-body">
        <div className="mg-stage-bar">
          <span className="mg-stage-pill">{t(level.titleKey, undefined, level.fallbackTitle)}</span>
          <div className="mg-dots" aria-hidden>
            {RECONSTRUCTION_LEVELS.map((lv, i) => (
              <span
                key={lv.id}
                className={`mg-dot ${i < levelIdx || (i === levelIdx && solved) ? 'is-done' : i === levelIdx ? 'is-cur' : ''}`}
              />
            ))}
          </div>
        </div>

        <p className="mg-intro">{t(level.goalKey, undefined, level.fallbackGoal)}</p>

        {/* A. Aligned Holo-Spectrograph (Target stacked 1:1 above Reconstructed) */}
        <section className={`spec-panel spec-holo ${scanning ? 'is-scanning' : ''} ${solved ? 'is-solved' : ''}`} aria-label={t('mg.sig.target', undefined, 'Target Pattern')}>
          <div className="spec-head">
            <span>{t('mg.sig.target', undefined, 'Target Pattern')}</span>
            <small>{level.target.join(' · ')}</small>
          </div>
          <SpectrumBar lines={level.target} variant="target" />
          <div className="spec-head">
            <span>{t('mg.sig.reconstructed', undefined, 'Reconstructed Signal')}</span>
            <small>{reconstructed.result.length > 0 ? reconstructed.result.join(' · ') : '—'}</small>
          </div>
          <SpectrumBar
            lines={reconstructed.result}
            maskedOut={reconstructed.maskedOut}
            variant="reconstructed"
          />
          {scanning && <div className="spec-scan-beam" aria-hidden />}
        </section>

        {/* B & C. Fragment Inventory + Reconstruction Workspace */}
        <div className="spec-layout">
          <section className="spec-inventory" aria-label={t('mg.sig.inventory', undefined, 'Fragment Inventory')}>
            <small className="spec-subhead">{t('mg.sig.inventory', undefined, 'Fragment Inventory')}</small>
            <div className="spec-frag-list">
              {level.fragments.map((frag) => {
                const isUsed = placedIds.has(frag.id);
                const isSel = selectedFragId === frag.id && !isUsed;
                return (
                  <button
                    key={frag.id}
                    type="button"
                    disabled={isUsed || solved}
                    onClick={() => selectFragment(frag)}
                    onMouseEnter={() => setInspected(frag)}
                    className={`spec-frag kind-${frag.kind} ${isSel ? 'is-selected' : ''} ${isUsed ? 'is-used' : ''}`}
                    aria-pressed={isSel}
                  >
                    <div className="spec-frag-top">
                      <b>{t(frag.nameKey, undefined, frag.fallbackName)}</b>
                      <span className={`spec-kind-tag kind-${frag.kind}`}>{kindBadgeLabel(frag.kind)}</span>
                    </div>
                    <SpectrumBar lines={frag.lines} variant="mini" />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="spec-workspace" aria-label={t('mg.sig.workspace', undefined, 'Reconstruction Workspace')}>
            <small className="spec-subhead">
              {t('mg.sig.slotsLabel', { count: level.slotCount }, 'Workspace Slots ({count}) — click to place or remove')}
            </small>
            <div className="spec-slots">
              {slots.map((placed, sIdx) => (
                <button
                  key={sIdx}
                  type="button"
                  disabled={solved}
                  onClick={() => clickSlot(sIdx)}
                  onMouseEnter={() => placed && setInspected(placed)}
                  className={`spec-slot ${placed ? `is-filled kind-${placed.kind}` : 'is-empty'}`}
                >
                  {placed ? (
                    <>
                      <div className="spec-frag-top">
                        <b>{t(placed.nameKey, undefined, placed.fallbackName)}</b>
                        <span className={`spec-kind-tag kind-${placed.kind}`}>{kindBadgeLabel(placed.kind)}</span>
                      </div>
                      <SpectrumBar lines={placed.lines} variant="mini" />
                    </>
                  ) : (
                    <span>{t('mg.sig.emptySlot', { num: sIdx + 1 }, 'Slot {num}')}</span>
                  )}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Fragment Inspector */}
        {inspected && (
          <div className="circuit-inspector" role="status">
            <b>{t(inspected.nameKey, undefined, inspected.fallbackName)}:</b>{' '}
            {t(inspected.descKey, undefined, inspected.fallbackDesc)} ({inspected.lines.join(', ')})
          </div>
        )}

        {/* Analysis Result Feedback */}
        {analysis && (
          <div
            className={`mg-feedback ${analysis.status === 'correct' ? 'is-good' : 'is-warn'}`}
            role="status"
          >
            {analysis.status === 'correct' ? (
              t(level.diagnosisKey, undefined, level.fallbackDiagnosis)
            ) : analysis.status === 'incomplete' ? (
              t(
                'mg.sig.errIncomplete',
                { empty: analysis.emptySlots },
                'Incomplete reconstruction: {empty} slot(s) still need fragments.',
              )
            ) : (
              t(
                'mg.sig.errMismatch',
                {
                  missing: analysis.missing.length > 0 ? analysis.missing.join(', ') : 'none',
                  extra: analysis.extra.length > 0 ? analysis.extra.join(', ') : 'none',
                },
                'Signal mismatch — Missing: {missing} · Extra: {extra}',
              )
            )}
          </div>
        )}

        {showHint && (
          <p className="mg-hint">
            <b>{t('mg.hintPrefix', undefined, 'Hint:')}</b> {t(level.hintKey, undefined, level.fallbackHint)}
          </p>
        )}

        {/* D. Analysis Controls */}
        <div className="mg-actions">
          <button type="button" className="kit kit-cream" disabled={solved} onClick={resetLevel}>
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
          {!solved ? (
            <button type="button" className="kit kit-teal kit-lg" onClick={analyzeSignal}>
              {t('mg.sig.analyze', undefined, 'Analyze Signal')}
            </button>
          ) : levelIdx + 1 < RECONSTRUCTION_LEVELS.length ? (
            <button type="button" className="kit kit-amber kit-lg" onClick={() => loadLevel(levelIdx + 1)}>
              {t('mg.sig.nextLevel', undefined, 'Next Signal →')}
            </button>
          ) : (
            <button type="button" className="kit kit-amber kit-lg" onClick={onFinish}>
              {t('mg.sig.startBuggy', undefined, 'Restore & Start Buggy!')}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
