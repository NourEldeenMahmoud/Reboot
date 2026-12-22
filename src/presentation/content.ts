/** Every word on screen that is not part of a drawing, and the data behind the marks on the map. */

export interface ChapterPin {
  n: number;
  x: number;
  z: number;
  title: string;
  concept: string;
  extra: string;
}

export const CHAPTER_PINS: ChapterPin[] = [
  {
    n: 1,
    x: 27,
    z: -17,
    title: 'صحّي المعسكر',
    concept: 'binary · logic gates',
    extra: 'ألغاز التشغيل',
  },
  { n: 2, x: -46, z: 12, title: 'صلّح العربية', concept: 'sequence', extra: 'عربية مش بتقف' },
  {
    n: 3,
    x: -13,
    z: 1,
    title: 'الطرق والقرارات',
    concept: 'loop · variable · if',
    extra: 'العربية وعمود النور',
  },
  { n: 4, x: 14, z: 36, title: 'مشاكل المعسكر', concept: 'if في المباني', extra: 'برمجة المباني نفسها' },
  {
    n: 5,
    x: -27,
    z: 32,
    title: 'المباني والـfunctions',
    concept: 'function · parameter',
    extra: 'أمر واحد، لأي مكان',
  },
  { n: 6, x: 40, z: 13, title: 'شبكة الإمداد', concept: 'list · for each', extra: 'عربية واحدة لكذا مكان' },
  { n: 7, x: 48, z: 36, title: 'ماتقفش', concept: 'try / on error', extra: 'خطة بديلة لو حصلت مشكلة' },
  { n: 8, x: -22, z: -16, title: 'برج الراديو', concept: 'encoding', extra: 'فك إشارة بالليل' },
  {
    n: 9,
    x: -60,
    z: -30,
    title: 'الوادي البعيد',
    concept: 'delegation · events',
    extra: 'أوامر لناديا وهي بتستكشف',
  },
];

export const ONE_TRIP = `go to scrap pile
pick up materials
go to hub
drop all`;

export const LONG_WAY = Array.from({ length: 4 }, () => ONE_TRIP).join('\n');

export const LOOP = `repeat 4 times:
    go to scrap pile
    pick up materials
    go to hub
    drop all`;

/** Amr's first try: one trip short of the 16 the Hub needs. */
export const THREE_TRIPS = LOOP.replace('4 times', '3 times');

/** The job in the last minute: the Hub needs 20. */
export const FIVE_TRIPS = LOOP.replace('4 times', '5 times');

export const WHILE = `while hub is not full:
    go to scrap pile
    pick up materials
    go to hub
    drop all`;

export const FUNCTION = `function haul(source, dest):
    go to source
    pick up materials
    go to dest
    drop all

haul("scrap pile", "hub")
haul("north scrap pile", "warehouse")`;

/** One full trip with a choice in it: the cart on stage really makes it. */
export const IF_CART_TRIP = `go to scrap pile
pick up materials
if hub is full:
    go to warehouse
else:
    go to hub
drop all`;

export const IF_LAMP = `if is_night:
    turn on
else:
    turn off`;

export const AMBIENT = `repeat forever:
    go to scrap pile
    pick up materials
    go to hub
    drop all
    wait 2 seconds`;

export const AI_DEFINITION =
  'الـparameter هو متغير يُعرَّف في توقيع الدالة، ويستقبل قيمة الـargument الممرَّرة وقت الاستدعاء، ويكون نطاقه محليًا داخل جسم الدالة...';

export const AI_CODE = `def greet(name):
    return f"Hello {name}"

print(greet("Sara"))`;
