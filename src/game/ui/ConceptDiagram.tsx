import { t, useLocale } from '../i18n';
import { ModelThumb, type ThumbKind } from './BuildingThumbnail';

interface FlowNode {
  kind: ThumbKind;
  label: string;
  tag?: string;
  tagTone?: 'amber' | 'teal' | 'rust';
}

interface FlowStep {
  node: FlowNode;
  arrow?: string;
}

interface VisualFlowSpec {
  loopBadge?: string;
  steps: FlowStep[];
  branch?: {
    yesLabel: string;
    yesNode: FlowNode;
    noLabel: string;
    noNode: FlowNode;
  };
}

function buildFlows(): Record<string, VisualFlowSpec> {
  return {
    sequence: {
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1') }, arrow: 'go to' },
        { node: { kind: 'scrap', label: t('diagram.scrapPile'), tag: 'pick up', tagTone: 'amber' }, arrow: 'go to' },
        { node: { kind: 'hub', label: t('diagram.hub'), tag: 'drop all', tagTone: 'teal' } },
      ],
    },
    commands: {
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1'), tag: 'go to', tagTone: 'amber' }, arrow: '→' },
        { node: { kind: 'scrap', label: t('diagram.scrap'), tag: 'pick up 4', tagTone: 'amber' }, arrow: '→' },
        { node: { kind: 'warehouse', label: t('diagram.warehouse'), tag: 'drop all', tagTone: 'teal' } },
      ],
    },
    loops: {
      loopBadge: '↺ repeat 4 times',
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1') }, arrow: 'go to' },
        { node: { kind: 'scrap', label: t('diagram.scrapPile'), tag: '+4', tagTone: 'amber' }, arrow: t('diagram.deliver') },
        { node: { kind: 'hub', label: t('diagram.hub'), tag: 'drop all', tagTone: 'teal' }, arrow: '↺' },
      ],
    },
    'infinite-loop': {
      loopBadge: '↺ repeat forever',
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1') }, arrow: 'go to' },
        { node: { kind: 'scrap', label: t('diagram.scrapPile') }, arrow: t('diagram.deliver') },
        { node: { kind: 'warehouse', label: t('diagram.warehouse') }, arrow: '∞ ↺' },
      ],
    },
    variables: {
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1'), tag: 'trips = 0', tagTone: 'amber' }, arrow: t('diagram.trip1') },
        { node: { kind: 'scrap', label: t('diagram.scrapPile'), tag: 'trips = 1', tagTone: 'amber' }, arrow: t('diagram.trip2') },
        { node: { kind: 'hub', label: t('diagram.hub'), tag: 'trips = 2', tagTone: 'teal' } },
      ],
    },
    conditionals: {
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1') }, arrow: t('diagram.check') },
        { node: { kind: 'hub', label: t('diagram.hubFull'), tag: 'if hub is full', tagTone: 'amber' } },
      ],
      branch: {
        yesLabel: t('diagram.yes'),
        yesNode: { kind: 'warehouse', label: t('diagram.warehouse'), tag: 'drop all', tagTone: 'teal' },
        noLabel: t('diagram.no'),
        noNode: { kind: 'hub', label: t('diagram.hub'), tag: 'drop all', tagTone: 'amber' },
      },
    },
    functions: {
      loopBadge: t('diagram.reusableTrip'),
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1'), tag: 'haul()', tagTone: 'teal' }, arrow: '→' },
        { node: { kind: 'scrap', label: t('diagram.scrapPile') }, arrow: '→' },
        { node: { kind: 'hub', label: t('diagram.hub') } },
      ],
    },
    parameters: {
      loopBadge: 'haul(pile, store)',
      steps: [
        { node: { kind: 'scrap', label: 'pile', tag: t('diagram.input1'), tagTone: 'amber' }, arrow: '+' },
        { node: { kind: 'cart', label: t('diagram.cart1'), tag: 'haul()', tagTone: 'teal' }, arrow: '→' },
        { node: { kind: 'warehouse', label: 'store', tag: t('diagram.input2'), tagTone: 'teal' } },
      ],
    },
    'return-values': {
      steps: [
        { node: { kind: 'hub', label: t('diagram.checkHub'), tag: 'pick_store()', tagTone: 'amber' }, arrow: 'return' },
        { node: { kind: 'warehouse', label: '"warehouse"', tag: t('diagram.answer'), tagTone: 'teal' }, arrow: 'go to' },
        { node: { kind: 'cart', label: t('diagram.cart1'), tag: t('diagram.delivers'), tagTone: 'teal' } },
      ],
    },
    lists: {
      loopBadge: 'for each pile in [ ... ]',
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1') }, arrow: t('diagram.first') },
        { node: { kind: 'scrap', label: t('diagram.scrap1'), tag: t('diagram.item1'), tagTone: 'amber' }, arrow: t('diagram.second') },
        { node: { kind: 'scrap', label: t('diagram.eastScrap'), tag: t('diagram.item2'), tagTone: 'amber' }, arrow: t('diagram.drop') },
        { node: { kind: 'hub', label: t('diagram.hub') } },
      ],
    },
    errors: {
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1') }, arrow: 'try:' },
        { node: { kind: 'scrap', label: t('diagram.emptyPile'), tag: t('diagram.errorTag'), tagTone: 'rust' } },
      ],
      branch: {
        yesLabel: 'on error: →',
        yesNode: { kind: 'scrap', label: t('diagram.mainScrap'), tag: t('diagram.backupTag'), tagTone: 'teal' },
        noLabel: t('diagram.then'),
        noNode: { kind: 'hub', label: t('diagram.hub'), tag: t('diagram.noCrash'), tagTone: 'amber' },
      },
    },
    messages: {
      steps: [
        { node: { kind: 'cart', label: t('diagram.cart1'), tag: 'send "full"', tagTone: 'amber' }, arrow: '📡' },
        { node: { kind: 'comms', label: t('diagram.comms') }, arrow: '📡' },
        { node: { kind: 'cart', label: t('diagram.cart2'), tag: 'when message', tagTone: 'teal' } },
      ],
    },
    'building-code': {
      steps: [
        { node: { kind: 'scrap', label: t('diagram.materials2') }, arrow: '→' },
        { node: { kind: 'workshop', label: t('diagram.workshop'), tag: 'craft kit', tagTone: 'amber' }, arrow: '→' },
        { node: { kind: 'kit', label: t('diagram.repairKit'), tag: t('diagram.output'), tagTone: 'teal' } },
      ],
    },
    dependency: {
      steps: [
        { node: { kind: 'generator', label: t('diagram.generator'), tag: t('diagram.power'), tagTone: 'amber' }, arrow: '→' },
        { node: { kind: 'water', label: t('diagram.waterPump'), tag: t('diagram.water'), tagTone: 'teal' }, arrow: '→' },
        { node: { kind: 'farm', label: t('diagram.farm'), tag: t('diagram.food'), tagTone: 'teal' } },
      ],
    },
    debugging: {
      steps: [
        { node: { kind: 'cart', label: t('diagram.step1Line'), tag: t('diagram.step'), tagTone: 'amber' }, arrow: '→' },
        { node: { kind: 'hub', label: t('diagram.watchState'), tag: t('diagram.rewind'), tagTone: 'teal' }, arrow: '→' },
        { node: { kind: 'warehouse', label: t('diagram.logConsole'), tag: 'say "..."', tagTone: 'teal' } },
      ],
    },
  };
}

function FlowItem({ node }: { node: FlowNode }) {
  return (
    <div className="vf-item">
      <div className="vf-model">
        <ModelThumb kind={node.kind} label={node.label} />
      </div>
      <span className="vf-label">{node.label}</span>
      {node.tag && <span className={`vf-tag is-${node.tagTone ?? 'amber'}`}>{node.tag}</span>}
    </div>
  );
}

/**
 * Pure visual 3D model sequence diagram — zero cards, zero text walls.
 * Shows real 3D game models connected by bold directional arrows so players grasp the flow at a glance.
 */
export function ConceptDiagram({ id }: { id: string }) {
  useLocale();
  const flow = buildFlows()[id];
  if (!flow) return null;

  return (
    <div className={`vf-strip ${flow.loopBadge ? 'is-loop' : ''}`} aria-label={t('diagram.aria', { id })}>
      {flow.loopBadge && <div className="vf-loop-pill">{flow.loopBadge}</div>}
      <div className="vf-row">
        {flow.steps.map((s, i) => (
          <div key={`${s.node.label}-${i}`} className="vf-seg">
            <FlowItem node={s.node} />
            {s.arrow && (
              <div className="vf-arrow-col" aria-hidden>
                {s.arrow !== '→' && <span className="vf-arrow-txt">{s.arrow}</span>}
                <span className="vf-arrow-line">━━▶</span>
              </div>
            )}
          </div>
        ))}
        {flow.branch && (
          <div className="vf-branch">
            <div className="vf-branch-row">
              <span className="vf-branch-lbl is-teal">{flow.branch.yesLabel}</span>
              <FlowItem node={flow.branch.yesNode} />
            </div>
            <div className="vf-branch-row">
              <span className="vf-branch-lbl is-amber">{flow.branch.noLabel}</span>
              <FlowItem node={flow.branch.noNode} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
