/** Real gameplay recordings in public/presentation/videos/<id>.mp4, each with a still <id>.jpg. */
export interface ClipInfo {
  /** The box that matters, in 1920×1080 pixels: the view moves in on it. */
  focus?: { x: number; y: number; w: number; h: number };
  /** Second at which it moves in. */
  focusAt?: number;
  /** How much a boring stretch was sped up. Shown on the slide. */
  speed?: number;
  /** The save was prepared for the recording, not earned by a real learner. */
  demo?: boolean;
}

export type ClipId =
  | 'hub-ask-kid'
  | 'hub-ask-adult'
  | 'concept-card'
  | 'hub-levels'
  | 'hub-proactive'
  | 'docs-library'
  | 'level-offer'
  | 'ch1-puzzle'
  | 'ch2-runaway'
  | 'ch3-cards-run'
  | 'ch4-building-code'
  | 'ch5-predict'
  | 'ch6-list'
  | 'ch7-error'
  | 'ch8-radio'
  | 'ch9-nadia'
  | 'ruth-ask'
  | 'ruth-solve'
  | 'ruth-result'
  | 'journey-parent'
  | 'journey-adult'
  | 'journey-city';

export const CLIPS: Record<ClipId, ClipInfo> = {
  'hub-ask-kid': { focus: { x: 1355, y: 362, w: 545, h: 156 }, focusAt: 4 },
  'hub-ask-adult': { focus: { x: 1355, y: 480, w: 545, h: 301 }, focusAt: 4 },
  'concept-card': { focus: { x: 600, y: 118, w: 718, h: 845 } },
  'hub-levels': {},
  'hub-proactive': { focus: { x: 1440, y: 810, w: 480, h: 270 }, focusAt: 13 },
  'docs-library': { focus: { x: 456, y: 88, w: 1012, h: 920 }, focusAt: 1 },
  'level-offer': { demo: true, focus: { x: 1040, y: 88, w: 880, h: 495 }, focusAt: 1 },
  'ch1-puzzle': { focus: { x: 470, y: 265, w: 980, h: 551 }, focusAt: 1 },
  'ch2-runaway': { focus: { x: 840, y: 90, w: 1080, h: 608 }, focusAt: 1.2 },
  'ch3-cards-run': { speed: 2.78, focus: { x: 840, y: 90, w: 1080, h: 608 }, focusAt: 1.2 },
  'ch4-building-code': { focus: { x: 840, y: 90, w: 1080, h: 608 }, focusAt: 1.2 },
  'ch5-predict': { focus: { x: 840, y: 90, w: 1080, h: 608 }, focusAt: 1.2 },
  'ch6-list': { focus: { x: 840, y: 160, w: 1080, h: 608 }, focusAt: 1.2 },
  'ch7-error': { focus: { x: 840, y: 175, w: 1080, h: 608 }, focusAt: 1.2 },
  'ch8-radio': { focus: { x: 470, y: 285, w: 980, h: 551 }, focusAt: 1 },
  'ch9-nadia': { focus: { x: 840, y: 90, w: 1080, h: 608 }, focusAt: 1.2 },
  'ruth-ask': { focus: { x: 1220, y: 88, w: 700, h: 394 }, focusAt: 1.5 },
  'ruth-solve': { focus: { x: 800, y: 330, w: 1120, h: 630 }, focusAt: 6.5 },
  'ruth-result': { focus: { x: 700, y: 85, w: 1220, h: 686 }, focusAt: 0.8 },
  'journey-parent': { demo: true, focus: { x: 354, y: 88, w: 1214, h: 683 }, focusAt: 3 },
  'journey-adult': { demo: true, focus: { x: 354, y: 88, w: 1214, h: 683 }, focusAt: 3 },
  'journey-city': { demo: true, focus: { x: 520, y: 80, w: 880, h: 495 }, focusAt: 5.5 },
};
