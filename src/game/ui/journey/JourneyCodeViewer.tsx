import { useMemo } from 'react';
import { highlightRebootSource } from '../../journey/syntaxHighlight';
import { t, useCodeLanguage, useLocale } from '../../i18n';
import { Icon } from '../Icons';

export interface JourneyCodePayload {
  title: string;
  subtitle?: string;
  sourceTag?: string;
  appliedSource: string;
  draftSource?: string;
  statusMessage?: string;
}

function CodeBlock({
  heading,
  source,
}: {
  heading: string;
  source: string;
}) {
  const codeLang = useCodeLanguage();
  const lines = useMemo(() => highlightRebootSource(source, codeLang), [source, codeLang]);

  return (
    <div className="j-code-block">
      <div className="j-code-header">
        <span>{heading}</span>
        <span>
          {codeLang === 'ar'
            ? t('journey.code.langAr', undefined, 'Arabic code')
            : t('journey.code.langEn', undefined, 'English code')}
        </span>
      </div>
      <div className="j-code-lines">
        {lines.map((line) => (
          <div key={line.lineNumber} className="j-code-row">
            <span className="j-code-ln">{line.lineNumber}</span>
            <pre className="j-code-src" dir={codeLang === 'ar' ? 'rtl' : 'ltr'}>
              {line.tokens.length === 0 ? (
                ' '
              ) : (
                line.tokens.map((tok, i) => (
                  <span key={i} className={`j-tok-${tok.kind}`}>
                    {tok.text}
                  </span>
                ))
              )}
            </pre>
            <span className="j-code-explain">{line.explanation}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Read-only code viewer with REBOOT syntax coloring and plain-language line explanations.
 * Never mounts an editable terminal, never executes code, and returns to the exact previous view.
 */
export function JourneyCodeViewer({
  payload,
  onClose,
}: {
  payload: JourneyCodePayload;
  onClose: () => void;
}) {
  useLocale();
  const hasApplied = payload.appliedSource.trim().length > 0;
  const hasDraft = Boolean(
    payload.draftSource && payload.draftSource.trim().length > 0 && payload.draftSource.trim() !== payload.appliedSource.trim(),
  );

  return (
    <div className="j-sheet-backdrop" onClick={onClose}>
      <section
        className="card j-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t('journey.code.title', undefined, 'Code View (Read-Only)')}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="j-panel-head">
          <Icon name="programs" size={24} />
          <div className="j-panel-head-title">
            <h2>{payload.title}</h2>
            <small>
              {[payload.subtitle, payload.sourceTag].filter(Boolean).join(' · ') ||
                t('journey.code.title', undefined, 'Code View (Read-Only)')}
            </small>
          </div>
          <button type="button" className="kit kit-cream kit-sm" onClick={onClose}>
            {t('journey.code.backToCard', undefined, 'Back to Card')}
          </button>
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
          <div className="j-callout is-info">
            {t('journey.code.readOnlyNotice', undefined, 'Read-only preview — no execution or automatic grading runs here.')}
            {' · '}
            {t('journey.card.codeCaveat', undefined, 'Having code alone does not prove it succeeded or was written from scratch.')}
          </div>

          {payload.statusMessage && (
            <div className="j-kv-row">
              <span>{t('journey.card.lastStatus', undefined, 'Last status')}</span>
              <b>{payload.statusMessage}</b>
            </div>
          )}

          {hasApplied ? (
            <CodeBlock
              heading={t('journey.code.appliedSection', undefined, 'Applied Code')}
              source={payload.appliedSource}
            />
          ) : !hasDraft ? (
            <div className="j-callout">
              {t('journey.code.empty', undefined, 'No code saved for this item.')}
            </div>
          ) : null}

          {hasDraft && payload.draftSource && (
            <>
              <div className="j-callout is-warn">
                <b>{t('journey.card.unrunDraftTitle', undefined, 'Unrun edits')}</b>
                {t('journey.card.unrunDraftNote', undefined, 'Edited in the terminal, not run yet when saved.')}
              </div>
              <CodeBlock
                heading={t('journey.code.draftSection', undefined, 'Unrun Edits')}
                source={payload.draftSource}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}
