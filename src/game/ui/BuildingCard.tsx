import { play } from '../audio/sfx';
import { campPageId } from '../content/campPages';
import { pageOpen } from '../content/library';
import { useI18n } from '../i18n';
import { BUILDING_DEFS, RESOURCE_LABEL, RESOURCES, type BuildingType } from '../sim/defs';
import type { GameWorld } from '../sim/world';
import { useGame } from '../store';
import { openCode, openLibrary } from './actions';
import { describeBuilding, type Need } from './buildingInfo';
import { BUILDING_ICON } from './iconMaps';
import { Icon } from './Icons';
import { RecipeStrip } from './RecipeStrip';

/** A building, explained: what it does, what it needs right now, what it makes, and why it stopped. */
export function BuildingCard({ world, id }: { world: GameWorld; id: string }) {
  const { t } = useI18n();
  useGame((s) => s.version);
  const b = world.building(id);
  if (!b) return null;
  const def = BUILDING_DEFS[b.type];
  const bLabel = t(`building.${b.type}.label`, undefined, def.label);
  const info = describeBuilding(world, b);
  const close = () => useGame.setState({ selection: null });
  const bump = () => useGame.getState().bump();
  const interact = () => {
    world.heroInteract({ kind: 'building', id: b.id });
    play('order');
  };
  const startPlacing = (type: BuildingType) => {
    useGame.setState({ placing: { type, rot: 0 }, panel: null, selection: null });
    play('click');
  };
  const runFix = (n: Need) => {
    if (n.action === 'assign-worker') {
      const who = world.assignWorker(b.id);
      useGame
        .getState()
        .toast(
          who ? t('bcard.assignedToast', { who, label: bLabel }) : t('bcard.noWorkerToast'),
          who ? 'good' : 'warn',
        );
      play(who ? 'order' : 'error');
      bump();
    } else if (n.action === 'build-solar') startPlacing('solar');
    else if (n.action === 'build-water') startPlacing('water');
    else if (n.action === 'build-warehouse') startPlacing('warehouse');
    else if (n.action === 'program') {
      useGame.setState({ terminalBuildingId: b.id, terminalMachineId: null });
      play('click');
    }
  };
  const page = campPageId(b.type);
  const hauler = world.machines.find((m) => m.state !== 'broken' && m.state !== 'malfunction');
  const blocker = b.state === 'damaged' ? world.fixBlocker(b) : null;

  return (
    <section className={`bcard card is-${info.status}`} aria-label={bLabel}>
      <button className="card-close" onClick={close} aria-label={t('common.close')} title={t('common.close')}>
        <Icon name="close" size={16} />
      </button>
      <header className="bcard-head">
        <span className="insp-icon">
          <Icon name={BUILDING_ICON[b.type] ?? 'build'} size={38} />
        </span>
        <div>
          <h3>{bLabel}</h3>
          <span className={`bcard-pill pill-${info.status}`}>{info.statusLabel}</span>
          <div
            className="bcard-code"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}
          >
            <span>
              {t('bcard.name')} <code dir="ltr">{b.name}</code>
            </span>
            {b.type !== 'hub' && b.type !== 'generator' && (
              <button
                type="button"
                className="kit kit-cream kit-sm"
                style={{ padding: '1px 7px', fontSize: '0.7rem' }}
                onClick={() => {
                  const next = window.prompt(t('bcard.renamePrompt'), b.name);
                  if (!next) return;
                  const res = world.renameBuilding(b.id, next);
                  useGame
                    .getState()
                    .toast(
                      res.ok
                        ? t('bcard.renamedToast', { name: res.name })
                        : (res.reason ?? t('bcard.invalidName')),
                      res.ok ? 'good' : 'warn',
                    );
                  play(res.ok ? 'click' : 'error');
                  bump();
                }}
              >
                {t('bcard.rename')}
              </button>
            )}
          </div>
        </div>
      </header>
      <RecipeStrip type={b.type} missing={info.needs.flatMap((n) => (!n.ok && n.recipe ? [n.recipe] : []))} />

      {info.why && (
        <div className="bcard-why" role="alert">
          <b>{t('bcard.whyStopped')}</b>
          <p>{info.why.fix}</p>
          {info.why.action && (
            <button className="kit kit-amber kit-sm" onClick={() => runFix(info.why!)}>
              {t(`bcard.fix.${info.why.action}`)}
            </button>
          )}
        </div>
      )}

      {info.chain && (
        <div className="bcard-chain" aria-label={t('bcard.supplyChainAria')}>
          {info.chain.map((c, i) => (
            <span key={c.label} className="chain-step">
              {i > 0 && <span className="chain-arrow">→</span>}
              <span className={`chain-node ${c.ok ? 'ok' : 'off'} ${c.here ? 'here' : ''}`}>
                <Icon name={c.icon} size={18} />
                {c.label}
              </span>
            </span>
          ))}
        </div>
      )}

      {info.needs.length > 0 && (
        <div className="bcard-block">
          <h4>{t('bcard.needs')}</h4>
          <ul className="bcard-needs">
            {info.needs.map((n) => (
              <li key={n.label} className={n.ok ? 'ok' : 'off'}>
                <Icon name={n.icon} size={18} />
                <span>{n.label}</span>
                <b>{n.ok ? '✓' : '✗'}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
      {info.makes.length > 0 && (
        <div className="bcard-block">
          <h4>{t('bcard.makes')}</h4>
          {info.makes.map((m) => (
            <p key={m} className="bcard-makes">
              {m}
              {b.outputTarget && (b.type === 'farm' || b.type === 'workshop') && <> → {b.outputTarget}</>}
            </p>
          ))}
        </div>
      )}
      {b.state === 'operational' && def.storage > 0 && (
        <div className="bcard-stock">
          {RESOURCES.filter((k) => b.stock[k] > 0).map((k) => (
            <span key={k}>
              {b.stock[k]} {t(`resource.${k}`, undefined, RESOURCE_LABEL[k])}
            </span>
          ))}
        </div>
      )}

      {b.state === 'construction' && (
        <div className="bcard-block">
          <h4>{t('bcard.building')}</h4>
          <Bar
            label={t('bcard.materialsProgress', { delivered: b.delivered, required: b.required })}
            value={b.delivered}
            max={b.required}
            tone="wood"
          />
          <Bar label={t('bcard.builtPct', { pct: Math.round(b.progress * 100) })} value={b.progress} max={1} tone="teal" />
          {b.delivered < b.required && hauler && (
            <p className="insp-blurb">
              {t('bcard.fasterHint', {
                hauler: hauler.name,
                goCode: `go to ${b.name}`,
                dropCode: 'drop all',
              })}
            </p>
          )}
        </div>
      )}
      {b.state === 'damaged' && (
        <div className="bcard-block">
          {(b.type === 'hub' || b.type === 'generator') && (
            <Bar
              label={t('bcard.materialsProgress', { delivered: b.delivered, required: b.required })}
              value={b.delivered}
              max={b.required}
              tone="wood"
            />
          )}
          {blocker ? (
            <p className="warn-line">{blocker}</p>
          ) : b.type === 'hub' || b.type === 'generator' ? (
            <p className="insp-blurb">{t('bcard.readyStart')}</p>
          ) : (
            <p className="insp-blurb">
              {t('bcard.repairNeeds', { count: Math.max(0, b.required - b.delivered) })}
            </p>
          )}
        </div>
      )}

      {b.state === 'operational' && b.type === 'garage' && (
        <div className="bcard-block">
          <h4>{t('bcard.scoutTruckTitle')}</h4>
          <div className="actions">
            <button
              className={`kit ${world.scoutVehicle ? 'kit-cream' : 'kit-amber'} kit-sm`}
              disabled={world.scoutVehicle}
              onClick={() => {
                const res = world.buildScoutVehicle();
                if (!res.ok) useGame.getState().toast(res.reason ?? t('bcard.cannotBuildYet'), 'warn');
                play(res.ok ? 'complete' : 'error');
                bump();
              }}
            >
              {world.scoutVehicle ? t('bcard.scoutTruckBuilt') : t('bcard.buildScoutTruck')}
            </button>
          </div>
          <h4>{t('bcard.buggyUpgradesTitle')}</h4>
          <div className="actions">
            {(['turbo', 'trunk', 'lights'] as const).map((key) => {
              const owned = world.roverUpgrades[key];
              const label = t(`bcard.upgrade.${key}`);
              return (
                <button
                  key={key}
                  className={`kit ${owned ? 'kit-cream' : 'kit-teal'} kit-sm`}
                  disabled={owned}
                  onClick={() => {
                    const ok = world.buyRoverUpgrade(key);
                    useGame
                      .getState()
                      .toast(
                        ok ? t('bcard.installedToast', { label }) : t('bcard.needMaterialsUpgrade'),
                        ok ? 'good' : 'warn',
                      );
                    play(ok ? 'complete' : 'error');
                    bump();
                  }}
                >
                  {owned ? `✓ ${label}` : label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {b.state === 'operational' && (
        <p className="bcard-if">
          <b>{t('bcard.ifStops')}</b> {info.ifStopped}
        </p>
      )}

      <div className="actions">
        {b.state === 'operational' &&
          b.type === 'comms' &&
          b.powered &&
          (world.radioSignalReady() ? (
            <button
              className="kit kit-amber bt-pulse"
              onClick={() => {
                useGame.setState({ minigame: 'radio' });
                play('click');
              }}
            >
              {t('bcard.decodeSignal')}
            </button>
          ) : world.radioDoneTonight() ? (
            <button
              className="kit kit-cream"
              onClick={() => {
                if (world.paused) world.resume();
                useGame.setState({ skipTo: 'morning' });
                play('click');
                bump();
              }}
              title={t('bcard.newcomerDawnTitle')}
            >
              {t('bcard.newcomerDawn')}
            </button>
          ) : (
            <button
              className="kit kit-cream"
              onClick={() => {
                if (world.paused) world.resume();
                useGame.setState({ skipTo: 'night' });
                play('click');
                bump();
              }}
            >
              {t('bcard.skipNight')}
            </button>
          ))}
        {b.state === 'operational' && def.programmable && (
          <button
            className="kit kit-teal"
            onClick={() => {
              useGame.setState({ terminalBuildingId: b.id, terminalMachineId: null });
              play('click');
            }}
          >
            {t('bcard.program')}
          </button>
        )}
        {b.state === 'damaged' && world.hero.carrying && b.delivered < b.required && (
          <button className="kit kit-amber" onClick={interact}>
            {t('bcard.deliverMaterials')}
          </button>
        )}
        {b.state === 'damaged' &&
          (b.type === 'hub' || b.type === 'generator') &&
          b.delivered >= b.required && (
            <button
              className="kit kit-teal"
              onClick={() => {
                useGame.setState({ minigame: b.type as 'hub' | 'generator' });
                play('click');
              }}
            >
              {b.type === 'hub' ? t('bcard.bootHub') : t('bcard.startGenerator')}
            </button>
          )}
        {b.state === 'damaged' && b.type !== 'hub' && b.type !== 'generator' && (
          <button
            className="kit kit-amber"
            disabled={Boolean(blocker)}
            onClick={() => {
              world.heroFix(b.id);
              play('order');
              bump();
            }}
          >
            {t('bcard.fixIt')}
          </button>
        )}
        {world.hero.carrying && b.state !== 'damaged' && (
          <button className="kit kit-cream" onClick={interact}>
            {t('bcard.deliver')}
          </button>
        )}
        {b.state === 'construction' && b.delivered < b.required && hauler && (
          <button className="kit kit-teal" onClick={() => openCode(world, hauler.id)}>
            {t('bcard.supplyWith', { name: hauler.name })}
          </button>
        )}
        {b.state === 'construction' && !world.hero.carrying && (
          <button className="kit kit-amber" onClick={interact}>
            {t('bcard.helpBuild')}
          </button>
        )}
        {b.type !== 'hub' && b.type !== 'generator' && (
          <button
            className="kit kit-cream"
            onClick={() => {
              useGame.setState({ placing: { type: b.type, rot: b.rotDeg, moveId: b.id }, panel: null });
              play('click');
            }}
          >
            {t('bcard.move')}
          </button>
        )}
        {b.state === 'construction' && (
          <button
            className="kit kit-cream"
            onClick={() => {
              world.cancelConstruction(b.id);
              close();
              play('click');
            }}
          >
            {t('common.cancel')}
          </button>
        )}
        {pageOpen(world, page) && (
          <button
            className="kit kit-cream"
            onClick={() => {
              openLibrary(page);
              play('click');
            }}
          >
            <Icon name="library" size={16} /> {t('bcard.learnMore')}
          </button>
        )}
      </div>
    </section>
  );
}

function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  return (
    <div className="bcard-bar">
      <span>{label}</span>
      <div className="meter">
        <i
          style={{
            width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%`,
            background: `var(--ui-${tone})`,
          }}
        />
      </div>
    </div>
  );
}
