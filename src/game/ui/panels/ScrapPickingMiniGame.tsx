import { useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../audio/sfx';
import { useI18n } from '../../i18n';
import { shakeCamera } from '../../scene/effects/vfxQueue';
import { Icon } from '../Icons';

export type ScrapRarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export type PileKind = 'materials' | 'supplies';

export interface ScrapItem {
  id: string;
  rarity: ScrapRarity;
  materials: number;
  labelKey: string;
  fallbackLabel: string;
  sprite?: string;
  glint: boolean;
  /** Pile layout coordinates (%) and rotation (deg) so items overlap like a real scrap heap. */
  x: number;
  y: number;
  rot: number;
  z: number;
}

const RARITY_ORDER: Record<ScrapRarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  legendary: 3,
};

const ITEM_POOL: Omit<ScrapItem, 'id' | 'glint' | 'x' | 'y' | 'rot' | 'z'>[] = [
  { rarity: 'common', materials: 1, labelKey: 'mg.scrap.item.bolt', fallbackLabel: 'Rusty bolt', sprite: '/assets/minigames/scrap/bolt.png' },
  { rarity: 'common', materials: 1, labelKey: 'mg.scrap.item.pipe', fallbackLabel: 'Bent pipe', sprite: '/assets/minigames/scrap/pipe.png' },
  { rarity: 'common', materials: 1, labelKey: 'mg.scrap.item.plate', fallbackLabel: 'Scrap plate', sprite: '/assets/minigames/scrap/plate.png' },
  { rarity: 'common', materials: 1, labelKey: 'mg.scrap.item.bracket', fallbackLabel: 'Cracked bracket', sprite: '/assets/minigames/scrap/bracket.png' },
  { rarity: 'uncommon', materials: 4, labelKey: 'mg.scrap.item.coil', fallbackLabel: 'Copper coil', sprite: '/assets/minigames/scrap/coil.png' },
  { rarity: 'uncommon', materials: 4, labelKey: 'mg.scrap.item.gear', fallbackLabel: 'Brass gear', sprite: '/assets/minigames/scrap/gear.png' },
  { rarity: 'uncommon', materials: 4, labelKey: 'mg.scrap.item.relay', fallbackLabel: 'Relay switch', sprite: '/assets/minigames/scrap/relay.png' },
  { rarity: 'rare', materials: 8, labelKey: 'mg.scrap.item.battery', fallbackLabel: 'Battery cell', sprite: '/assets/minigames/scrap/battery.png' },
  { rarity: 'legendary', materials: 12, labelKey: 'mg.scrap.item.core', fallbackLabel: 'MERIDIAN core', sprite: '/assets/minigames/scrap/core.png' },
];

const FOOD_ITEM_POOL: Omit<ScrapItem, 'id' | 'glint' | 'x' | 'y' | 'rot' | 'z'>[] = [
  { rarity: 'common', materials: 1, labelKey: 'mg.food.item.beans', fallbackLabel: 'Canned beans', sprite: '/assets/minigames/food/beans.png' },
  { rarity: 'common', materials: 1, labelKey: 'mg.food.item.bar', fallbackLabel: 'Ration bar', sprite: '/assets/minigames/food/bar.png' },
  { rarity: 'common', materials: 1, labelKey: 'mg.food.item.fruit', fallbackLabel: 'Dried fruit', sprite: '/assets/minigames/food/fruit.png' },
  { rarity: 'common', materials: 1, labelKey: 'mg.food.item.water', fallbackLabel: 'Water flask', sprite: '/assets/minigames/food/water.png' },
  { rarity: 'uncommon', materials: 4, labelKey: 'mg.food.item.honey', fallbackLabel: 'Honey jar', sprite: '/assets/minigames/food/honey.png' },
  { rarity: 'uncommon', materials: 4, labelKey: 'mg.food.item.trail', fallbackLabel: 'Trail pack', sprite: '/assets/minigames/food/trail.png' },
  { rarity: 'uncommon', materials: 4, labelKey: 'mg.food.item.spice', fallbackLabel: 'Spice tin', sprite: '/assets/minigames/food/spice.png' },
  { rarity: 'rare', materials: 8, labelKey: 'mg.food.item.roast', fallbackLabel: 'Preserved roast', sprite: '/assets/minigames/food/roast.png' },
  { rarity: 'legendary', materials: 12, labelKey: 'mg.food.item.mre', fallbackLabel: 'Golden MRE crate', sprite: '/assets/minigames/food/mre.png' },
];

function rollRarity(rng: () => number): ScrapRarity {
  const r = rng();
  if (r < 0.06) return 'legendary';
  if (r < 0.20) return 'rare';
  if (r < 0.48) return 'uncommon';
  return 'common';
}

/**
 * Generates `remainingAmount` random items for a scrap or food pile.
 * Rarities are rolled randomly per item, and item rewards scale with pile size.
 */
export function createScrapPileItems(
  rng: () => number = Math.random,
  remainingAmount = 9,
  pileKind: PileKind = 'materials',
): ScrapItem[] {
  const count = Math.max(0, Math.round(remainingAmount));
  if (count === 0) return [];
  const pool = pileKind === 'supplies' ? FOOD_ITEM_POOL : ITEM_POOL;
  const byRarity: Record<ScrapRarity, typeof pool> = {
    common: pool.filter((p) => p.rarity === 'common'),
    uncommon: pool.filter((p) => p.rarity === 'uncommon'),
    rare: pool.filter((p) => p.rarity === 'rare'),
    legendary: pool.filter((p) => p.rarity === 'legendary'),
  };
  const idPrefix = pileKind === 'supplies' ? 'food' : 'scrap';

  const items: ScrapItem[] = [];
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity(rng);
    const candidates = byRarity[rarity];
    const spec = candidates[Math.floor(rng() * candidates.length)];
    // Mound distribution: denser toward center, spread wider near bottom
    const y = 16 + rng() * 58;
    const spread = 0.55 + (y / 74) * 0.45;
    const cx = (rng() + rng()) / 2 - 0.5;
    const x = 50 + cx * 78 * spread;
    const rot = (rng() - 0.5) * 56;
    const glint =
      rarity === 'legendary' ||
      rarity === 'rare' ||
      (rarity === 'uncommon' && rng() < 0.35) ||
      (rarity === 'common' && rng() < 0.05);
    items.push({
      ...spec,
      materials: spec.materials,
      id: `${idPrefix}-${i}-${Math.floor(rng() * 1e6)}`,
      glint,
      x,
      y,
      rot,
      z: 1 + Math.floor(y),
    });
  }
  return items;
}

function ScrapGlyph({ rarity, pileKind = 'materials' }: { rarity: ScrapRarity; pileKind?: PileKind }) {
  if (pileKind === 'supplies') {
    if (rarity === 'legendary') {
      return (
        <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden>
          <rect x="8" y="10" width="32" height="28" rx="4" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="2.5" />
          <path d="M24 16v16M16 24h16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    }
    if (rarity === 'rare') {
      return (
        <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden>
          <ellipse cx="24" cy="26" rx="14" ry="10" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="2.5" />
          <path d="M18 16c0-3 12-3 12 0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    }
    if (rarity === 'uncommon') {
      return (
        <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden>
          <rect x="13" y="14" width="22" height="22" rx="6" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.5" />
          <line x1="17" y1="14" x2="31" y2="14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden>
        <rect x="12" y="14" width="24" height="20" rx="4" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.5" />
        <line x1="16" y1="22" x2="32" y2="22" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (rarity === 'legendary') {
    return (
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden>
        <polygon points="24,4 42,14 42,34 24,44 6,34 6,14" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="24" cy="24" r="7" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    );
  }
  if (rarity === 'rare') {
    return (
      <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden>
        <rect x="10" y="12" width="28" height="24" rx="4" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="2.5" />
        <path d="M25 16l-5 8h6l-4 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (rarity === 'uncommon') {
    return (
      <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden>
        <circle cx="24" cy="24" r="11" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="24" cy="24" r="4" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden>
      <rect x="8" y="17" width="32" height="14" rx="3" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

export function computeScrapHaul(items: ScrapItem[]): number {
  return items.reduce((sum, item) => sum + item.materials, 0);
}

/** Reveals lower rarities first and the highest-rarity item last. */
export function sortRevealOrder(items: ScrapItem[]): ScrapItem[] {
  return [...items].sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]);
}

export function ScrapPickingMiniGame({
  items,
  pileKind = 'materials',
  remainingAmount,
  maxAmount,
  onGrab,
  onClose,
}: {
  items: ScrapItem[];
  pileKind?: PileKind;
  remainingAmount?: number;
  maxAmount?: number;
  onGrab: (totalMaterials: number, pickedCount: number) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const isFood = pileKind === 'supplies';
  const requiredPicks = Math.min(4, items.length);
  const [selected, setSelected] = useState<string[]>([]);
  const [revealing, setRevealing] = useState(false);
  const [revealStep, setRevealStep] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<{ tone: 'info' | 'good' | 'warn'; text: string }>({
    tone: 'info',
    text: isFood
      ? t('mg.food.init', undefined, 'Pick 4 supply crates from the cache. Glints hint at better rations.')
      : t('mg.scrap.init', undefined, 'Pick 4 scrap items from the dirt. Glints hint at better parts.'),
  });

  // Offer a hint automatically after 30s without completing.
  useEffect(() => {
    const id = window.setTimeout(() => setShowHint(true), 30_000);
    return () => window.clearTimeout(id);
  }, []);

  const selectedItems = useMemo(
    () =>
      selected
        .map((id) => items.find((it) => it.id === id))
        .filter((it): it is ScrapItem => Boolean(it)),
    [selected, items],
  );
  const revealList = useMemo(() => sortRevealOrder(selectedItems), [selectedItems]);
  const totalMaterials = computeScrapHaul(selectedItems);
  const pickedCountRef = useRef(selectedItems.length);
  pickedCountRef.current = selectedItems.length;
  const onGrabRef = useRef(onGrab);
  onGrabRef.current = onGrab;

  useEffect(() => {
    if (!revealing) return;
    if (revealStep >= revealList.length) {
      const doneTimer = window.setTimeout(() => onGrabRef.current(totalMaterials, pickedCountRef.current), 350);
      return () => window.clearTimeout(doneTimer);
    }
    const timer = window.setTimeout(() => {
      const item = revealList[revealStep];
      if (item.rarity === 'legendary') {
        play('unlock');
        shakeCamera(0.45);
      } else if (item.rarity === 'rare') {
        play('objective');
      } else if (item.rarity === 'uncommon') {
        play('select');
      } else {
        play('click');
      }
      setRevealStep((s) => s + 1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [revealing, revealStep, revealList, totalMaterials]);

  const toggleItem = (item: ScrapItem) => {
    if (revealing) return;
    if (selected.includes(item.id)) {
      setSelected((prev) => prev.filter((id) => id !== item.id));
      play('click');
      return;
    }
    if (selected.length >= requiredPicks) {
      play('error');
      setLastFeedback({
        tone: 'warn',
        text: isFood
          ? t('mg.food.max4', undefined, 'You already picked 4 items. Deselect one to swap.')
          : t('mg.scrap.max4', undefined, 'You already picked 4 items. Deselect one to swap.'),
      });
      return;
    }
    setSelected((prev) => [...prev, item.id]);
    const label = t(item.labelKey, undefined, item.fallbackLabel);
    if (item.rarity === 'legendary') {
      play('unlock');
      shakeCamera(0.45);
      setLastFeedback({
        tone: 'good',
        text: isFood
          ? t('mg.food.hubLegendary', { count: item.materials }, 'HUB: "Whoa — a Golden MRE crate! That’s {count} Food!"')
          : t('mg.scrap.hubLegendary', { count: item.materials }, 'HUB: "Whoa — a MERIDIAN core! That’s {count} Materials!"'),
      });
    } else if (item.rarity === 'rare') {
      play('objective');
      setLastFeedback({
        tone: 'good',
        text: isFood
          ? t('mg.food.pickedRare', { label, count: item.materials }, 'Rare find: {label} (+{count} Food)')
          : t('mg.scrap.pickedRare', { label, count: item.materials }, 'Rare find: {label} (+{count} Materials)'),
      });
    } else if (item.rarity === 'uncommon') {
      play('select');
      setLastFeedback({
        tone: 'good',
        text: isFood
          ? t('mg.food.pickedUncommon', { label, count: item.materials }, 'Good rations: {label} (+{count} Food)')
          : t('mg.scrap.pickedUncommon', { label, count: item.materials }, 'Good salvage: {label} (+{count} Materials)'),
      });
    } else {
      play('click');
      setLastFeedback({
        tone: 'info',
        text: isFood
          ? t('mg.food.pickedCommon', { label, count: item.materials }, 'Picked {label} (+{count} Food)')
          : t('mg.scrap.pickedCommon', { label, count: item.materials }, 'Picked {label} (+{count} Materials)'),
      });
    }
  };

  const resetSelection = () => {
    if (revealing) return;
    setSelected([]);
    setLastFeedback({
      tone: 'info',
      text: isFood
        ? t('mg.food.init', undefined, 'Pick 4 supply crates from the cache. Glints hint at better rations.')
        : t('mg.scrap.init', undefined, 'Pick 4 scrap items from the dirt. Glints hint at better parts.'),
    });
    play('click');
  };

  const pileRatio =
    remainingAmount !== undefined && maxAmount !== undefined ? ` · ${Math.round(remainingAmount)}/${Math.round(maxAmount)}` : '';

  return (
    <>
      <header className="mg-head">
        <div>
          <small className="mg-kicker">
            {(isFood ? t('mg.food.kicker', undefined, 'Food Pile · Supplies') : t('mg.scrap.kicker', undefined, 'Scrap Pile · Salvage')) +
              pileRatio}
          </small>
          <h3>{isFood ? t('mg.food.title', undefined, 'Food Picking') : t('mg.scrap.title', undefined, 'Scrap Picking')}</h3>
        </div>
        <button className="kit-sq kit-rust" onClick={onClose} aria-label={t('common.close', undefined, 'Close')}>
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="mg-body">
        <p className="mg-intro">
          {isFood
            ? t('mg.food.instr', undefined, 'Select 4 supply items to carry back. Deliver them to the Camp Supply Crate or Hub to store Food.')
            : t('mg.scrap.instr', undefined, 'Select 4 buried items to carry back. Deliver them to the Camp Supply Crate to earn Materials.')}
        </p>

        <div
          className="scrap-heap"
          role="group"
          aria-label={isFood ? t('mg.food.gridAria', undefined, 'Food items') : t('mg.scrap.gridAria', undefined, 'Scrap items')}
        >
          <div className="scrap-mound-bg" aria-hidden />
          {items.map((item) => {
            const isSel = selected.includes(item.id);
            const revealedIdx = revealList.findIndex((r) => r.id === item.id);
            const isRevealed = revealing && revealedIdx >= 0 && revealedIdx < revealStep;
            return (
              <button
                key={item.id}
                type="button"
                className={`scrap-piece rarity-${item.rarity} ${isSel ? 'is-selected' : ''} ${item.glint && !isSel ? 'has-glint' : ''} ${isRevealed ? 'is-revealed' : ''}`}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  transform: `translate(-50%, -15%) rotate(${item.rot}deg)`,
                  zIndex: item.z,
                }}
                onClick={() => toggleItem(item)}
                aria-pressed={isSel}
              >
                {item.sprite ? (
                  <img
                    src={item.sprite}
                    alt=""
                    width={40}
                    height={40}
                    draggable={false}
                    style={{ imageRendering: 'pixelated', objectFit: 'contain' }}
                    aria-hidden
                  />
                ) : (
                  <ScrapGlyph rarity={item.rarity} pileKind={pileKind} />
                )}
                {item.glint && !isSel && (
                  <span className="scrap-glint-star" aria-hidden>
                    ✦
                  </span>
                )}
                <b className="scrap-name">{t(item.labelKey, undefined, item.fallbackLabel)}</b>
              </button>
            );
          })}
        </div>

        <div className={`mg-feedback is-${lastFeedback.tone}`} role="status">
          {lastFeedback.text}
        </div>

        {showHint && (
          <p className="mg-hint">
            <b>{t('mg.hintPrefix', undefined, 'Hint:')}</b>{' '}
            {t('mg.scrap.hint', undefined, 'Items with a ✦ glint are more likely to be Rare or Legendary. Pick any 4, then click Grab!')}
          </p>
        )}

        <div className="mg-actions">
          <button
            type="button"
            className="kit kit-cream"
            disabled={revealing}
            onClick={resetSelection}
          >
            {t('common.reset', undefined, 'Reset')}
          </button>
          <button
            type="button"
            className="kit kit-cream"
            disabled={revealing}
            onClick={() => {
              setShowHint((h) => !h);
              play('click');
            }}
          >
            {showHint ? t('mg.hideHint', undefined, 'Hide hint') : t('mg.needHint', undefined, 'Need a hint?')}
          </button>
          <button
            type="button"
            className="kit kit-amber kit-lg"
            disabled={requiredPicks === 0 || selected.length !== requiredPicks || revealing}
            onClick={() => {
              setRevealing(true);
              setRevealStep(0);
              play('boot');
            }}
          >
            {revealing
              ? t('mg.scrap.grabbing', { count: totalMaterials }, 'Grabbing (+{count})…')
              : `${t('mg.scrap.grab', { selected: selected.length }, 'Grab ({selected}/4)').replace('/4', `/${requiredPicks}`)}`}
          </button>
        </div>
      </div>
    </>
  );
}
