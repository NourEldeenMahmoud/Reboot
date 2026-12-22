import { useEffect, useState, type ReactNode } from 'react';
import type { ClipId } from '../clips';
import { CHAPTER_PINS } from '../content';
import { Kid, Names, Pen, Phone, Wallet } from '../paper/Doodles';
import type { SceneId } from '../beats';
import { cuts } from '../stage/Marks';
import { Crop, FullClip, PairClip } from './Clip';
import { RealEditor } from './RealEditor';
import { at, Card, Follow, Gauge, Head, Hub, Say, useCart } from './kit';

interface P {
  step: number;
}

function Entrance() {
  return (
    <div className="pz-entrance">
      <p>البرمجة، بس في مدينة إنت اللي بتبنيها</p>
      <small dir="ltr">404 Salary Not Found</small>
    </div>
  );
}

const IDEAS = [
  { t: 'مدينة بتبنيها بالبرمجة', s: 'بتبدأ بمشكلة، مش بدرس' },
  { t: 'ومعاك HUB', s: 'AI Tutor بيساعدك تفكر، مش بيحل مكانك' },
  { t: 'كل واحد بطريقته', s: 'نفس المشكلة، من كروت لكود كامل' },
  { t: 'والمدينة بتكبر معاك', s: 'وكودك بيفضل شغال فيها' },
];

function Idea({ step }: P) {
  const i = IDEAS[step];
  if (step === 3)
    return (
      <Head className="is-top" sub={i.s}>
        {i.t}
      </Head>
    );
  return (
    <div className="pz-side">
      {step === 1 && <Hub size={330} mood="celebrate" />}
      <Head sub={i.s}>{i.t}</Head>
      {step === 2 && (
        <ul className="pz-people">
          {['طفل', 'كبير أول مرة يبرمج', 'مبرمج'].map((p, k) => (
            <li key={p} style={at(0.5 + k * 0.25)}>
              {p}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Title and live count beside the real editor; the city between them stays clear. */
function Beside({ title, sub, count }: { title: ReactNode; sub?: ReactNode; count?: number }) {
  return (
    <div className="pz-beside">
      <Head sub={sub}>{title}</Head>
      {count !== undefined && (
        <Card delay={0.35}>
          <Gauge value={count} />
        </Card>
      )}
    </div>
  );
}

function CartScene({ step }: P) {
  const { delivered } = useCart();
  if (step === 0)
    return (
      <div className="pz-side">
        <Head sub="والعربية بتشيل 4 في المرة">المركز محتاج 16 مادة</Head>
        <Card delay={0.35}>
          <Gauge value={0} />
        </Card>
      </div>
    );
  const goal = step === 1 ? 4 : 12;
  return (
    <>
      <Beside
        key={step}
        title={step === 1 ? 'رحلة واحدة' : 'عمرو كرّرها 3 مرات'}
        sub={
          delivered >= goal ? (step === 1 ? 'وصلت 4 بس. نعمل إيه؟' : 'وقفت عند 12، والمركز محتاج 16') : ' '
        }
        count={delivered}
      />
      <RealEditor who="kid" level={0} lesson="loop" />
    </>
  );
}

const LEVELS = [
  { t: 'كروت', s: 'طفل' },
  { t: 'بلوكات', s: 'كبير أول مرة يبرمج' },
  { t: 'بلوكات وكودها', s: 'الكود بيبان جنب كل بلوك' },
  { t: 'تكملة كود', s: 'بيكمّل السطور بنفسه' },
  { t: 'كود كامل', s: 'مبرمج' },
  { t: 'وبالعربي كمان', s: 'نفس الكود، ونفس النتيجة' },
];

/** One job, one cart, five editors: only the terminal changes. */
function Levels({ step }: P) {
  const l = LEVELS[step];
  const { delivered } = useCart();
  return (
    <>
      <div className={`pz-beside ${step === 2 || step === 3 ? 'is-slim' : ''}`}>
        <Head key={step} sub={l.s}>
          {l.t}
        </Head>
        <ol className="pz-ticks" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((n) => (
            <li key={n} className={n <= Math.min(step, 4) ? 'is-on' : ''} style={{ ['--n' as string]: n }} />
          ))}
        </ol>
        <Card delay={0.2}>
          <Gauge value={delivered} />
        </Card>
      </div>
      <RealEditor
        who={step === 0 ? 'kid' : step < 4 ? 'adult' : 'pro'}
        level={Math.min(step, 4) as 0 | 1 | 2 | 3 | 4}
        arabic={step === 5}
        lesson="loop"
      />
    </>
  );
}

const VERSIONS: Array<{ t: ReactNode; s: string; goal?: number }> = [
  { t: 'نفس الرحلة 4 مرات', s: '16 سطر. شغالة، بس طويلة', goal: 16 },
  { t: '16 سطر بقوا 5', s: 'نفس الشغل بالظبط', goal: 16 },
  { t: <code className="pz-word">while</code>, s: 'بتقف لوحدها لما المركز يتملى' },
  { t: <code className="pz-word">function</code>, s: 'لأي مكان. زي رسالة العيد، والاسم بيتغير' },
];

function Evolve({ step }: P) {
  const { delivered } = useCart();
  const v = VERSIONS[step];
  return (
    <>
      <Beside key={step} title={v.t} sub={v.s} count={v.goal ? delivered : undefined} />
      <RealEditor who="pro" level={4} className={step === 0 ? 'is-long' : 'is-tall'} />
    </>
  );
}

function Same({ step }: P) {
  return (
    <>
      <div className="pz-beside">
        <Head sub={step === 0 ? 'لو المركز مليان، روح المخزن' : 'لو الدنيا ليل، نوّر'}>
          <code className="pz-word">if</code> {step === 0 ? 'في العربية' : 'في عمود النور'}
        </Head>
        {step === 1 && (
          <div className="pz-note is-low" style={at(2.2)}>
            <h2>وفي حياتنا</h2>
            <div className="pz-row">
              <p>لو الدنيا برد، البس الجاكيت</p>
              <svg viewBox="-140 -170 280 510">
                <Kid at={2.4} jacket jacketAt={3.2} />
              </svg>
            </div>
          </div>
        )}
      </div>
      <RealEditor
        key={step}
        who="pro"
        level={4}
        building={step === 1 ? 'lamp' : undefined}
        className="is-tall"
      />
    </>
  );
}

const RUNGS = ['يوضّح المطلوب', 'يشرح الفكرة', 'يسمّي الأمر', 'يقول مكانه'];

function HubScene({ step }: P) {
  const { line, delivered } = useCart();
  switch (step) {
    case 0:
      return <FullClip id="hub-ask-kid" title="«اكتبلي الكود كله»" sub="عمرو طلب الحل. HUB رجّعه يفكر" />;
    case 1:
      return (
        <>
          <Beside title="شايف اللي إنت شايفه" sub="من غير ما عمرو يشرح" />
          <Follow to="b:hub" className="is-scan" delay={0.6}>
            <b>المهمة</b> 16 مادة، ووصل {Math.min(delivered, 12)}
          </Follow>
          <Follow to="Cart-1" className="is-scan" delay={1.2}>
            <b>الرحلة</b> {line ? `في سطر ${line}` : 'خلصت أوامرها'}
          </Follow>
          <RealEditor who="kid" level={0} lesson="loop" />
        </>
      );
    case 2:
      return (
        <>
          <Beside
            title="عمرو اللي صلّحها"
            sub={delivered >= 16 ? 'واللعبة هي اللي حكمت، مش الـAI' : '3 بقت 4'}
            count={delivered}
          />
          <RealEditor who="kid" level={0} lesson="loop" />
        </>
      );
    case 3:
      return (
        <>
          <div className="pz-shot">
            <Crop id="concept-card" width={820} height={860} />
            <span className="pz-film-tag">من اللعبة</span>
          </div>
          <div className="pz-beside is-wide">
            <Head>
              اسمها <code className="pz-word">loop</code>
            </Head>
            <div className="pz-note" style={at(0.6)}>
              <h2>وفي حياتنا</h2>
              <ol className="pz-names">
                {['أحمد', 'سارة', 'محمود', 'تيتة'].map((n, i) => (
                  <li key={n} style={at(1 + i * 0.55)}>
                    <b>{n}</b>
                    <span>كل سنة وانت طيب</span>
                  </li>
                ))}
              </ol>
              <p>اسم اسم، لحد ما القايمة تخلص</p>
            </div>
          </div>
        </>
      );
    case 4:
      return (
        <PairClip
          title="نفس الطلب، ردين"
          sub="«اكتبلي الكود»"
          clips={[
            { id: 'hub-ask-kid', label: 'طفل' },
            { id: 'hub-ask-adult', label: 'مبرمج' },
          ]}
        />
      );
    case 5:
      return (
        <div className="pz-side is-wide">
          <Head sub="مابيقفزش للحل">بيساعد درجة درجة</Head>
          <ol className="pz-rungs">
            {RUNGS.map((r, i) => (
              <li key={r} style={{ ...at(0.4 + i * 0.6), ['--n' as string]: i }}>
                <b>{i + 1}</b>
                {r}
              </li>
            ))}
          </ol>
        </div>
      );
    case 6:
      return <FullClip id="hub-proactive" title="مش مستنيك تسأل" sub="بيلاحظ إنك واقف، ويعرض مساعدة" />;
    default:
      return (
        <FullClip id="docs-library" title="عايز تقرا بنفسك؟" sub="كل مفهوم فتحته، بأمثلة وأخطاء شائعة" />
      );
  }
}

/** The recording that shows each chapter's new idea being played. */
const CHAPTER_CLIP: Record<number, ClipId> = {
  1: 'ch1-puzzle',
  2: 'ch2-runaway',
  3: 'ch3-cards-run',
  4: 'ch4-building-code',
  5: 'ch5-predict',
  6: 'ch6-list',
  7: 'ch7-error',
  8: 'ch8-radio',
  9: 'ch9-nadia',
};

function Chapters({ step }: P) {
  const [open, setOpen] = useState(0);
  const n = step || open;
  if (n) {
    const p = CHAPTER_PINS[n - 1];
    return (
      <>
        <FullClip
          id={CHAPTER_CLIP[n]}
          title={
            <>
              <b className="pz-num">{n}</b> {p.title} <code dir="auto">{p.concept}</code>
            </>
          }
          sub={p.extra}
        />
        {!step && (
          <button type="button" className="pz-btn is-back" onClick={() => setOpen(0)}>
            الخريطة
          </button>
        )}
      </>
    );
  }
  return (
    <>
      <div className="pz-side is-map">
        <Head sub="وكل فصل بيركز على حاجة">دي كانت مهمة واحدة، من 9 فصول</Head>
      </div>
      {CHAPTER_PINS.map((p, i) => (
        <Follow key={p.n} to={`p:${p.n}`} className="is-pin" delay={0.35 + i * 0.16}>
          <button type="button" onClick={() => setOpen(p.n)}>
            <b>{p.n}</b>
            <span>
              {p.title}
              <code dir={/[؀-ۿ]/.test(p.concept) ? 'rtl' : 'ltr'}>{p.concept}</code>
            </span>
          </button>
        </Follow>
      ))}
    </>
  );
}

function City({ step }: P) {
  const [off, setOff] = useState({ power: false, water: false });
  useEffect(() => {
    cuts.power = off.power;
    cuts.water = off.water;
  }, [off]);
  if (step === 0) {
    const farmOff = off.power || off.water;
    return (
      <>
        <Head className="is-top">كل حاجة مربوطة ببعض</Head>
        <Follow to="b:generator" className={`is-tag ${off.power ? 'is-off' : ''}`} delay={0.4}>
          المولد
        </Follow>
        <Follow to="b:water" className={`is-tag ${farmOff ? 'is-off' : ''}`} delay={0.7}>
          المية
        </Follow>
        <Follow to="b:farm" className={`is-tag ${farmOff ? 'is-off' : ''}`} delay={1}>
          {farmOff ? 'المزرعة وقفت' : 'المزرعة'}
        </Follow>
        <Follow to="b:shelter" className={`is-tag ${farmOff ? 'is-off' : ''}`} delay={1.3}>
          {farmOff ? 'مفيش أكل جديد' : 'السكان'}
        </Follow>
        <Follow to="b:hub" className="is-tag" delay={0.2}>
          المركز
        </Follow>
        <div className="pz-switches" style={at(1.4)}>
          {(['power', 'water'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className={off[k] ? 'is-off' : ''}
              onClick={() => setOff((v) => ({ ...v, [k]: !v[k] }))}
            >
              <i />
              {k === 'power' ? 'الكهرباء' : 'المية'}
            </button>
          ))}
        </div>
      </>
    );
  }
  if (step === 1)
    return (
      <Head className="is-top" sub="كل عربية ماشية بكود">
        من معسكر صغير لمدينة
      </Head>
    );
  if (step === 2) return <FullClip id="ruth-ask" title="والناس ليها طلبات" sub="روث: المزرعة بتبطأ بالليل" />;
  if (step === 3) return <FullClip id="ruth-solve" title="المكان والكود مع بعض" sub="مفيش زرار حل" />;
  return <FullClip id="ruth-result" title="نوّرت" sub="والمزرعة رجعت لسرعتها بالليل" />;
}

function Journey({ step }: P) {
  if (step === 0)
    return (
      <FullClip id="journey-parent" title="لو اللاعب طفل" sub="الأب يعرف ابنه اتعلم إيه، وفين احتاج مساعدة" />
    );
  if (step === 1)
    return (
      <FullClip
        id="journey-adult"
        title="لو اللاعب بالغ"
        sub="مهاراتك، وأخطاؤك، واعتمدت على المساعدة قد إيه"
      />
    );
  return <FullClip id="journey-city" title="والمدينة نفسها دليل" sub="دوس على أي عربية تشوف كودها" />;
}

const TOOLS = [
  'get_player_code',
  'get_runtime_trace',
  'highlight_code_line',
  'get_code_diagnostics',
  'get_current_objective',
  'get_objective_hints',
  'get_world_summary',
  'get_player_progress',
  'get_library_entry',
  'open_library_page',
  'focus_camera',
  'point_at_hud',
];
const STATIONS = [
  'السؤال ومعاه حالة اللعبة',
  'إيه نوع السؤال؟',
  'السيرفر بيحدد الدرجة',
  'ومعاه 12 أداة',
  'الرد بيتراجع قبل ما يوصل',
];
const SCORE = [
  { t: 'نوع المساعدة', v: 35 },
  { t: 'استخدم مفهوم قديم', v: 25 },
  { t: 'صلّح غلطته بنفسه', v: 20 },
  { t: 'محاولات قليلة', v: 20 },
];

function Station({ step }: P) {
  return (
    <div className="pz-side is-wide">
      <div className="pz-rail" dir="rtl">
        {STATIONS.map((s, i) => (
          <i key={s} className={i < step ? 'is-done' : i === step ? 'is-on' : ''} />
        ))}
      </div>
      <Head key={step}>{STATIONS[step]}</Head>
      <div className="pz-q" dir="rtl">
        العربية وقفت ليه؟
      </div>
      {step === 0 && (
        <ul className="pz-ctx">
          {[
            ['المهمة', '16 مادة للمركز'],
            ['الكود', 'repeat 3 times'],
            ['الرحلة', '3 لفات، وبعدها وقفت'],
            ['المدينة', 'المركز 12 من 16'],
          ].map(([a, b], i) => (
            <li key={a} style={at(0.5 + i * 0.25)}>
              <b>{a}</b>
              <span dir="auto">{b}</span>
            </li>
          ))}
        </ul>
      )}
      {step === 1 && (
        <ul className="pz-lanes">
          {[
            ['Guide', 'أعمل إيه؟'],
            ['Tutor', 'عايز أفهم'],
            ['Debugger', 'عايز أصلّح'],
          ].map(([a, b], i) => (
            <li key={a} className={i === 2 ? 'is-on' : ''} style={at(0.4 + i * 0.2)}>
              <b dir="ltr">{a}</b>
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}
      {step === 2 && (
        <ol className="pz-rungs is-blue">
          {RUNGS.map((r, i) => (
            <li
              key={r}
              className={i === 0 ? 'is-on' : 'is-locked'}
              style={{ ...at(0.3 + i * 0.18), ['--n' as string]: i }}
            >
              <b>{i + 1}</b>
              {r}
            </li>
          ))}
        </ol>
      )}
      {step === 3 && (
        <ul className="pz-tools" dir="ltr">
          {TOOLS.map((t, i) => (
            <li
              key={t}
              className={i < 3 ? 'is-on' : ''}
              style={{ ...at(0.25 + i * 0.05), ['--n' as string]: i }}
            >
              {t}
            </li>
          ))}
        </ul>
      )}
      {step === 4 && (
        <div className="pz-guard">
          <Say delay={0.3} className="is-bad">
            غيّر السطر لـ <code dir="ltr">repeat 4 times</code>
          </Say>
          <p style={at(1.3)}>فيه الحل؟ يتكتب من جديد</p>
          <Say delay={2}>العربية عملت كام رحلة؟ والمركز محتاج كام؟</Say>
        </div>
      )}
    </div>
  );
}

function Inside({ step }: P) {
  if (step < 5) return <Station step={step} />;
  if (step === 5)
    return (
      <div className="pz-full">
        <Head sub="قواعد واضحة هي اللي بتقرر، مش الـAI">إزاي بيعرف مستواك؟</Head>
        <Card delay={0.3} className="pz-score">
          <h2>بعد كل مهمة</h2>
          <div className="pz-score-bar">
            {SCORE.map((s, i) => (
              <div key={s.t} style={{ ...at(0.6 + i * 0.5), flex: s.v, ['--n' as string]: i }}>
                <b>{s.v}</b>
                <span>{s.t}</span>
              </div>
            ))}
          </div>
          <div className="pz-rule" style={at(3)}>
            <p>
              <b dir="ltr">85+</b> في مهمتين ورا بعض
            </p>
            <svg viewBox="0 0 120 40">
              <path d="M112 20 H14 M30 6 L14 20 L30 34" />
            </svg>
            <p>يقترح مستوى أعلى، واللاعب يقدر يأجله</p>
          </div>
        </Card>
      </div>
    );
  return <Model after={step === 7} />;
}

function Stack() {
  return (
    <div className="pz-full">
      <Head sub="اللعبة شغالة من غير نت. المحادثة مع HUB بس محتاجاه">بُنيت بإيه</Head>
      <div className="pz-arch" dir="ltr">
        <Card delay={0.3}>
          <h2>اللعبة</h2>
          <p>React</p>
          <p>Three.js</p>
          <p>TypeScript</p>
        </Card>
        <i style={at(0.7)} />
        <Card delay={0.9}>
          <h2>HUB</h2>
          <p>FastAPI</p>
          <p>LangGraph</p>
        </Card>
        <i style={at(1.3)} />
        <Card delay={1.5}>
          <h2>الموديل</h2>
          <p>موديل سحابي</p>
          <p className="is-next">موديلنا بعدين</p>
        </Card>
      </div>
      <p className="pz-under" style={at(1.9)}>
        والنشر على Cloudflare
      </p>
    </div>
  );
}

/** Our small fine-tuned model, before and after, on the same 150 unseen questions. */
function Model({ after }: { after: boolean }) {
  return (
    <div className="pz-full">
      <Head sub="تجربة برّه اللعبة: Qwen2.5 1.5B على RTX 2060">وبندرّب موديل بتاعنا</Head>
      <div className="pz-versus">
        {[
          { n: 48, t: 'قبل التدريب', on: true },
          { n: 102, t: 'بعد التدريب', on: after },
        ].map((m, k) => (
          <div key={m.t} className={`${k ? 'is-after' : ''} ${m.on ? 'is-shown' : ''}`}>
            <p dir="ltr">
              {m.on ? m.n : '؟'}
              <small>/150</small>
            </p>
            <div className="pz-dots">
              {Array.from({ length: 150 }, (_, i) => (
                <i
                  key={i}
                  className={m.on && i < m.n ? 'is-on' : ''}
                  style={{ ['--i' as string]: k ? i : 0 }}
                />
              ))}
            </div>
            <h2>{m.t}</h2>
          </div>
        ))}
      </div>
      <p className="pz-under">رد سليم على 150 سؤال جديد. لسه إنجليزي بس، ومش متركب في اللعبة</p>
    </div>
  );
}

/** The room solves one itself: the job changed, so what changes in the program? */
function Transfer({ step }: P) {
  const { delivered } = useCart();
  return (
    <>
      <div className="pz-beside">
        <Head key={step} sub={step === 0 ? 'نغيّر إيه في الكود؟' : '4 بقت 5'}>
          {step === 0 ? 'المركز بقى محتاج 20' : 'إنتم اللي حلّيتوها'}
        </Head>
        <Card delay={0.35}>
          <Gauge value={delivered} goal={20} />
        </Card>
      </div>
      <RealEditor who="pro" level={4} />
    </>
  );
}

const NEXT = ['هنجرّب مع فصل', 'نسخة للمدرس', 'موديلنا بالعربي جوه اللعبة'];

function Closing({ step }: P) {
  if (step === 0)
    return (
      <>
        <Head className="is-bottom" sub="وبعد أسبوع نقيس: كام واحد حلّ من غير تلميح؟">
          الخطوة الجاية
        </Head>
        {NEXT.map((n, i) => (
          <Follow key={n} to={`g:${i}`} className="is-ghost" delay={0.7 + i * 0.4}>
            {n}
          </Follow>
        ))}
      </>
    );
  if (step === 1)
    return (
      <>
        <svg className="pz-chalk" viewBox="0 0 1920 1080">
          <g transform="translate(330 330) scale(.8)">
            <Kid at={0.2} jacket jacketAt={0.6} />
          </g>
          <g transform="translate(760 300) scale(.62)">
            <Names list={['أحمد', 'سارة', 'محمود', 'تيتة', 'كريم']} at={0.7} first={1} gap={0.12} />
          </g>
          <g transform="translate(1190 290) scale(.6)">
            <Wallet at={1.2} />
          </g>
          <g transform="translate(1600 340) scale(.46)">
            <Phone at={1.7} messages />
          </g>
          <Pen
            at={2.4}
            len={1.4}
            w={4}
            d="M430 250 C520 190 580 190 640 236 M900 240 C960 190 1000 190 1040 240 M1350 260 C1410 200 1450 200 1500 240"
          />
        </svg>
        <Head className="is-bottom">كان بيعمل كل ده من أول ما صحي</Head>
      </>
    );
  return (
    <div className="pz-thanks">
      <h1>شكرًا</h1>
      <p dir="ltr">404 Salary Not Found</p>
    </div>
  );
}

const BACKUP: Array<{ t: string; rows: Array<[string, string]> }> = [
  {
    t: 'إزاي بنقلّل احتمال إن HUB يسرّب الحل؟',
    rows: [
      ['درجة المساعدة', 'السيرفر بيحددها، والموديل مايقدرش يغيرها'],
      ['فلتر الكود', 'بنفلتر أي كود شبه الحل'],
      ['مراجعة الرد', 'في دروس الكود، الرد بيتراجع قبل ما يوصل'],
    ],
  },
  {
    t: 'نتايج الموديل كاملة',
    rows: [
      ['على 150 سؤال جديد', 'من 48 لـ102 رد سليم (32% لـ68%)'],
      ['من غير 27 سؤال قريبين في الصياغة', '63%'],
      ['البيانات', '600 للتدريب و100 للـvalidation'],
      ['شرح المفاهيم', 'من 18 لـ17 من 36: ماتحسنش'],
      ['الحكم', 'موديل تاني، ومش عارف مين كتب الرد. واتفق مع بشر في 84 من 90'],
    ],
  },
  {
    t: 'لو كبرنا؟',
    rows: [
      ['اللعبة', 'بتشتغل على جهاز المستخدم'],
      ['HUB', 'حوالي 1.7 دولار لكل 1000 سؤال في قياسنا'],
      ['خصوصية', 'سياق الحوار للجلسة بس، والذاكرة الطويلة ملخص تعلّم'],
      ['من غير نت', 'بعد تحميل اللعبة، التشغيل والتصحيح محليين'],
    ],
  },
];

function Backup({ step }: P) {
  const b = BACKUP[step];
  return (
    <div className="pz-full">
      <Head>{b.t}</Head>
      <Card delay={0.2} className="pz-table">
        <dl>
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

/** Scenes that keep their state while the presenter steps through them. */
export function Scene({ scene, step }: { scene: SceneId; step: number }) {
  switch (scene) {
    case 'entrance':
      return <Entrance />;
    case 'idea':
      return <Idea key={step} step={step} />;
    case 'cart':
      return <CartScene step={step} />;
    case 'levels':
      return <Levels step={step} />;
    case 'offer':
      return <FullClip id="level-offer" title="إنت اللي بتختار" sub="اللعبة بتلاحظ إنك جاهز، وبتقترح" />;
    case 'evolve':
      return <Evolve step={step} />;
    case 'same':
      return <Same step={step} />;
    case 'hub':
      return <HubScene key={step} step={step} />;
    case 'chapters':
      return <Chapters key={step} step={step} />;
    case 'city':
      return <City key={step} step={step} />;
    case 'journey':
      return <Journey step={step} />;
    case 'inside':
      return <Inside step={step} />;
    case 'closing':
      return <Closing key={step} step={step} />;
    case 'transfer':
      return <Transfer step={step} />;
    case 'backup':
      return step === 3 ? <Stack /> : <Backup key={step} step={step} />;
    default:
      return null;
  }
}
