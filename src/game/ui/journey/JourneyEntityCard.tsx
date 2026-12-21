import { castName } from '../../assistant/profile';
import { isPlayerAuthoredSource, type JourneySnapshotReady } from '../../journey/snapshot';
import { displayPlace, t, useLocale } from '../../i18n';
import { buildingTypeLabel, professionLabel, resourceLabel } from '../../i18n/content';
import { BUILDING_DEFS, RESOURCES } from '../../sim/defs';
import type { EntityRef } from '../../sim/types';
import { BUILDING_ICON, RESOURCE_ICON } from '../iconMaps';
import { Icon, type IconName } from '../Icons';
import type { JourneyCodePayload } from './JourneyCodeViewer';

/**
 * Single read-only inspector card for the currently selected entity in My City.
 * Strictly separates storage, map nodes, and machine cargo; never infers worker counts from empty saved arrays.
 */
export function JourneyEntityCard({
  snapshot,
  selection,
  onClose,
  onFocus,
  onOpenCode,
}: {
  snapshot: JourneySnapshotReady;
  selection: EntityRef;
  onClose: () => void;
  onFocus: (ref: EntityRef) => void;
  onOpenCode: (payload: JourneyCodePayload) => void;
}) {
  useLocale();
  const { world, machineWasRunning } = snapshot;

  let icon: IconName = 'build';
  let title = '';
  let subtitle = '';
  let content: React.ReactNode = null;
  let codePayload: JourneyCodePayload | null = null;

  if (selection.kind === 'building') {
    const b = world.building(selection.id);
    if (!b) return null;
    const def = BUILDING_DEFS[b.type];
    icon = BUILDING_ICON[b.type] ?? 'build';
    title = buildingTypeLabel(b.type);
    subtitle = displayPlace(b.name);

    const applied = b.codeSource?.trim() ?? '';
    const draft = b.codeDraft?.trim() ?? '';
    const hasDiffDraft = Boolean(draft && draft !== applied);
    const hasCode = Boolean(applied || hasDiffDraft);

    if (hasCode) {
      codePayload = {
        title: `${title} (${subtitle})`,
        subtitle: t('journey.card.appliedCode', undefined, 'Applied code'),
        appliedSource: b.codeSource ?? '',
        draftSource: hasDiffDraft ? b.codeDraft : undefined,
        statusMessage: b.codeStatus,
      };
    }

    const statusText =
      b.state === 'operational'
        ? t('report.status.running', undefined, 'Running')
        : b.state === 'construction'
          ? t('report.status.building', undefined, 'Building')
          : t('report.status.damaged', undefined, 'Damaged');

    const usedStock = b.stock.materials + b.stock.supplies + b.stock.repairKits;

    content = (
      <>
        <div className="j-kv-row">
          <span>{t('journey.card.status', undefined, 'Status')}</span>
          <b>{statusText}</b>
        </div>

        {b.state === 'construction' && (
          <>
            <div className="j-kv-row">
              <span>{t('journey.card.buildProgress', undefined, 'Construction')}</span>
              <b>{Math.round(b.progress * 100)}%</b>
            </div>
            <div className="j-meter is-amber">
              <i style={{ width: `${Math.min(100, Math.round(b.progress * 100))}%` }} />
            </div>
            <div className="j-kv-row">
              <span>{t('journey.card.delivered', undefined, 'Materials delivered')}</span>
              <b>
                {b.delivered} / {b.required}
              </b>
            </div>
          </>
        )}

        {(def.storage > 0 || usedStock > 0) && (
          <>
            <div className="j-kv-row">
              <span>{t('journey.card.buildingStock', undefined, 'Building stock')}</span>
              <b>{def.storage > 0 ? `${usedStock} / ${def.storage}` : String(usedStock)}</b>
            </div>
            <div className="j-stock-chips">
              {RESOURCES.map((k) => (
                <span key={k} className="j-chip">
                  <Icon name={RESOURCE_ICON[k]} size={15} />
                  {b.stock[k]} {resourceLabel(k)}
                </span>
              ))}
            </div>
            <div className="j-callout">
              {t(
                'journey.card.stockSeparateNote',
                undefined,
                'Counts only stock inside this building (excludes map nodes and cart cargo).',
              )}
            </div>
          </>
        )}

        {b.outputTarget && (
          <div className="j-kv-row">
            <span>{t('journey.card.outputTarget', undefined, 'Output route')}</span>
            <b>{displayPlace(b.outputTarget)}</b>
          </div>
        )}

        {b.codeStatus && (
          <div className="j-kv-row">
            <span>{t('journey.card.lastStatus', undefined, 'Last status')}</span>
            <b>{b.codeStatus}</b>
          </div>
        )}

        {hasDiffDraft && (
          <div className="j-callout is-warn">
            <b>{t('journey.card.unrunDraftTitle', undefined, 'Unrun edits')}</b>
            {t('journey.card.unrunDraftNote', undefined, 'Edited in the terminal, not run yet when saved.')}
          </div>
        )}

        {hasCode && (
          <div className="j-callout is-info">
            {t(
              'journey.card.codeCaveat',
              undefined,
              'Having code alone does not prove it succeeded or was written from scratch.',
            )}
          </div>
        )}

        {def.jobs > 0 && (
          <div className="j-callout">
            {t(
              'journey.card.workerDeferred',
              undefined,
              'Worker count is not inferred because building worker lists are not stored in saves.',
            )}
          </div>
        )}
      </>
    );
  } else if (selection.kind === 'machine') {
    const m = world.machine(selection.id);
    if (!m) return null;
    icon = 'hauler';
    title = m.name;
    const wasRunning = Boolean(machineWasRunning[m.id]);
    subtitle = wasRunning
      ? t('journey.card.wasRunning', undefined, 'Running at save time')
      : m.state;

    const prog = m.programId ? world.program(m.programId) : undefined;
    const sharedCount = prog ? world.machines.filter((x) => x.programId === prog.id).length : 0;

    let programSourceLabel = t('journey.card.unavailable', undefined, 'Unavailable');
    if (prog) {
      if (prog.readOnly) {
        programSourceLabel = t('journey.card.sourceReadOnly', undefined, 'MERIDIAN legacy script (read-only)');
      } else if (prog.isTemplate) {
        programSourceLabel = t('journey.card.sourceTemplate', undefined, 'Lesson template (excluded from My Projects)');
      } else if (sharedCount > 1) {
        programSourceLabel = t('journey.card.sourceShared', { count: sharedCount }, 'Shared program ({count} machines)');
      } else {
        programSourceLabel = t('journey.card.sourcePlayer', undefined, 'Player program');
      }
      codePayload = {
        title: `${m.name} · ${prog.name}`,
        subtitle: programSourceLabel,
        appliedSource: prog.source,
      };
    }

    content = (
      <>
        <div className="j-kv-row">
          <span>{t('journey.card.cargo', undefined, 'Cargo on machine')}</span>
          <b>
            {m.cargo > 0 && m.cargoKind
              ? `${m.cargo} ${resourceLabel(m.cargoKind)}`
              : t('journey.card.cargoEmpty', undefined, 'Empty')}
          </b>
        </div>
        <div className="j-kv-row">
          <span>{t('journey.card.trips', undefined, 'Total trips')}</span>
          <b>{m.stats.trips}</b>
        </div>
        <div className="j-kv-row">
          <span>{t('journey.card.totalDelivered', undefined, 'Total delivered')}</span>
          <b>{m.stats.delivered}</b>
        </div>
        <div className="j-kv-row">
          <span>{t('journey.card.program', undefined, 'Linked program')}</span>
          <b>{prog ? prog.name : t('journey.card.unavailable', undefined, 'Unavailable')}</b>
        </div>
        {prog ? (
          <div className="j-kv-row">
            <span>{t('journey.card.programSource', undefined, 'Source')}</span>
            <b>{programSourceLabel}</b>
          </div>
        ) : (
          <div className="j-callout is-warn">
            {t(
              'journey.card.programMissing',
              undefined,
              'Program unavailable (link missing — stats shown without guessing code)',
            )}
          </div>
        )}
        <div className="j-callout is-info">
          {t(
            'journey.card.machineCaveat',
            undefined,
            'Totals span this machine’s full history and may include multiple programs.',
          )}
        </div>
      </>
    );
  } else if (selection.kind === 'node') {
    const n = world.node(selection.id);
    if (!n) return null;
    icon = RESOURCE_ICON[n.kind];
    title = displayPlace(n.name);
    subtitle = t('journey.card.rawNode', undefined, 'Raw map deposit');
    const pct = n.max > 0 ? Math.min(100, Math.round((n.amount / n.max) * 100)) : 0;

    content = (
      <>
        <div className="j-kv-row">
          <span>{t('journey.card.nodeAmount', undefined, 'Remaining on map')}</span>
          <b>
            {Math.floor(n.amount)} / {n.max} {resourceLabel(n.kind)}
          </b>
        </div>
        <div className="j-meter is-amber">
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="j-callout">
          {t(
            'journey.card.nodeSeparateNote',
            undefined,
            'Raw map resource — separate from building storage and machine cargo.',
          )}
        </div>
      </>
    );
  } else if (selection.kind === 'settler') {
    const s = world.settler(selection.id);
    if (!s) return null;
    icon = 'people';
    title =
      s.role !== 'settler'
        ? castName(s.role, snapshot.savedProfile ?? undefined)
        : s.name === 'Nadia'
          ? t('cast.nadia.name', undefined, s.name)
          : s.name;
    subtitle = s.canWork ? professionLabel(s.profession) : t('wl.resident', undefined, 'Resident');

    if (s.profession === 'scout' && isPlayerAuthoredSource(world.ordersSource)) {
      codePayload = {
        title: `${title} · ${t('journey.card.nadiaOrders', undefined, 'Saved scout orders')}`,
        appliedSource: world.ordersSource,
      };
    }

    const homeBuilding = s.homeId ? world.building(s.homeId) : undefined;
    content = (
      <>
        <div className="j-kv-row">
          <span>{t('journey.card.settlerRole', undefined, 'Role')}</span>
          <b>{subtitle}</b>
        </div>
        <div className="j-kv-row">
          <span>{t('journey.card.settlerMood', undefined, 'Morale')}</span>
          <b>{Math.round(s.morale)}%</b>
        </div>
        <div className="j-kv-row">
          <span>{t('journey.card.settlerHome', undefined, 'Home')}</span>
          <b>{homeBuilding ? buildingTypeLabel(homeBuilding.type) : t('journey.card.none', undefined, 'None')}</b>
        </div>
      </>
    );
  } else if (selection.kind === 'hero') {
    icon = 'hero';
    title = castName('hero', snapshot.savedProfile ?? undefined);
    subtitle = t('journey.readOnlyBadge', undefined, 'Read-Only');
    content = (
      <div className="j-kv-row">
        <span>{t('journey.card.heroCarrying', undefined, 'Carrying')}</span>
        <b>
          {world.hero.carrying
            ? `${world.hero.carrying.amount} ${resourceLabel(world.hero.carrying.kind)}`
            : t('journey.card.cargoEmpty', undefined, 'Empty')}
        </b>
      </div>
    );
  } else if (selection.kind === 'rover') {
    icon = 'hauler';
    title = t('journey.card.roverState', undefined, 'Scout SUV');
    subtitle = world.rover.mounted
      ? t('journey.card.roverMounted', undefined, 'Mounted at save')
      : t('journey.card.roverParked', undefined, 'Parked at save');
    content = (
      <div className="j-kv-row">
        <span>{t('journey.card.status', undefined, 'Status')}</span>
        <b>{subtitle}</b>
      </div>
    );
  }

  return (
    <div className="j-right-dock">
      <section
        className="card j-entity-card"
        aria-label={t('journey.card.aria', undefined, 'Read-only item details')}
      >
        <header className="j-panel-head">
          <Icon name={icon} size={26} />
          <div className="j-panel-head-title">
            <h3>{title}</h3>
            {subtitle && <small>{subtitle}</small>}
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

        <div className="j-entity-body">
          {content}
          <div className="j-card-actions">
            {codePayload && (
              <button
                type="button"
                className="kit kit-teal kit-sm"
                onClick={() => onOpenCode(codePayload!)}
              >
                {t('journey.card.viewCode', undefined, 'View Code')}
              </button>
            )}
            <button
              type="button"
              className="kit kit-cream kit-sm"
              onClick={() => onFocus(selection)}
            >
              {t('journey.card.focus', undefined, 'Focus Camera')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
