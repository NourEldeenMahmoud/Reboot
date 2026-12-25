import { t } from '../i18n';

export type CyberIncidentId =
  | 'impostor-device'
  | 'signal-spoofing'
  | 'data-tampering'
  | 'remote-takeover'
  | 'corrupted-network'
  | 'replay-attack';

export type ProtectionTier = 1 | 2 | 3 | 4;
export type Severity = 'low' | 'medium' | 'high';
export type Attribution = 'Unknown Devices' | 'MERIDIAN' | 'Corrupted Systems' | 'Human Mistakes';

export interface NetworkDevice {
  id: string;
  name: string;
  kind: 'building' | 'machine' | 'unknown';
  status: 'trusted' | 'suspicious' | 'infected' | 'blocked';
  connectedTo: string[];
  ip: string;
}

export interface SecurityLogEntry {
  id: string;
  time: string;
  source: string;
  target: string;
  detail: string;
  suspicious: boolean;
}

export interface CyberIncidentSpec {
  id: CyberIncidentId;
  tierRequired: ProtectionTier;
  severity: Severity;
  attribution: Attribution;
  targetBuilding: 'warehouse' | 'hub' | 'comms' | 'workshop';
  titleKey: string;
  titleFallback: string;
  summaryKey: string;
  summaryFallback: string;
  conceptKey: string;
  conceptFallback: string;
  goalKey: string;
  goalFallback: string;
  brokenCode: string;
  suggestedFix: string;
  hintKey: string;
  hintFallback: string;
  devices: NetworkDevice[];
  logs: SecurityLogEntry[];
  /** Optional integrity mismatch for Data Tampering (recorded vs actual). */
  integrityCheck?: { item: string; recorded: number; actual: number };
}

export const CYBER_INCIDENT_ORDER: CyberIncidentId[] = [
  'impostor-device',
  'signal-spoofing',
  'data-tampering',
  'remote-takeover',
  'corrupted-network',
  'replay-attack',
];

export const CYBER_INCIDENTS: Record<CyberIncidentId, CyberIncidentSpec> = {
  'impostor-device': {
    id: 'impostor-device',
    tierRequired: 1,
    severity: 'low',
    attribution: 'Unknown Devices',
    targetBuilding: 'warehouse',
    titleKey: 'cyber.inc1.title',
    titleFallback: 'Incident 1: The Impostor Device',
    summaryKey: 'cyber.inc1.summary',
    summaryFallback: 'An unknown device (DEV-X99) is trying to access the Warehouse network and control connected units.',
    conceptKey: 'cyber.inc1.concept',
    conceptFallback: 'Authentication & Access Control',
    goalKey: 'cyber.inc1.goal',
    goalFallback: 'Check device identity (`if device is trusted`) and block/deny unknown devices.',
    brokenCode: `on connect(device):
    allow device
    # No authentication check!`,
    suggestedFix: `on connect(device):
    if device.trusted and device.id != "DEV-X99":
        allow device
    else:
        block device`,
    hintKey: 'cyber.inc1.hint',
    hintFallback: 'Hint: Isolate `DEV-X99` in the Network Scanner or add `if device.trusted` and `block` in `else:`.',
    devices: [
      { id: 'hub', name: 'Central Hub', kind: 'building', status: 'trusted', connectedTo: ['warehouse', 'cart-1'], ip: '10.0.0.1' },
      { id: 'warehouse', name: 'Warehouse', kind: 'building', status: 'trusted', connectedTo: ['hub', 'dev-x99'], ip: '10.0.0.4' },
      { id: 'cart-1', name: 'Cart-1', kind: 'machine', status: 'trusted', connectedTo: ['hub'], ip: '10.0.1.1' },
      { id: 'dev-x99', name: 'DEV-X99 (Unknown)', kind: 'unknown', status: 'suspicious', connectedTo: ['warehouse'], ip: '192.168.7.99' },
    ],
    logs: [
      { id: 'l1', time: '08:12:04', source: 'Cart-1', target: 'Warehouse', detail: 'Stock sync OK', suspicious: false },
      { id: 'l2', time: '08:12:19', source: 'DEV-X99', target: 'Warehouse', detail: 'AUTH_BYPASS attempt on port 44', suspicious: true },
      { id: 'l3', time: '08:12:25', source: 'DEV-X99', target: 'Warehouse', detail: 'Door unlock requested without token', suspicious: true },
    ],
  },
  'signal-spoofing': {
    id: 'signal-spoofing',
    tierRequired: 2,
    severity: 'medium',
    attribution: 'MERIDIAN',
    targetBuilding: 'comms',
    titleKey: 'cyber.inc2.title',
    titleFallback: 'Incident 2: Signal Spoofing',
    summaryKey: 'cyber.inc2.summary',
    summaryFallback: 'Fake signals are reaching haulers and making them execute commands settlers never requested.',
    conceptKey: 'cyber.inc2.concept',
    conceptFallback: 'Functions & Input Validation',
    goalKey: 'cyber.inc2.goal',
    goalFallback: 'Validate each incoming message source (`if msg.source is trusted`) and reject spoofed commands.',
    brokenCode: `on signal(msg):
    execute msg.command`,
    suggestedFix: `function is_valid(msg):
    return msg.source == "HUB"

on signal(msg):
    if is_valid(msg):
        execute msg.command
    else:
        reject msg`,
    hintKey: 'cyber.inc2.hint',
    hintFallback: 'Hint: Check `msg.source` / `sender` with `if` before executing, and `reject` / `ignore` fake ones.',
    devices: [
      { id: 'hub', name: 'Central Hub', kind: 'building', status: 'trusted', connectedTo: ['comms', 'cart-1'], ip: '10.0.0.1' },
      { id: 'comms', name: 'Comm Tower', kind: 'building', status: 'trusted', connectedTo: ['hub', 'spoof-relay'], ip: '10.0.0.8' },
      { id: 'cart-1', name: 'Cart-1', kind: 'machine', status: 'trusted', connectedTo: ['hub'], ip: '10.0.1.1' },
      { id: 'spoof-relay', name: 'Ghost-Relay-3', kind: 'unknown', status: 'suspicious', connectedTo: ['comms'], ip: '172.16.9.3' },
    ],
    logs: [
      { id: 's1', time: '09:04:10', source: 'HUB', target: 'Cart-1', detail: 'Route: Scrap -> Warehouse', suspicious: false },
      { id: 's2', time: '09:04:14', source: 'Ghost-Relay-3', target: 'Cart-1', detail: 'SPOOFED: Dump cargo in desert', suspicious: true },
    ],
  },
  'data-tampering': {
    id: 'data-tampering',
    tierRequired: 2,
    severity: 'medium',
    attribution: 'Corrupted Systems',
    targetBuilding: 'warehouse',
    titleKey: 'cyber.inc3.title',
    titleFallback: 'Incident 3: Data Tampering',
    summaryKey: 'cyber.inc3.summary',
    summaryFallback: 'Warehouse ledger says 50 Materials exist, but the Integrity Checker counts only 12 actual crates.',
    conceptKey: 'cyber.inc3.concept',
    conceptFallback: 'Variables, Lists & Data Validation',
    goalKey: 'cyber.inc3.goal',
    goalFallback: 'Compare `recorded` vs `actual` stock and sync/validate before updating storage records.',
    brokenCode: `let recorded = 50
update_ledger(recorded)`,
    suggestedFix: `let actual = count_crates()
if recorded != actual:
    sync_ledger(actual)`,
    hintKey: 'cyber.inc3.hint',
    hintFallback: 'Hint: Compare `recorded` with `actual` using `if` and `sync` / `verify` the real count (12).',
    integrityCheck: { item: 'Materials', recorded: 50, actual: 12 },
    devices: [
      { id: 'hub', name: 'Central Hub', kind: 'building', status: 'trusted', connectedTo: ['warehouse'], ip: '10.0.0.1' },
      { id: 'warehouse', name: 'Warehouse Ledger', kind: 'building', status: 'suspicious', connectedTo: ['hub'], ip: '10.0.0.4' },
    ],
    logs: [
      { id: 'd1', time: '10:15:02', source: 'IntegrityChecker', target: 'Warehouse', detail: 'MISMATCH: Recorded=50 vs Actual=12', suspicious: true },
      { id: 'd2', time: '10:15:09', source: 'Warehouse', target: 'Workshop', detail: 'Order failed: phantom stock missing', suspicious: true },
    ],
  },
  'remote-takeover': {
    id: 'remote-takeover',
    tierRequired: 3,
    severity: 'high',
    attribution: 'MERIDIAN',
    targetBuilding: 'workshop',
    titleKey: 'cyber.inc4.title',
    titleFallback: 'Incident 4: Remote Takeover',
    summaryKey: 'cyber.inc4.summary',
    summaryFallback: 'A compromised controller (CTRL-9) is sending unauthorized start/stop overrides to Workshop bots.',
    conceptKey: 'cyber.inc4.concept',
    conceptFallback: 'State Management & Access Control',
    goalKey: 'cyber.inc4.goal',
    goalFallback: 'Revoke/isolate the compromised controller and restore local owner control.',
    brokenCode: `on override(cmd):
    apply cmd`,
    suggestedFix: `on override(cmd):
    if cmd.controller == "CTRL-9":
        revoke cmd
    else:
        restore local_control`,
    hintKey: 'cyber.inc4.hint',
    hintFallback: 'Hint: Isolate `CTRL-9` and add `if` to `revoke`/`block` its overrides and `restore` local control.',
    devices: [
      { id: 'hub', name: 'Central Hub', kind: 'building', status: 'trusted', connectedTo: ['workshop'], ip: '10.0.0.1' },
      { id: 'workshop', name: 'Workshop Bots', kind: 'building', status: 'trusted', connectedTo: ['hub', 'ctrl-9'], ip: '10.0.0.6' },
      { id: 'ctrl-9', name: 'CTRL-9 (Hijacked)', kind: 'unknown', status: 'infected', connectedTo: ['workshop'], ip: '10.0.9.9' },
    ],
    logs: [
      { id: 'r1', time: '11:20:01', source: 'CTRL-9', target: 'Workshop', detail: 'FORCED_STOP override sent', suspicious: true },
      { id: 'r2', time: '11:20:05', source: 'Workshop', target: 'HUB', detail: 'Production halted by remote override', suspicious: true },
    ],
  },
  'corrupted-network': {
    id: 'corrupted-network',
    tierRequired: 3,
    severity: 'high',
    attribution: 'Corrupted Systems',
    targetBuilding: 'hub',
    titleKey: 'cyber.inc5.title',
    titleFallback: 'Incident 5: Corrupted Network',
    summaryKey: 'cyber.inc5.summary',
    summaryFallback: 'An infected relay (NODE-BAD) is spreading corrupted packets to neighboring buildings.',
    conceptKey: 'cyber.inc5.concept',
    conceptFallback: 'Graphs & Network Isolation',
    goalKey: 'cyber.inc5.goal',
    goalFallback: 'Quarantine/isolate the infected node in a loop/check and verify clean neighbors before reconnecting.',
    brokenCode: `for each node in network:
    forward packets to node`,
    suggestedFix: `for each node in network:
    if node.infected:
        isolate node
    else:
        verify node`,
    hintKey: 'cyber.inc5.hint',
    hintFallback: 'Hint: Loop over `network`, check `if node.infected: isolate node`, and `verify` clean nodes.',
    devices: [
      { id: 'hub', name: 'Central Hub', kind: 'building', status: 'trusted', connectedTo: ['node-bad', 'warehouse'], ip: '10.0.0.1' },
      { id: 'node-bad', name: 'NODE-BAD (Infected)', kind: 'unknown', status: 'infected', connectedTo: ['hub', 'comms'], ip: '10.0.4.13' },
      { id: 'comms', name: 'Comm Tower', kind: 'building', status: 'suspicious', connectedTo: ['node-bad'], ip: '10.0.0.8' },
      { id: 'warehouse', name: 'Warehouse', kind: 'building', status: 'trusted', connectedTo: ['hub'], ip: '10.0.0.4' },
    ],
    logs: [
      { id: 'c1', time: '12:01:11', source: 'NODE-BAD', target: 'Comm Tower', detail: 'Corrupted payload propagated', suspicious: true },
      { id: 'c2', time: '12:01:18', source: 'NODE-BAD', target: 'Central Hub', detail: 'CRC mismatch storm detected', suspicious: true },
    ],
  },
  'replay-attack': {
    id: 'replay-attack',
    tierRequired: 4,
    severity: 'high',
    attribution: 'MERIDIAN',
    targetBuilding: 'hub',
    titleKey: 'cyber.inc6.title',
    titleFallback: 'Incident 6: Replay Attack',
    summaryKey: 'cyber.inc6.summary',
    summaryFallback: 'Old delivery commands (#104) are being replayed to haulers, wasting resources on duplicate trips.',
    conceptKey: 'cyber.inc6.concept',
    conceptFallback: 'Lists, IDs & Replay Guard',
    goalKey: 'cyber.inc6.goal',
    goalFallback: 'Track seen message IDs in a list and reject/ignore any command whose ID was already processed.',
    brokenCode: `on command(cmd):
    run cmd`,
    suggestedFix: `let seen_ids = []
on command(cmd):
    if cmd.id in seen_ids:
        reject cmd
    else:
        add cmd.id to seen_ids
        run cmd`,
    hintKey: 'cyber.inc6.hint',
    hintFallback: 'Hint: Keep a `seen` list of IDs, check `if cmd.id in seen`, and `reject` duplicates.',
    devices: [
      { id: 'hub', name: 'Central Hub', kind: 'building', status: 'trusted', connectedTo: ['cart-1', 'replay-box'], ip: '10.0.0.1' },
      { id: 'cart-1', name: 'Cart-1', kind: 'machine', status: 'trusted', connectedTo: ['hub'], ip: '10.0.1.1' },
      { id: 'replay-box', name: 'Echo-Buffer (Replay)', kind: 'unknown', status: 'suspicious', connectedTo: ['hub'], ip: '10.0.8.88' },
    ],
    logs: [
      { id: 'p1', time: '14:30:00', source: 'HUB', target: 'Cart-1', detail: 'CMD #104 executed', suspicious: false },
      { id: 'p2', time: '14:30:12', source: 'Echo-Buffer', target: 'Cart-1', detail: 'REPLAY: CMD #104 sent again', suspicious: true },
      { id: 'p3', time: '14:30:24', source: 'Echo-Buffer', target: 'Cart-1', detail: 'REPLAY: CMD #104 sent again', suspicious: true },
    ],
  },
};

function hasToken(src: string, words: string[]): boolean {
  return words.some((w) => (/^[a-z0-9_ ]+$/i.test(w) ? new RegExp(`\\b${w}\\b`, 'i').test(src) : src.includes(w)));
}

export function evaluateCyberFix(id: CyberIncidentId, code: string): { ok: boolean; errKey: string; errFallback: string } {
  const src = code.trim().toLowerCase();
  const hasIf = hasToken(src, ['if', 'elif', 'when', 'لو', 'إذا']);

  switch (id) {
    case 'impostor-device': {
      const auth = hasToken(src, ['trusted', 'auth', 'authorized', 'dev-x99', 'allow', 'موثوق', 'مصرح', 'صلاحية']);
      const block = hasToken(src, ['block', 'deny', 'reject', 'isolate', 'else', 'امنع', 'ارفض', 'اعزل', 'وإلا']);
      if (hasIf && auth && block) return { ok: true, errKey: '', errFallback: '' };
      return {
        ok: false,
        errKey: 'cyber.err.1',
        errFallback: 'DEV-X99 can still connect! Add an `if` check for trusted devices and block unknown ones.',
      };
    }
    case 'signal-spoofing': {
      const check = hasToken(src, ['source', 'sender', 'valid', 'hub', 'verify', 'مصدر', 'راسل', 'صحيح', 'تحقق']);
      const reject = hasToken(src, ['reject', 'ignore', 'drop', 'block', 'else', 'ارفض', 'تجاهل', 'امنع', 'وإلا']);
      if (hasIf && check && reject) return { ok: true, errKey: '', errFallback: '' };
      return {
        ok: false,
        errKey: 'cyber.err.2',
        errFallback: 'Spoofed signals still execute! Check `source`/`valid` with `if` and reject invalid signals.',
      };
    }
    case 'data-tampering': {
      const cmp = hasToken(src, ['actual', 'recorded', 'count', '12', 'verify', 'check', 'فعلي', 'مسجل', 'تحقق']);
      const sync = hasToken(src, ['sync', 'sync_ledger', 'fix', 'update', 'correct', 'else', 'صحح', 'حدّث', 'زامن']);
      if (hasIf && cmp && sync) return { ok: true, errKey: '', errFallback: '' };
      return {
        ok: false,
        errKey: 'cyber.err.3',
        errFallback: 'Ledger still mismatches (50 vs 12)! Compare `recorded` with `actual` using `if` and sync it.',
      };
    }
    case 'remote-takeover': {
      const ctrl = hasToken(src, ['ctrl-9', 'controller', 'override', 'owner', 'local', 'تحكم', 'أمر']);
      const act = hasToken(src, ['revoke', 'isolate', 'block', 'restore', 'deny', 'اعزل', 'امنع', 'الغي', 'استعد']);
      if (hasIf && ctrl && act) return { ok: true, errKey: '', errFallback: '' };
      return {
        ok: false,
        errKey: 'cyber.err.4',
        errFallback: 'CTRL-9 still overrides Workshop bots! Check the controller with `if`, revoke it, and restore control.',
      };
    }
    case 'corrupted-network': {
      const iso = hasToken(src, ['infected', 'bad', 'isolate', 'quarantine', 'اعزل', 'مصاب', 'فاسد']);
      const ver = hasToken(src, ['verify', 'clean', 'check', 'else', 'for', 'افحص', 'سليم', 'وإلا', 'لكل']);
      if (hasIf && iso && ver) return { ok: true, errKey: '', errFallback: '' };
      return {
        ok: false,
        errKey: 'cyber.err.5',
        errFallback: 'Infection is still spreading! Isolate infected nodes with `if` and verify clean neighbors.',
      };
    }
    case 'replay-attack': {
      const seen = hasToken(src, ['seen', 'history', 'list', 'id', 'duplicate', 'سجل', 'قائمة', 'مكرر']);
      const rej = hasToken(src, ['reject', 'ignore', 'drop', 'else', 'ارفض', 'تجاهل', 'امنع', 'وإلا']);
      if (hasIf && seen && rej) return { ok: true, errKey: '', errFallback: '' };
      return {
        ok: false,
        errKey: 'cyber.err.6',
        errFallback: 'Duplicate CMD #104 still runs! Track seen IDs in a list and reject already-seen commands.',
      };
    }
  }
}

export function protectionTierForSolved(solvedCount: number): ProtectionTier {
  if (solvedCount >= 5) return 4;
  if (solvedCount >= 3) return 3;
  if (solvedCount >= 1) return 2;
  return 1;
}

const CYBER_REACTIONS: Record<'problem' | 'investigate' | 'success', Array<{ key: string; en: string }>> = {
  problem: [
    { key: 'cyber.react.p1', en: 'Teo: Whoa — what is that unknown device on our network?!' },
    { key: 'cyber.react.p2', en: 'Mara: The Warehouse won’t open! Something is blocking it.' },
    { key: 'cyber.react.p3', en: 'Nadia: Cart-1 is executing commands nobody asked for!' },
  ],
  investigate: [
    { key: 'cyber.react.i1', en: 'Teo: Find anything suspicious in the Connection Monitor logs?' },
    { key: 'cyber.react.i2', en: 'Nadia: Looks like the weird traffic is coming from that rogue node.' },
    { key: 'cyber.react.i3', en: 'Mara: Careful — another device might get affected if we leave it open!' },
  ],
  success: [
    { key: 'cyber.react.s1', en: 'Teo: Nice! The network is back and clean!' },
    { key: 'cyber.react.s2', en: 'Mara: Thought we’d have to shut down the whole Warehouse!' },
    { key: 'cyber.react.s3', en: 'Nadia: Good thing you caught that before it spread!' },
  ],
};

const recentCyberKeys: string[] = [];

export function pickCyberReaction(phase: 'problem' | 'investigate' | 'success'): string {
  const pool = CYBER_REACTIONS[phase];
  const fresh = pool.filter((x) => !recentCyberKeys.includes(x.key));
  const pick = (fresh.length > 0 ? fresh : pool)[0];
  recentCyberKeys.unshift(pick.key);
  if (recentCyberKeys.length > 4) recentCyberKeys.pop();
  return t(pick.key, undefined, pick.en);
}
