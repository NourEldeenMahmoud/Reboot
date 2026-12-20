import { useEffect, useState } from 'react';
import { castName, interpolateHero } from '../assistant/profile';
import { play } from '../audio/sfx';
import { CAST } from '../content/cast';
import type { DirectorView, HighlightId, ObjectiveAction } from '../content/missions';
import { tp, useI18n } from '../i18n';
import { BALANCE, BUILDING_DEFS, PROFESSION_META, RESOURCE_LABEL, RESOURCES } from '../sim/defs';
import type { DialogueLine, EntityRef, Profession, SettlerJob } from '../sim/types';
import { GameWorld } from '../sim/world';
import { useGame, type Panel } from '../store';
import { useCoachHighlight } from './coach';
import { focusOn, openCode, openLibrary, openPanel, showObjectiveOnMap, togglePause } from './actions';
import { BUILDING_ICON, PROFESSION_ICON, RESOURCE_ICON } from './iconMaps';
import { Icon, type IconName } from './Icons';
import { doneFlag, LEARNED, seenFlag } from './lessons';

const TIER_LABEL = { none: 'Ruins', camp: 'Camp', outpost: 'Outpost' } as const;

// ───────────────────────────── Top bar ─────────────────────────────

function Stat({
  icon,
  value,
  label,
  title,
  tone,
  sub,
}: {
  icon: IconName;
  value: React.ReactNode;
  label: string;
  title: string;
  tone?: 'warn' | 'good';
  sub?: React.ReactNode;
}) {
  return (
    <div className={`stat ${tone ? `is-${tone}` : ''}`} title={title}>
      <span className="stat-icon">
        <Icon name={icon} size={30} />
      </span>
      <span className="stat-body">
        <b>{value}</b>
        <small>{sub ?? label}</small>
      </span>
    </div>
  );
}

/** Days of Food left at the current rate, or null when nobody eats yet. */
function foodDays(world: GameWorld): number | null {
  const perDay = world.settlers.length * BALANCE.supplyPerSettlerPerDay;
  if (perDay <= 0) return null;
  return world.totalStock('supplies') / perDay;
}

/**
 * ⏭ Fast-forward to night (by day) or to morning (by night). The camp keeps running at high speed
 * and stops early when something important happens. Glows when the current step waits for that time.
 */
function SkipTimeButton({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  const skipTo = useGame((s) => s.skipTo);
  const director = useGame((s) => s.director);
  const night = world.isNightNow();
  const target: 'night' | 'morning' = night ? 'morning' : 'night';
  const wanted = director?.view(world).objectives.some((o) => o.current && !o.done && o.waitFor === target);
  if (skipTo) {
    return (
      <button
        type="button"
        className="kit kit-amber skip-btn is-running"
        onClick={() => {
          useGame.setState({ skipTo: null });
          play('click');
        }}
        title={t('hud.stopSkip')}
      >
        ⏩ {skipTo === 'night' ? '🌙' : '☀️'} <small>{t('hud.stop')}</small>
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`kit ${wanted ? 'kit-amber bt-pulse' : 'kit-steel'} skip-btn`}
      onClick={() => {
        if (world.paused) world.resume();
        useGame.setState({ skipTo: target });
        play('click');
      }}
      title={night ? t('hud.skipToMorning') : t('hud.skipToNight')}
      aria-label={night ? t('hud.skipToMorningAria') : t('hud.skipToNightAria')}
    >
      ⏭ {night ? '☀️' : '🌙'}
    </button>
  );
}

/** Crew by fixed job with custom REBOOT role icons; a needed job with 0 crew turns red. Opens People panel. */
function CrewChips({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  const jobs: Profession[] = ['worker', 'engineer', 'farmer', 'scout', 'mechanic'];
  const working = world.settlers.filter((s) => s.canWork);
  if (working.length === 0) {
    return (
      <Stat
        icon="people"
        value={world.settlers.length}
        label={t('hud.crew')}
        title={tp('hud.settlersCount', world.settlers.length)}
      />
    );
  }
  const needed = (p: Profession) =>
    world.logisticsEnabled() &&
    (p === 'worker' ||
      (p === 'engineer' &&
        world.buildings.some((b) => b.state === 'construction' || b.type === 'workshop')) ||
      (p === 'farmer' && world.buildings.some((b) => b.type === 'farm' || b.type === 'water')));
  const visible = jobs
    .map((p) => ({ p, n: working.filter((s) => s.profession === p).length }))
    .filter(({ p, n }) => n > 0 || needed(p));
  const anyMissing = visible.some(({ n }) => n === 0);
  return (
    <button
      type="button"
      className={`stat crew-pill ${anyMissing ? 'is-warn' : ''}`}
      onClick={() => openPanel('report')}
      title={t('hud.crewTitle')}
      aria-label={t('hud.crewAria')}
    >
      {visible.map(({ p, n }) => (
        <span
          key={p}
          className={`crew-item ${n === 0 ? 'is-miss' : ''}`}
          title={t('hud.crewItemTitle', {
            role: t(`profession.${p}.label`, undefined, PROFESSION_META[p].label),
            n,
            desc: t(`profession.${p}.desc`, undefined, PROFESSION_META[p].roleDesc),
          })}
        >
          <Icon name={PROFESSION_ICON[p]} size={20} />
          <b>{n}</b>
        </span>
      ))}
    </button>
  );
}

export function TopBar({ world }: { world: GameWorld }) {
  const { t, formatNumber } = useI18n();
  useGame((s) => s.version);
  const speed = useGame((s) => s.speed);
  const [infoOpen, setInfoOpen] = useState(false);
  const used = world.storageUsed();
  const cap = world.storageCapacity();
  const power = world.power;
  const short = power.demand > power.produced;
  const water = world.water;
  const waterShort = water.demand > water.produced;
  const hours = world.clockHours;
  const hh = Math.floor(hours);
  const mm = Math.floor((hours - hh) * 60);
  const housing = world.housingCapacity();
  const days = foodDays(world);
  const farming =
    world.hasWaterSupply() &&
    world.buildings.some((b) => b.type === 'farm' && b.state === 'operational' && b.powered);
  const hungryCount = world.settlers.filter((s) => s.hungry).length;
  const workerCount = world.settlers.filter((s) => s.canWork).length;
  const morale = world.settlers.length > 0 ? Math.round(world.averageMorale()) : null;
  return (
    <header className="topbar" role="status">
      <div className="tb-group">
        {RESOURCES.map((k) => {
          const resLabel = t(`resource.${k}`, undefined, RESOURCE_LABEL[k]);
          return (
            <Stat
              key={k}
              icon={RESOURCE_ICON[k]}
              value={formatNumber(world.totalStock(k))}
              label={resLabel}
              title={
                k === 'repairKits'
                  ? t('hud.repairKitsTitle')
                  : t('hud.resourceInStorage', { label: resLabel })
              }
              tone={k === 'supplies' && (hungryCount > 0 || (days !== null && days < 0.6)) ? 'warn' : undefined}
              sub={
                k === 'supplies' && hungryCount > 0 ? (
                  <>{t('hud.hungry')}</>
                ) : k === 'supplies' && days !== null ? (
                  <>
                    {farming && <span className="up">▲</span>}
                    {days >= 10 ? t('hud.plenty') : t('hud.daysShort', { days: days.toFixed(1) })}
                  </>
                ) : undefined
              }
            />
          );
        })}
        {cap > 0 && (
          <Stat
            icon="storage"
            value={`${used}/${cap}`}
            label={t('hud.store')}
            title={t('hud.storeTitle')}
            tone={used >= cap ? 'warn' : undefined}
          />
        )}
      </div>
      <div className="tb-group">
        <div className={`stat stat-power ${short ? 'is-warn' : ''}`} title={t('hud.powerTitle')}>
          <span className="stat-icon">
            <Icon name="power" size={28} />
          </span>
          <span className="stat-body">
            <b className="num-ltr">
              {Math.round(power.demand)}/{Math.round(power.produced)} kW
            </b>
            <span className="power-bar">
              <i
                style={{
                  width: `${power.produced > 0 ? Math.min(100, (power.demand / power.produced) * 100) : 0}%`,
                }}
              />
            </span>
          </span>
        </div>
        {power.batteryCap > 0 &&
          (() => {
            const pct = Math.round((power.batteryStored / power.batteryCap) * 100);
            const arrow = power.batteryFlowKw > 0.5 ? ' ↑' : power.batteryFlowKw < -0.5 ? ' ↓' : '';
            const flow =
              power.batteryFlowKw > 0.5
                ? t('hud.batteryCharging', { kw: Math.round(power.batteryFlowKw) })
                : power.batteryFlowKw < -0.5
                  ? t('hud.batteryDischarging', { kw: Math.round(power.batteryFlowKw) })
                  : t('hud.batteryStandby');
            return (
              <div
                className={`stat stat-power ${pct < 20 ? 'is-warn' : ''}`}
                title={t('hud.batteryTitle', {
                  stored: Math.round(power.batteryStored),
                  cap: Math.round(power.batteryCap),
                  pct,
                  flow,
                })}
              >
                <span className="stat-icon">
                  <Icon name="power" size={24} />
                </span>
                <span className="stat-body">
                  <b className="num-ltr">
                    {pct}%{arrow}
                  </b>
                  <span className="power-bar">
                    <i style={{ width: `${pct}%` }} />
                  </span>
                </span>
              </div>
            );
          })()}
        <div
          className={`stat stat-water ${waterShort ? 'is-warn' : ''}`}
          title={t('hud.waterTitle', { pct: Math.round(water.pressure * 100) })}
        >
          <span className="stat-icon">
            <Icon name="water" size={26} />
          </span>
          <span className="stat-body">
            <b className="num-ltr">
              {Math.round(water.demand)}/{Math.round(water.produced)} L
            </b>
            <span className="power-bar">
              <i
                style={{
                  width: `${water.produced > 0 ? Math.min(100, (water.demand / water.produced) * 100) : 0}%`,
                }}
              />
            </span>
          </span>
        </div>
        <CrewChips world={world} />
        <button
          type="button"
          className={`kit-sq ${infoOpen ? 'kit-amber' : 'kit-steel'} tb-more-btn`}
          onClick={() => setInfoOpen((o) => !o)}
          title={t('hud.campDetailsTitle', {
            morale: morale ?? '—',
            tier: t(`hud.tier.${world.tier}`, undefined, TIER_LABEL[world.tier]),
            beds: housing,
          })}
          aria-expanded={infoOpen}
          aria-label={t('hud.campDetailsAria')}
        >
          <Icon name="tier" size={18} />
        </button>
        {infoOpen && (
          <div className="tb-popover card" role="region" aria-label={t('hud.campDetailsAria')}>
            <div>
              <b>{t('hud.tierLabel')}</b> {t(`hud.tier.${world.tier}`, undefined, TIER_LABEL[world.tier])}
            </div>
            <div>
              <b>{t('hud.workersBeds')}</b> <span className="num-ltr">{workerCount} / {housing}</span>
            </div>
            {morale !== null && (
              <div>
                <b>{t('hud.moodLabel')}</b> <span className="num-ltr">{morale}%</span>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="tb-group">
        <div className="clock" title={t('hud.clockTitle')}>
          <Icon name="clock" size={24} />
          <span>
            <b>{t('hud.day', { day: world.day })}</b>
            <small className="num-ltr">
              {String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}
            </small>
          </span>
        </div>
        <div className="speed" role="group" aria-label={t('hud.speedAria')}>
          <button
            className={`kit-sq ${world.paused ? 'kit-amber' : 'kit-steel'}`}
            onClick={() => togglePause(world)}
            title={t('hud.pauseTitle')}
            aria-label={t('hud.pauseAria')}
          >
            <Icon name="pause" size={20} />
          </button>
          {([1, 2, 3] as const).map((s) => (
            <button
              key={s}
              className={`kit-sq ${!world.paused && speed === s ? 'kit-amber' : 'kit-steel'}`}
              onClick={() => {
                useGame.setState({ speed: s });
                if (world.paused) world.resume();
                play('click');
              }}
              title={t('hud.speedTitle', { s })}
              aria-label={t('hud.speedAriaItem', { s })}
            >
              <Icon name={s === 1 ? 'play' : 'fast'} size={20} />
              {s === 3 && <i className="speed-x">3</i>}
            </button>
          ))}
        </div>
        <SkipTimeButton world={world} />
        <button
          className="kit-sq kit-steel"
          onClick={() => openPanel('pause')}
          title={t('hud.menuTitle')}
          aria-label={t('hud.menuAria')}
        >
          <Icon name="menu" size={20} />
        </button>
      </div>
    </header>
  );
}

// ───────────────────────────── Goal card ─────────────────────────────

function actionIcon(a: ObjectiveAction | undefined): IconName {
  if (!a) return 'star';
  switch (a.kind) {
    case 'gather-deliver':
      return 'materials';
    case 'open-building-code':
    case 'minigame':
    case 'fix':
    case 'build':
      return BUILDING_ICON[a.building] ?? 'build';
    case 'shutdown':
      return 'hauler';
    case 'repair-machine':
    case 'repair-cart2':
      return 'repairKits';
    case 'open-code':
    case 'open-cart2':
      return 'programs';
    case 'open-report':
      return 'storage';
    case 'library':
      return 'library';
  }
}

export function MissionTracker({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const director = useGame((s) => s.director);
  const coach = useCoachHighlight(world);
  const [collapsed, setCollapsed] = useState(false);
  if (!director) return null;
  const v = director.view(world);
  const total = v.objectives.length;
  const doneCount = v.objectives.filter((o) => o.done).length;
  const stepNum = total > 0 ? Math.min(doneCount + 1, total) : 0;

  return (
    <section
      className={`goal card ${collapsed ? 'is-collapsed' : ''} ${coach === 'goal' ? 'is-coached' : ''}`}
      aria-label={t('hud.goalsAria')}
    >
      {v.offer ? (
        <div className="goal-offer-box">
          <div className="goal-ribbon goal-ribbon-offer">
            <div>
              <small>{t('hud.nextChapterReady')}</small>
              <b>{t('hud.chapterTitle', { number: v.offer.number, title: v.offer.title })}</b>
            </div>
          </div>
          <button
            type="button"
            className="kit kit-amber kit-wide goal-offer-cta"
            onClick={() => {
              useGame.setState({
                offerDeferred: false,
                briefOpen: true,
                panel: null,
                terminalMachineId: null,
                terminalBuildingId: null,
                ordersOpen: false,
              });
              play('click');
            }}
          >
            {t('hud.startChapterArrow', { number: v.offer.number })}
          </button>
        </div>
      ) : v.mission ? (
        <>
          <div className="goal-header-row">
            <button
              className="goal-ribbon"
              onClick={() => setCollapsed((c) => !c)}
              aria-expanded={!collapsed}
            >
              <small>
                {v.mission.act}
                {total > 0 ? t('hud.stepOf', { step: stepNum, total }) : ''}
              </small>
              <b>{v.mission.title}</b>
              <span className="goal-fold" aria-hidden>
                {collapsed ? '▾' : '▴'}
              </span>
            </button>
            <button
              type="button"
              className="kit-sq kit-cream goal-brief-btn"
              onClick={() => {
                useGame.setState({
                  briefOpen: true,
                  panel: null,
                  terminalMachineId: null,
                  terminalBuildingId: null,
                });
                play('click');
              }}
              title={t('hud.openBrief')}
              aria-label={t('hud.openBrief')}
            >
              <Icon name="library" size={16} />
            </button>
          </div>
          {!collapsed && <GoalList world={world} v={v} />}
        </>
      ) : (
        <div className="goal-ribbon goal-ribbon-free">
          <small>{t('title.subtitle')}</small>
          <b>{v.freePlay ? t('hud.growSettlement') : t('hud.catchBreath')}</b>
        </div>
      )}
      {!collapsed && v.requests.some((r) => !r.done) && (
        <div className="requests">
          <small className="label">{t('hud.requests')}</small>
          {v.requests
            .filter((r) => !r.done)
            .map((r) => (
              <div key={r.id} className="request" title={r.text}>
                <Badge speaker={r.giver} small />
                <div>
                  <b>{r.title}</b>
                  <p>{r.text}</p>
                  <em>
                    <Icon name="star" size={14} /> {r.reward}
                  </em>
                </div>
              </div>
            ))}
        </div>
      )}
    </section>
  );
}

export function ChapterCompleteCard({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const notice = useGame((s) => s.chapterComplete);
  const director = useGame((s) => s.director);
  const cinematic = useGame((s) => s.cinematic);
  const minigame = useGame((s) => s.minigame);
  const hasPendingLearned = Object.keys(LEARNED).some(
    (k) => world.flags.has(doneFlag(k)) && !world.flags.has(seenFlag(k)),
  );
  if (!notice || cinematic || minigame || hasPendingLearned) return null;

  const stayInValley = () => {
    useGame.setState({ chapterComplete: null, offerDeferred: true, briefOpen: false });
    play('click');
  };

  const goNext = () => {
    if (director && director.s.phase === 'waiting') {
      director.s.offerTimer = 0;
      director.tick(world, 0);
    }
    useGame.setState({
      chapterComplete: null,
      offerDeferred: false,
      briefOpen: Boolean(notice.next),
      panel: null,
      terminalMachineId: null,
      terminalBuildingId: null,
      ordersOpen: false,
    });
    useGame.getState().bump();
    play('objective');
  };

  const actLabel = t(`mission.${notice.missionId}.act`, undefined, notice.act);
  const titleLabel = t(`mission.${notice.missionId}.title`, undefined, notice.title);
  const learnLabel = t(`mission.${notice.missionId}.brief.learn`, undefined, notice.learn);
  const nextTitle = notice.next
    ? notice.next.id
      ? t(`mission.${notice.next.id}.title`, undefined, notice.next.title)
      : notice.next.title
    : '';

  return (
    <div className="chapter-scrim">
      <section className="chapter-complete-card card" role="dialog" aria-label={t('hud.actCompleteAria', { act: actLabel })}>
        <div className="cc-header">
          <span className="cc-check" aria-hidden>
            <Icon name="check" size={22} />
          </span>
          <div className="cc-title">
            <small>{t('hud.actComplete', { act: actLabel })}</small>
            <h3>{titleLabel}</h3>
          </div>
        </div>

        {notice.outro.length > 0 && (
          <div className="cc-outro">
            {notice.outro.map((line, i) => {
              const c = CAST[line.speaker];
              const profile = useGame.getState().profile;
              const speakerLabel = castName(line.speaker, profile);
              return (
                <div key={i} className="cc-quote">
                  <Badge speaker={line.speaker} small />
                  <div>
                    <b style={{ color: `var(--ui-${c.color === 'cyan' ? 'blue' : c.color})` }}>
                      {speakerLabel}
                    </b>
                    <p>{interpolateHero(line.key ? t(line.key, undefined, line.text) : line.text, profile)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="cc-learn">
          <span className="brief-label">{t('hud.whatMastered')}</span>
          <p>{learnLabel}</p>
        </div>

        {notice.objectives.length > 0 && (
          <ul className="cc-list">
            {notice.objectives.map((text, i) => {
              const objId = notice.objectiveIds?.[i];
              const label = objId ? t(`mission.${notice.missionId}.obj.${objId}.text`, undefined, text) : text;
              return (
                <li key={i}>
                  <Icon name="check" size={14} />
                  <span>{label}</span>
                </li>
              );
            })}
          </ul>
        )}

        <div className="cc-next-preview">
          {notice.next ? (
            <>
              <small>{t('hud.upNext')}</small>
              <b>{t('hud.chapterTitle', { number: notice.next.number, title: nextTitle })}</b>
            </>
          ) : (
            <>
              <small>{t('hud.campaignComplete')}</small>
              <b>{t('hud.freePlayUnlocked')}</b>
            </>
          )}
        </div>

        <div className="cc-actions">
          <button type="button" className="kit kit-cream" onClick={stayInValley}>
            {t('hud.stayInValley')}
          </button>
          <button type="button" className="kit kit-amber" onClick={goNext}>
            {notice.next ? t('hud.nextChapterBtn', { number: notice.next.number }) : t('hud.continueFreePlay')}
          </button>
        </div>
      </section>
    </div>
  );
}

export function ChapterBriefCard({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const director = useGame((s) => s.director);
  const briefOpen = useGame((s) => s.briefOpen);
  const chapterComplete = useGame((s) => s.chapterComplete);
  const offerDeferred = useGame((s) => s.offerDeferred);
  const cinematic = useGame((s) => s.cinematic);
  const minigame = useGame((s) => s.minigame);
  if (!director || cinematic || minigame || chapterComplete) return null;

  const v = director.view(world);
  const showOffer = Boolean(v.offer && (!offerDeferred || briefOpen));
  const data =
    showOffer && v.offer
      ? {
          act: v.offer.act,
          title: v.offer.title,
          giver: v.offer.giver,
          brief: v.offer.brief,
          isOffer: true,
        }
      : briefOpen && v.mission
        ? {
            act: v.mission.act,
            title: v.mission.title,
            giver: 'hub' as const,
            brief: v.mission.brief,
            isOffer: false,
          }
        : null;

  if (!data) return null;

  const onClose = () => {
    if (data.isOffer) {
      director.accept(world);
      play('objective');
    } else {
      play('click');
    }
    useGame.setState({ briefOpen: false, offerDeferred: false });
    useGame.getState().bump();
  };

  return (
    <div className="chapter-scrim">
      <section className="brief-card card" role="dialog" aria-label={t('hud.actBriefAria', { act: data.act })}>
        <div className="brief-head">
          <Badge speaker={data.giver} />
          <div>
            <small>{t('hud.actBrief', { act: data.act })}</small>
            <h3>{data.title}</h3>
          </div>
        </div>
        <div className="brief-rows">
          <div className="brief-row">
            <span className="brief-label">{t('hud.briefProblem')}</span>
            <p>{data.brief.problem}</p>
          </div>
          <div className="brief-row">
            <span className="brief-label">{t('hud.briefGoal')}</span>
            <p>{data.brief.goal}</p>
          </div>
          <div className="brief-row">
            <span className="brief-label">{t('hud.briefLearn')}</span>
            <p>{data.brief.learn}</p>
          </div>
        </div>
        <button type="button" className="kit kit-amber kit-wide" onClick={onClose}>
          {data.isOffer ? t('hud.startChapter') : t('learned.gotIt')}
        </button>
      </section>
    </div>
  );
}

function GoalList({ world, v }: { world: GameWorld; v: DirectorView }) {
  const { t } = useI18n();
  const director = useGame((s) => s.director)!;
  const mapHint = useGame((s) => s.mapHint);
  useEffect(() => {
    if (!mapHint) return;
    const id = window.setTimeout(() => useGame.setState({ mapHint: null }), 12000);
    return () => window.clearTimeout(id);
  }, [mapHint]);
  return (
    <>
      <ul className="goal-checklist">
        {v.objectives.map((o) => {
          const cls = o.done ? 'is-done' : o.current ? 'is-current' : 'is-upcoming';
          return (
            <li key={o.id} className={cls}>
              <span className="goal-step-icon" aria-hidden>
                {o.done ? (
                  <Icon name="check" size={16} />
                ) : (
                  <Icon name={actionIcon(o.action)} size={o.current ? 24 : 18} />
                )}
              </span>
              <div className="goal-text">
                <p>{o.text}</p>
                {o.current && o.howTo && <p className="goal-howto">{o.howTo}</p>}
                {o.current && o.progress && (
                  <span className="bar">
                    <i
                      style={{
                        width: `${Math.min(100, (o.progress[0] / Math.max(1, o.progress[1])) * 100)}%`,
                      }}
                    />
                    <em>
                      {o.progress[1] === 100 ? `${o.progress[0]}%` : `${o.progress[0]}/${o.progress[1]}`}
                    </em>
                  </span>
                )}
              </div>
              {o.current && o.target && (
                <button
                  type="button"
                  className="kit kit-amber goal-go"
                  onClick={() => showObjectiveOnMap(world, o.target, o.howTo)}
                >
                  {t('hud.showOnMap')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {mapHint && (
        <div className="map-hint" role="status">
          <Icon name="target" size={16} />
          <span>{mapHint.text}</span>
        </div>
      )}
      {v.hints.length > 0 && (
        <div className="hint-bubble">
          <Icon name="hint" size={22} />
          <div>
            {v.hints.map((h, i) => (
              <p key={i}>{h}</p>
            ))}
          </div>
        </div>
      )}
      <div className="goal-tools">
        {v.target && (
          <button
            className="kit-sq kit-cream"
            onClick={() =>
              showObjectiveOnMap(world, v.target, v.objectives.find((x) => x.current)?.howTo ?? '')
            }
            title={t('hud.showOnMap')}
            aria-label={t('hud.showOnMap')}
          >
            <Icon name="target" size={20} />
          </button>
        )}
        {v.hasMoreHints && (
          <button
            className="kit-sq kit-cream"
            onClick={() => {
              director.requestHint();
              useGame.getState().bump();
              play('click');
            }}
            title={t('hud.hintTitle')}
            aria-label={t('hud.hintAria')}
          >
            <Icon name="hint" size={20} />
          </button>
        )}
      </div>
    </>
  );
}

export function Badge({ speaker, small }: { speaker: DialogueLine['speaker']; small?: boolean }) {
  const profile = useGame((s) => s.profile);
  const c = CAST[speaker];
  const label = castName(speaker, profile);
  const initials = speaker === 'hub' ? 'HUB' : (Array.from(label)[0] ?? c.name.slice(0, 1));
  return (
    <span
      className={`badge ${small ? 'badge-sm' : ''}`}
      style={{ background: `var(--ui-${c.color})` }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

// ───────────────────────────── Inspector ─────────────────────────────

const JOB_LABEL: Record<SettlerJob, string> = {
  builder: 'Builder',
  gatherer: 'Gatherer',
  water: 'Water pump',
  farm: 'Hydro Farm',
  workshop: 'Workshop',
  idle: 'Rest',
};

export function Inspector({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const sel = useGame((s) => s.selection);
  if (!sel || sel.kind === 'building') return null;
  return (
    <section className="inspector card" aria-label={t('hud.selectionAria')}>
      <button
        className="card-close"
        onClick={() => useGame.setState({ selection: null })}
        aria-label={t('common.close')}
        title={t('common.close')}
      >
        <Icon name="close" size={16} />
      </button>
      <InspectorBody world={world} sel={sel} />
    </section>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="kv">
      <span>{k}</span>
      <b>{v}</b>
    </div>
  );
}

function Title({ icon, title, sub }: { icon: IconName; title: string; sub?: string }) {
  return (
    <div className="insp-title">
      <span className="insp-icon">
        <Icon name={icon} size={34} />
      </span>
      <div>
        <h3>{title}</h3>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

function InspectorBody({ world, sel }: { world: GameWorld; sel: EntityRef }) {
  const { t } = useI18n();
  const profile = useGame((s) => s.profile);
  const interact = () => {
    world.heroInteract(sel);
    play('order');
  };
  if (sel.kind === 'hero') {
    const h = world.hero;
    return (
      <>
        <Title
          icon="hero"
          title={castName('hero', profile)}
          sub={t('cast.hero.role', undefined, CAST.hero.role)}
        />
        <Row k={t('hud.doing')} v={h.status} />
        <Row
          k={t('hud.carrying')}
          v={
            h.carrying
              ? `${h.carrying.amount} ${t(`resource.${h.carrying.kind}`, undefined, RESOURCE_LABEL[h.carrying.kind])}`
              : t('hud.nothing')
          }
        />
        <p className="tip">{t('hud.heroTip')}</p>
      </>
    );
  }
  if (sel.kind === 'rover') {
    const r = world.rover;
    const hlMode = t(`hud.headlights.${r.headlights}`, undefined, r.headlights.toUpperCase());
    return (
      <>
        <Title icon="hauler" title={t('hud.scoutSuv')} sub={t('hud.scoutSuvSub')} />
        <Row k={t('hud.status')} v={r.mounted ? t('hud.drivingStatus') : t('hud.parked')} />
        <Row k={t('hud.topSpeed')} v={t('hud.topSpeedVal', { speed: BALANCE.roverSpeed.toFixed(1) })} />
        <Row k={t('hud.trunk')} v={`${world.hero.carrying?.amount ?? 0} / ${BALANCE.roverCapacity}`} />
        <Row k={t('hud.headlights')} v={hlMode} />
        <div className="insp-actions">
          <button
            className={`kit ${r.mounted ? 'kit-amber' : 'kit-teal'}`}
            onClick={() => {
              const res = world.toggleRover();
              play(res === 'mounted' ? 'select' : 'click');
              if (res === 'mounted') focusOn(world, { kind: 'rover', id: 'rover' });
              useGame.getState().bump();
            }}
          >
            {r.mounted ? t('hud.exitSuv') : t('hud.driveSuv')}
          </button>
          <button
            className="kit kit-cream kit-sm"
            onClick={() => {
              world.roverScan();
              play('scan');
              useGame.getState().bump();
            }}
          >
            {t('hud.scanKey')}
          </button>
          <button
            className="kit kit-cream kit-sm"
            onClick={() => {
              world.cycleRoverHeadlights();
              play('click');
              useGame.getState().bump();
            }}
          >
            {t('hud.lightsBtn', { mode: hlMode })}
          </button>
          <button className="kit kit-cream kit-sm" onClick={() => play('horn')}>
            {t('hud.horn')}
          </button>
        </div>
      </>
    );
  }
  if (sel.kind === 'node') {
    const n = world.node(sel.id);
    if (!n) return null;
    return (
      <>
        <Title
          icon={RESOURCE_ICON[n.kind]}
          title={capitalize(n.name)}
          sub={t('hud.codeName', { name: n.name })}
        />
        <Row
          k={t('hud.holds')}
          v={`${Math.floor(n.amount)} ${t(`resource.${n.kind}`, undefined, RESOURCE_LABEL[n.kind])}`}
        />
        <Meter value={n.amount} max={n.max} tone={n.kind === 'supplies' ? 'teal' : 'wood'} />
        <div className="actions">
          <button className="kit kit-amber" onClick={interact} disabled={n.amount <= 0}>
            {t('hud.gather')}
          </button>
        </div>
      </>
    );
  }
  if (sel.kind === 'settler') {
    const s = world.settler(sel.id);
    if (!s) return null;
    const cast = s.role !== 'settler' ? CAST[s.role] : null;
    const homeType = s.homeId ? (world.building(s.homeId)?.type ?? 'shelter') : null;
    return (
      <>
        <div className="insp-title">
          <Badge speaker={s.role} />
          <div>
            <h3>{s.name}</h3>
            <small>
              {cast
                ? t(`cast.${s.role}.role`, undefined, cast.role)
                : t('cast.settler.role', undefined, 'Survivor')}
            </small>
          </div>
        </div>
        <Row k={t('hud.role')} v={s.canWork ? t('hud.worker') : t('hud.residentNonWorker')} />
        <Row k={t('hud.doing')} v={s.status} />
        <Row k={t('hud.mood')} v={`${Math.round(s.morale)}%`} />
        <Meter value={s.morale} max={100} tone={s.morale > 60 ? 'green' : s.morale > 35 ? 'amber' : 'rust'} />
        <Row
          k={t('hud.home')}
          v={homeType ? t(`building.${homeType}.label`, undefined, BUILDING_DEFS[homeType].label) : t('hud.noneYet')}
        />
        {s.hungry && <p className="warn-line">{t('hud.hungryWarn')}</p>}
        {s.profession === 'scout' && (
          <div className="actions">
            <button
              className={`kit kit-amber ${world.flags.has('nadia_trip_done') ? '' : 'bt-pulse'}`}
              onClick={() => {
                useGame.setState({ ordersOpen: true, terminalMachineId: null, terminalBuildingId: null });
                play('click');
              }}
            >
              {t('hud.giveOrders')}
            </button>
          </div>
        )}
        {s.canWork ? (
          <label className="field">
            <span>{t('hud.job')}</span>
            <select
              value={s.job}
              onChange={(e) => {
                world.setSettlerJob(s.id, e.target.value as SettlerJob);
                useGame.getState().bump();
                play('click');
              }}
            >
              {(Object.keys(JOB_LABEL) as SettlerJob[]).map((j) => (
                <option key={j} value={j}>
                  {t(`hud.job.${j}`, undefined, JOB_LABEL[j])}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="insp-blurb">{t('hud.residentBlurb')}</p>
        )}
      </>
    );
  }
  if (sel.kind === 'machine') {
    const m = world.machine(sel.id);
    if (!m) return null;
    const prog = m.programId ? world.program(m.programId) : undefined;
    return (
      <>
        <div className="insp-title">
          <span className="insp-icon">
            <Icon name="hauler" size={34} />
          </span>
          <div>
            <h3>{m.name}</h3>
            <small>
              <span className={`state-dot sd-${m.state}`} /> {t('hud.haulerMeta', { cap: m.capacity })}
            </small>
          </div>
        </div>
        <Row k={t('hud.program')} v={prog ? prog.name : t('hud.none')} />
        <Row
          k={t('hud.cargo')}
          v={
            m.cargo > 0 && m.cargoKind
              ? `${m.cargo} ${t(`resource.${m.cargoKind}`, undefined, RESOURCE_LABEL[m.cargoKind])}`
              : t('hud.empty')
          }
        />
        {m.stats.trips > 0 && (
          <Row k={t('hud.delivered')} v={t('hud.deliveredVal', { delivered: m.stats.delivered, trips: m.stats.trips })} />
        )}
        {m.state === 'error' && m.runtime?.error && (
          <p className="warn-line">
            {t('hud.stoppedOnLine', { line: m.runtime.error.line, msg: m.runtime.error.message })}
          </p>
        )}
        <div className="actions">
          {m.state === 'malfunction' && (
            <button
              className="kit kit-rust"
              onClick={() => {
                world.heroShutDown(m.id);
                play('order');
                useGame.getState().bump();
              }}
            >
              {t('hud.stopIt')}
            </button>
          )}
          {m.state === 'broken' && (
            <button className="kit kit-amber" onClick={interact}>
              {m.repairKits > 0 ? (
                <>
                  {t('hud.repair')} · {m.repairKits} <Icon name="repairKits" size={18} />
                </>
              ) : (
                <>
                  {t('hud.repair')} · {m.repairCost} <Icon name="materials" size={18} />
                </>
              )}
            </button>
          )}
          {prog && m.state !== 'broken' && m.state !== 'malfunction' && (
            <button className="kit kit-teal" onClick={() => openCode(world, m.id)}>
              {prog.readOnly ? t('hud.readCode') : t('hud.programBtn')}
            </button>
          )}
          {!prog && m.state !== 'broken' && m.state !== 'malfunction' && (
            <button className="kit kit-teal" onClick={() => openCode(world, m.id)}>
              {t('hud.programBtn')}
            </button>
          )}
          {m.state === 'running' && (
            <button
              className="kit kit-cream"
              onClick={() => {
                world.stopMachine(m.id);
                useGame.getState().bump();
              }}
            >
              {t('hud.stop')}
            </button>
          )}
        </div>
      </>
    );
  }
  // Buildings have their own card (BuildingCard).
  return null;
}

function Meter({ value, max, tone }: { value: number; max: number; tone: string }) {
  return (
    <div className="meter" role="meter" aria-valuenow={Math.round(value)} aria-valuemax={max}>
      <i
        style={{
          width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%`,
          background: `var(--ui-${tone})`,
        }}
      />
    </div>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ───────────────────────────── Command bar ─────────────────────────────

export function CommandBar({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const panel = useGame((s) => s.panel);
  const profile = useGame((s) => s.profile);
  const coach = useCoachHighlight(world);
  const freePlay = useGame((s) => s.director?.s.phase === 'free');
  const canBuild =
    freePlay ||
    (Object.keys(BUILDING_DEFS) as Array<keyof typeof BUILDING_DEFS>).some((t) => {
      const d = BUILDING_DEFS[t];
      return d.buildable && (!d.requires || world.flags.has(d.requires) || world.library.has(d.requires));
    });
  const hasLibrary = world.library.size > 0 || world.flags.has('library_open');
  const director = useGame((s) => s.director);
  const missionIdx = director?.s.missionIndex ?? 0;
  const hasReport = freePlay || missionIdx >= 4 || world.flags.has('bp-water');
  const hasLogs = freePlay || missionIdx >= 6 || world.flags.has('logs_unlocked');
  const hasPrograms = world.programs.some((p) => !p.readOnly);
  const items: Array<{
    id: Panel;
    label: string;
    key: string;
    show: boolean;
    icon: IconName;
    coach?: HighlightId;
    isNew?: boolean;
  }> = [
    { id: 'build', label: t('hud.cmd.shop'), key: 'B', show: canBuild, icon: 'shop', coach: 'build' },
    { id: 'programs', label: t('hud.cmd.machines'), key: 'P', show: hasPrograms, icon: 'programs', coach: 'code' },
    { id: 'library', label: t('hud.cmd.library'), key: 'L', show: hasLibrary, icon: 'library', coach: 'library' },
    { id: 'report', label: t('hud.cmd.report'), key: 'I', show: hasReport, icon: 'storage' },
  ];
  const hlMode = t(`hud.headlights.${world.rover.headlights}`, undefined, world.rover.headlights.toUpperCase());
  return (
    <>
      {world.rover.mounted && !panel && (
        <div
          className="rover-bar"
          role="region"
          aria-label={t('hud.roverControlsAria')}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="rover-bar-title">
            <Icon name="hauler" size={18} /> <b>{t('hud.scoutBuggy')}</b>
            <small>{t('hud.roverSub')}</small>
          </span>
          <button
            type="button"
            className="rover-btn is-teal"
            onClick={(e) => {
              e.stopPropagation();
              world.roverScan();
              play('scan');
              useGame.getState().bump();
            }}
            title={t('hud.roverScanTitle')}
          >
            {t('hud.scan')} <kbd>G</kbd>
          </button>
          <button
            type="button"
            className="rover-btn"
            onClick={(e) => {
              e.stopPropagation();
              world.cycleRoverHeadlights();
              play('click');
              useGame.getState().bump();
            }}
            title={t('hud.roverLightsTitle')}
          >
            {t('hud.lightsColon', { mode: hlMode })} <kbd>N</kbd>
          </button>
          <button
            type="button"
            className="rover-btn"
            onClick={(e) => {
              e.stopPropagation();
              play('horn');
            }}
            title={t('hud.roverHornTitle')}
          >
            {t('hud.horn')} <kbd>X</kbd>
          </button>
          <button
            type="button"
            className="rover-btn is-amber"
            onClick={(e) => {
              e.stopPropagation();
              world.toggleRover();
              play('click');
              useGame.getState().bump();
            }}
            title={t('hud.roverExitTitle')}
          >
            {t('hud.exit')} <kbd>V</kbd>
          </button>
        </div>
      )}
      <nav className="commandbar" aria-label={t('hud.commandsAria')}>
        <button
          className="cmd"
          onClick={() => focusOn(world, { kind: 'hero', id: 'hero' })}
          title={t('hud.findYourselfTitle')}
        >
          <span className="cmd-tile kit-sq kit-cream">
            <Icon name="hero" size={34} />
          </span>
          <span className="cmd-label" data-testid="hero-cmd-label">
            {castName('hero', profile)}
          </span>
          <kbd>F</kbd>
        </button>
        {items
          .filter((i) => i.show)
          .map((i) => {
            const coached = i.coach !== undefined && coach === i.coach;
            return (
              <button
                key={i.id}
                className={`cmd ${panel === i.id ? 'on' : ''} ${coached ? 'is-coached' : ''}`}
                onClick={() => {
                  if (i.id === 'programs' && coached) {
                    const m = world.machines.find((x) => x.name === 'Cart-1');
                    if (m) {
                      openCode(world, m.id);
                      return;
                    }
                  }
                  if (i.id === 'library') openLibrary();
                  else openPanel(i.id);
                }}
              >
                {coached && <span className="coach-arrow" aria-hidden />}
                <span className={`cmd-tile kit-sq ${panel === i.id ? 'kit-amber' : 'kit-cream'}`}>
                  <Icon name={i.icon} size={34} />
                </span>
                <span className="cmd-label">{i.label}</span>
                <kbd>{i.key}</kbd>
              </button>
            );
          })}
        {hasLogs && (
          <button
            className={`cmd ${useGame.getState().consoleOpen ? 'on' : ''}`}
            onClick={() => {
              useGame.setState((s) => ({ consoleOpen: !s.consoleOpen }));
              play('click');
            }}
            title={t('hud.logsTitle')}
          >
            <span className={`cmd-tile kit-sq ${useGame.getState().consoleOpen ? 'kit-amber' : 'kit-cream'}`}>
              <Icon name="text" size={32} />
            </span>
            <span className="cmd-label">
              {t('hud.cmd.logs')}
              {world.logs.length > 0 ? ` (${world.logs.length})` : ''}
            </span>
            <kbd>K</kbd>
          </button>
        )}
      </nav>
    </>
  );
}

// ───────────────────────────── Toasts, banner, speech, letterbox ─────────────────────────────

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(performance.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const live = toasts.filter((t) => now - t.at < 5000);
  return (
    <div className="toasts" role="log" aria-live="polite">
      {live.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function UnlockBanner() {
  return null;
}

/** Speech: shown once at chapter start, closed only via its explicit button. */
export function SpeechCard({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const briefOpen = useGame((s) => s.briefOpen);
  const onboardingOpen = useGame((s) => s.onboardingOpen);
  const director = useGame((s) => s.director);
  const profile = useGame((s) => s.profile);
  const line = world.dialogue[0];
  if (!line || briefOpen || onboardingOpen || director?.s.phase === 'offer') return null;
  const c = CAST[line.speaker];
  const speakerLabel = castName(line.speaker, profile);
  return (
    <div className="speech card" role="region" aria-label={t('hud.speakerSays', { speaker: speakerLabel })}>
      <Badge speaker={line.speaker} />
      <span className="speech-body">
        <b style={{ color: `var(--ui-${c.color === 'cyan' ? 'blue' : c.color})` }}>{speakerLabel}</b>
        <span>{interpolateHero(line.key ? t(line.key, undefined, line.text) : line.text, profile)}</span>
      </span>
      <button
        type="button"
        className="kit kit-cream speech-close"
        aria-label={t('hud.closeDialogueAria')}
        onClick={() => {
          world.skipLine();
          useGame.getState().bump();
          play('click');
        }}
      >
        {t('learned.gotIt')}
      </button>
    </div>
  );
}

export function Letterbox() {
  const cinematic = useGame((s) => s.cinematic);
  return <div className={`letterbox ${cinematic ? 'on' : ''}`} aria-hidden />;
}
