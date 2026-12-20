import { useEffect, useRef, useState } from 'react';
import type { EditorView } from '@codemirror/view';
import type { Diagnostic } from '../../script';
import { assistantEnabled } from '../assistant/assistantBridge';
import { play } from '../audio/sfx';
import { t as translate, useI18n } from '../i18n';
import { AssistantChatBody } from './AssistantPanel';
import type { GameWorld } from '../sim/world';
import { useGame } from '../store';
import { createRebootEditor, syncAssistantLineHighlight } from './editor/rebootEditor';
import { Icon } from './Icons';

/**
 * Chapter 11 (Delegation): the code Nadia follows. Orders return at once and she works while the code
 * goes on, so results arrive later in "when nadia returns:".
 */
export function OrdersTerminal({ world }: { world: GameWorld }) {
  const { t } = useI18n();
  // Another code window takes over the same spot: Nadia's orders step aside.
  const open = useGame((s) => s.ordersOpen && !s.terminalMachineId && !s.terminalBuildingId);
  useGame((s) => s.version);
  const assistantLine = useGame((s) => s.assistantHighlightLine);
  const assistantOpen = useGame((s) => s.assistantOpen);
  const host = useRef<HTMLDivElement>(null);
  const [diag, setDiag] = useState<Diagnostic | null>(null);
  const [runMsg, setRunMsg] = useState<string | null>(null);
  const view = useRef<EditorView | null>(null);

  useEffect(() => {
    if (!open || !host.current) return;
    const analyze = (src: string) => world.setOrders(src);
    const v = createRebootEditor(host.current, {
      doc: world.ordersSource,
      readOnly: false,
      onChange: (src) => {
        const errs = analyze(src).filter((d) => d.severity === 'error');
        setDiag(errs[0] ?? null);
        setRunMsg(null);
      },
      analyze,
      completions: () => ({
        commands: ['nadia.explore("rail yard")', 'nadia.bring("scrap")', 'say nadia.found', 'wait 2'],
        keywords: ['when nadia returns:', 'if ', 'else:'],
        conditions: ['nadia.found = "scrap":', 'is_night:', 'is_day:'],
        places: world.explorationSites.map((p) => p.code),
      }),
    });
    view.current = v;
    // Clicking a site beacon on the map types its name here.
    const insert = (text: string) => {
      const sel = v.state.selection.main;
      v.dispatch({
        changes: { from: sel.from, to: sel.to, insert: text },
        selection: { anchor: sel.from + text.length },
      });
      v.focus();
    };
    useGame.setState({ editorInsert: insert });
    return () => {
      v.destroy();
      view.current = null;
      useGame.setState({ editorInsert: null });
    };
  }, [open, world, assistantOpen]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    if (!assistantLine || !assistantLine.orders) return syncAssistantLineHighlight(v, null, null);
    return syncAssistantLineHighlight(v, assistantLine.line, assistantLine.ts);
  }, [assistantLine, open, world]);

  if (!open) return null;
  const nadia = world.scout();
  const trip = world.scoutTrip;
  const site = trip ? world.explorationSites.find((p) => p.id === trip.siteId) : undefined;
  const rtErr = world.ordersRuntime?.error;

  const close = () => {
    useGame.setState({ ordersOpen: false });
    play('click');
  };
  const run = () => {
    const res = world.runOrders();
    if (!res.ok) {
      const e = res.diagnostics.find((d) => d.severity === 'error');
      setDiag(e ?? null);
      setRunMsg(null);
      play('error');
    } else {
      setRunMsg(t('orders.sentMsg'));
      play('order');
    }
    useGame.getState().bump();
  };

  const showHubTab = assistantEnabled();

  return (
    <aside className="terminal" aria-label={t('orders.aria')}>
      <div className="term-head">
        <div className="term-head-top">
          <span className="term-title">
            <Icon name="target" size={24} />
            <div>
              <strong>{t('orders.title')}</strong>
              <small>
                {t('orders.scout')}
                {!nadia
                  ? t('orders.notInCamp')
                  : trip && site
                    ? `${trip.phase === 'back' ? t('orders.comingHome', { site: site.name }) : t('orders.outAt', { site: site.name })}${world.scoutVehicle ? t('orders.driving') : t('orders.onFoot')}`
                    : t('orders.atCamp')}
              </small>
            </div>
          </span>
          <button className="kit-sq kit-rust" onClick={close} aria-label={t('common.close')}>
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>

      {showHubTab && (
        <div className="mode-tabs" role="tablist" aria-label={t('term.ideViewAria')}>
          <button
            type="button"
            role="tab"
            aria-selected={!assistantOpen}
            className={!assistantOpen ? 'on' : ''}
            onClick={() => {
              useGame.setState({ assistantOpen: false });
              play('click');
            }}
          >
            <Icon name="text" size={18} /> {t('term.tabCode')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={assistantOpen}
            className={assistantOpen ? 'on' : ''}
            onClick={() => {
              useGame.setState({ assistantOpen: true });
              play('click');
            }}
          >
            <Icon name="hub" size={18} /> {t('term.tabAskHub')}
          </button>
        </div>
      )}

      {assistantOpen && showHubTab ? (
        <AssistantChatBody world={world} embedded />
      ) : (
        <>
      <div className="term-coach" aria-live="polite">
        <div className="coach-head-row">
          <small className="coach-badge">{t('orders.badge')}</small>
        </div>
        <div className="coach-quote">
          <span className="coach-avatar">🔦</span>
          <p>
            <b>{t('cast.nadia.name', undefined, 'Nadia')}:</b> “{ordersTip(world)}”
          </p>
        </div>
        <p className="orders-why">
          <b>{t('orders.whyTitle')}</b> {t('orders.whyBody')}
        </p>
        <div className="orders-facts">
          <span dir="ltr">
            <b>nadia.found</b> = “{world.scoutFound}”
          </span>
          <span>
            {t('orders.places')}{' '}
            <span dir="ltr">
              {world.explorationSites.map((p) => `"${p.code}"${p.discovered ? ' ✓' : ''}`).join(' · ')}
            </span>
          </span>
          <span className="orders-tip">{t('orders.tip')}</span>
        </div>
      </div>

      <div className="term-code">
        <div className="term-editor" ref={host} />
        <div className="term-status">
          {diag ? (
            <div className="term-err-box">
              {t('orders.lineError', { line: diag.line, msg: diag.message })}
            </div>
          ) : rtErr ? (
            <div className="term-err-box">
              {t('term.stoppedOnLine', { line: rtErr.line, msg: rtErr.message })}
            </div>
          ) : (
            <span className="ts-ok">{runMsg ?? t('orders.defaultMsg')}</span>
          )}
          {world.ordersSaid.length > 0 && (
            <div className="orders-said">
              {world.ordersSaid.slice(-3).map((txt, i) => (
                <div key={i}>🗣️ {txt}</div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="term-controls">
        <button className="kit kit-teal" onClick={run} disabled={!nadia}>
          {t('orders.runBtn')}
        </button>
        <button className="kit kit-cream" onClick={close}>
          {t('common.close')}
        </button>
      </div>
        </>
      )}
    </aside>
  );
}

/** The next small step of Chapter 11: one new piece of code at a time. */
function ordersTip(world: GameWorld): string {
  const f = world.flags;
  if (!f.has('nadia_trip_done')) return translate('orders.tip.1');
  if (!f.has('nadia_brought')) return translate('orders.tip.2');
  if (!f.has('nadia_when_returns')) return translate('orders.tip.3');
  if (!f.has('mechanic_unlocked')) return translate('orders.tip.4');
  if (!f.has('scout_vehicle')) return translate('orders.tip.5');
  if (!f.has('discovered_poi-far-valley')) return translate('orders.tip.6');
  return translate('orders.tip.done');
}
