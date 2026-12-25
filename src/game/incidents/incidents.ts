import { t } from '../i18n';

export type IncidentId = 'runaway-irrigation' | 'unauthorized-access' | 'signal-intrusion';

export interface IncidentSpec {
  id: IncidentId;
  buildingType: 'water' | 'warehouse' | 'comms';
  conceptKey: string;
  conceptFallback: string;
  titleKey: string;
  titleFallback: string;
  summaryKey: string;
  summaryFallback: string;
  goalKey: string;
  goalFallback: string;
  brokenCode: string;
  suggestedFix: string;
  hintKey: string;
  hintFallback: string;
}

export const INCIDENTS: Record<IncidentId, IncidentSpec> = {
  'runaway-irrigation': {
    id: 'runaway-irrigation',
    buildingType: 'water',
    conceptKey: 'inc.irr.concept',
    conceptFallback: 'Conditionals & Stop Limits',
    titleKey: 'inc.irr.title',
    titleFallback: 'Runaway Irrigation',
    summaryKey: 'inc.irr.summary',
    summaryFallback: 'The irrigation pump is flooding Plot A while the rest of the crops stay dry.',
    goalKey: 'inc.irr.goal',
    goalFallback: 'Add a condition (if / stop or limit) so watering stops once moisture reaches 100% and moves to other plots.',
    brokenCode: `repeat forever:
    pump water to "plot A"
    # Missing moisture check!`,
    suggestedFix: `for each plot in ["plot A", "plot B"]:
    if moisture < 100:
        pump water to plot
    else:
        stop`,
    hintKey: 'inc.irr.hint',
    hintFallback: 'Hint: Add an `if` check (e.g. `if moisture < 100:` or `if full: stop`) so Plot A stops flooding.',
  },
  'unauthorized-access': {
    id: 'unauthorized-access',
    buildingType: 'warehouse',
    conceptKey: 'inc.auth.concept',
    conceptFallback: 'Access Control & Guards',
    titleKey: 'inc.auth.title',
    titleFallback: 'Unauthorized Access',
    summaryKey: 'inc.auth.summary',
    summaryFallback: 'An unknown device is trying to open the Warehouse through an unguarded port.',
    goalKey: 'inc.auth.goal',
    goalFallback: 'Check device authorization (if authorized / allow) and block or deny unknown devices.',
    brokenCode: `on request(device):
    open warehouse door
    # Anyone can enter!`,
    suggestedFix: `on request(device):
    if device is authorized:
        open warehouse door
    else:
        block device`,
    hintKey: 'inc.auth.hint',
    hintFallback: 'Hint: Add an `if` guard checking `authorized` or `trusted`, and `block` / `deny` in the `else:` branch.',
  },
  'signal-intrusion': {
    id: 'signal-intrusion',
    buildingType: 'comms',
    conceptKey: 'inc.sig.concept',
    conceptFallback: 'Source & Input Validation',
    titleKey: 'inc.sig.title',
    titleFallback: 'Signal Intrusion',
    summaryKey: 'inc.sig.summary',
    summaryFallback: 'The Comm Tower is accepting overlapping spoofed signals and executing bad commands.',
    goalKey: 'inc.sig.goal',
    goalFallback: 'Verify the message sender/source and checksum/signature before running any command.',
    brokenCode: `on message(msg):
    run msg.command
    # No source check!`,
    suggestedFix: `on message(msg):
    if msg.source is trusted and msg.valid:
        run msg.command
    else:
        ignore msg`,
    hintKey: 'inc.sig.hint',
    hintFallback: 'Hint: Check `msg.source` / `sender` / `valid` with an `if` before `run`, and `ignore` or `reject` invalid ones.',
  },
};

export const INCIDENT_ORDER: IncidentId[] = ['runaway-irrigation', 'unauthorized-access', 'signal-intrusion'];

export interface IncidentEvalResult {
  ok: boolean;
  errorKey: string;
  errorFallback: string;
}

function hasAnyToken(src: string, words: string[]): boolean {
  return words.some((w) =>
    /^[a-z0-9_ ]+$/i.test(w)
      ? new RegExp(`\\b${w}\\b`, 'i').test(src)
      : src.includes(w),
  );
}

/**
 * Goal-based validator: accepts any valid English or Arabic code fix that implements
 * the required safety/control logic for the incident.
 */
export function evaluateIncidentCode(id: IncidentId, code: string): IncidentEvalResult {
  const src = code.trim().toLowerCase();
  const hasCond = hasAnyToken(src, ['if', 'elif', 'when', 'لو', 'إذا']);

  if (id === 'runaway-irrigation') {
    const hasStopOrLimit = hasAnyToken(src, ['stop', 'limit', 'moisture', 'full', 'max', '100', 'توقف', 'وقف', 'حد', 'رطوبة', 'مليان']);
    const hasBalance = hasAnyToken(src, ['plot b', 'for each', 'next', 'all', 'لكل', 'التالي', 'كل']) || hasStopOrLimit;
    if (hasCond && hasStopOrLimit && hasBalance && !src.includes('repeat forever:\n    pump water to "plot a"')) {
      return { ok: true, errorKey: '', errorFallback: '' };
    }
    return {
      ok: false,
      errorKey: 'inc.err.irr',
      errorFallback: 'Plot A is still flooding! Add a condition (`if`) and stop/limit check.',
    };
  }

  if (id === 'unauthorized-access') {
    const hasAuthCheck = hasAnyToken(src, ['authorized', 'auth', 'trusted', 'permit', 'allow', 'صلاحية', 'مصرح', 'موثوق', 'مسموح']);
    const hasBlock = hasAnyToken(src, ['block', 'deny', 'reject', 'else', 'stop', 'امنع', 'ارفض', 'اقفل', 'وإلا', 'توقف']);
    if (hasCond && hasAuthCheck && hasBlock) {
      return { ok: true, errorKey: '', errorFallback: '' };
    }
    return {
      ok: false,
      errorKey: 'inc.err.auth',
      errorFallback: 'Port is still open! Check authorization (`if ... authorized`) and block/deny unknown devices.',
    };
  }

  // signal-intrusion
  const hasSourceCheck = hasAnyToken(src, ['source', 'sender', 'trusted', 'valid', 'verify', 'check', 'checksum', 'مصدر', 'راسل', 'موثوق', 'صحيح', 'تحقق']);
  const hasReject = hasAnyToken(src, ['ignore', 'reject', 'drop', 'block', 'else', 'تجاهل', 'ارفض', 'امنع', 'وإلا']);
  if (hasCond && hasSourceCheck && hasReject) {
    return { ok: true, errorKey: '', errorFallback: '' };
  }
  return {
    ok: false,
    errorKey: 'inc.err.sig',
    errorFallback: 'Spoofed commands still get through! Verify `source`/`valid` with `if` and reject/ignore bad messages.',
  };
}

export type SettlerReactionPhase = 'problem' | 'trying' | 'success';

const SETTLER_REACTIONS: Record<IncidentId, Record<SettlerReactionPhase, Array<{ key: string; en: string }>>> = {
  'runaway-irrigation': {
    problem: [
      { key: 'inc.react.irr.p1', en: 'Mara: The irrigation pump is flooding Plot A while the rest are dry!' },
      { key: 'inc.react.irr.p2', en: 'Teo: Water is everywhere over here — check the pump logic!' },
    ],
    trying: [
      { key: 'inc.react.irr.t1', en: 'Mara: Still spilling over — try adding a stop condition.' },
      { key: 'inc.react.irr.t2', en: 'Teo: Almost! Check the moisture limit before pumping.' },
    ],
    success: [
      { key: 'inc.react.irr.s1', en: 'Mara: Nice! Water is balanced across every crop plot now.' },
      { key: 'inc.react.irr.s2', en: 'Teo: Dry boots again! Great fix, engineer.' },
    ],
  },
  'unauthorized-access': {
    problem: [
      { key: 'inc.react.auth.p1', en: 'Teo: An unknown device is knocking on the Warehouse port!' },
      { key: 'inc.react.auth.p2', en: 'Mara: Someone is trying to sneak into storage — lock it down!' },
    ],
    trying: [
      { key: 'inc.react.auth.t1', en: 'Teo: That port is still open — check if the device is authorized.' },
      { key: 'inc.react.auth.t2', en: 'Mara: Make sure unknown devices get blocked in the else branch!' },
    ],
    success: [
      { key: 'inc.react.auth.s1', en: 'Teo: Unknown connection blocked! Storage is safe again.' },
      { key: 'inc.react.auth.s2', en: 'Mara: Solid security guard — only trusted devices get in now.' },
    ],
  },
  'signal-intrusion': {
    problem: [
      { key: 'inc.react.sig.p1', en: 'Nadia: The Comm Tower is picking up fake overlapping signals!' },
      { key: 'inc.react.sig.p2', en: 'Teo: Spoofed commands are hitting the tower — verify the sender!' },
    ],
    trying: [
      { key: 'inc.react.sig.t1', en: 'Nadia: Fake messages are still slipping through — check the source!' },
      { key: 'inc.react.sig.t2', en: 'Teo: Add a check for trusted sender and valid signal before running.' },
    ],
    success: [
      { key: 'inc.react.sig.s1', en: 'Nadia: Signal is crystal clear! Fake commands are ignored.' },
      { key: 'inc.react.sig.s2', en: 'Teo: Clean validation — the Comm Tower is back under control.' },
    ],
  },
};

const recentReactionKeys: string[] = [];

export function pickSettlerReaction(id: IncidentId, phase: SettlerReactionPhase): string {
  const pool = SETTLER_REACTIONS[id][phase];
  const fresh = pool.filter((item) => !recentReactionKeys.includes(item.key));
  const pick = (fresh.length > 0 ? fresh : pool)[0];
  recentReactionKeys.unshift(pick.key);
  if (recentReactionKeys.length > 6) recentReactionKeys.pop();
  return t(pick.key, undefined, pick.en);
}

/** Ensures incidents never spawn during mini-games, cinematics, or blocking modals, and only 1 active at a time. */
export function canSpawnIncident(state: {
  screen: string;
  minigame: unknown;
  cinematic: unknown;
  onboardingOpen: boolean;
  briefOpen: boolean;
  chapterComplete: unknown;
  activeIncident: unknown;
}): boolean {
  if (state.screen !== 'game') return false;
  if (state.activeIncident) return false;
  if (state.minigame || state.cinematic || state.onboardingOpen || state.briefOpen || state.chapterComplete) {
    return false;
  }
  return true;
}
