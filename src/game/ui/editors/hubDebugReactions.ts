import { t } from '../../i18n';

export type DebugReactionCategory =
  | 'syntax'
  | 'unknown_command'
  | 'runtime_empty'
  | 'logic_wrong'
  | 'step_limit'
  | 'success';

interface ReactionLine {
  key: string;
  en: string;
}

const JOKES: Record<DebugReactionCategory, ReactionLine[]> = {
  syntax: [
    { key: 'hub.dbg.syntax.1', en: 'I found an opening. Still waiting for the closing.' },
    { key: 'hub.dbg.syntax.2', en: 'A tiny punctuation mark. A massive disaster.' },
    { key: 'hub.dbg.syntax.3', en: 'The machine is waiting for that bracket. So am I.' },
  ],
  unknown_command: [
    { key: 'hub.dbg.unknown.1', en: 'The cart says it has never heard of that one.' },
    { key: 'hub.dbg.unknown.2', en: "That's one way to invent a new language." },
    { key: 'hub.dbg.unknown.3', en: 'The cart has no idea what you just told it.' },
  ],
  runtime_empty: [
    { key: 'hub.dbg.empty.1', en: 'Cargo loaded: fresh air. Very light.' },
    { key: 'hub.dbg.empty.2', en: "I checked. There's nothing in that cargo." },
    { key: 'hub.dbg.empty.3', en: 'The cart went all that way for absolutely nothing.' },
  ],
  logic_wrong: [
    { key: 'hub.dbg.logic.1', en: 'Great delivery. Wrong address.' },
    { key: 'hub.dbg.logic.2', en: "Technically, the cart did exactly what you asked. That's the problem." },
    { key: 'hub.dbg.logic.3', en: 'Congratulations. You delivered to the wrong place.' },
  ],
  step_limit: [
    { key: 'hub.dbg.limit.1', en: 'So many laps. The cart is getting dizzy.' },
    { key: 'hub.dbg.limit.2', en: "I'm starting to think this is intentional." },
    { key: 'hub.dbg.limit.3', en: 'Should we tell the cart that it can stop now?' },
  ],
  success: [
    { key: 'hub.dbg.success.1', en: 'There it is! The cart respects us again.' },
    { key: 'hub.dbg.success.2', en: 'Wait... that actually worked?! Nice!' },
    { key: 'hub.dbg.success.3', en: 'Look at you. Debugging like a professional.' },
  ],
};

const HINTS: Record<Exclude<DebugReactionCategory, 'success'>, ReactionLine> = {
  syntax: { key: 'hub.dbg.hint.syntax', en: 'Hint: Check for a missing bracket, quote, or colon on the highlighted line.' },
  unknown_command: { key: 'hub.dbg.hint.unknown', en: 'Hint: Check the command spelling against the Toolbox or Cards.' },
  runtime_empty: { key: 'hub.dbg.hint.empty', en: 'Hint: Make sure the cart visits a full source BEFORE trying to pick up or drop.' },
  logic_wrong: { key: 'hub.dbg.hint.logic', en: 'Hint: Compare each step’s target and order with what the goal asks for.' },
  step_limit: { key: 'hub.dbg.hint.limit', en: 'Hint: Reduce the repeat count or add a stop condition so the loop ends.' },
};

export function classifyDebugError(message: string, isCompile = false): Exclude<DebugReactionCategory, 'success'> {
  const m = message.toLowerCase();
  if (m.includes('step limit') || m.includes('infinite') || m.includes('too many steps')) return 'step_limit';
  if (m.includes('unknown') || m.includes('not a command') || m.includes('unexpected word')) return 'unknown_command';
  if (isCompile || m.includes('bracket') || m.includes('paren') || m.includes('indent') || m.includes('syntax') || m.includes('expected')) {
    return 'syntax';
  }
  if (m.includes('empty') || m.includes('nothing') || m.includes('not carrying') || m.includes('no ') || m.includes('short')) {
    return 'runtime_empty';
  }
  return 'logic_wrong';
}

export class HubDebugReactor {
  private counts = new Map<string, number>();
  private recent: string[] = [];
  private lastAt = 0;
  private hadFailure = new Set<string>();

  /** Record a failure for `(levelKey, category)` and return HUB's localized reaction line. */
  reactFailure(
    levelKey: string,
    category: Exclude<DebugReactionCategory, 'success'>,
    opts?: { cooldownMs?: number; customHint?: string; now?: number },
  ): string | null {
    const now = opts?.now ?? Date.now();
    const cooldown = opts?.cooldownMs ?? 1200;
    if (now - this.lastAt < cooldown) return null;
    this.lastAt = now;

    this.hadFailure.add(levelKey);
    const key = `${levelKey}:${category}`;
    const count = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, count);

    // 3rd failure -> helpful hint
    if (count === 3) {
      if (opts?.customHint) return opts.customHint;
      const hint = HINTS[category];
      return t(hint.key, undefined, hint.en);
    }

    const pool = JOKES[category];
    const candidates = pool.filter((item) => !this.recent.includes(item.key));
    const pick = (candidates.length > 0 ? candidates : pool)[(count - 1) % (candidates.length > 0 ? candidates.length : pool.length)];
    this.recent = [pick.key, ...this.recent].slice(0, 4);
    return t(pick.key, undefined, pick.en);
  }

  /** Returns a positive reaction only if the player previously hit an error on this level/machine. */
  reactSuccess(levelKey: string): string | null {
    if (!this.hadFailure.has(levelKey)) return null;
    this.hadFailure.delete(levelKey);
    const pool = JOKES.success;
    const candidates = pool.filter((item) => !this.recent.includes(item.key));
    const pick = candidates[0] ?? pool[0];
    this.recent = [pick.key, ...this.recent].slice(0, 4);
    return t(pick.key, undefined, pick.en);
  }

  reset(levelKey?: string): void {
    if (!levelKey) {
      this.counts.clear();
      this.recent = [];
      this.hadFailure.clear();
      this.lastAt = 0;
      return;
    }
    this.hadFailure.delete(levelKey);
    for (const k of Array.from(this.counts.keys())) {
      if (k.startsWith(`${levelKey}:`)) this.counts.delete(k);
    }
  }
}

export const hubDebugReactor = new HubDebugReactor();
