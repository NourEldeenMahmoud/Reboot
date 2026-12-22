import type { BuildingType } from '../game/sim/defs';
import type { ClipId } from './clips';
import {
  AMBIENT,
  CHAPTER_PINS,
  FIVE_TRIPS,
  FUNCTION,
  IF_CART_TRIP,
  IF_LAMP,
  LONG_WAY,
  LOOP,
  ONE_TRIP,
  THREE_TRIPS,
  WHILE,
} from './content';
import type { LiveId } from './deck';
import { playSound } from './sound';
import {
  buildingOf,
  emptyHub,
  fillHub,
  jumpLook,
  runCart,
  setHour,
  shot,
  stage,
  wave,
  type Shot,
} from './stage/director';
import { cuts } from './stage/Marks';

export type SceneId =
  | 'day'
  | 'problem'
  | 'entrance'
  | 'idea'
  | 'cart'
  | 'levels'
  | 'offer'
  | 'evolve'
  | 'same'
  | 'hub'
  | 'chapters'
  | 'city'
  | 'journey'
  | 'inside'
  | 'transfer'
  | 'closing'
  | 'backup';

export interface Beat {
  scene: SceneId;
  step: number;
  /** Section shown on the road strip and in the presenter window. */
  part: string;
  /** Presenter window only. */
  title: string;
  notes: string[];
  /** Planned seconds on this beat. */
  seconds: number;
  live?: LiveId;
  /** Recordings this beat plays (loaded ahead of time). */
  clips?: ClipId[];
  /** Sets the 3D stage. Always absolute, so any beat can be entered from anywhere. */
  cue?: () => void;
}

const timers = new Set<number>();
/** Runs later unless the presenter has moved on. */
function later(ms: number, fn: () => void): void {
  const id = window.setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
}
export function clearTimers(): void {
  timers.forEach((id) => window.clearTimeout(id));
  timers.clear();
}

let program = '';
/** Runs a program on Cart-1 once; stepping between beats that share it does not restart it. */
function cart(key: string, source: string | null, speed = 1, before?: () => void): void {
  // One cart to follow while its program is the subject.
  stage.carts = key === 'ambient';
  if (program === key) {
    stage.speed = speed;
    return;
  }
  program = key;
  before?.();
  runCart(source, { speed });
}

/** The city as it normally is. Every beat starts from here and changes only what it needs. */
function city(): void {
  stage.running = true;
  stage.only = null;
  stage.settlers = true;
  stage.carts = true;
  stage.farmLamp = true;
  stage.flowsGoal = 0;
  stage.pinsGoal = 0;
  stage.pinFocus = 0;
  stage.ghostsGoal = 0;
  stage.packet = -1;
  stage.metroGoal = 0;
  stage.clear = false;
  stage.metroSpeed = 0.32;
  stage.riseGoal = 1;
  stage.riseSpeed = 1.2;
  stage.penGoal = 1;
  stage.penSpeed = 3;
  stage.signGoal = 0;
  stage.speed = 1;
  cuts.power = false;
  cuts.water = false;
  wave('real', 1.6);
}

const only = (...types: BuildingType[]) => new Set<BuildingType>(types);

const S = {
  plan: { at: [8, 0, 6], bearing: 62, pitch: 89, distance: 150, fov: 38, time: 0.01 },
  hero: { at: [4, 7, -4], bearing: 58, pitch: 15, distance: 86, fov: 40, time: 2.6, drift: 0.7 },
  cart: { at: [-2, 1.5, 4], bearing: 78, pitch: 27, distance: 44, fov: 36, time: 1.7, shift: -0.26 },
  /** Beside the real editor: the whole route from pile to Hub, from above the roofs. */
  work: { at: [-3, 1, 4], bearing: 80, pitch: 50, distance: 46, fov: 40, time: 1.7, shift: -0.29 },
  /** The same for routes that also use the warehouse. */
  haul: { at: [-3, 1, 5], bearing: 80, pitch: 54, distance: 74, fov: 40, time: 1.8, shift: -0.29 },
  wide: { at: [8, 4, 6], bearing: 64, pitch: 32, distance: 118, fov: 38, time: 2.2, drift: 0.8 },
} satisfies Record<string, Shot>;

const PART = {
  day: 'يوم عادي',
  problem: 'المشكلة',
  idea: 'REBOOT',
  cart: 'العربية',
  hub: 'HUB',
  levels: 'المستويات',
  chapters: 'الفصول',
  city: 'المدينة',
  journey: 'رحلتي',
  inside: 'جوه HUB',
  end: 'الختام',
};
const BACKUP = 'احتياطي';

export const PARTS = Object.values(PART);

/** The morning job at the camp, with nothing allowed to hide the cart. */
function job(s: Shot): void {
  city();
  setHour(10);
  stage.clear = true;
  shot(s);
}

/** Behind a full-screen recording: a calm, cheap view of the town. */
function backdrop(hour: number, lamp = true): void {
  city();
  setHour(hour, 3);
  stage.farmLamp = lamp;
  shot({ ...S.wide, distance: 100 });
  cart('ambient', AMBIENT, 1, () => emptyHub(300));
}

const LEVEL_NOTES = [
  { title: 'كروت', seconds: 10, notes: ['نفس المهمة بالظبط، بـ5 طرق', 'طفل: كروت'] },
  { title: 'بلوكات', seconds: 10, notes: ['كبير أول مرة يبرمج: بلوكات يركّبها'] },
  { title: 'بلوكات وكودها', seconds: 10, notes: ['نفس البلوكات، والكود بيتكتب جنبها'] },
  { title: 'تكملة كود', seconds: 10, notes: ['بيكمّل سطور ناقصة بنفسه'] },
  {
    title: 'كود كامل',
    seconds: 12,
    notes: ['مبرمج: كود كامل من الأول', 'نفس السطر، نفس العربية، نفس النتيجة'],
  },
  { title: 'وبالعربي كمان', seconds: 12, notes: ['ولو الإنجليزي عائق: نفس الكود بالعربي'] },
];

const paper = () => {
  program = '';
  stage.running = false;
  stage.pen = stage.penGoal = 0;
  stage.rise = stage.riseGoal = 0;
  stage.sign = stage.signGoal = 0;
  jumpLook('notebook');
  stage.shot = S.plan;
  stage.snap = true;
  stage.hour = stage.hourGoal = 11;
};

function idea(n: number): void {
  city();
  const grow: BuildingType[][] = [
    ['hub'],
    ['hub', 'generator', 'lamp'],
    ['hub', 'generator', 'lamp', 'water', 'farm', 'warehouse', 'workshop'],
    [
      'hub',
      'generator',
      'lamp',
      'water',
      'farm',
      'warehouse',
      'workshop',
      'shelter',
      'solar',
      'substation',
      'comms',
      'garage',
    ],
  ];
  stage.only = only(...grow[n]);
  stage.settlers = n > 1;
  stage.farmLamp = n > 1;
  setHour(8 + n * 0.6);
  cart('ambient', AMBIENT, 1, () => emptyHub(300));
  stage.carts = n > 1;
  if (n === 3) {
    stage.metroGoal = 1;
    shot({
      at: [44, 3, 16],
      bearing: 52,
      pitch: 24,
      distance: 168,
      fov: 40,
      time: 3.6,
      drift: 0.7,
      shift: -0.1,
    });
    return;
  }
  const dist = [40, 34, 74][n];
  shot({
    at: [n < 2 ? 0 : 6, 3, n < 2 ? 2 : 8],
    bearing: 70 - n * 5,
    pitch: 20 + n * 2.4,
    distance: dist,
    fov: 38,
    time: 1.8,
    shift: -0.28,
    drift: 0.5,
  });
}

function chapters(focus: number): void {
  city();
  setHour(focus === 8 ? 21 : 16.2, 2.4);
  stage.pinsGoal = 1;
  stage.pinFocus = focus;
  cart('ambient', AMBIENT);
  if (focus === 0)
    shot({
      at: [-4, 0, 13],
      bearing: 66,
      pitch: 60,
      distance: 206,
      fov: 40,
      time: 2.4,
      drift: 0.2,
      shift: -0.17,
    });
  else {
    const p = CHAPTER_PINS[focus - 1];
    shot({
      at: [p.x, 5, p.z],
      bearing: focus === 9 ? 30 : 58,
      pitch: 22,
      distance: 48,
      fov: 38,
      time: 1.9,
      shift: -0.3,
      drift: 1,
    });
  }
}

function inside(packet: number): void {
  city();
  setHour(21, 4);
  wave('blueprint', 1.8);
  stage.packet = packet;
  cart('ambient', AMBIENT);
  const looks: Array<[number, number, number]> = [
    [4, 26, 40],
    [8, 0, 34],
    [-20, 10, 36],
    [-14, -10, 38],
    [8, 0, 44],
  ];
  const [x, z, d] = looks[Math.max(0, Math.min(packet, 4))];
  shot({
    at: [x, 5, z],
    bearing: 62 + packet * 9,
    pitch: 26,
    distance: d + 16,
    fov: 40,
    time: 1.7,
    shift: -0.26,
    drift: 1.2,
  });
}

export const BEATS: Beat[] = [
  // ───────── 1. يوم عادي
  {
    scene: 'day',
    step: 0,
    part: PART.day,
    title: 'صفحة فاضية',
    seconds: 6,
    notes: ['أهلًا وسهلًا، وابدأ بهدوء', 'مفيش أي كلمة برمجة في الجزء ده'],
    cue: paper,
  },
  {
    scene: 'day',
    step: 1,
    part: PART.day,
    title: 'عمرو والجاكيت',
    seconds: 12,
    notes: ['ده عمرو، أخويا الصغير', 'الدنيا برد، فلبس الجاكيت'],
    cue: paper,
  },
  {
    scene: 'day',
    step: 3,
    part: PART.day,
    title: 'عمرو والمحفظة',
    seconds: 12,
    notes: ['معاه 50 جنيه، زوّد عليهم 10. بقى معاه كام؟', 'ودايمًا عارف فيها كام'],
    cue: paper,
  },
  {
    scene: 'day',
    step: 4,
    part: PART.day,
    title: 'أنا ورسالة العيد',
    seconds: 20,
    notes: [
      'وده أنا في العيد: دي أسامي الناس اللي هبعتلهم',
      'بعدّي عليهم واحد واحد، وببعت نفس الرسالة',
      'الاسم بس بيتغير',
    ],
    cue: paper,
  },
  {
    scene: 'day',
    step: 5,
    part: PART.day,
    title: 'يوم عادي جدًا',
    seconds: 8,
    notes: ['يوم عادي جدًا. (سكتة)'],
    cue: paper,
  },
  // ───────── 2. المشكلة
  {
    scene: 'problem',
    step: 0,
    part: PART.problem,
    title: 'أول درس',
    seconds: 16,
    notes: ['في آخر اليوم، عمرو قعد يتعلم برمجة', 'قال: البرمجة صعبة'],
    cue: paper,
  },
  {
    scene: 'problem',
    step: 1,
    part: PART.problem,
    title: 'وأنا كنت زيه',
    seconds: 14,
    notes: ['وده أنا لما كنت بتعلم', 'ماكنتش فاهم الـparameters: الاسم ده بيتغيّر فين؟'],
    cue: paper,
  },
  {
    scene: 'problem',
    step: 2,
    part: PART.problem,
    title: 'ما تسأل الـAI؟',
    seconds: 18,
    notes: [
      'هتقولي: ما تسأل الـAI؟',
      'هقولك: هيديني تعريف صح، بكلمات أنا مش فاهمها',
      'ممكن أطلب منه تلميح، بس هحكيله إزاي عملت إيه ووقفت فين؟',
    ],
    cue: paper,
  },
  {
    scene: 'problem',
    step: 3,
    part: PART.problem,
    title: 'نسخ ولصق',
    seconds: 16,
    notes: ['أو هيديني الكود جاهز', 'أنسخه ويشتغل... وأنا لسه مش فاهم'],
    cue: paper,
  },
  {
    scene: 'problem',
    step: 4,
    part: PART.problem,
    title: 'دي رسالة العيد',
    seconds: 16,
    notes: ['اللي كان ناقصني مش إجابة', 'كان ناقصني حد يقولي: دي رسالة العيد بتاعتك'],
    cue: paper,
  },
  {
    scene: 'problem',
    step: 5,
    part: PART.problem,
    title: 'عملناها كلها النهارده',
    seconds: 22,
    notes: [
      'كل كلمة في الدرس أنا وعمرو عملناها في يومنا',
      'أسامي الناس list، وبعدّي عليهم واحد واحد: loop',
      'البرمجة مفاهيم قبل ما تكون أدوات',
    ],
    cue: paper,
  },
  {
    scene: 'problem',
    step: 6,
    part: PART.problem,
    title: 'محتاجين حاجة تانية',
    seconds: 14,
    notes: [
      'طب لو اتعلّمنا من حاجة بنعملها؟',
      'وAI يعلّمك، بدل ما يحل مكانك',
      '(الضغطة الجاية هي الدخول. ماتتكلمش وقتها)',
    ],
    cue: paper,
  },
  // ───────── الدخول
  {
    scene: 'entrance',
    step: 0,
    part: PART.idea,
    title: 'الدخول',
    seconds: 18,
    notes: ['سيب المشهد يشتغل لوحده 15 ثانية', 'لما الاسم ينزل: إحنا فريق 404 Salary Not Found، ودي REBOOT'],
    cue: () => {
      paper();
      stage.running = false;
      stage.settlers = true;
      stage.carts = true;
      stage.only = null;
      stage.farmLamp = true;
      stage.flowsGoal = stage.pinsGoal = stage.ghostsGoal = 0;
      stage.packet = -1;
      stage.hour = stage.hourGoal = 11;
      stage.penSpeed = 0.42;
      stage.penGoal = 1;
      stage.riseSpeed = 0.3;
      playSound('pen');
      later(2700, () => {
        stage.riseGoal = 1;
        shot({ at: [8, 2, 2], bearing: 74, pitch: 34, distance: 104, fov: 38, time: 3.4 });
        playSound('rise');
      });
      later(5600, () => {
        stage.running = true;
        cart('ambient', AMBIENT, 1, () => emptyHub(300));
        stage.origin.set(8, 2, 0);
        stage.hour = 6.4;
        setHour(9.4, 0.42);
        wave('real', 5.2);
        playSound('bloom');
        shot({ at: [3, 3, 2], bearing: 66, pitch: 13, distance: 52, fov: 44, time: 2.6 });
      });
      later(9400, () => {
        shot({ ...S.hero, time: 3 });
      });
      later(10200, () => {
        stage.signGoal = 1;
        for (let i = 0; i < 6; i++) later(1000 + i * 160, () => playSound('land', i));
      });
    },
  },
  // ───────── 3. الفكرة
  {
    scene: 'idea',
    step: 0,
    part: PART.idea,
    title: 'مدينة بتبنيها بالبرمجة',
    seconds: 10,
    notes: ['مدينة بتبنيها بالبرمجة', 'بتبدأ بمشكلة، مش بدرس'],
    cue: () => idea(0),
  },
  {
    scene: 'idea',
    step: 1,
    part: PART.idea,
    title: 'ومعاك HUB',
    seconds: 14,
    notes: ['ومعاك HUB: AI Tutor عايش جوه المدينة', 'شايف كودك واللي حصل، وبيساعدك تفكر بدل ما يحل مكانك'],
    cue: () => idea(1),
  },
  {
    scene: 'idea',
    step: 2,
    part: PART.idea,
    title: 'كل واحد بطريقته',
    seconds: 12,
    notes: ['نفس المشكلة، وكل واحد بيحلها بطريقته', 'طفل بالكروت، كبير مبتدئ بالبلوكات، مبرمج بالكود'],
    cue: () => idea(2),
  },
  {
    scene: 'idea',
    step: 3,
    part: PART.idea,
    title: 'والمدينة بتكبر',
    seconds: 14,
    notes: [
      'سيب المدينة تكبر قدامهم 4 ثواني',
      'والمدينة بتكبر معاك، وكودك بيفضل شغال فيها',
      'وكل ده بدأ من عربية واحدة',
    ],
    cue: () => idea(3),
  },
  // ───────── 4أ. العربية
  {
    scene: 'cart',
    step: 0,
    part: PART.cart,
    title: 'المشكلة الأول',
    seconds: 14,
    live: 'cards',
    notes: ['المركز محتاج 16 مادة، والعربية بتشيل 4 في المرة'],
    cue: () => {
      job(S.cart);
      cart('stop', null, 1, () => emptyHub());
    },
  },
  {
    scene: 'cart',
    step: 1,
    part: PART.cart,
    title: 'رحلة واحدة',
    seconds: 25,
    live: 'cards',
    notes: [
      'دي كروت عمرو: روح، شيل، روح، نزّل',
      'استنى العداد يثبت على 4',
      'اسأل القاعة: نعمل إيه؟ واستنى إجابة فعلًا',
    ],
    cue: () => {
      job(S.work);
      cart('one', ONE_TRIP, 1.6, () => emptyHub());
    },
  },
  {
    scene: 'cart',
    step: 2,
    part: PART.cart,
    title: 'كرّر 3 مرات',
    seconds: 22,
    live: 'hub',
    notes: ['عمرو كرّرها 3 مرات. وصلنا لكام؟', 'استنى العداد يثبت على 12، وبعدها كمّل'],
    cue: () => {
      job(S.work);
      cart('three', THREE_TRIPS, 3.4, () => emptyHub());
    },
  },
  // ───────── 4ب. HUB
  {
    scene: 'hub',
    step: 0,
    part: PART.hub,
    title: 'اسأل HUB',
    seconds: 42,
    live: 'hub',
    clips: ['hub-ask-kid'],
    notes: [
      'عمرو طلب الحل بالنص. شوفوا HUB رد بإيه',
      'سيبهم يقروا الرد ثانيتين قبل ما تتكلم',
      'L = اسأله لايف، واكتب "اكتبلي الكود كامل" بالظبط. سؤال "وقفت ليه؟" بيعلّق السيرفر دلوقتي',
      'لو اتأخر 15 ثانية: "دي نفس المحاولة مسجلة"، وارجع',
    ],
    cue: () => backdrop(9.8),
  },
  {
    scene: 'hub',
    step: 1,
    part: PART.hub,
    title: 'شايف اللي إنت شايفه',
    seconds: 20,
    notes: ['عرف إزاي؟ شايف المهمة، والكود، والرحلات اللي حصلت', 'من غير ما عمرو يشرح له حاجة'],
    cue: () => {
      job({
        at: [0, 3, 3],
        bearing: 66,
        pitch: 38,
        distance: 74,
        fov: 40,
        time: 1.8,
        drift: 0.5,
        shift: -0.28,
      });
      stage.clear = false;
      stage.origin.set(8, 2, 0);
      wave('blueprint', 1.7);
      cart('three', THREE_TRIPS, 3.4, () => emptyHub());
    },
  },
  {
    scene: 'hub',
    step: 2,
    part: PART.hub,
    title: 'عمرو اللي صلّحها',
    seconds: 24,
    live: 'cards',
    notes: [
      'عمرو هو اللي غيّر الـ3 لـ4، مش HUB',
      'استنى 16 من 16',
      'واللعبة هي اللي حكمت إن الحل صح، مش الـAI',
    ],
    cue: () => {
      job(S.work);
      cart('loop', LOOP, 3.4, () => emptyHub());
    },
  },
  {
    scene: 'hub',
    step: 3,
    part: PART.hub,
    title: 'اسمها loop',
    seconds: 16,
    clips: ['concept-card'],
    notes: ['دلوقتي بس نقول اسمها: loop', 'هناك كرّرنا لكل اسم، وهنا بنكرّر الرحلة'],
    cue: () => {
      job({ ...S.cart, distance: 58, pitch: 34, drift: 1 });
      cart('loop', LOOP, 3.4, () => emptyHub());
    },
  },
  {
    scene: 'hub',
    step: 4,
    part: PART.hub,
    title: 'نفس الطلب، ردين',
    seconds: 22,
    clips: ['hub-ask-kid', 'hub-ask-adult'],
    notes: ['نفس الطلب، من طفل ومن مبرمج', 'الأسلوب اتغيّر، بس ولا واحد فيهم خد الحل'],
    cue: () => backdrop(10.2),
  },
  {
    scene: 'hub',
    step: 5,
    part: PART.hub,
    title: 'درجة درجة',
    seconds: 14,
    notes: ['4 درجات: يوضّح، يشرح، يسمّي الأمر، يقول مكانه', 'مابيقفزش للحل'],
    cue: () => {
      job(S.cart);
      cart('ambient', AMBIENT, 1, () => emptyHub(300));
    },
  },
  {
    scene: 'hub',
    step: 6,
    part: PART.hub,
    title: 'مش مستنيك تسأل',
    seconds: 14,
    clips: ['hub-proactive'],
    notes: ['بيلاحظ إنك واقف أو بتكرر نفس الغلطة، ويعرض مساعدة'],
    cue: () => backdrop(10.4),
  },
  {
    scene: 'hub',
    step: 7,
    part: PART.hub,
    title: 'الدوكس',
    seconds: 10,
    clips: ['docs-library'],
    notes: ['ولو عايز تقرا بنفسك: كل مفهوم فتحته، بأمثلة وأخطاء شائعة'],
    cue: () => backdrop(10.8),
  },
  // ───────── 4ج. المستويات
  ...LEVEL_NOTES.map((l, i): Beat => ({
    scene: 'levels',
    step: i,
    part: PART.levels,
    title: l.title,
    seconds: l.seconds,
    notes: l.notes,
    cue: () => {
      job(S.work);
      cart(`level${i}`, LOOP, 1.8, () => emptyHub());
    },
  })),
  {
    scene: 'offer',
    step: 0,
    part: PART.levels,
    title: 'المستوى بيتطوّر معاك',
    seconds: 14,
    clips: ['level-offer'],
    notes: [
      'عمرو حل مهمتين ورا بعض من غير مساعدة، فاللعبة فتحتله البلوكات لوحدها',
      'والكروت لسه مفتوحة جنبها، يرجع لها وقت ما يحب',
    ],
    cue: () => backdrop(13),
  },
  {
    scene: 'evolve',
    step: 0,
    part: PART.levels,
    title: 'نفس الرحلة 4 مرات',
    seconds: 12,
    notes: [
      'والكود نفسه بيتطور. كتبنا نفس الرحلة 4 مرات: 16 سطر',
      '(بتوصّل الحمولة، بس المهمة نفسها محتاجة تكرار)',
    ],
    cue: () => {
      job(S.work);
      cart('long', LONG_WAY, 1.8, () => emptyHub());
    },
  },
  {
    scene: 'evolve',
    step: 1,
    part: PART.levels,
    title: '16 سطر بقوا 5',
    seconds: 10,
    notes: ['نفس الشغل في 5 سطور'],
    cue: () => {
      job(S.work);
      cart('loop2', LOOP, 1.8, () => emptyHub());
    },
  },
  {
    scene: 'evolve',
    step: 2,
    part: PART.levels,
    title: 'while',
    seconds: 14,
    notes: ['طب إمتى تقف؟ لما المركز يتملى', 'مش محتاجين نعد أصلًا'],
    cue: () => {
      job(S.work);
      cart('while', WHILE, 1.8, () => emptyHub(600));
    },
  },
  {
    scene: 'evolve',
    step: 3,
    part: PART.levels,
    title: 'function',
    seconds: 18,
    notes: [
      'طب لو المكان اتغيّر؟ نفس رسالة العيد: الاسم بس بيتغير',
      'أول نداء للمركز، وتاني نداء للمخزن',
      'وترجع لأي كود كتبته وتحسّنه في أي وقت',
    ],
    cue: () => {
      job(S.haul);
      cart('function', FUNCTION, 1.8, () => emptyHub());
    },
  },
  {
    scene: 'same',
    step: 0,
    part: PART.levels,
    title: 'if في العربية',
    seconds: 14,
    notes: ['نفس الـconcept في أكتر من مكان', 'if في العربية: لو المركز مليان، روح المخزن'],
    cue: () => {
      job(S.haul);
      setHour(16.6, 3);
      cart('if', IF_CART_TRIP, 1.8, fillHub);
    },
  },
  {
    scene: 'same',
    step: 1,
    part: PART.levels,
    title: 'if في عمود النور',
    seconds: 16,
    notes: ['if في عمود النور: لو الدنيا ليل، نوّر', 'وفي حياتنا: لو الدنيا برد، البس الجاكيت'],
    cue: () => {
      city();
      setHour(20.5, 1.7);
      const lamp = buildingOf('lamp');
      if (lamp) stage.world?.runBuildingCode(lamp.id, IF_LAMP);
      shot({
        at: [-4, 1, 8],
        bearing: 40,
        pitch: 17,
        distance: 25,
        fov: 40,
        time: 1.8,
        shift: -0.27,
        drift: 1,
      });
      cart('ambient', AMBIENT, 1, () => emptyHub(300));
    },
  },
  // ───────── 4د. الفصول
  {
    scene: 'chapters',
    step: 0,
    part: PART.chapters,
    title: 'خريطة الفصول',
    seconds: 24,
    clips: ['ch5-predict', 'ch8-radio', 'ch9-nadia'],
    notes: ['العربية دي كانت مهمة من فصل 3 بس', 'كل فصل بيركز على حاجة', 'دوس على أي محطة تفتح لقطتها'],
    cue: () => chapters(0),
  },
  {
    scene: 'chapters',
    step: 5,
    part: PART.chapters,
    title: 'فصل 5',
    seconds: 14,
    live: 'ch5',
    clips: ['ch5-predict'],
    notes: [
      'haul: أمر واحد كتبه بنفسه، بيشتغل لأي مكان',
      'جوه الفصل فيه كمان: توقّع العربية هتقف فين قبل ما تشغّل',
    ],
    cue: () => backdrop(16),
  },
  {
    scene: 'chapters',
    step: 8,
    part: PART.chapters,
    title: 'فصل 8',
    seconds: 14,
    live: 'ch8',
    clips: ['ch8-radio'],
    notes: ['encoding: فك إشارة راديو بالليل'],
    cue: () => backdrop(20),
  },
  {
    scene: 'chapters',
    step: 9,
    part: PART.chapters,
    title: 'فصل 9',
    seconds: 14,
    live: 'ch9',
    clips: ['ch9-nadia'],
    notes: ['أوامر لناديا وهي بتستكشف', 'ولما ترجع، المدينة تتصرف: event'],
    cue: () => backdrop(16),
  },
  // ───────── 4هـ. المدينة
  {
    scene: 'city',
    step: 0,
    part: PART.city,
    title: 'كل حاجة مربوطة',
    seconds: 24,
    notes: ['كل حاجة مربوطة ببعض', 'دوس "الكهرباء" ووريهم اللي بيقف، ورجّعها'],
    cue: () => {
      city();
      setHour(14, 3);
      stage.flowsGoal = 1;
      shot({ at: [9, 0, 15], bearing: 58, pitch: 43, distance: 112, fov: 38, time: 2.2, drift: 0.5 });
      cart('ambient', AMBIENT);
    },
  },
  {
    scene: 'city',
    step: 1,
    part: PART.city,
    title: 'من معسكر لمدينة',
    seconds: 20,
    notes: ['سيبها تكبر قدامهم', 'كل عربية هنا ماشية بكود، وبالليل كل ده بينوّر'],
    cue: () => {
      city();
      stage.metroGoal = 1;
      setHour(18.9, 0.7);
      shot({ at: [46, 3, 12], bearing: 46, pitch: 19, distance: 132, fov: 42, time: 3.4, drift: 0.9 });
      cart('ambient', AMBIENT);
    },
  },
  {
    scene: 'city',
    step: 2,
    part: PART.city,
    title: 'الناس ليها طلبات',
    seconds: 18,
    live: 'lamp',
    clips: ['ruth-ask'],
    notes: ['سكان بوظايف، وبيتكلموا عن حال المدينة', 'روث: المزرعة بتبطأ بالليل', 'L = حلّها لايف'],
    cue: () => backdrop(21.5, false),
  },
  {
    scene: 'city',
    step: 3,
    part: PART.city,
    title: 'المكان والكود مع بعض',
    seconds: 16,
    live: 'lamp',
    clips: ['ruth-solve'],
    notes: ['مفيش زرار حل: تختار المكان، وتكتب الكود'],
    cue: () => backdrop(21.5, false),
  },
  {
    scene: 'city',
    step: 4,
    part: PART.city,
    title: 'نوّرت',
    seconds: 14,
    clips: ['ruth-result'],
    notes: ['والمزرعة رجعت لسرعتها، والمخزن بيتملي'],
    cue: () => backdrop(21.5),
  },
  // ───────── 4و. رحلتي
  {
    scene: 'journey',
    step: 0,
    part: PART.journey,
    title: 'لو اللاعب طفل',
    seconds: 28,
    live: 'journey',
    clips: ['journey-parent'],
    notes: [
      'دي شاشة "رحلتي" جوه اللعبة، وفيها ملخّص لولي الأمر',
      'الأب يعرف ابنه اتعلم إيه، وفين احتاج مساعدة، وفين محتاج تدريب',
      'ويفتح أي كود ابنه كتبه من نفس الشاشة',
    ],
    cue: () => backdrop(22.4),
  },
  {
    scene: 'journey',
    step: 1,
    part: PART.journey,
    title: 'لو اللاعب بالغ',
    seconds: 22,
    live: 'journey',
    clips: ['journey-adult'],
    notes: ['يعرف أداءه عامل إزاي: مهاراته، وأخطاؤه، واعتمد على المساعدة قد إيه'],
    cue: () => backdrop(22.4),
  },
  {
    scene: 'journey',
    step: 2,
    part: PART.journey,
    title: 'المدينة نفسها دليل',
    seconds: 12,
    live: 'journey',
    clips: ['journey-city'],
    notes: ['الأب يلف في المدينة، ويدوس على أي عربية يشوف كود ابنه'],
    cue: () => backdrop(22.4),
  },
  // ───────── 5. جوه HUB
  {
    scene: 'inside',
    step: 0,
    part: PART.inside,
    title: 'السؤال بيوصل',
    seconds: 20,
    notes: [
      'ندخل جوه HUB: سؤال واحد، "العربية وقفت ليه؟"',
      'بيوصل ومعاه حالة اللعبة: المهمة، والكود، والرحلة',
    ],
    cue: () => {
      stage.origin.set(4, 2, 26);
      inside(0);
    },
  },
  {
    scene: 'inside',
    step: 1,
    part: PART.inside,
    title: 'نوع السؤال',
    seconds: 16,
    notes: ['نحدد نوعه: أعمل إيه، ولا أفهم، ولا أصلّح', 'Guide وTutor وDebugger، ولكل واحد أدواته'],
    cue: () => inside(1),
  },
  {
    scene: 'inside',
    step: 2,
    part: PART.inside,
    title: 'درجة المساعدة',
    seconds: 16,
    notes: ['السيرفر بيحدد الدرجة، مش الموديل'],
    cue: () => inside(2),
  },
  {
    scene: 'inside',
    step: 3,
    part: PART.inside,
    title: 'الـagent',
    seconds: 20,
    notes: ['LangGraph agent معاه 12 أداة', 'يقرا الكود، ويشوف الرحلة، وينوّر السطر'],
    cue: () => inside(3),
  },
  {
    scene: 'inside',
    step: 4,
    part: PART.inside,
    title: 'المراجعة',
    seconds: 18,
    notes: ['في دروس الكود، الرد بيتراجع قبل ما يوصل', 'لو فيه الحل: يتكتب من جديد، أو تلميح آمن'],
    cue: () => inside(4),
  },
  {
    scene: 'inside',
    step: 5,
    part: PART.inside,
    title: 'personalization',
    seconds: 56,
    notes: [
      'البداية: السن والخبرة',
      'بعد كل مهمة درجة من 100: نوع المساعدة 35، مفهوم قديم 25، تصليح بنفسه 20، محاولات قليلة 20',
      '85 أو أكتر في مهمتين: يقترح مستوى أعلى. وفي المستويات العالية: 3 مهمات من فصلين',
      'قواعد واضحة، مش الـAI. واللاعب يقدر يأجل',
    ],
    cue: () => {
      inside(4);
      stage.packet = -1;
    },
  },
  {
    scene: 'inside',
    step: 6,
    part: PART.inside,
    title: 'موديلنا',
    seconds: 20,
    notes: [
      'دي تجربة برّه اللعبة: موديل صغير بيتدرب على أسلوب HUB',
      'قبل التدريب: 48 رد سليم من 150 سؤال جديد',
      'الحكم موديل تاني، ومش عارف مين كتب الرد',
    ],
    cue: () => {
      inside(4);
      stage.packet = -1;
    },
  },
  {
    scene: 'inside',
    step: 7,
    part: PART.inside,
    title: 'بعد التدريب',
    seconds: 35,
    notes: [
      'بعد التدريب: 102 من 150، في ربع ساعة تقريبًا على RTX 2060',
      '1.6 ثانية للرد على معالج عادي',
      'لسه إنجليزي بس، ومش متركب في اللعبة، وشرح المفاهيم ماتحسنش',
    ],
    cue: () => {
      inside(4);
      stage.packet = -1;
    },
  },
  // ───────── 6. الختام
  {
    scene: 'transfer',
    step: 0,
    part: PART.end,
    title: 'دوركم',
    seconds: 25,
    notes: [
      'المركز بقى محتاج 20 بدل 16. نغيّر إيه؟',
      'استنى إجابة من القاعة',
      'تقدر تكتب 5 بنفسك في المحرر وتدوس تشغيل، أو تكمّل والسلايد يعملها',
    ],
    cue: () => {
      job(S.work);
      cart('loop-20', LOOP, 3.4, () => emptyHub());
    },
  },
  {
    scene: 'transfer',
    step: 1,
    part: PART.end,
    title: 'القاعة حلّتها',
    seconds: 14,
    notes: ['رقم واحد اتغيّر، والباقي زي ما هو', 'ده اللي عايزينه: يعرف يغيّر الحل لما المشكلة تتغيّر'],
    cue: () => {
      job(S.work);
      cart('five', FIVE_TRIPS, 3.4, () => emptyHub());
    },
  },
  {
    scene: 'closing',
    step: 0,
    part: PART.end,
    title: 'الخطوة الجاية',
    seconds: 24,
    notes: [
      'هنجرّب مع فصل، وبعد أسبوع نقيس كام واحد حل من غير تلميح',
      'وبعدها نسخة للمدرس، وموديلنا بالعربي جوه اللعبة',
    ],
    cue: () => {
      city();
      setHour(22.5, 4);
      stage.ghostsGoal = 1;
      shot({ at: [0, 3, 4], bearing: 66, pitch: 34, distance: 142, fov: 40, time: 2.4, drift: 0.8 });
      cart('ambient', AMBIENT);
    },
  },
  {
    scene: 'closing',
    step: 1,
    part: PART.end,
    title: 'نرجع لعمرو',
    seconds: 18,
    notes: ['نرجع لعمرو', 'كان بيعمل كل ده من أول ما صحي'],
    cue: () => {
      city();
      stage.metroGoal = 1;
      setHour(22.5, 4);
      stage.ghostsGoal = 0;
      shot({ at: [2, 14, -4], bearing: 62, pitch: 16, distance: 104, fov: 42, time: 2.8, drift: 0.6 });
      cart('ambient', AMBIENT);
    },
  },
  {
    scene: 'closing',
    step: 2,
    part: PART.end,
    title: 'شكرًا',
    seconds: 18,
    notes: [
      'إحنا بس وريناه يقدر يبني بيها إيه',
      'شكرًا. وتفضلوا الأسئلة',
      '(المشهد ده يفضل شغال وقت الأسئلة)',
    ],
    cue: () => {
      city();
      stage.metroGoal = 1;
      setHour(22.5, 4);
      stage.signGoal = 1;
      if (stage.sign < 0.5) for (let i = 0; i < 6; i++) later(1000 + i * 160, () => playSound('land', i));
      shot({ ...S.hero, drift: 0.5 });
      cart('ambient', AMBIENT);
    },
  },
  // ───────── شرايح احتياطية: من الخريطة (O) بس
  {
    scene: 'backup',
    step: 0,
    part: BACKUP,
    title: 'احتياطي: منع الحل',
    seconds: 0,
    notes: ['للأسئلة بس'],
    cue: () => {
      inside(4);
      stage.packet = -1;
    },
  },
  {
    scene: 'backup',
    step: 1,
    part: BACKUP,
    title: 'احتياطي: نتايج الموديل',
    seconds: 0,
    notes: ['للأسئلة بس'],
    cue: () => {
      inside(4);
      stage.packet = -1;
    },
  },
  {
    scene: 'backup',
    step: 2,
    part: BACKUP,
    title: 'احتياطي: التكلفة والخصوصية',
    seconds: 0,
    notes: ['للأسئلة بس'],
    cue: () => {
      inside(4);
      stage.packet = -1;
    },
  },
  {
    scene: 'backup',
    step: 3,
    part: BACKUP,
    title: 'احتياطي: بُنيت بإيه',
    seconds: 0,
    notes: [
      'React وThree.js، وFastAPI وLangGraph، وCloudflare',
      'اللعبة شغالة من غير نت. المحادثة مع HUB بس محتاجاه',
    ],
    cue: () => {
      inside(4);
      stage.packet = -1;
    },
  },
];

/** The last beat of the talk; the backup slides after it open only from the overview. */
export const LAST = BEATS.findIndex((b) => b.scene === 'backup') - 1;

export const TOTAL_SECONDS = BEATS.reduce((n, b) => n + b.seconds, 0);

export function forgetProgram(): void {
  program = '';
}
