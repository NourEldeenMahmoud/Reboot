import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { play } from '../audio/sfx';
import { castName } from '../assistant/profile';
import { filmRuntime } from '../cinematic/runtime';
import { t as translate, tp, useI18n } from '../i18n';
import { loadGame, newGame, saveInfo } from '../session';
import { ChapterSelectPanel, SettingsPanel } from './Panels';
import pkg from '../../../package.json';

type Sub = 'none' | 'settings' | 'chapters' | 'credits' | 'confirm-new';

const TIP_KEYS = ['title.tip.1', 'title.tip.2', 'title.tip.3', 'title.tip.4'];

/** "3 min ago" style label for the save slot. */
function ago(ts: number): string {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return translate('common.justNow');
  if (s < 3600) return tp('common.minAgo', Math.round(s / 60));
  if (s < 86400) return tp('common.hourAgo', Math.round(s / 3600));
  return tp('common.dayAgo', Math.round(s / 86400));
}

/** One main-menu entry: the label and a one-line hint. */
function MenuButton({
  label,
  hint,
  primary = false,
  onClick,
}: {
  label: string;
  hint?: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`title-btn ${primary ? 'is-primary' : ''}`} onClick={onClick}>
      <span className="title-btn-text">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <span className="title-btn-arrow" aria-hidden>
        ›
      </span>
    </button>
  );
}

/** The longest the loading veil may cover the menu. */
const VEIL_MAX_MS = 20_000;

/** Branded loading veil shown over the title until the first models finish loading. */
/** Loading has to stay finished this long before the bar may reach 100% (new batches can start). */
const SETTLE_MS = 500;
/** With nothing requested at all (everything cached), wait this long before revealing. */
const EMPTY_SETTLE_MS = 900;
/** The bar never passes this until loading has settled. */
const BAR_CAP = 97;

/**
 * One loading bar from start to finish. Models load in several batches, and each new batch
 * raised the loader's total and pulled the raw percentage back down; the bar shown here only
 * ever moves forward, eases smoothly, and reaches 100% once loading has really settled.
 */
function LoadingVeil() {
  const { active, loaded, total } = useProgress();
  const { t } = useI18n();
  const [tipKey] = useState(() => TIP_KEYS[Math.floor(Math.random() * TIP_KEYS.length)]);
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  // Latest loader state, read by the animation loop below.
  const loader = useRef({ raw: 0, finished: false, empty: true });
  useEffect(() => {
    loader.current = {
      raw: total > 0 ? (loaded / total) * 100 : 0,
      finished: !active && loaded >= total,
      empty: total === 0,
    };
  }, [active, loaded, total]);

  // Ease the bar forward only; it reaches 100% once loading has stayed finished for a moment.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let value = 0;
    let best = 0;
    let finishedSince = -1;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const l = loader.current;
      best = Math.max(best, Math.min(BAR_CAP, l.raw));
      if (!l.finished) finishedSince = -1;
      else if (finishedSince < 0) finishedSince = now;
      const settled = finishedSince >= 0 && now - finishedSince >= (l.empty ? EMPTY_SETTLE_MS : SETTLE_MS);
      const target = settled ? 100 : best;
      if (value < target) value = Math.min(target, value + Math.max(6 * dt, (target - value) * dt * 4));
      // While the last files load (and shaders compile) keep creeping, so the bar never looks stuck.
      else if (!settled && value < BAR_CAP) value += (BAR_CAP - value) * dt * 0.3;
      setShown((prev) => (Math.abs(prev - value) >= 0.5 || (value === 100 && prev !== 100) ? value : prev));
      if (value < 100) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const full = shown >= 100;
  useEffect(() => {
    if (!full) return;
    const t = window.setTimeout(() => setDone(true), 350);
    return () => window.clearTimeout(t);
  }, [full]);
  // Never trap the player behind the veil: if a load stalls, show the menu anyway.
  useEffect(() => {
    const t = window.setTimeout(() => setDone(true), VEIL_MAX_MS);
    return () => window.clearTimeout(t);
  }, []);
  if (done) return null;
  const pct = Math.floor(shown);
  return (
    <div className={`title-loading ${full ? 'is-out' : ''}`} role="status">
      <div className="title-logo title-logo-lg">
        REBOOT<span>{t('title.subtitle')}</span>
      </div>
      <div className="title-loadbar" aria-label={t('title.loadingAria', { pct })}>
        <i style={{ width: `${shown}%` }} />
      </div>
      <small>{t('title.wakingValley', { pct })}</small>
      <p className="title-loading-tip">{t(tipKey)}</p>
    </div>
  );
}

/** Smooth dark crossfade veil behind the menu UI between Title Screen reel cuts. */
function TitleCutVeil() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (ref.current) {
        const a = Math.max(0, Math.min(1, filmRuntime.titleCutFade));
        ref.current.style.opacity = a.toFixed(3);
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);
  return <div ref={ref} className="title-cut-veil" aria-hidden />;
}

function MovieCredits({ onClose }: { onClose: () => void }) {
  const { t, isRtl } = useI18n();
  const [paused, setPaused] = useState(false);
  const [isHandheld] = useState(() => {
    const hasTouch =
      typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const isMobileUA =
      typeof navigator !== 'undefined' &&
      /Mobi|Android|iPhone|iPad|iPod|Tablet/i.test(navigator.userAgent);
    return Boolean(hasTouch && isMobileUA);
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        setPaused((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const castCredits = [
    { name: castName('hub'), subtitle: t('title.credits.cast.hub') },
    { name: castName('ruth'), subtitle: t('title.credits.cast.ruth') },
    { name: castName('teo'), subtitle: t('title.credits.cast.teo') },
    { name: t('cast.nadia.name', undefined, 'Nadia'), subtitle: t('title.credits.cast.nadia') },
    { name: t('cast.jules.name', undefined, 'Jules'), subtitle: t('title.credits.cast.jules') },
    { name: 'Cart-1', subtitle: t('title.credits.cast.cart1') },
    { name: 'Cart-2', subtitle: t('title.credits.cast.cart2') },
  ];

  return (
    <div
      className={`credits-screen ${paused ? 'is-paused' : ''} ${isHandheld ? 'is-handheld' : ''}`}
      data-testid="movie-credits"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-title"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <button
        type="button"
        className="credits-close"
        data-testid="credits-close"
        onClick={onClose}
        aria-label={t('title.credits.close')}
      >
        <span aria-hidden="true">✕</span>
        <span>{t('title.credits.close')}</span>
      </button>

      <div
        className="credits-stage"
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
      >
        <div className="credits-roll">
          <p className="cr-kicker">{t('title.credits.kicker')}</p>
          <h2 id="credits-title" className="cr-title">
            REBOOT
          </h2>
          <p className="cr-tag">{t('title.credits.tag')}</p>
          <span className="cr-diamond" aria-hidden="true" />

          <div className="cr-block cr-team">
            <span className="cr-role">{t('title.credits.creatorsRole')}</span>
            <h3 className="cr-name">Nour Eldeen Mahmoud</h3>
            <h3 className="cr-name">Omar Abo Elkheir Ramadan</h3>
            <h3 className="cr-name">Moamen Mohsen Mosaad</h3>
            <p className="cr-line">{t('title.teamRole')}</p>
          </div>

          <div className="cr-block cr-providers">
            <span className="cr-role">{t('title.thirdParty')}</span>
            <div className="cr-provider-item">
              <h3 className="cr-provider-name">{t('title.credits3d')}</h3>
              <p className="cr-provider-desc">{t('title.credits3dDesc')}</p>
            </div>
            <div className="cr-provider-item">
              <h3 className="cr-provider-name">{t('title.creditsUi')}</h3>
              <p className="cr-provider-desc">{t('title.creditsUiDesc')}</p>
            </div>
            <div className="cr-provider-item">
              <h3 className="cr-provider-name">{t('title.creditsFonts')}</h3>
              <p className="cr-provider-desc">{t('title.creditsFontsDesc')}</p>
            </div>
          </div>

          <div className="cr-block cr-memory">
            <span className="cr-role">{t('title.credits.castRole')}</span>
            <div className="cr-crafts-grid">
              {castCredits.map((member) => (
                <div key={member.name} className="cr-craft-card">
                  <h4 className="cr-craft-title">{member.name}</h4>
                  <p className="cr-craft-sub">{member.subtitle}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="cr-block">
            <span className="cr-role">{t('title.credits.specialThanksRole')}</span>
            <p className="cr-thanks">{t('title.credits.specialThanksMsg')}</p>
          </div>

          <p className="cr-end">{t('title.credits.endLine')}</p>
        </div>
      </div>

      <div className="credits-foot">
        {paused && <span className="credits-paused-pill">{t('title.credits.paused')}</span>}
        <p className="credits-prompt" onClick={onClose}>
          <span className="cp-key">{t('title.credits.promptKey')}</span>
          <span className="cp-touch">{t('title.credits.promptTouch')}</span>
        </p>
      </div>
    </div>
  );
}

export function TitleScreen() {
  const { t } = useI18n();
  const [sub, setSub] = useState<Sub>('none');
  const [leaving, setLeaving] = useState(false);
  const info = saveInfo();
  const navRef = useRef<HTMLElement>(null);

  const go = (fn: () => void) => {
    if (leaving) return;
    play('boot');
    setLeaving(true);
    window.setTimeout(fn, 650);
  };
  const startNew = () => {
    if (info && sub !== 'confirm-new') {
      play('click');
      setSub('confirm-new');
      return;
    }
    go(newGame);
  };

  // Arrow keys move between menu buttons; Escape backs out of sub-screens.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sub !== 'none') {
        setSub('none');
        return;
      }
      if (sub !== 'none' && sub !== 'confirm-new') return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const root = sub === 'confirm-new' ? document.querySelector('.title-confirm') : navRef.current;
      const btns = Array.from(root?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
      if (btns.length === 0) return;
      e.preventDefault();
      const i = btns.indexOf(document.activeElement as HTMLButtonElement);
      const n = e.key === 'ArrowDown' ? (i + 1) % btns.length : (i - 1 + btns.length) % btns.length;
      btns[i < 0 ? 0 : n].focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sub]);

  useEffect(() => {
    if (sub === 'none') navRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    if (sub === 'confirm-new') document.querySelector<HTMLButtonElement>('.title-confirm button')?.focus();
  }, [sub]);

  if (sub === 'settings' || sub === 'chapters') {
    return (
      <div className="title-screen title-sub">
        {sub === 'settings' ? (
          <SettingsPanel onClose={() => setSub('none')} />
        ) : (
          <ChapterSelectPanel onClose={() => setSub('none')} />
        )}
      </div>
    );
  }

  return (
    <div className={`title-screen ${leaving ? 'is-leaving' : ''} ${sub === 'credits' ? 'credits-open' : ''}`}>
      <LoadingVeil />
      <TitleCutVeil />
      <div className="title-vignette" aria-hidden />
      <aside className="title-menu">
        <h1 className="title-logo title-logo-main" data-text="REBOOT">
          REBOOT
          <i className="title-cursor" aria-hidden />
          <span>{t('title.subtitle')}</span>
        </h1>
        <nav className="title-nav" ref={navRef} aria-label={t('title.mainMenuAria')}>
          {info && (
            <MenuButton
              primary
              label={t('title.continue')}
              hint={t('title.continueHint', { label: info.label, ago: ago(info.savedAt) })}
              onClick={() => go(() => loadGame())}
            />
          )}
          <MenuButton
            primary={!info}
            label={t('title.newGame')}
            hint={t('title.newGameHint')}
            onClick={startNew}
          />
          <MenuButton
            label={t('title.chapterSelect')}
            hint={t('title.chapterSelectHint')}
            onClick={() => (play('click'), setSub('chapters'))}
          />
          <MenuButton
            label={t('title.settings')}
            hint={t('title.settingsHint')}
            onClick={() => (play('click'), setSub('settings'))}
          />
          <MenuButton label={t('title.credits')} onClick={() => (play('click'), setSub('credits'))} />
        </nav>
      </aside>

      <footer className="title-foot">
        <span>v{pkg.version}</span>
      </footer>

      {sub === 'confirm-new' && (
        <div className="title-modal" onClick={() => setSub('none')}>
          <div
            className="title-confirm card"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>{t('title.confirmNewTitle')}</h2>
            <p>{t('title.confirmNewBody', { label: info?.label ?? '' })}</p>
            <div className="title-confirm-actions">
              <button className="kit kit-cream" onClick={() => setSub('none')}>
                {t('title.keepSave')}
              </button>
              <button className="kit kit-amber" onClick={() => go(newGame)}>
                {t('title.startNewGame')}
              </button>
            </div>
          </div>
        </div>
      )}

      {sub === 'credits' && <MovieCredits onClose={() => (play('click'), setSub('none'))} />}

      <div className="title-fade" aria-hidden />
    </div>
  );
}
