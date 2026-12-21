import { useRef, useState } from 'react';
import { castName } from '../../assistant/profile';
import { libraryEntry } from '../../content/library';
import { MISSIONS } from '../../content/missions';
import type {
  JourneyAnalytics,
  JourneyEvidencePointer,
  JourneyProjectItem,
} from '../../journey/snapshot';
import { t, useLocale } from '../../i18n';
import {
  buildingTypeLabel,
  libraryTitle,
  missionTitle,
  objectiveText,
} from '../../i18n/content';
import type { EntityRef } from '../../sim/types';
import { Icon } from '../Icons';
import type { JourneyCodePayload } from './JourneyCodeViewer';

function formatJournalPlayTime(seconds: number): string {
  const totalMins = Math.floor(Math.max(0, seconds) / 60);
  if (totalMins < 1) {
    return t('journey.parent.playTimeUnderMin', undefined, 'under 1 min');
  }
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) {
    return t('journey.parent.playTimeHrMin', { hrs, mins }, '{hrs}h {mins}m');
  }
  return t('journey.parent.playTimeMin', { mins }, '{mins} min');
}

function formatDateShort(ts: number, locale: string): string {
  if (!ts) return t('journey.card.unavailable', undefined, 'Unavailable');
  try {
    return new Date(ts).toLocaleString(locale === 'ar-EG' ? 'ar-EG' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return new Date(ts).toLocaleDateString();
  }
}

function objectiveLabel(objectiveId: string): string {
  for (const m of MISSIONS) {
    const found = m.objectives.find((o) => o.id === objectiveId);
    if (found) return objectiveText(found.id, found.text);
  }
  return objectiveId;
}

/**
 * "My Progress" (تقدّمي) tab with Parent Summary, 5 evidence-backed questions,
 * Approved Extra #1 (Review Concept in Library), and Approved Extra #2 (Solved Settler Requests).
 * 100% local: never calls AI endpoints, never sends code, never exposes chat transcripts.
 */
export function JourneyProgressView({
  analytics,
  onClose,
  onOpenCode,
  onOpenConcept,
  onInspectEntity,
}: {
  analytics: JourneyAnalytics;
  onClose: () => void;
  onOpenCode: (payload: JourneyCodePayload) => void;
  onOpenConcept: (entryId: string) => void;
  onInspectEntity: (ref: EntityRef) => void;
}) {
  const locale = useLocale();
  const chapterLabel = locale === 'ar-EG' ? 'فصل' : 'Ch';
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const achievementsRef = useRef<HTMLDivElement>(null);
  const requestsRef = useRef<HTMLDivElement>(null);

  const openProjectCode = (proj: JourneyProjectItem) => {
    onOpenCode({
      title: proj.title,
      subtitle: proj.subtitle,
      sourceTag: t('journey.parent.tagCurrentCode', undefined, 'Current code in save'),
      appliedSource: proj.source,
      draftSource: proj.draftSource,
      statusMessage: proj.statusNote,
    });
  };

  const handleEvidencePointer = (ptr: JourneyEvidencePointer) => {
    if (ptr.kind === 'concept') {
      onOpenConcept(ptr.targetId);
      return;
    }
    if (ptr.kind === 'code') {
      const proj = analytics.projects.find((p) => p.id === ptr.targetId);
      if (proj) openProjectCode(proj);
      return;
    }
    if (ptr.kind === 'mission') {
      setHighlightId(`ach:${ptr.targetId}`);
      achievementsRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      return;
    }
    if (ptr.kind === 'request') {
      setHighlightId(`req:${ptr.targetId}`);
      requestsRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }
  };

  const maxErrorCount = Math.max(1, ...analytics.errorBars.map((b) => b.count));

  return (
    <div className="j-sheet-backdrop" onClick={onClose}>
      <section
        className="card j-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t('journey.prog.title', undefined, 'My Progress & Parent Summary')}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="j-panel-head">
          <Icon name="tier" size={24} />
          <div className="j-panel-head-title">
            <h2>{t('journey.prog.title', undefined, 'My Progress & Parent Summary')}</h2>
            <small>{t('journey.prog.sourcesTitle', undefined, 'Data Sources (Kept Separate)')}</small>
          </div>
          <button
            type="button"
            className="j-close-btn"
            onClick={onClose}
            aria-label={t('common.close', undefined, 'Close')}
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="j-sheet-body">
          {/* Data Sources & Privacy Notice */}
          <div className="j-sources-bar">
            <div className="j-source-pills">
              <span className="j-source-pill">
                <b>{t('journey.prog.sourceSave', undefined, 'Last Local Save')}:</b>{' '}
                {formatDateShort(analytics.saveSource.savedAt, locale)}
              </span>
              <span className="j-source-pill">
                <b>{t('journey.prog.sourceJournal', undefined, 'Device Learning Journal')}:</b>{' '}
                {analytics.journalSource.hasData
                  ? formatJournalPlayTime(analytics.journalSource.totalPlaySeconds)
                  : t('journey.prog.sourceJournalMissing', undefined, 'Unavailable (no journal recorded on this device)')}
              </span>
            </div>
            <span className="j-privacy-pill">
              {t('journey.prog.privacyBadge', undefined, 'Local only · No AI calls · No code sent · No chat transcripts')}
            </span>
          </div>

          <div className="j-callout">
            {t(
              'journey.prog.sourceSeparationNote',
              undefined,
              'The device journal can persist across multiple games and is never automatically attributed to this saved city or merged into a single score.',
            )}
            {analytics.journalSource.olderThanSave && (
              <>
                {' '}
                <b>
                  {t(
                    'journey.prog.journalOlderWarn',
                    undefined,
                    'Note: This device journal started earlier than the current save.',
                  )}
                </b>
              </>
            )}
          </div>

          {/* Parent Summary (100% local, evidence-linked) */}
          <div className="j-section-box j-parent-box">
            <div className="j-skill-head">
              <h3>{t('journey.parent.title', undefined, 'Parent Summary')}</h3>
              <span className="j-tag-pill is-recorded">
                {t('journey.parent.localOnly', undefined, '100% Local Summary')}
              </span>
            </div>
            <p style={{ margin: 0, lineHeight: 1.45 }}>
              {analytics.saveSource.freePlay
                ? t(
                    'journey.parent.saveSummaryFree',
                    {
                      total: analytics.saveSource.totalChapters,
                      requests: analytics.solvedRequests.length,
                    },
                    'Free Play is open. Chapter selection can prefill prior chapters and requests.',
                  )
                : t(
                    'journey.parent.saveSummary',
                    {
                      done: analytics.saveSource.completedChaptersCount,
                      total: analytics.saveSource.totalChapters,
                      requests: analytics.solvedRequests.length,
                    },
                    'Campaign position: {done} of {total} chapters behind you. Chapter selection can prefill prior chapters and requests.',
                  )}
            </p>
            <p style={{ margin: 0, lineHeight: 1.45 }} className="muted">
              {analytics.journalSource.hasData
                ? t(
                    'journey.parent.journalSummary',
                    { time: formatJournalPlayTime(analytics.journalSource.totalPlaySeconds) },
                    'Device journal records {time} total play time across local sessions (kept separate from the saved city).',
                  )
                : t('journey.parent.journalMissing', undefined, 'Device journal time is unavailable.')}
            </p>

            <div>
              <small className="label">{t('journey.parent.evidenceTitle', undefined, 'Jump to Saved Evidence')}</small>
              {analytics.parentEvidencePointers.length > 0 ? (
                <div className="j-evidence-list" style={{ marginTop: '0.4rem' }}>
                  {analytics.parentEvidencePointers.map((ptr) => {
                    const tagClass =
                      ptr.sourceTag === 'recorded_completion'
                        ? 'is-recorded'
                        : ptr.sourceTag === 'current_code'
                          ? 'is-current'
                          : 'is-preview';
                    const tagText =
                      ptr.sourceTag === 'recorded_completion'
                        ? t('journey.parent.tagRecorded', undefined, 'Recorded completion')
                        : ptr.sourceTag === 'current_code'
                          ? t('journey.parent.tagCurrentCode', undefined, 'Current code in save')
                          : ptr.sourceTag === 'library_concept'
                            ? t('journey.parent.tagLibrary', undefined, 'Library reference')
                            : t('journey.parent.tagRequest', undefined, 'Settler request');
                    return (
                      <button
                        key={ptr.id}
                        type="button"
                        className="j-evidence-btn"
                        onClick={() => handleEvidencePointer(ptr)}
                      >
                        <span>
                          {t('journey.parent.viewEvidence', undefined, 'View Evidence')}:{' '}
                          {t(ptr.labelKey, ptr.labelVars)}
                        </span>
                        <span className={`j-tag-pill ${tagClass}`}>{tagText}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p style={{ margin: '0.35rem 0 0' }} className="muted">
                  {t(
                    'journey.parent.noEvidence',
                    undefined,
                    'Save progress after completing a programming mission to link direct evidence here.',
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Q1: Where am I? */}
          <div className="j-section-box">
            <div className="j-skill-head">
              <h3>{t('journey.prog.q1Title', undefined, 'Where am I?')}</h3>
              <span className="j-tag-pill">
                {t('journey.prog.campaignTrack', undefined, 'Campaign (Chapters 1–9)')}
              </span>
            </div>
            {analytics.saveSource.freePlay && (
              <div className="j-callout is-info">
                <b>{t('journey.prog.freePlayBadge', undefined, 'Free Play Active (separate from 9-chapter campaign)')}</b>
              </div>
            )}
            <div className="j-chapters-grid">
              {analytics.chapters.map((ch) => (
                <div key={ch.id} className={`j-ch-tile is-${ch.status}`}>
                  <div className="j-ch-top">
                    <b>{chapterLabel} {ch.number}</b>
                    <span>
                      {ch.status === 'completed'
                        ? t('journey.prog.chCompleted', undefined, 'Completed')
                        : ch.status === 'current'
                          ? t(
                              'journey.prog.chCurrent',
                              { done: ch.doneObjectives, total: ch.totalObjectives },
                              'In Progress ({done}/{total})',
                            )
                          : t('journey.prog.chUpcoming', undefined, 'Upcoming')}
                    </span>
                  </div>
                  <div className="j-ch-title">{missionTitle(ch.id, ch.title)}</div>
                  {ch.mandatoryRequestStatus !== 'none' && (
                    <span
                      className={`j-tag-pill ${ch.mandatoryRequestStatus === 'completed' ? 'is-recorded' : 'is-preview'}`}
                    >
                      {ch.mandatoryRequestStatus === 'completed'
                        ? t('journey.prog.reqLiveDone', undefined, 'Request completed in city')
                        : t('journey.prog.reqPreviewOnly', undefined, 'Request passed in preview')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Q2: What did I learn and apply? + Approved Extra #1 (Review Concept) */}
          <div className="j-section-box">
            <h3>{t('journey.prog.q2Title', undefined, 'What did I learn and apply?')}</h3>
            <div className="j-callout">
              {t(
                'journey.prog.skillReuseCaveat',
                undefined,
                'Using a concept in a later chapter alone does not prove full independence.',
              )}
            </div>
            <div className="j-skills-grid">
              {analytics.skills.map((skill) => {
                const entry = libraryEntry(skill.libraryEntryId);
                const title = entry ? libraryTitle(entry.id, entry.title) : skill.id;
                const statusLabel =
                  skill.status === 'reapplied'
                    ? t('journey.prog.skillReapplied', undefined, 'Used again in a later chapter')
                    : skill.status === 'recorded'
                      ? t('journey.prog.skillRecorded', undefined, 'Recorded in lesson')
                      : t('journey.prog.skillNotYet', undefined, 'Not recorded yet');
                return (
                  <div
                    key={skill.id}
                    className={`j-skill-card ${skill.status !== 'not_yet' ? 'is-active' : ''}`}
                  >
                    <div className="j-skill-head">
                      <b>{title}</b>
                      <span
                        className={`j-tag-pill ${skill.status === 'reapplied' ? 'is-recorded' : skill.status === 'recorded' ? 'is-current' : ''}`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    {skill.saveChapters.length > 0 && (
                      <small>
                        {t(
                          'journey.prog.saveChapters',
                          { list: skill.saveChapters.map((c) => `${chapterLabel} ${c}`).join(', ') },
                          'Save chapters: {list}',
                        )}
                      </small>
                    )}
                    {skill.journalChapters.length > 0 && (
                      <small className="muted">
                        {t(
                          'journey.prog.journalChapters',
                          { list: skill.journalChapters.map((c) => `${chapterLabel} ${c}`).join(', ') },
                          'Device journal chapters: {list}',
                        )}
                      </small>
                    )}
                    <div>
                      {skill.canReviewLibrary ? (
                        <button
                          type="button"
                          className="kit kit-cream kit-sm"
                          onClick={() => onOpenConcept(skill.libraryEntryId)}
                        >
                          {t('journey.prog.reviewConcept', undefined, 'Review Concept')}
                        </button>
                      ) : (
                        <small className="muted">
                          {t('journey.prog.conceptLocked', undefined, 'Locked in this save')}
                        </small>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Q3: What did I do well? */}
          <div className="j-section-box" ref={achievementsRef}>
            <h3>{t('journey.prog.q3Title', undefined, 'What did I do well?')}</h3>
            <div className="j-callout">
              {t(
                'journey.prog.distinctionNote',
                undefined,
                'Current saved code is shown separately from past completions — we do not attribute a mission’s success to current code without a saved link.',
              )}
            </div>
            <div className="j-two-col">
              <div>
                <small className="label">
                  {t('journey.prog.recordedCompletions', undefined, 'Recorded mission completions (from save)')}
                </small>
                {analytics.achievements.length > 0 ? (
                  <div className="j-bar-list" style={{ marginTop: '0.45rem' }}>
                    {analytics.achievements.map((ach) => (
                      <div
                        key={ach.id}
                        className={`j-ach-item ${highlightId === ach.id ? 'is-highlight' : ''}`}
                      >
                        <div>
                          <b>
                            {chapterLabel} {ach.chapter} · {objectiveLabel(ach.objectiveId)}
                          </b>
                          <small className="muted" style={{ display: 'block' }}>
                            {t('journey.prog.runsCount', { runs: ach.runs }, '{runs} run(s)')}
                          </small>
                        </div>
                        <span className="j-tag-pill is-recorded">
                          {t(`journey.prog.help.${ach.helpClass}`)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ margin: '0.45rem 0 0' }}>
                    {t(
                      'journey.prog.noCompletions',
                      undefined,
                      'Unavailable — no completed programming objectives recorded in this save yet.',
                    )}
                  </p>
                )}
              </div>

              <div>
                <small className="label">
                  {t('journey.prog.currentSavedCode', undefined, 'Current player code in this save')}
                </small>
                {analytics.projects.length > 0 ? (
                  <div className="j-bar-list" style={{ marginTop: '0.45rem' }}>
                    {analytics.projects.map((proj) => (
                      <div key={proj.id} className="j-ach-item">
                        <div>
                          <b>{proj.title}</b>
                          <small className="muted" style={{ display: 'block' }}>
                            {proj.subtitle}
                          </small>
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                          <button
                            type="button"
                            className="kit kit-teal kit-sm"
                            onClick={() => openProjectCode(proj)}
                          >
                            {t('journey.prog.viewSavedCode', undefined, 'View Code')}
                          </button>
                          {proj.ref && (
                            <button
                              type="button"
                              className="kit kit-cream kit-sm"
                              onClick={() => onInspectEntity(proj.ref!)}
                            >
                              {t('journey.prog.openInCity', undefined, 'Show in City')}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ margin: '0.45rem 0 0' }}>
                    {t(
                      'journey.prog.noProjects',
                      undefined,
                      'No player-authored code saved yet (templates and prologue scripts are excluded).',
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Q4 (Practice) & Q5 (Help) */}
          <div className="j-two-col">
            <div className="j-section-box">
              <div className="j-skill-head">
                <h3>{t('journey.prog.q4Title', undefined, 'Where do I need practice?')}</h3>
                <span className="j-tag-pill">
                  {t('journey.prog.errorsSourceTag', undefined, 'Source: Device Learning Journal')}
                </span>
              </div>
              {analytics.errorBars.length > 0 ? (
                <div className="j-bar-list">
                  {analytics.errorBars.map((bar) => (
                    <div key={bar.category} className="j-bar-row">
                      <div className="j-bar-row-top">
                        <span>{t(`journey.prog.err.${bar.category}`)}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <b>{bar.count}</b>
                          {bar.canReviewLibrary && (
                            <button
                              type="button"
                              className="kit kit-cream kit-sm"
                              onClick={() => onOpenConcept(bar.reviewLibraryId)}
                            >
                              {t('journey.prog.reviewConcept', undefined, 'Review Concept')}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className={`j-meter ${bar.isResourceBottleneck ? 'is-amber' : 'is-rust'}`}>
                        <i style={{ width: `${Math.max(12, Math.round((bar.count / maxErrorCount) * 100))}%` }} />
                      </div>
                      {bar.isResourceBottleneck && (
                        <small className="muted">
                          {t(
                            'journey.prog.storageFullCaveat',
                            undefined,
                            'Storage full is a city resource bottleneck, not necessarily a coding mistake.',
                          )}
                        </small>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted" style={{ margin: 0 }}>
                  {t(
                    'journey.prog.noErrors',
                    undefined,
                    'Unavailable — no recorded coding errors in the device journal.',
                  )}
                </p>
              )}
            </div>

            <div className="j-section-box">
              <h3>{t('journey.prog.q5Title', undefined, 'How much help did I use?')}</h3>
              {analytics.helpSummary.classifiedTotal > 0 ? (
                <>
                  <small>
                    {t(
                      'journey.prog.helpDenominatorShort',
                      { total: analytics.helpSummary.classifiedTotal },
                      'Recorded classified programming missions: {total}',
                    )}
                  </small>
                  <div className="j-help-stack" role="img" aria-label={t('journey.prog.q5Title')}>
                    {analytics.helpSummary.buckets
                      .filter((b) => b.count > 0)
                      .map((b) => (
                        <span
                          key={b.key}
                          className={`j-help-seg is-${b.key}`}
                          style={{
                            width: `${(b.count / analytics.helpSummary.classifiedTotal) * 100}%`,
                          }}
                          title={`${t(`journey.prog.help.${b.key}`)}: ${b.count}/${analytics.helpSummary.classifiedTotal}`}
                        />
                      ))}
                  </div>
                  <div className="j-help-legend">
                    {analytics.helpSummary.buckets.map((b) => (
                      <div key={b.key} className="j-help-legend-item">
                        <span>
                          <i className={`j-dot is-${b.key}`} />
                          {t(`journey.prog.help.${b.key}`)}
                        </span>
                        <b>
                          {b.count}/{analytics.helpSummary.classifiedTotal}
                          {b.pct !== null ? ` (${b.pct}%)` : ''}
                        </b>
                      </div>
                    ))}
                  </div>
                  {!analytics.helpSummary.showPercent && (
                    <small className="muted">
                      {t(
                        'journey.prog.helpFewDataNote',
                        undefined,
                        'Percentage hidden until at least 3 classified programming missions are completed.',
                      )}
                    </small>
                  )}
                </>
              ) : (
                <p className="muted" style={{ margin: 0 }}>
                  {t(
                    'journey.prog.helpNoData',
                    undefined,
                    'Unavailable — no classified programming completions in this save yet.',
                  )}
                </p>
              )}

              {analytics.helpSummary.unclassifiedCount > 0 && (
                <div className="j-callout">
                  {t(
                    'journey.prog.helpUnclassified',
                    { count: analytics.helpSummary.unclassifiedCount },
                    'Legacy / unclassified completions (shown separately): {count}',
                  )}
                </div>
              )}

              {/* Separate Device Journal Counters */}
              <div className="j-callout">
                <b>{t('journey.prog.journalCountersTitle', undefined, 'Separate Device Journal Counters')}</b>
                <div className="j-kv-row">
                  <span>{t('journey.prog.hubQuestionsCount', undefined, 'HUB questions (device journal)')}</span>
                  <b>
                    {analytics.helpSummary.journalHubQuestions !== null
                      ? analytics.helpSummary.journalHubQuestions
                      : t('journey.card.unavailable', undefined, 'Unavailable')}
                  </b>
                </div>
                <div className="j-kv-row">
                  <span>{t('journey.prog.manualHintsCount', undefined, 'Manual hints (device journal)')}</span>
                  <b>
                    {analytics.helpSummary.journalManualHints !== null
                      ? analytics.helpSummary.journalManualHints
                      : t('journey.card.unavailable', undefined, 'Unavailable')}
                  </b>
                </div>
              </div>

              <small className="muted" style={{ lineHeight: 1.4 }}>
                {t(
                  'journey.prog.helpHonestyNote',
                  undefined,
                  'Mission help levels are distinct from HUB question counts. Asking about a concept does not reduce independence, and a question before a later success does not prove HUB fixed the error. No AI dependency percentage is computed.',
                )}
              </small>
            </div>
          </div>

          {/* Approved Extra #2: Solved Settler Requests */}
          <div className="j-section-box" ref={requestsRef}>
            <h3>{t('journey.prog.requestsTitle', undefined, 'Solved Settler Requests')}</h3>
            {analytics.solvedRequests.length > 0 ? (
              <>
                <small className="muted">
                  {t(
                    'journey.prog.reqBuildingNote',
                    undefined,
                    'Linked by building type only (not attributed to a specific building instance).',
                  )}
                </small>
                <div className="j-requests-grid">
                  {analytics.solvedRequests.map((req) => {
                    const speakerName =
                      req.speaker === 'nadia'
                        ? t('cast.nadia.name', undefined, 'Nadia')
                        : castName(req.speaker);
                    return (
                      <div
                        key={req.id}
                        className={`j-req-card ${highlightId === `req:${req.id}` ? 'is-highlight' : ''}`}
                      >
                        <div className="j-skill-head">
                          <b>
                            {chapterLabel} {req.chapter} · {speakerName}
                          </b>
                          <span
                            className={`j-tag-pill ${req.status === 'completed' ? 'is-recorded' : 'is-preview'}`}
                          >
                            {req.status === 'completed'
                              ? t('journey.prog.reqStatusCompleted', undefined, 'Completed in City')
                              : t('journey.prog.reqStatusPreview', undefined, 'Passed in Preview')}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.4 }}>
                          {locale === 'ar-EG' ? req.promptAr : req.promptEn}
                        </p>
                        <small className="muted">
                          {t(
                            'journey.prog.reqBuildingType',
                            { label: buildingTypeLabel(req.buildingType) },
                            'Related building type: {label}',
                          )}
                        </small>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                {t('journey.prog.requestsEmpty', undefined, 'No settler requests solved in this save yet.')}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
