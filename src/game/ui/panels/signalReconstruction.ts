export type FragmentKind = 'standard' | 'overlap' | 'mask';

export interface SignalFragment {
  id: string;
  nameKey: string;
  fallbackName: string;
  kind: FragmentKind;
  /** Normalized horizontal positions in [0, 100]. */
  lines: number[];
  descKey: string;
  fallbackDesc: string;
}

export interface SignalReconstructionLevel {
  id: 1 | 2 | 3 | 4 | 5;
  titleKey: string;
  fallbackTitle: string;
  goalKey: string;
  fallbackGoal: string;
  hintKey: string;
  fallbackHint: string;
  diagnosisKey: string;
  fallbackDiagnosis: string;
  /** Expected target line positions in [0, 100]. */
  target: number[];
  slotCount: number;
  fragments: SignalFragment[];
}

export interface ReconstructedSignal {
  /** Final sorted unique line positions after combining and masking. */
  result: number[];
  /** Lines contributed before masking. */
  rawLines: number[];
  /** Lines that were removed by masking fragments. */
  maskedOut: number[];
}

export type ValidationStatus = 'incomplete' | 'incorrect' | 'correct';

export interface ReconstructionEval {
  status: ValidationStatus;
  result: number[];
  matched: number[];
  missing: number[];
  extra: number[];
  emptySlots: number;
}

/** Deterministic pattern combination: standard + overlap add lines, then mask removes exact matching lines. */
export function reconstructSignal(placed: Array<SignalFragment | null>): ReconstructedSignal {
  const rawSet = new Set<number>();
  const maskSet = new Set<number>();

  for (const frag of placed) {
    if (!frag) continue;
    if (frag.kind === 'mask') {
      for (const pos of frag.lines) maskSet.add(pos);
    } else {
      for (const pos of frag.lines) rawSet.add(pos);
    }
  }

  const rawLines = Array.from(rawSet).sort((a, b) => a - b);
  const maskedOut: number[] = [];
  const result: number[] = [];

  for (const pos of rawLines) {
    if (maskSet.has(pos)) {
      maskedOut.push(pos);
    } else {
      result.push(pos);
    }
  }

  return { result, rawLines, maskedOut };
}

/** Compares reconstructed spectrum against the target pattern. */
export function validateReconstruction(
  level: SignalReconstructionLevel,
  placed: Array<SignalFragment | null>,
): ReconstructionEval {
  const emptySlots = placed.filter((f) => f === null).length;
  const { result } = reconstructSignal(placed);
  const targetSet = new Set(level.target);
  const resultSet = new Set(result);

  const matched = result.filter((p) => targetSet.has(p));
  const missing = level.target.filter((p) => !resultSet.has(p));
  const extra = result.filter((p) => !targetSet.has(p));

  let status: ValidationStatus = 'incorrect';
  if (emptySlots === level.slotCount) {
    status = 'incomplete';
  } else if (missing.length === 0 && extra.length === 0 && emptySlots === 0) {
    status = 'correct';
  } else if (emptySlots > 0 && extra.length === 0 && missing.length > 0) {
    status = 'incomplete';
  }

  return { status, result, matched, missing, extra, emptySlots };
}

export const RECONSTRUCTION_LEVELS: SignalReconstructionLevel[] = [
  // Level 1: Basic Pattern Matching
  {
    id: 1,
    titleKey: 'mg.sig.l1.title',
    fallbackTitle: 'Level 1 of 5 · Basic Pattern Matching',
    goalKey: 'mg.sig.l1.goal',
    fallbackGoal: 'Select the 2 fragments whose lines combine to match the Target Pattern.',
    hintKey: 'mg.sig.l1.hint',
    fallbackHint: 'Compare the line positions on each fragment with the left and right halves of the target.',
    diagnosisKey: 'mg.sig.l1.diag',
    fallbackDiagnosis: 'Base carrier signal aligned cleanly.',
    target: [15, 30, 70, 85],
    slotCount: 2,
    fragments: [
      {
        id: 'l1-a',
        nameKey: 'mg.sig.frag.lowPair',
        fallbackName: 'Low Pair',
        kind: 'standard',
        lines: [15, 30],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l1-b',
        nameKey: 'mg.sig.frag.midPair',
        fallbackName: 'Center Pair',
        kind: 'standard',
        lines: [40, 55],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l1-c',
        nameKey: 'mg.sig.frag.highPair',
        fallbackName: 'High Pair',
        kind: 'standard',
        lines: [70, 85],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
    ],
  },
  // Level 2: Multiple Fragments
  {
    id: 2,
    titleKey: 'mg.sig.l2.title',
    fallbackTitle: 'Level 2 of 5 · Multiple Fragments',
    goalKey: 'mg.sig.l2.goal',
    fallbackGoal: 'Combine 3 fragments to reproduce the 5-line engine ignition signal.',
    hintKey: 'mg.sig.l2.hint',
    fallbackHint: 'Watch the spacing carefully: one distractor sits at 45 instead of 50!',
    diagnosisKey: 'mg.sig.l2.diag',
    fallbackDiagnosis: 'Ignition timing harmonics verified.',
    target: [10, 25, 50, 75, 90],
    slotCount: 3,
    fragments: [
      {
        id: 'l2-a',
        nameKey: 'mg.sig.frag.bandA',
        fallbackName: 'Band A',
        kind: 'standard',
        lines: [10, 25],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l2-b',
        nameKey: 'mg.sig.frag.bandB',
        fallbackName: 'Band B (Shift)',
        kind: 'standard',
        lines: [45],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l2-c',
        nameKey: 'mg.sig.frag.bandC',
        fallbackName: 'Band C (Peak)',
        kind: 'standard',
        lines: [50],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l2-d',
        nameKey: 'mg.sig.frag.bandD',
        fallbackName: 'Band D',
        kind: 'standard',
        lines: [75, 90],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
    ],
  },
  // Level 3: Overlapping Patterns
  {
    id: 3,
    titleKey: 'mg.sig.l3.title',
    fallbackTitle: 'Level 3 of 5 · Overlapping Patterns',
    goalKey: 'mg.sig.l3.goal',
    fallbackGoal: 'Combine overlapping fragments that share lines in the center spectrum.',
    hintKey: 'mg.sig.l3.hint',
    fallbackHint: 'Overlapping lines at 40 and 60 merge cleanly — pick the 3 fragments that cover 20, 40, 60, and 80.',
    diagnosisKey: 'mg.sig.l3.diag',
    fallbackDiagnosis: 'Overlapping telemetry channels merged.',
    target: [20, 40, 60, 80],
    slotCount: 3,
    fragments: [
      {
        id: 'l3-a',
        nameKey: 'mg.sig.frag.ov1',
        fallbackName: 'Left Sweep',
        kind: 'overlap',
        lines: [20, 40],
        descKey: 'mg.sig.desc.ov',
        fallbackDesc: 'Overlapping fragment: shares positions with neighboring fragments.',
      },
      {
        id: 'l3-b',
        nameKey: 'mg.sig.frag.ov2',
        fallbackName: 'Core Bridge',
        kind: 'overlap',
        lines: [40, 60],
        descKey: 'mg.sig.desc.ov',
        fallbackDesc: 'Overlapping fragment: shares positions with neighboring fragments.',
      },
      {
        id: 'l3-c',
        nameKey: 'mg.sig.frag.ov3',
        fallbackName: 'Right Sweep',
        kind: 'overlap',
        lines: [60, 80],
        descKey: 'mg.sig.desc.ov',
        fallbackDesc: 'Overlapping fragment: shares positions with neighboring fragments.',
      },
      {
        id: 'l3-d',
        nameKey: 'mg.sig.frag.ov4',
        fallbackName: 'Noise Spike',
        kind: 'overlap',
        lines: [40, 70],
        descKey: 'mg.sig.desc.ov',
        fallbackDesc: 'Overlapping fragment: shares positions with neighboring fragments.',
      },
    ],
  },
  // Level 4: Masking Fragments
  {
    id: 4,
    titleKey: 'mg.sig.l4.title',
    fallbackTitle: 'Level 4 of 5 · Masking Fragments',
    goalKey: 'mg.sig.l4.goal',
    fallbackGoal: 'Use a Masking fragment to strip the unwanted noise line at 55.',
    hintKey: 'mg.sig.l4.hint',
    fallbackHint: 'Place both Signal fragments (15, 35, 55, 80) and add the Notch Mask [55] to remove the extra line!',
    diagnosisKey: 'mg.sig.l4.diag',
    fallbackDiagnosis: 'Static interference at 55 filtered out.',
    target: [15, 35, 80],
    slotCount: 3,
    fragments: [
      {
        id: 'l4-a',
        nameKey: 'mg.sig.frag.sigA',
        fallbackName: 'Pulse Alpha',
        kind: 'standard',
        lines: [15, 35, 55],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l4-b',
        nameKey: 'mg.sig.frag.sigB',
        fallbackName: 'Pulse Beta',
        kind: 'standard',
        lines: [80],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l4-c',
        nameKey: 'mg.sig.frag.mask55',
        fallbackName: 'Mask [55]',
        kind: 'mask',
        lines: [55],
        descKey: 'mg.sig.desc.mask',
        fallbackDesc: 'Masking fragment: removes matching line positions from the reconstructed pattern.',
      },
      {
        id: 'l4-d',
        nameKey: 'mg.sig.frag.mask35',
        fallbackName: 'Mask [35]',
        kind: 'mask',
        lines: [35],
        descKey: 'mg.sig.desc.mask',
        fallbackDesc: 'Masking fragment: removes matching line positions from the reconstructed pattern.',
      },
    ],
  },
  // Level 5: The Corrupted Optical Sensor (Complex Signal Reconstruction)
  {
    id: 5,
    titleKey: 'mg.sig.l5.title',
    fallbackTitle: 'Level 5 of 5 · The Corrupted Sensor',
    goalKey: 'mg.sig.l5.goal',
    fallbackGoal: 'Reconstruct the optical sensor signal (10, 30, 65, 90) and mask out the corrupted 50 & 75 echoes.',
    hintKey: 'mg.sig.l5.hint',
    fallbackHint: 'Combine Optical Left (10, 30, 50) + Optical Right (30, 65, 75, 90), then apply Mask [50, 75] and a filler/overlap!',
    diagnosisKey: 'mg.sig.l5.diag',
    fallbackDiagnosis: 'Diagnosis: Corrupted echo at 50 & 75 removed — optical sensor restored!',
    target: [10, 30, 65, 90],
    slotCount: 4,
    fragments: [
      {
        id: 'l5-a',
        nameKey: 'mg.sig.frag.optL',
        fallbackName: 'Optical Left',
        kind: 'overlap',
        lines: [10, 30, 50],
        descKey: 'mg.sig.desc.ov',
        fallbackDesc: 'Overlapping fragment: shares positions with neighboring fragments.',
      },
      {
        id: 'l5-b',
        nameKey: 'mg.sig.frag.optR',
        fallbackName: 'Optical Right',
        kind: 'overlap',
        lines: [30, 65, 75],
        descKey: 'mg.sig.desc.ov',
        fallbackDesc: 'Overlapping fragment: shares positions with neighboring fragments.',
      },
      {
        id: 'l5-c',
        nameKey: 'mg.sig.frag.optPeak',
        fallbackName: 'Edge Beacon',
        kind: 'standard',
        lines: [90],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
      {
        id: 'l5-d',
        nameKey: 'mg.sig.frag.maskEcho',
        fallbackName: 'Echo Mask [50, 75]',
        kind: 'mask',
        lines: [50, 75],
        descKey: 'mg.sig.desc.mask',
        fallbackDesc: 'Masking fragment: removes matching line positions from the reconstructed pattern.',
      },
      {
        id: 'l5-e',
        nameKey: 'mg.sig.frag.decoy',
        fallbackName: 'Ghost Echo',
        kind: 'standard',
        lines: [20, 90],
        descKey: 'mg.sig.desc.std',
        fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
      },
    ],
  },
];

const SPECTRUM_TICKS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];

/** Procedurally generates a guaranteed-solvable Signal Reconstruction level for difficulty 1..5. */
export function generateSignalLevel(
  difficulty: 1 | 2 | 3 | 4 | 5,
  rng: () => number = Math.random,
): SignalReconstructionLevel {
  const base = RECONSTRUCTION_LEVELS[difficulty - 1];
  const pool = [...SPECTRUM_TICKS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const lineCount = difficulty === 1 ? 4 : difficulty <= 3 ? 5 : 4;
  const target = pool.slice(0, lineCount).sort((a, b) => a - b);
  const noisePool = pool.slice(lineCount);
  const useMask = difficulty >= 4 && noisePool.length >= 1;
  const noiseLine = useMask ? noisePool[0] : null;
  const slotCount = difficulty === 1 ? 2 : difficulty <= 4 ? 3 : 4;
  const addSlots = useMask ? slotCount - 1 : slotCount;

  const fragments: SignalFragment[] = [];
  const chunkSize = Math.max(1, Math.ceil(target.length / addSlots));
  for (let s = 0; s < addSlots; s++) {
    const start = s * chunkSize;
    let lines = target.slice(start, start + chunkSize);
    if (lines.length === 0) lines = [target[target.length - 1]];
    if (difficulty >= 3 && s > 0 && target[start - 1] !== undefined) {
      lines = [target[start - 1], ...lines].sort((a, b) => a - b);
    }
    if (s === 0 && noiseLine !== null) {
      lines = [...lines, noiseLine].sort((a, b) => a - b);
    }
    fragments.push({
      id: `gen-${difficulty}-${s}`,
      nameKey: `mg.sig.frag.gen${s}`,
      fallbackName: `Band ${String.fromCharCode(65 + s)}`,
      kind: difficulty >= 3 && s > 0 ? 'overlap' : 'standard',
      lines,
      descKey: difficulty >= 3 && s > 0 ? 'mg.sig.desc.ov' : 'mg.sig.desc.std',
      fallbackDesc:
        difficulty >= 3 && s > 0
          ? 'Overlapping fragment: shares positions with neighboring fragments.'
          : 'Standard fragment: adds its lines to the reconstructed spectrum.',
    });
  }

  if (noiseLine !== null) {
    fragments.push({
      id: `gen-${difficulty}-mask`,
      nameKey: 'mg.sig.frag.genMask',
      fallbackName: `Mask [${noiseLine}]`,
      kind: 'mask',
      lines: [noiseLine],
      descKey: 'mg.sig.desc.mask',
      fallbackDesc: 'Masking fragment: removes matching line positions from the reconstructed pattern.',
    });
  }

  // Add 1 distractor fragment
  const decoyLine = noisePool[1] ?? 50;
  fragments.push({
    id: `gen-${difficulty}-decoy`,
    nameKey: 'mg.sig.frag.genDecoy',
    fallbackName: 'Noise Spike',
    kind: 'standard',
    lines: [decoyLine, target[0]].sort((a, b) => a - b),
    descKey: 'mg.sig.desc.std',
    fallbackDesc: 'Standard fragment: adds its lines to the reconstructed spectrum.',
  });

  // Shuffle fragments
  for (let i = fragments.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [fragments[i], fragments[j]] = [fragments[j], fragments[i]];
  }

  return {
    ...base,
    target,
    slotCount,
    fragments,
  };
}
