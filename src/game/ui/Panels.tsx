import { useState, useSyncExternalStore } from 'react';
import { getAssistantBridge } from '../assistant/assistantBridge';
import {
  AGE_BAND_OPTIONS,
  EXPERIENCE_OPTIONS,
  MAX_PLAYER_NAME_LENGTH,
  type AgeBand,
  type Experience,
} from '../assistant/profile';
import { play, setVolume } from '../audio/sfx';
import { BUILDING_IF_STOPPED, campPageId, campPageType } from '../content/campPages';
import {
  allPages,
  libraryEntry,
  pageOpen,
  type LibraryCategory,
  type LibraryEntry,
} from '../content/library';
import {
  deleteVaultScript,
  duplicateVaultScript,
  loadVault,
  renameVaultScript,
  saveToVault,
  togglePinVaultScript,
  type ScriptScope,
  type VaultScript,
} from '../content/scriptVault';
import { CHAPTER_PRESETS, jumpToChapter, loadGame, quitToTitle, saveGame, saveInfo } from '../session';
import { reportAudienceForAge, reportLabelsForAudience } from '../report/arabicContent';
import {
  clearJournalOnNewGameEnabled,
  clearLearningJournal,
  setClearJournalOnNewGame,
} from '../report/learningJournal';
import { BUILDING_DEFS, BUILDING_PROFESSION, PROFESSION_META, type BuildingType } from '../sim/defs';
import type { Profession } from '../sim/types';
import type { GameWorld } from '../sim/world';
import { LOCALE_OPTIONS, useI18n, type Locale } from '../i18n';
import { useGame } from '../store';
import { focusOn, openCode, openLibrary } from './actions';
import { describeBuilding } from './buildingInfo';
import { BuildingThumbnail, ModelThumb } from './BuildingThumbnail';
import { BUILD_ON_EXAMPLES, explainCodeLine, SECOND_EXAMPLES, type BuildOnExample } from './codeExplainer';
import { ConceptDiagram } from './ConceptDiagram';
import { BUILDING_ICON, PROFESSION_ICON } from './iconMaps';
import { RecipeStrip } from './RecipeStrip';
import { Icon, type IconName } from './Icons';
import { ProgramReplay } from './Replay';
import type { GraphicsQualityPreset } from '../../style/graphicsPresets';

function PanelFrame({
  title,
  icon,
  children,
  wide,
  onClose,
}: {
  title: string;
  icon?: IconName;
  children: React.ReactNode;
  wide?: boolean;
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const close = onClose ?? (() => useGame.setState({ panel: null, buildHighlight: null }));
  return (
    <section className={`sheet card ${wide ? 'sheet-wide' : ''}`} role="dialog" aria-label={title}>
      <header className="sheet-head">
        {icon && <Icon name={icon} size={34} />}
        <h2>{title}</h2>
        <button className="kit-sq kit-rust" onClick={close} aria-label={t('common.close')} title={t('panel.closeEsc')}>
          <Icon name="close" size={18} />
        </button>
      </header>
      <div className="sheet-body">{children}</div>
    </section>
  );
}

// ───────────────────────────── Camp Shop (Buildings & People) ─────────────────────────────

type ShopMainTab = 'buildings' | 'people';
type BuildCategory = 'all' | 'power' | 'survival' | 'industry';

function buildCategory(t: BuildingType): Exclude<BuildCategory, 'all'> {
  if (t === 'solar' || t === 'substation' || t === 'lamp') return 'power';
  if (t === 'water' || t === 'farm' || t === 'shelter') return 'survival';
  return 'industry';
}

const UNLOCK_HINT: Partial<Record<BuildingType, string>> = {
  water: 'Unlocks in Chapter 5',
  farm: 'Build a Water Pump first',
  warehouse: 'Build a Hydro Farm first',
  shelter: 'Build a Warehouse first',
  solar: 'Build a Shelter first',
  workshop: 'Build a Solar Array first',
  comms: 'Unlocks in Chapter 10 (Radio Tower)',
  garage: 'Find Mechanic Jules in Chapter 11',
};

const ROLE_ORDER = ['worker', 'engineer', 'farmer', 'scout', 'mechanic'] as const;

const ROLE_DUTIES: Record<Profession, readonly string[]> = {
  worker: ['Hauls cargo', 'Gathers scrap', 'Stocks sites'],
  engineer: ['Builds sites', 'Workshop crafts', 'Repairs'],
  farmer: ['Hydro Farm', 'Water Pump', 'Keeps camp fed'],
  scout: ['Explores fog', 'Finds beacons', 'Daylight trips'],
  mechanic: ['Vehicle Garage', 'Buggy upgrades', 'Scout Truck'],
};

const ROLE_THUMB: Record<Profession, `role_${Profession}`> = {
  worker: 'role_worker',
  engineer: 'role_engineer',
  farmer: 'role_farmer',
  scout: 'role_scout',
  mechanic: 'role_mechanic',
};

export function BuildMenu({ world }: { world: GameWorld }) {
  const { t: tr } = useI18n();
  useGame((s) => s.version);
  const [tab, setTab] = useState<ShopMainTab>('buildings');
  const [cat, setCat] = useState<BuildCategory>('all');
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const freePlay = useGame((s) => s.director?.s.phase === 'free');
  const materials = world.totalStock('materials');
  const allBuildable = (Object.keys(BUILDING_DEFS) as BuildingType[]).filter(
    (t) => BUILDING_DEFS[t].buildable,
  );
  const isUnlocked = (t: BuildingType) => {
    const d = BUILDING_DEFS[t];
    return freePlay || !d.requires || world.flags.has(d.requires) || world.library.has(d.requires);
  };
  // Sort unlocked buildings first, locked buildings clearly visible right after
  const sortedAll = [...allBuildable].sort((a, b) => Number(isUnlocked(b)) - Number(isUnlocked(a)));
  const types = cat === 'all' ? sortedAll : sortedAll.filter((t) => buildCategory(t) === cat);
  const highlight = useGame((s) => s.buildHighlight);
  const choose = (type: BuildingType) => {
    if (!isUnlocked(type)) {
      const hint =
        type in UNLOCK_HINT
          ? tr(`buildMenu.unlockHint.${type}`, undefined, UNLOCK_HINT[type])
          : tr('buildMenu.lockedFallback');
      const label = tr(`building.${type}.label`, undefined, BUILDING_DEFS[type].label);
      useGame.getState().toast(tr('buildMenu.lockedToast', { label, hint }), 'info');
      play('error');
      return;
    }
    useGame.setState({ placing: { type, rot: 0 }, panel: null, selection: null, buildHighlight: null });
    play('click');
  };
  const toggleFlip = (t: BuildingType) => {
    setFlipped((prev) => ({ ...prev, [t]: !prev[t] }));
    play('click');
  };

  return (
    <PanelFrame title={tr('buildMenu.title')} icon="shop" wide>
      {/* Primary 2-tab switcher: Buildings | People */}
      <div className="bstore-main-tabs" role="tablist" aria-label={tr('buildMenu.sectionsAria')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'buildings'}
          className={`bstore-main-tab ${tab === 'buildings' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('buildings');
            play('click');
          }}
        >
          <Icon name="build" size={20} />
          <span>{tr('buildMenu.buildings')}</span>
          <small>{allBuildable.length}</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'people'}
          className={`bstore-main-tab ${tab === 'people' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('people');
            play('click');
          }}
        >
          <Icon name="people" size={20} />
          <span>{tr('buildMenu.people')}</span>
          <small>{ROLE_ORDER.length}</small>
        </button>
        <span className="bstore-stock">
          <Icon name="materials" size={18} /> <b>{materials}</b>{' '}
          {tr('buildMenu.materialsAvail', { count: materials }).replace(String(materials), '').trim()}
        </span>
      </div>

      {tab === 'people' ? (
        <div className="bstore-roles-grid">
          {ROLE_ORDER.map((role) => {
            const meta = PROFESSION_META[role];
            const roleLabel = tr(`profession.${role}.label`, undefined, meta.label);
            const roleDesc = tr(`profession.${role}.desc`, undefined, meta.roleDesc);
            const count = world.settlers.filter((s) => s.profession === role).length;
            const roleUnlocked =
              freePlay ||
              (role !== 'scout' && role !== 'mechanic') ||
              (role === 'scout' && world.flags.has('scout_unlocked')) ||
              (role === 'mechanic' && world.flags.has('mechanic_unlocked'));
            const how =
              role === 'scout'
                ? tr('buildMenu.roleHow.scout')
                : role === 'mechanic'
                  ? tr('buildMenu.roleHow.mechanic')
                  : tr('buildMenu.roleHow.default');
            return (
              <div key={role} className={`bstore-role-card ${!roleUnlocked ? 'is-locked' : ''}`}>
                <div className="bstore-role-stage">
                  {roleUnlocked ? (
                    <span className="bstore-count">×{count}</span>
                  ) : (
                    <span className="bstore-lock-badge">{tr('buildMenu.locked')}</span>
                  )}
                  <ModelThumb kind={ROLE_THUMB[role]} label={roleLabel} className="bstore-role-img" />
                </div>
                <div className="bstore-role-body">
                  <div className="bstore-role-head">
                    <span className="bstore-role-ico">
                      <Icon name={PROFESSION_ICON[role]} size={20} />
                    </span>
                    <div>
                      <b>{roleLabel}</b>
                      <small>{roleUnlocked ? tr('buildMenu.inCamp', { count }) : tr('buildMenu.lockedRole')}</small>
                    </div>
                  </div>
                  <p className="bstore-role-desc">{roleDesc}</p>
                  <div className="bstore-chips">
                    {ROLE_DUTIES[role].map((duty, idx) => (
                      <span key={duty} className="bstore-chip">
                        {tr(`profession.${role}.duty${idx + 1}`, undefined, duty)}
                      </span>
                    ))}
                  </div>
                  <div className="bstore-role-how">{how}</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="bstore-bar">
            <div className="bstore-cats" role="tablist" aria-label={tr('buildMenu.catAria')}>
              {(
                [
                  ['all', tr('buildMenu.cat.all')],
                  ['survival', tr('buildMenu.cat.survival')],
                  ['power', tr('buildMenu.cat.power')],
                  ['industry', tr('buildMenu.cat.industry')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={cat === id}
                  className={`kit kit-sm ${cat === id ? 'kit-amber' : 'kit-cream'}`}
                  onClick={() => {
                    setCat(id);
                    play('click');
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="bstore-grid">
            {types.map((t) => {
              const d = BUILDING_DEFS[t];
              const bLabel = tr(`building.${t}.label`, undefined, d.label);
              const bInputs = d.io.inputs ? tr(`building.${t}.io.inputs`, undefined, d.io.inputs) : tr('buildMenu.none');
              const bProcess = tr(`building.${t}.io.process`, undefined, d.io.process);
              const bOutputs = tr(`building.${t}.io.outputs`, undefined, d.io.outputs);
              const bRouteTo = tr(`building.${t}.io.routeTo`, undefined, d.io.routeTo);
              const locked = !isUnlocked(t);
              const short = !locked && materials < d.cost;
              const isFlipped = Boolean(flipped[t]);
              const builtCount = world.buildings.filter(
                (b) => b.type === t && b.state === 'operational',
              ).length;
              const reqProf = BUILDING_PROFESSION[t];
              const docPage = campPageId(t);
              return (
                <div
                  key={t}
                  className={`bstore-flip ${isFlipped ? 'is-flipped' : ''} ${highlight === t ? 'is-coached' : ''} ${short ? 'is-short' : ''} ${locked ? 'is-locked' : ''}`}
                >
                  <div className="bstore-flip-inner">
                    {/* FRONT FACE: 3D rendered model + key stats + ! flip button */}
                    <div
                      className="bstore-face bstore-front"
                      role="button"
                      tabIndex={0}
                      onClick={() => choose(t)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          choose(t);
                        }
                      }}
                    >
                      <button
                        type="button"
                        className="bstore-info-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFlip(t);
                        }}
                        title={tr('buildMenu.inspectTitle')}
                        aria-label={tr('buildMenu.inspectAria', { label: bLabel })}
                      >
                        !
                      </button>
                      {locked ? (
                        <span className="bstore-lock-badge">{tr('buildMenu.locked')}</span>
                      ) : (
                        builtCount > 0 && <span className="bstore-count">×{builtCount}</span>
                      )}
                      <div className="bstore-thumb-wrap">
                        <ModelThumb kind={t} label={bLabel} className="bstore-img" />
                      </div>
                      <div className="bstore-front-info">
                        <div className="bstore-title-row">
                          <b>{bLabel}</b>
                          <span className={`cost ${short ? 'is-short' : ''}`}>
                            <Icon name="materials" size={14} /> {d.cost}
                          </span>
                        </div>
                        {locked ? (
                          <div className="bstore-lock-hint">
                            {t in UNLOCK_HINT
                              ? tr(`buildMenu.unlockHint.${t}`, undefined, UNLOCK_HINT[t])
                              : tr('buildMenu.lockedBlueprint')}
                          </div>
                        ) : (
                          <div className="bstore-io-box">
                            <span className="bstore-io-in">
                              <small>{tr('buildMenu.in')}</small> {bInputs}
                            </span>
                            <span className="bstore-io-arrow">→</span>
                            <span className="bstore-io-out">
                              <small>{tr('buildMenu.out')}</small> {bOutputs}
                            </span>
                          </div>
                        )}
                        <div className="bstore-chips">
                          {d.powerKw !== 0 && (
                            <span className={`bstore-chip ${d.powerKw < 0 ? 'is-good' : ''}`}>
                              ⚡ <span className="num-ltr">{d.powerKw < 0 ? `+${-d.powerKw} kW` : `${d.powerKw} kW`}</span>
                            </span>
                          )}
                          {d.storage > 0 && (
                            <span className="bstore-chip is-good">{tr('buildMenu.cap', { n: d.storage })}</span>
                          )}
                          {d.housing > 0 && (
                            <span className="bstore-chip is-good">{tr('buildMenu.beds', { n: d.housing })}</span>
                          )}
                          {reqProf && (
                            <span className="bstore-chip">
                              <Icon name={PROFESSION_ICON[reqProf]} size={13} />{' '}
                              {tr(`profession.${reqProf}.label`, undefined, PROFESSION_META[reqProf].label)}
                            </span>
                          )}
                          {d.programmable && <span className="bstore-chip is-code">{tr('buildMenu.codeChip')}</span>}
                          <span className="bstore-chip is-dim num-ltr">
                            {d.padW}×{d.padD}m
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* BACK FACE: Full Docs-style specs, I/O, footprint, If it stops & Build/Docs actions */}
                    <div className="bstore-face bstore-back">
                      <div className="bstore-back-head">
                        <b>{bLabel}</b>
                        <button
                          type="button"
                          className="bstore-info-btn is-back"
                          onClick={() => toggleFlip(t)}
                          title={tr('buildMenu.backPreview')}
                          aria-label={tr('buildMenu.backPreviewAria', { label: bLabel })}
                        >
                          ↩
                        </button>
                      </div>
                      <p className="bstore-back-desc">{bProcess}</p>
                      <div className="bstore-back-specs">
                        <div>
                          <span>{tr('buildMenu.inputs')}</span>
                          <b>{bInputs}</b>
                        </div>
                        <div>
                          <span>{tr('buildMenu.output')}</span>
                          <b>{bOutputs}</b>
                        </div>
                        <div>
                          <span>{tr('buildMenu.routesTo')}</span>
                          <b>{bRouteTo}</b>
                        </div>
                        <div>
                          <span>{tr('buildMenu.sizePower')}</span>
                          <b className="num-ltr">
                            {d.padW}×{d.padD}m · {d.powerKw < 0 ? `+${-d.powerKw} kW` : `${d.powerKw} kW`}
                          </b>
                        </div>
                      </div>
                      {BUILDING_IF_STOPPED[t] && (
                        <p className="bstore-back-warn">
                          <b>{tr('buildMenu.ifStops')}</b>{' '}
                          {tr(`campPage.${t}.ifStopped`, undefined, BUILDING_IF_STOPPED[t])}
                        </p>
                      )}
                      <div className="bstore-back-actions">
                        <button
                          type="button"
                          className={`kit kit-sm ${locked || short ? 'kit-cream' : 'kit-amber'}`}
                          disabled={locked}
                          onClick={() => choose(t)}
                        >
                          {locked ? tr('buildMenu.locked') : tr('buildMenu.buildCost', { cost: d.cost })}
                        </button>
                        {docPage && (
                          <button
                            type="button"
                            className="kit kit-cream kit-sm"
                            onClick={() => {
                              openLibrary(docPage, true);
                              play('click');
                            }}
                          >
                            {tr('buildMenu.docs')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="tip">{tr('buildMenu.tip')}</p>
        </>
      )}
    </PanelFrame>
  );
}

// ───────────────────────────── Code Repository (P panel) ─────────────────────────────

const PROGRAMMABLE_BUILDINGS: BuildingType[] = ['workshop', 'farm', 'water'];

export function ProgramsPanel({ world }: { world: GameWorld }) {
  const { t, locale } = useI18n();
  useGame((s) => s.version);
  const [tab, setTab] = useState<'scripts' | 'devices'>('devices');
  const [filter, setFilter] = useState<'all' | ScriptScope>('all');
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [vaultVersion, setVaultVersion] = useState(0);

  void vaultVersion;
  const scripts = loadVault().filter((s) => {
    if (filter !== 'all' && s.scope !== filter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return s.name.toLowerCase().includes(q) || s.source.toLowerCase().includes(q);
    }
    return true;
  });

  const programmableBuildings = world.buildings.filter(
    (b) => b.state === 'operational' && PROGRAMMABLE_BUILDINGS.includes(b.type),
  );

  const assignScriptTo = (script: VaultScript, targetKey: string) => {
    if (!targetKey) return;
    const [kind, id] = targetKey.split(':');
    if (kind === 'machine') {
      const p = world.addProgram(script.name, script.source, [id], false, {
        scope: 'machine',
        isTemplate: false,
      });
      world.assignProgram(id, p.id);
      useGame
        .getState()
        .toast(t('programs.assignedToast', { name: script.name, target: world.machine(id)?.name ?? id }), 'good');
      useGame.getState().bump();
      play('click');
    } else if (kind === 'building') {
      const b = world.building(id);
      if (b) {
        b.codeDraft = script.source;
        const res = world.runBuildingCode(b.id, script.source);
        useGame
          .getState()
          .toast(
            res.ok ? t('programs.assignedToast', { name: script.name, target: b.name }) : res.status,
            res.ok ? 'good' : 'warn',
          );
        useGame.getState().bump();
        play(res.ok ? 'click' : 'error');
      }
    }
  };

  const createNewScript = () => {
    const scope: ScriptScope = filter === 'building' ? 'building' : 'machine';
    const created = saveToVault({
      name: t('programs.newScriptName', { scope: t(`programs.scope.${scope}`) }),
      source:
        scope === 'building'
          ? 'craft repair kit\n'
          : 'go to scrap pile\npick up materials\ngo to hub\ndrop all\n',
      scope,
    });
    setVaultVersion((v) => v + 1);
    setRenamingId(created.id);
    setRenameText(created.name);
    play('click');
  };

  return (
    <PanelFrame title={t('programs.title')} icon="programs" wide>
      <div className="manual-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === 'scripts'}
          className={tab === 'scripts' ? 'on' : ''}
          onClick={() => {
            setTab('scripts');
            play('click');
          }}
        >
          {t('programs.savedScripts')} <small>{loadVault().length}</small>
        </button>
        <button
          role="tab"
          aria-selected={tab === 'devices'}
          className={tab === 'devices' ? 'on' : ''}
          onClick={() => {
            setTab('devices');
            play('click');
          }}
        >
          {t('programs.activeDevices')} <small>{world.machines.length + programmableBuildings.length}</small>
        </button>
      </div>

      {tab === 'scripts' ? (
        <div className="repo-body">
          <div className="repo-toolbar">
            <div className="repo-filters" role="group" aria-label={t('programs.filterAria')}>
              {(['all', 'machine', 'building'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`kit kit-sm ${filter === f ? 'kit-amber' : 'kit-cream'}`}
                  onClick={() => setFilter(f)}
                >
                  {t(`programs.filter.${f}`)}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="repo-search"
              placeholder={t('programs.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t('programs.searchAria')}
            />
            <button type="button" className="kit kit-teal kit-sm" onClick={createNewScript}>
              {t('programs.newBtn')}
            </button>
          </div>

          {scripts.length === 0 ? (
            <p className="repo-empty">{t('programs.emptyVault')}</p>
          ) : (
            <ul className="list repo-list">
              {scripts.map((s) => (
                <li key={s.id} className="repo-item">
                  <div className="repo-item-head">
                    {renamingId === s.id ? (
                      <form
                        className="repo-rename"
                        onSubmit={(e) => {
                          e.preventDefault();
                          renameVaultScript(s.id, renameText);
                          setRenamingId(null);
                          setVaultVersion((v) => v + 1);
                        }}
                      >
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="kit kit-teal kit-sm">
                          {t('programs.ok')}
                        </button>
                      </form>
                    ) : (
                      <div className="grow">
                        <b>
                          {s.pinned ? '★ ' : ''}
                          {s.name}
                        </b>
                        <small>
                          {t(`programs.scope.${s.scope}`)} ·{' '}
                          {new Date(s.updatedAt).toLocaleTimeString(locale === 'en' ? 'en-US' : locale, {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </small>
                      </div>
                    )}
                    <button
                      type="button"
                      className="kit kit-cream kit-sm"
                      onClick={() => {
                        togglePinVaultScript(s.id);
                        setVaultVersion((v) => v + 1);
                      }}
                      title={s.pinned ? t('programs.unpin') : t('programs.pin')}
                    >
                      {s.pinned ? t('programs.unpin') : t('programs.pin')}
                    </button>
                    <button
                      type="button"
                      className="kit kit-cream kit-sm"
                      onClick={() => {
                        setRenamingId(s.id);
                        setRenameText(s.name);
                      }}
                    >
                      {t('programs.rename')}
                    </button>
                    <button
                      type="button"
                      className="kit kit-cream kit-sm"
                      onClick={() => {
                        duplicateVaultScript(s.id);
                        setVaultVersion((v) => v + 1);
                        play('click');
                      }}
                    >
                      {t('programs.duplicate')}
                    </button>
                    <button
                      type="button"
                      className="kit kit-rust kit-sm"
                      onClick={() => {
                        deleteVaultScript(s.id);
                        setVaultVersion((v) => v + 1);
                        play('click');
                      }}
                    >
                      {t('programs.delete')}
                    </button>
                  </div>
                  <pre className="repo-preview">{s.source.split('\n').slice(0, 4).join('\n')}</pre>
                  <div className="repo-assign">
                    <label>
                      <span>{t('programs.assignTo')}</span>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          assignScriptTo(s, e.target.value);
                          e.target.value = '';
                        }}
                      >
                        <option value="" disabled>
                          {t('programs.chooseDevice')}
                        </option>
                        {s.scope === 'machine' &&
                          world.machines
                            .filter((m) => m.state !== 'broken' && m.state !== 'malfunction')
                            .map((m) => (
                              <option key={m.id} value={`machine:${m.id}`}>
                                {m.name}
                              </option>
                            ))}
                        {s.scope === 'building' &&
                          programmableBuildings.map((b) => (
                            <option key={b.id} value={`building:${b.id}`}>
                              {b.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <ul className="list">
          {world.machines.map((m) => {
            const p = m.programId ? world.program(m.programId) : undefined;
            return (
              <li key={m.id} className="list-row">
                <span className={`state-dot sd-${m.state}`} />
                <div className="grow">
                  <b>{m.name}</b>
                  <small>
                    {t('programs.scope.machine')} · {p ? p.name : t('programs.noProgram')} ·{' '}
                    {t(`sim.machineState.${m.state}`, undefined, m.state)}
                    {m.stats.trips > 0 ? ` · ${t('programs.delivered', { count: m.stats.delivered })}` : ''}
                  </small>
                </div>
                <button
                  className="kit kit-cream kit-sm"
                  onClick={() => focusOn(world, { kind: 'machine', id: m.id })}
                >
                  {t('programs.find')}
                </button>
                {m.state !== 'broken' && m.state !== 'malfunction' && (
                  <button
                    className="kit kit-cream kit-sm"
                    onClick={() => {
                      useGame.setState({ panel: null });
                      openCode(world, m.id);
                    }}
                  >
                    {t('programs.code')}
                  </button>
                )}
              </li>
            );
          })}
          {programmableBuildings.map((b) => (
            <li key={b.id} className="list-row">
              <span className={`state-dot sd-${b.powered ? 'running' : 'idle'}`} />
              <div className="grow">
                <b>{b.name}</b>
                <small>
                  {t('programs.scope.building')} ·{' '}
                  {b.codeSource ? t('programs.customScript') : t('programs.defaultScript')} ·{' '}
                  {b.codeStatus ?? (b.powered ? t('programs.online') : t('programs.noPower'))}
                </small>
              </div>
              <button
                className="kit kit-cream kit-sm"
                onClick={() => focusOn(world, { kind: 'building', id: b.id })}
              >
                {t('programs.find')}
              </button>
              <button
                className="kit kit-cream kit-sm"
                onClick={() => {
                  useGame.setState({
                    panel: null,
                    selection: { kind: 'building', id: b.id },
                    terminalBuildingId: b.id,
                    terminalMachineId: null,
                  });
                  play('click');
                }}
              >
                {t('programs.code')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </PanelFrame>
  );
}

// ───────────────────────────── Library ─────────────────────────────

type ManualTab = 'camp' | 'code' | 'finds';
const TAB_CATS: Record<ManualTab, LibraryCategory[]> = {
  camp: ['guide'],
  code: ['concept', 'commands'],
  finds: ['insight', 'blueprint'],
};
const tabOf = (cat: LibraryCategory): ManualTab =>
  (Object.keys(TAB_CATS) as ManualTab[]).find((t) => TAB_CATS[t].includes(cat)) ?? 'code';

export function LibraryPanel({ world }: { world: GameWorld }) {
  const { t: tr } = useI18n();
  const selected = useGame((s) => s.libraryEntry);
  const insert = useGame((s) => s.editorInsert);
  const pages = allPages();
  const open = pages.filter((e) => pageOpen(world, e.id));
  const entry = (selected && pageOpen(world, selected) ? libraryEntry(selected) : undefined) ?? open[0];
  const [tab, setTab] = useState<ManualTab>(entry ? tabOf(entry.category) : 'camp');
  const inTab = open.filter((e) => TAB_CATS[tab].includes(e.category));
  const lockedInTab = pages.filter((e) => TAB_CATS[tab].includes(e.category)).length - inTab.length;
  const shown = entry && TAB_CATS[tab].includes(entry.category) ? entry : inTab[0];
  const pick = (id: string) => {
    useGame.setState({ libraryEntry: id });
    play('click');
  };
  return (
    <PanelFrame title={tr('libraryPanel.title')} icon="library" wide>
      <div className="manual-tabs" role="tablist">
        {(Object.keys(TAB_CATS) as ManualTab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={tab === t ? 'on' : ''}
            onClick={() => {
              setTab(t);
              play('click');
            }}
          >
            {tr(`libraryPanel.tab.${t}`)}
            <small>{open.filter((e) => TAB_CATS[t].includes(e.category)).length}</small>
          </button>
        ))}
      </div>
      <div className="library">
        <nav className="lib-index" aria-label={tr('libraryPanel.pagesAria')}>
          {inTab.map((e) => {
            const bt = campPageType(e.id);
            return (
              <button
                key={e.id}
                className={`lib-item lib-${e.category} ${shown?.id === e.id ? 'on' : ''}`}
                onClick={() => pick(e.id)}
              >
                {bt ? (
                  <Icon name={BUILDING_ICON[bt] ?? 'build'} size={18} />
                ) : (
                  e.replay && <Icon name="replay" size={18} />
                )}
                {tr(`library.${e.id}.title`, undefined, e.title)}
              </button>
            );
          })}
          {lockedInTab > 0 && <p className="muted lib-locked">{tr('libraryPanel.moreToFind', { count: lockedInTab })}</p>}
        </nav>
        {shown ? (
          <ManualPage world={world} entry={shown} insert={insert} key={shown.id} />
        ) : (
          <p className="muted">{tr('libraryPanel.empty')}</p>
        )}
      </div>
    </PanelFrame>
  );
}

/** One page: the one-line point first, then something to try, then details on demand. */
function ManualPage({
  world,
  entry,
  insert,
}: {
  world: GameWorld;
  entry: LibraryEntry;
  insert: ((t: string) => void) | null;
}) {
  const { t: tr, tp } = useI18n();
  const bt = campPageType(entry.id);
  const def = bt ? BUILDING_DEFS[bt] : null;
  const built = bt ? world.buildings.filter((b) => b.type === bt && b.state === 'operational') : [];
  const stopped = bt ? built.filter((b) => describeBuilding(world, b).why).length : 0;
  const hasMore = entry.more && world.flags.has(entry.more.unlockFlag);
  const entryTitle = tr(`library.${entry.id}.title`, undefined, entry.title);
  const entrySummary = tr(`library.${entry.id}.summary`, undefined, entry.summary);
  const entryWhen = entry.when ? tr(`library.${entry.id}.when`, undefined, entry.when) : undefined;
  const entrySource = tr(`library.${entry.id}.source`, undefined, entry.source);

  if (bt && def) {
    const bLabel = tr(`building.${bt}.label`, undefined, def.label);
    return (
      <article className="lib-entry lib-bld-page">
        <div className="lib-bld-hero">
          <BuildingThumbnail type={bt} label={bLabel} />
          <div className="lib-bld-meta">
            <div className="lib-bld-title-row">
              <h3>{entryTitle}</h3>
              <span className="lib-camp-badge">
                {tr('libraryPanel.inCamp')} <b>{built.length}</b>
                {stopped > 0 && <em>{tr('libraryPanel.stoppedCount', { count: stopped })}</em>}
              </span>
            </div>
            <p className="lib-summary">{entrySummary}</p>
            <div className="lib-stats">
              {def.cost > 0 && (
                <span className="lib-stat">
                  <Icon name="materials" size={14} /> {tr('libraryPanel.materials', { count: def.cost })}
                </span>
              )}
              {def.powerKw !== 0 && (
                <span className={`lib-stat ${def.powerKw < 0 ? 'is-good' : ''}`}>
                  <Icon name="power" size={14} />{' '}
                  <span className="num-ltr">{def.powerKw < 0 ? `+${-def.powerKw} kW` : `${def.powerKw} kW`}</span>
                </span>
              )}
              {def.storage > 0 && (
                <span className="lib-stat is-good">
                  <Icon name="storage" size={14} /> {tr('libraryPanel.storage', { count: def.storage })}
                </span>
              )}
              {def.housing > 0 && (
                <span className="lib-stat is-good">
                  <Icon name={BUILDING_ICON.shelter ?? 'build'} size={14} />{' '}
                  {tr('libraryPanel.beds', { count: def.housing })}
                </span>
              )}
              {def.jobs > 0 && (
                <span className="lib-stat">
                  <Icon name="people" size={14} /> {tp('libraryPanel.workers', def.jobs)}
                </span>
              )}
              <span className="lib-stat num-ltr">
                {def.padW}×{def.padD}m
              </span>
            </div>
            {built[0] && (
              <button
                className="kit kit-cream kit-sm lib-show-btn"
                onClick={() => {
                  useGame.setState({ panel: null, selection: { kind: 'building', id: built[0].id } });
                  focusOn(world, { kind: 'building', id: built[0].id });
                  play('click');
                }}
              >
                {tr('hud.showOnMap')}
              </button>
            )}
          </div>
        </div>

        <div className="lib-flow-box">
          <div className="lib-flow-head">
            <span>{tr('libraryPanel.howItWorks')}</span>
            <small>
              {tr('libraryPanel.routesTo', {
                target: tr(`building.${bt}.io.routeTo`, undefined, def.io.routeTo),
              })}
            </small>
          </div>
          <RecipeStrip type={bt} size="md" showTag={false} />
        </div>

        <div className="lib-callouts">
          {entryWhen && (
            <div className="lib-callout is-when">
              <b>{tr('libraryPanel.whenToBuild')}</b>
              <p>{entryWhen}</p>
            </div>
          )}
          <div className="lib-callout is-warn">
            <b>{tr('libraryPanel.ifItStops')}</b>
            <p>{tr(`campPage.${bt}.ifStopped`, undefined, BUILDING_IF_STOPPED[bt])}</p>
          </div>
        </div>

        {entry.examples.map((ex, i) => (
          <Example
            key={ex.label}
            label={tr(`library.${entry.id}.ex.${i}`, undefined, ex.label)}
            code={ex.code}
            insert={insert}
          />
        ))}
      </article>
    );
  }

  const primaryExample = entry.examples[0] ?? null;
  const primaryLabel = primaryExample ? tr(`library.${entry.id}.ex.0`, undefined, primaryExample.label) : '';
  const buildOn = BUILD_ON_EXAMPLES[entry.id] ?? null;
  const secondaryExamples =
    entry.examples.length > 1
      ? entry.examples.slice(1).map((ex, i) => ({
          label: tr(`library.${entry.id}.ex.${i + 1}`, undefined, ex.label),
          code: ex.code,
        }))
      : SECOND_EXAMPLES[entry.id]
        ? [
            {
              label: tr(`codeExplainer.second.${entry.id}.label`, undefined, SECOND_EXAMPLES[entry.id].label),
              code: SECOND_EXAMPLES[entry.id].code,
            },
          ]
        : [];
  const isCodeDoc = entry.category === 'concept' || entry.category === 'commands';
  const offset = buildOn ? 1 : 0;

  return (
    <article className="lib-entry">
      <h3>{entryTitle}</h3>
      <p className="lib-summary">{entrySummary}</p>
      {entryWhen && (
        <p className="lib-when">
          <b>{tr('libraryPanel.buildOne')}</b> {entryWhen}
        </p>
      )}
      {entry.replay && (
        <ProgramReplay world={world} code={entry.replay.code} machine={entry.replay.machine} />
      )}

      {/* 1. Full Code First */}
      {primaryExample && (
        <section className="doc-sec">
          {isCodeDoc && (
            <div className="doc-sec-head">
              <span>1</span> {tr('libraryPanel.fullCode')}
            </div>
          )}
          <Example label={primaryLabel} code={primaryExample.code} insert={insert} />
        </section>
      )}

      {/* Optional 2. Adding to Previous Code (Before → After) — right at the top */}
      {buildOn && isCodeDoc && (
        <section className="doc-sec">
          <div className="doc-sec-head">
            <span>2</span> {tr('libraryPanel.addingPrev')}
          </div>
          <BuildOnDiff id={entry.id} guide={buildOn} insert={insert} />
        </section>
      )}

      {/* 2 or 3. Sequential Game Visual Walkthrough */}
      {isCodeDoc && (
        <section className="doc-sec">
          <div className="doc-sec-head">
            <span>{2 + offset}</span> {tr('libraryPanel.stepByStep')}
          </div>
          <ConceptDiagram id={entry.id} />
        </section>
      )}

      {/* 3 or 4. Piece-by-Piece Code Breakdown */}
      {primaryExample && isCodeDoc && (
        <section className="doc-sec">
          <div className="doc-sec-head">
            <span>{3 + offset}</span> {tr('libraryPanel.codeBreakdown')}
          </div>
          <CodeBreakdown code={primaryExample.code} label={primaryLabel} />
        </section>
      )}

      {/* 4 or 5. Second Practical Example */}
      {secondaryExamples.length > 0 && (
        <section className="doc-sec">
          {isCodeDoc && (
            <div className="doc-sec-head">
              <span>{4 + offset}</span> {tr('libraryPanel.anotherExample')}
            </div>
          )}
          {secondaryExamples.map((ex) => (
            <Example key={ex.label} label={ex.label} code={ex.code} insert={insert} />
          ))}
        </section>
      )}

      {entry.mistakes && (
        <div className="lib-mistakes">
          <b>{tr('libraryPanel.watchOut')}</b>
          <ul>
            {entry.mistakes.map((m, i) => (
              <li key={m}>{tr(`library.${entry.id}.mistake.${i}`, undefined, m)}</li>
            ))}
          </ul>
        </div>
      )}
      {(entry.body.length > 0 || hasMore) && (
        <details className="lib-details">
          <summary>{tr('libraryPanel.readMore')}</summary>
          {entry.body.map((p, i) => (
            <p key={i}>{tr(`library.${entry.id}.body.${i}`, undefined, p)}</p>
          ))}
          {hasMore && entry.more && (
            <div className="lib-more">
              <h4>
                {tr('libraryPanel.moreTitle', {
                  title: tr(`library.${entry.id}.more.title`, undefined, entry.more.title),
                })}
              </h4>
              {entry.more.body.map((p, i) => (
                <p key={i}>{tr(`library.${entry.id}.more.body.${i}`, undefined, p)}</p>
              ))}
              {entry.more.examples.map((ex, i) => (
                <Example
                  key={ex.label}
                  label={tr(`library.${entry.id}.more.ex.${i}`, undefined, ex.label)}
                  code={ex.code}
                  insert={insert}
                />
              ))}
            </div>
          )}
        </details>
      )}
      <small className="lib-source">{tr('libraryPanel.found', { source: entrySource })}</small>
    </article>
  );
}

function BuildOnDiff({
  id,
  guide,
  insert,
}: {
  id: string;
  guide: BuildOnExample;
  insert: ((t: string) => void) | null;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const afterCode = guide.after.map((l) => l.code).join('\n');
  const copyAfter = () => {
    void navigator.clipboard?.writeText(afterCode).catch(() => undefined);
    setCopied(true);
    play('click');
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="doc-buildon">
      <div className="doc-buildon-title">{t(`codeExplainer.buildOn.${id}.fromLabel`, undefined, guide.fromLabel)}</div>
      <div className="doc-buildon-col">
        <div className="doc-buildon-col-head is-after">
          <span>
            {t('libraryPanel.fullUpgradedCode')}{' '}
            <em className="doc-diff-legend">{t('libraryPanel.addedLegend')}</em>
          </span>
          <span className="doc-buildon-actions">
            {insert && (
              <button
                type="button"
                className="doc-diff-btn"
                onClick={() => {
                  insert(afterCode);
                  play('click');
                }}
              >
                {t('libraryPanel.insert')}
              </button>
            )}
            <button type="button" className="doc-diff-btn" onClick={copyAfter}>
              {copied ? t('libraryPanel.copied') : t('libraryPanel.copy')}
            </button>
          </span>
        </div>
        <pre className="doc-buildon-code">
          {guide.after.map((line, i) => (
            <span key={i} className={`doc-diff-line ${line.added ? 'is-added' : ''}`}>
              <span className="doc-diff-mark" aria-hidden>
                {line.added ? '+' : ' '}
              </span>
              <span>{line.code || ' '}</span>
            </span>
          ))}
        </pre>
      </div>
      <p className="doc-buildon-tip">
        <b>{t('libraryPanel.whereItGoes')}</b>{' '}
        {t(`codeExplainer.buildOn.${id}.tip`, undefined, guide.tip)}
      </p>
      {guide.watchOut && (
        <p className="doc-buildon-warn">
          <b>{t('libraryPanel.watchOutColon')}</b>{' '}
          {t(`codeExplainer.buildOn.${id}.watchOut`, undefined, guide.watchOut)}
        </p>
      )}
    </div>
  );
}

function CodeBreakdown({ code, label }: { code: string; label: string }) {
  const { t } = useI18n();
  return (
    <ol className="ex-lines" aria-label={t('libraryPanel.breakdownAria', { label })}>
      {code.split('\n').map((raw, idx) => {
        const leadingSpaces = raw.match(/^\s*/)?.[0].length ?? 0;
        const depth = Math.min(2, Math.floor(leadingSpaces / 4));
        const trimmed = raw.trim();
        if (!trimmed) return null;
        return (
          <li key={idx} className={`ex-row is-d${depth}`}>
            <span className="ex-ln">{idx + 1}</span>
            <div className="ex-content">
              <code className="ex-code">{trimmed}</code>
              <span className="ex-arrow" aria-hidden>
                →
              </span>
              <span className="ex-note">{explainCodeLine(raw)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Example({
  label,
  code,
  insert,
}: {
  label: string;
  code: string;
  insert: ((t: string) => void) | null;
}) {
  const { t } = useI18n();
  return (
    <figure className="example">
      <figcaption>
        {label}
        {insert ? (
          <button
            className="kit kit-teal kit-sm"
            onClick={() => {
              insert(`${code}\n`);
              play('click');
            }}
          >
            {t('libraryPanel.useIt')}
          </button>
        ) : (
          <button
            className="kit kit-cream kit-sm"
            onClick={() => {
              void navigator.clipboard?.writeText(code);
              useGame.getState().toast(t('libraryPanel.exampleCopied'), 'info');
            }}
          >
            {t('libraryPanel.copy')}
          </button>
        )}
      </figcaption>
      <pre>{code}</pre>
    </figure>
  );
}

// ───────────────────────────── Settings ─────────────────────────────

export function SettingsPanel({ onClose }: { onClose?: () => void }) {
  const { t, locale, formatPercent } = useI18n();
  const settings = useGame((s) => s.settings);
  const update = useGame((s) => s.updateSettings);
  const profile = useGame((s) => s.profile);
  const updateProfile = useGame((s) => s.updateProfile);
  const [nameDraft, setNameDraft] = useState(profile.name ?? '');
  const [journalCleared, setJournalCleared] = useState(false);
  const [clearOnNew, setClearOnNew] = useState(() => clearJournalOnNewGameEnabled());
  const bridge = getAssistantBridge();
  const assistant = useSyncExternalStore(bridge.subscribe, bridge.getSnapshot, bridge.getSnapshot);

  const commitProfile = (patch: Partial<typeof profile>) => {
    updateProfile(patch);
    getAssistantBridge().sendHello();
  };
  return (
    <PanelFrame title={t('settings.title')} icon="gear" onClose={onClose}>
      <div className="form">
        <label className="field">
          <span>{t('settings.language')}</span>
          <select
            data-testid="settings-language"
            value={settings.locale}
            onChange={(e) => update({ locale: e.target.value as Locale })}
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('settings.textSize')}</span>
          <input
            type="range"
            min={0.85}
            max={1.4}
            step={0.05}
            value={settings.textScale}
            onChange={(e) => update({ textScale: Number(e.target.value) })}
          />
          <em className="num-ltr">{formatPercent(settings.textScale)}</em>
        </label>
        <label className="field">
          <span>{t('settings.volume')}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => {
              const v = Number(e.target.value);
              update({ volume: v });
              setVolume(v);
            }}
          />
          <em className="num-ltr">{formatPercent(settings.volume)}</em>
        </label>
        <label className="field">
          <span>{t('settings.graphics')}</span>
          <select
            value={settings.quality}
            onChange={(e) => update({ quality: e.target.value as GraphicsQualityPreset })}
          >
            <option value="low">{t('settings.quality.low')}</option>
            <option value="medium">{t('settings.quality.medium')}</option>
            <option value="high">{t('settings.quality.high')}</option>
          </select>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => update({ reducedMotion: e.target.checked })}
          />
          <span>{t('settings.reducedMotion')}</span>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.leftDragPan}
            onChange={(e) => update({ leftDragPan: e.target.checked })}
          />
          <span>{t('settings.leftDragPan')}</span>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.edgeScroll}
            onChange={(e) => update({ edgeScroll: e.target.checked })}
          />
          <span>{t('settings.edgeScroll')}</span>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.dyslexicFont}
            onChange={(e) => update({ dyslexicFont: e.target.checked })}
          />
          <span>{t('settings.dyslexicFont')}</span>
        </label>
        <div className="profile-section" data-testid="settings-profile">
          <h4>{t('settings.profileTitle')}</h4>
          <label className="field">
            <span>{t('settings.heroName')}</span>
            <input
              type="text"
              dir="auto"
              maxLength={MAX_PLAYER_NAME_LENGTH}
              placeholder={t('settings.heroPlaceholder')}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => commitProfile({ name: nameDraft })}
            />
          </label>
          <label className="field">
            <span>{t('settings.ageGroup')}</span>
            <select
              value={profile.age_band ?? ''}
              onChange={(e) =>
                commitProfile({
                  age_band: (e.target.value || null) as AgeBand | null,
                })
              }
            >
              <option value="">{t('common.skipped')}</option>
              {AGE_BAND_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(`profile.age.${o.value}`, undefined, o.label)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('settings.codingLevel')}</span>
            <select
              value={profile.experience ?? ''}
              onChange={(e) =>
                commitProfile({
                  experience: (e.target.value || null) as Experience | null,
                })
              }
            >
              <option value="">{t('common.skipped')}</option>
              {EXPERIENCE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(`profile.exp.${o.value}`, undefined, o.label)}
                </option>
              ))}
            </select>
          </label>
          <p className="muted profile-memory-note">{t('settings.memoryNote')}</p>
          <button
            type="button"
            className="kit kit-cream"
            data-testid="settings-forget-memory"
            disabled={assistant.status !== 'connected'}
            title={
              assistant.status === 'connected'
                ? t('settings.clearMemoryHint')
                : t('settings.assistantOffline')
            }
            onClick={() => bridge.forgetMe()}
          >
            {t('settings.clearMemory')}
          </button>
          {assistant.memoryClearedAt !== null && (
            <p className="profile-memory-cleared" role="status" data-testid="settings-memory-cleared">
              {t('settings.memoryCleared')}
            </p>
          )}
          <button
            type="button"
            className="kit kit-cream"
            onClick={() => useGame.setState({ panel: 'parent-report' })}
          >
            {(() => {
              const labels = reportLabelsForAudience(reportAudienceForAge(profile.age_band));
              return locale === 'en' ? labels.buttonEn : labels.buttonAr;
            })()}
          </button>
          <label className="toggle">
            <input
              type="checkbox"
              checked={clearOnNew}
              onChange={(e) => {
                setClearOnNew(e.target.checked);
                setClearJournalOnNewGame(e.target.checked);
              }}
            />
            <span>{t('settings.clearJournalOnNew')}</span>
          </label>
          <button
            type="button"
            className="kit kit-cream"
            onClick={() => {
              clearLearningJournal();
              setJournalCleared(true);
            }}
          >
            {t('settings.clearJournal')}
          </button>
          {journalCleared && <p className="profile-memory-cleared">{t('settings.journalCleared')}</p>}
        </div>
      </div>
      <details className="keys">
        <summary>{t('settings.controls')}</summary>
        <dl>
          <dt>{t('settings.ctrl.rightClick.k')}</dt>
          <dd>{t('settings.ctrl.rightClick.v')}</dd>
          <dt>{t('settings.ctrl.leftClick.k')}</dt>
          <dd>{t('settings.ctrl.leftClick.v')}</dd>
          <dt>{t('settings.ctrl.pan.k')}</dt>
          <dd>{t('settings.ctrl.pan.v')}</dd>
          <dt>{t('settings.ctrl.zoom.k')}</dt>
          <dd>{t('settings.ctrl.zoom.v')}</dd>
          <dt>{t('settings.ctrl.rotate.k')}</dt>
          <dd>{t('settings.ctrl.rotate.v')}</dd>
          <dt>{t('settings.ctrl.speed.k')}</dt>
          <dd>{t('settings.ctrl.speed.v')}</dd>
          <dt>{t('settings.ctrl.panels.k')}</dt>
          <dd>{t('settings.ctrl.panels.v')}</dd>
          <dt>{t('settings.ctrl.buggy.k')}</dt>
          <dd>{t('settings.ctrl.buggy.v')}</dd>
          <dt>{t('settings.ctrl.help.k')}</dt>
          <dd>{t('settings.ctrl.help.v')}</dd>
        </dl>
      </details>
    </PanelFrame>
  );
}

// ───────────────────────────── Chapter Selector (Testing) ─────────────────────────────

export function ChapterSelectPanel({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <PanelFrame title={t('chapters.title')} icon="star" onClose={onClose}>
      <p className="muted" style={{ margin: '0 0 0.65rem' }}>
        {t('chapters.intro')}
      </p>
      <div className="chapter-grid">
        {CHAPTER_PRESETS.map((c) => (
          <button
            key={c.id}
            className="chapter-btn"
            onClick={() => {
              play('boot');
              jumpToChapter(c.id);
            }}
          >
            <b>{t(`chapterPreset.${c.id}.label`, undefined, c.label)}</b>
            <small>{t(`chapterPreset.${c.id}.desc`, undefined, c.desc)}</small>
          </button>
        ))}
      </div>
    </PanelFrame>
  );
}

// ───────────────────────────── Pause menu ─────────────────────────────

export function PauseMenu() {
  const { t, locale } = useI18n();
  const [sub, setSub] = useState<'menu' | 'settings' | 'chapters'>('menu');
  const profile = useGame((s) => s.profile);
  const reportLabels = reportLabelsForAudience(reportAudienceForAge(profile.age_band));
  const info = saveInfo();
  if (sub === 'settings') return <SettingsPanel onClose={() => setSub('menu')} />;
  if (sub === 'chapters') return <ChapterSelectPanel onClose={() => setSub('menu')} />;
  return (
    <div className="modal-scrim">
      <section className="pause card" role="dialog" aria-label={t('pause.title')}>
        <h2>{t('pause.title')}</h2>
        <button className="kit kit-amber kit-wide" onClick={() => useGame.setState({ panel: null })}>
          {t('pause.resume')}
        </button>
        <button className="kit kit-teal kit-wide" onClick={() => setSub('chapters')}>
          {t('pause.chapterSelect')}
        </button>
        <button className="kit kit-cream kit-wide" onClick={() => saveGame()}>
          {t('pause.save')}
        </button>
        <button
          className="kit kit-cream kit-wide"
          disabled={!info}
          onClick={() => loadGame()}
          title={info ? `${info.label}` : t('pause.noSave')}
        >
          {t('pause.load')}
        </button>
        <button className="kit kit-cream kit-wide" onClick={() => setSub('settings')}>
          {t('pause.settings')}
        </button>
        <button
          type="button"
          className="kit kit-teal kit-wide"
          data-testid="open-parent-report"
          onClick={() => useGame.setState({ panel: 'parent-report' })}
        >
          {locale === 'en' ? reportLabels.buttonEn : reportLabels.buttonAr}
        </button>
        <button
          className="kit kit-rust kit-wide"
          onClick={() => {
            saveGame(true);
            quitToTitle();
          }}
        >
          {t('pause.saveAndQuit')}
        </button>
        {info && (
          <small className="muted">
            {t('pause.lastSave', {
              label: info.label,
              date: new Date(info.savedAt).toLocaleString(locale === 'en' ? 'en-US' : locale),
            })}
          </small>
        )}
      </section>
    </div>
  );
}
