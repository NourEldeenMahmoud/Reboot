import type { LearnerProfile } from './assistant/profile';
export const modes = ['Cards', 'Blocks', 'Guided', 'Code'] as const;
export type Mode = (typeof modes)[number];
export type Task = 'order' | 'loop' | 'variables' | 'conditions';
export function pilotTask(chapter?: string, id?: string): Task | null {
  if (chapter === '3' && id === 'order') return id;
  if (chapter === '4' && (id === 'loop' || id === 'variables' || id === 'conditions')) return id;
  return null;
}

export type Upgrade = 'Blocks' | 'Preview' | 'Guided' | 'Code';
export interface Evidence {
  runs: number;
  errors: number;
  helped: boolean;
  reused: boolean;
  completed: boolean;
}
export interface LearningPath {
  evidence: Partial<Record<Task, Evidence>>;
  decisions: Record<string, { accepted?: Upgrade; acceptedAt?: Task; later?: Task }>;
}
export function newPath(): LearningPath {
  return { evidence: {}, decisions: {} };
}
export function evidenceFor(path: LearningPath, task: Task) {
  return (path.evidence[task] ??= { runs: 0, errors: 0, helped: false, reused: false, completed: false });
}

// Only completed, player-run objectives count. The first scripted failure is
// expected in these lessons. Repeated errors need another successful challenge.
export function readiness(row?: Evidence) {
  if (!row?.completed || !row.runs) return 0;
  const independent = row.helped ? 0 : 35;
  const priorSkill = row.reused ? 25 : 0;
  const debugging = row.errors === 0 || (!row.helped && row.errors === 1) ? 20 : 0;
  const challenge = row.runs <= 3 ? 20 : 0;
  return independent + priorSkill + debugging + challenge;
}

export function routeKey(profile: LearnerProfile) {
  return (profile.age_band ?? 'unknown') + '-' + (profile.experience ?? 'unknown');
}
const previous = { loop: 'order', variables: 'loop', conditions: 'variables' } as const;
export function editorPath(profile: LearnerProfile, task: Task, path: LearningPath) {
  const { age_band: age, experience } = profile;
  const expert = experience === 'programmer' || experience === 'knows_language';
  const child = age === 'under_10' || age === '10_13' || !age;
  const scratch = experience === 'blocks';
  const decision = path.decisions[routeKey(profile)];
  const accepted = decision?.accepted;
  const prior = task === 'order' ? undefined : path.evidence[previous[task]];
  const score = readiness(prior);
  const ready = score >= 85;
  const available: Mode[] = [];
  let offer: Upgrade | undefined;
  let start: Mode = 'Blocks';
  if (expert) return { available: modes, start: 'Code' as Mode, preview: true, score, offer, later: false };
  if (task === 'order') {
    start = child && !scratch ? 'Cards' : 'Blocks';
    available.push(start);
  } else {
    if (task === 'loop' && child && !scratch && prior?.completed) {
      available.push('Cards');
      if (accepted !== 'Blocks') {
        return {
          available,
          start: 'Cards' as Mode,
          preview: false,
          score,
          offer: ready ? ('Blocks' as const) : undefined,
          later: decision?.later === task,
        };
      }
    }
    available.push('Blocks');
    const guided = accepted === 'Guided' || accepted === 'Code';
    if (guided) {
      available.push('Guided');
      start = 'Guided';
    }
    if (accepted === 'Code') {
      available.push('Code');
      start = 'Code';
    }
    // After a Cards-only loop, introduce the required visual counter before offering a preview.
    const firstBlockLesson =
      child && !scratch && task === 'variables' && path.evidence.order?.completed && !accepted;
    if (ready && !firstBlockLesson && decision?.acceptedAt !== task) {
      if (!child && !guided) offer = 'Guided';
      else if (!child && accepted === 'Guided' && task === 'conditions') offer = 'Code';
      else if (child && task !== 'loop' && (!accepted || accepted === 'Blocks'))
        offer = scratch ? 'Guided' : 'Preview';
      else if (age === '10_13' && task === 'conditions' && accepted === 'Preview') offer = 'Guided';
    }
  }
  return {
    available,
    start,
    preview: !!accepted && accepted !== 'Blocks',
    score,
    offer,
    later: decision?.later === task,
  };
}

export function respond(
  path: LearningPath,
  profile: LearnerProfile,
  task: Task,
  answer: 'accept' | 'later' | 'reopen',
) {
  const { offer } = editorPath(profile, task, path);
  if (!offer) return;
  const entry = (path.decisions[routeKey(profile)] ??= {});
  if (answer === 'accept') {
    entry.accepted = offer;
    entry.acceptedAt = task;
  }
  entry.later = answer === 'later' ? task : undefined;
}
