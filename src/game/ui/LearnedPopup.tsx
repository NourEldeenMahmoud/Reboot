import { useEffect } from 'react';
import { play } from '../audio/sfx';
import { libraryEntry, pageOpen } from '../content/library';
import { useI18n } from '../i18n';
import type { GameWorld } from '../sim/world';
import { useGame } from '../store';
import { openLibrary } from './actions';
import { Icon } from './Icons';
import { doneFlag, LEARNED, seenFlag } from './lessons';

/** Library page for each named idea. */
const LEARNED_PAGE: Record<string, string> = {
  order: 'sequence',
  loop: 'loops',
  variables: 'variables',
  conditions: 'conditionals',
  'program-workshop': 'building-code',
  'func-define': 'functions',
  'func-params': 'parameters',
  'func-return': 'return-values',
  'use-lists': 'lists',
  'catch-error': 'errors',
  'order-explore': 'delegation',
  'order-bring': 'delegation',
  'order-when': 'delegation',
};

/**
 * Unified corner toast that merges LearnedPopup and UnlockBanner into one non-overlapping
 * fixed-corner notification. Never shows two discovery/unlock overlays at once.
 */
export function DiscoveryToast({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const cinematic = useGame((s) => s.cinematic);
  const minigame = useGame((s) => s.minigame);
  const briefOpen = useGame((s) => s.briefOpen);
  const offerDeferred = useGame((s) => s.offerDeferred);
  const chapterComplete = useGame((s) => s.chapterComplete);
  const banner = useGame((s) => s.unlockBanner);
  const director = useGame((s) => s.director);
  const inOffer = director?.s.phase === 'offer';

  const pending = Object.keys(LEARNED).filter(
    (k) => world.flags.has(doneFlag(k)) && !world.flags.has(seenFlag(k)),
  );
  const learnedKey = pending[pending.length - 1];
  const unlockEntry = banner ? libraryEntry(banner.entryId) : undefined;

  const hidden = Boolean(
    cinematic || minigame || briefOpen || (inOffer && !offerDeferred && !chapterComplete && !learnedKey),
  );
  const mode = hidden ? null : learnedKey ? 'learned' : unlockEntry ? 'unlock' : null;

  const dismiss = () => {
    for (const k of pending) world.flags.add(seenFlag(k));
    if (banner) {
      useGame.setState({ unlockBanner: null });
    }
    useGame.getState().bump();
    play('click');
  };

  useEffect(() => {
    if (mode === 'learned') play('objective');
  }, [mode, learnedKey]);

  if (!mode) return null;

  if (mode === 'learned' && learnedKey) {
    const l = LEARNED[learnedKey];
    const word = t(`learned.${learnedKey}.word`, undefined, l.word);
    const text = t(`learned.${learnedKey}.text`, undefined, l.text);
    const page = LEARNED_PAGE[learnedKey];
    return (
      <div className="learned-backdrop" role="dialog" aria-modal="true" aria-label={t('learned.aria', { word })}>
        <div className="learned-pop card">
          <span className="learned-star">
            <Icon name="star" size={32} />
          </span>
          <small>{t('learned.kicker')}</small>
          <h2>{word}</h2>
          <p>{text}</p>
          <div className="learned-actions">
            {page && pageOpen(world, page) && (
              <button
                className="kit kit-cream"
                onClick={() => {
                  dismiss();
                  openLibrary(page, true);
                }}
              >
                {t('learned.openLibrary')}
              </button>
            )}
            <button className="kit kit-teal" onClick={dismiss}>
              {t('learned.gotIt')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'unlock' && unlockEntry) {
    const title = t(`library.${unlockEntry.id}.title`, undefined, unlockEntry.title);
    return (
      <aside className="discovery-toast card" role="status" aria-label={t('learned.unlockAria', { title })}>
        <span className="discovery-icon">
          <Icon name="library" size={28} />
        </span>
        <div className="discovery-body">
          <small className="label">{t('learned.newInLibrary')}</small>
          <b>{title}</b>
        </div>
        <div className="discovery-actions">
          <button
            className="kit kit-cream"
            onClick={() => {
              dismiss();
              openLibrary(unlockEntry.id);
            }}
          >
            {t('learned.open')}
          </button>
          <button className="kit kit-teal" onClick={dismiss} aria-label={t('learned.dismiss')}>
            {t('learned.gotIt')}
          </button>
        </div>
      </aside>
    );
  }

  return null;
}

export { DiscoveryToast as LearnedPopup };
