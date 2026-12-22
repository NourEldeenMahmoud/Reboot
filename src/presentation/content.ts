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

/** What Amr has at the start: it works, until the Hub fills up. */
export const LOOP = `repeat 3 times:
    go to scrap pile
    pick up materials
    go to hub
    drop all`;

export const LOOP_FOREVER = LOOP.replace('3 times', 'forever');

/** His fix: ask first. */
export const IF_WAIT = `repeat 3 times:
    go to scrap pile
    pick up materials
    go to hub
    if hub is full:
        wait 2 seconds
    else:
        drop all`;

/** The better answer: do not wait, use the other store. */
export const IF_WAREHOUSE = `repeat 3 times:
    go to scrap pile
    pick up materials
    if hub is full:
        go to warehouse
    else:
        go to hub
    drop all`;

/** One trip, any place: like the tea, where only the sugar changes. */
export const FUNCTION = `function make_trip(place):
    go to scrap pile
    pick up materials
    go to place
    drop all

make_trip("hub")
make_trip("warehouse")`;

export const AMBIENT = `repeat forever:
    go to scrap pile
    pick up materials
    go to hub
    drop all
    wait 2 seconds`;

/** Our own example of a correct but heavy answer, shown as an example and never as a recording. */
export const AI_DEFINITION =
  'الـfunction كتلة كود مُغلَّفة قابلة لإعادة الاستخدام. الـparameter متغير يُعرَّف في توقيعها، ويستقبل قيمة الـargument الممرَّرة وقت الـfunction call، ونطاقه محلي داخل جسمها...';

export const AI_CODE = `def make_tea(sugar):
    add(sugar)
    return "tea"

make_tea(2)`;
