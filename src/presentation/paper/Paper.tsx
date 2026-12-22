import { useEffect, useRef, useState } from 'react';
import { AI_CODE, AI_DEFINITION } from '../content';
import { Ink, Kid, Moon, Names, Pen, Phone, Question, Sun, Tick, Wallet, Window } from './Doodles';

/** Redraws the pen wobble a few times a second, as if every frame were drawn again by hand. */
function Boil() {
  const ref = useRef<SVGFETurbulenceElement>(null);
  useEffect(() => {
    let i = 0;
    const id = window.setInterval(() => {
      i = (i + 1) % 4;
      ref.current?.setAttribute('seed', String(3 + i));
    }, 210);
    return () => window.clearInterval(id);
  }, []);
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="boil" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence
          ref={ref}
          type="fractalNoise"
          baseFrequency="0.018"
          numOctaves="1"
          seed="3"
          result="n"
        />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="7" />
      </filter>
    </svg>
  );
}

function Line({
  children,
  at = 0.3,
  className = '',
}: {
  children: React.ReactNode;
  at?: number;
  className?: string;
}) {
  return (
    <p className={`note-line ${className}`} style={{ animationDelay: `${at}s` }}>
      {children}
    </p>
  );
}

const NAMES = ['أحمد', 'سارة', 'محمود', 'تيتة', 'كريم'];

/** The sky in the margin: the sun crosses the top of the page as the day goes by. */
function DaySky({ step }: { step: number }) {
  const x = 330 + step * 150;
  const y = 170 - Math.sin((step / 5) * Math.PI) * 48;
  return (
    <g className="sky" style={{ transform: `translate(${x}px, ${y}px)` }}>
      {step < 5 ? <Sun key="sun" /> : <Moon key="moon" />}
    </g>
  );
}

/** The 60 waits long enough for someone in the room to say it first. */
function Coins() {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setMore(true), 4500);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <>
      <Ink x={600} y={772} size={150} at={1}>
        {more ? '60' : '50'}
      </Ink>
      <Ink x={920} y={430} size={80} at={2} color="var(--green)">
        10+
      </Ink>
      <Pen
        at={2.3}
        len={0.5}
        w={6}
        color="var(--green)"
        d="M900 450 C860 500 800 500 770 540 M770 540 l8 -34 M770 540 l36 -8"
      />
    </>
  );
}

/** One message per name, in step with the ticks on the list. */
const SEND = { first: 1.6, gap: 1.3 };

function EidChat() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const ids = NAMES.map((_, i) => window.setTimeout(() => setN(i + 1), (SEND.first + i * SEND.gap) * 1000));
    return () => ids.forEach(window.clearTimeout);
  }, []);
  return (
    <foreignObject x={500} y={250} width={380} height={640}>
      <div className="eid-chat">
        {NAMES.slice(0, n)
          .slice(-4)
          .map((name) => (
            <div key={name} className="eid-msg">
              كل سنة وانت طيب يا <b>{name}</b>
            </div>
          ))}
      </div>
    </foreignObject>
  );
}

export function DayScene({ step }: { step: number }) {
  return (
    <>
      <svg className="drawing" viewBox="0 0 1920 1080">
        {step > 0 && <DaySky step={step} />}
        {step === 1 && (
          <g key="1">
            <g transform="translate(250 380)">
              <Window at={0.2} />
            </g>
            <g transform="translate(850 560) scale(1.16)">
              <Kid at={0.5} jacket jacketAt={2.2} />
            </g>
            <Pen at={1.3} w={3} d="M150 940 H1130" />
            <Ink x={1080} y={470} size={52} at={1.4} rotate={-6}>
              عمرو
            </Ink>
            <Pen
              at={1.6}
              len={0.4}
              w={4}
              d="M1036 484 C1000 494 970 486 942 470 M942 470 l26 -6 M942 470 l12 24"
            />
          </g>
        )}
        {step === 3 && (
          <g key="3">
            <g transform="translate(620 560) scale(1.15)">
              <Wallet at={0.2} />
            </g>
            <Coins />
          </g>
        )}
        {step === 4 && (
          <g key="4">
            <g transform="translate(250 560)">
              <Names list={NAMES} at={0.2} first={SEND.first} gap={SEND.gap} />
            </g>
            <g transform="translate(690 570) scale(1.06)">
              <Phone at={0.1} />
            </g>
            <Ink x={690} y={292} size={40} at={0.8}>
              عيد سعيد
            </Ink>
            <EidChat />
            <g transform="translate(1040 660) scale(.92)">
              <Kid at={0.5} tall={1.12} glasses />
            </g>
            <Ink x={1130} y={450} size={52} at={1.5} rotate={-6}>
              أنا
            </Ink>
          </g>
        )}
        {step === 5 && (
          <g key="5">
            <g transform="translate(300 350) scale(.62)">
              <Kid jacket jacketAt={0.3} />
            </g>
            <g transform="translate(760 400) scale(.66)">
              <Wallet at={0.3} />
            </g>
            <g transform="translate(320 790) scale(.56)">
              <Names list={NAMES} at={0.6} first={0.9} gap={0.1} />
            </g>
            <g transform="translate(730 800) scale(.42)">
              <Phone at={0.8} />
            </g>
            <foreignObject x={655} y={690} width={150} height={220}>
              <div className="eid-chat mini">
                <div className="eid-msg">
                  يا <b>أحمد</b>
                </div>
                <div className="eid-msg">
                  يا <b>سارة</b>
                </div>
              </div>
            </foreignObject>
          </g>
        )}
      </svg>
      {step === 0 && (
        <div className="cover">
          <p className="note-date">{new Date().toLocaleDateString('en-GB').replaceAll('/', ' / ')}</p>
          <Line at={0.3} className="is-title">
            يوم عادي
          </Line>
        </div>
      )}
      {step === 1 && <Line>الدنيا برد، فلبس الجاكيت</Line>}
      {step === 3 && <Line>معاه 50، وزوّد 10. بقى معاه كام؟</Line>}
      {step === 4 && <Line>رسالة واحدة، والاسم بس بيتغير</Line>}
      {step === 5 && <Line className="is-title">يوم عادي جدًا.</Line>}
    </>
  );
}

const LESSON = ['if', 'list', 'loop', 'variable', 'function', 'parameter'];

function Handout({ faded = false }: { faded?: boolean }) {
  return (
    <div className={`handout ${faded ? 'is-faded' : ''}`} dir="rtl">
      <h2>الدرس الأول: أساسيات البرمجة</h2>
      <ul>
        {LESSON.map((w) => (
          <li key={w}>
            <code>{w}</code>
            <i />
            <i />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Typed({ text, at = 0, speed = 24 }: { text: string; at?: number; speed?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let id = 0;
    const start = window.setTimeout(() => {
      id = window.setInterval(() => setN((v) => (v >= text.length ? v : v + 1)), speed);
    }, at * 1000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
  }, [text, at, speed]);
  return <>{text.slice(0, n)}</>;
}

/** The same day, matched to the lesson: word on one side, the moment it came from on the other. */
const MATCH = [
  { word: 'if', at: 0.2, art: <Kid jacket jacketAt={0.4} />, t: 'scale(.36) translate(0 -80)' },
  {
    word: 'list · loop',
    at: 1.1,
    art: <Names list={NAMES} at={1.2} first={1.5} gap={0.12} />,
    t: 'scale(.34) translate(0 -20)',
  },
  { word: 'variable', at: 2, art: <Wallet at={2.1} />, t: 'scale(.4) translate(0 -140)' },
  { word: 'function(parameter)', at: 2.9, art: <Phone at={3} messages />, t: 'scale(.24) translate(0 0)' },
];

export function ProblemScene({ step }: { step: number }) {
  return (
    <>
      <div className={`grey-wash ${step < 4 ? 'is-on' : ''}`} />
      {step === 0 && (
        <>
          <Handout />
          <svg className="drawing" viewBox="0 0 1920 1080">
            <g transform="translate(1340 640) scale(1.1)">
              <Kid at={0.4} lost />
            </g>
            <Pen
              at={1.6}
              len={0.9}
              w={5}
              d="M1300 366 C1180 360 1160 250 1290 226 C1400 170 1660 180 1690 270 C1720 350 1560 376 1440 366 L1392 418 L1384 368 Z"
            />
            <Ink x={1430} y={312} size={62} at={2.2}>
              البرمجة صعبة
            </Ink>
          </svg>
        </>
      )}
      {step === 1 && (
        <>
          <pre className="printed big" dir="ltr">
            def greet(<mark className="pale">name</mark>):
          </pre>
          <svg className="drawing" viewBox="0 0 1920 1080">
            <g transform="translate(1390 650) scale(1.1)">
              <Kid at={0.2} tall={1.1} glasses lost />
            </g>
            <g transform="translate(1390 380)">
              <Question at={1.2} size={1.25} />
            </g>
            <Pen
              at={0.9}
              len={0.6}
              w={5}
              color="var(--red)"
              d="M560 560 C620 640 760 640 838 566 M838 566 l-34 2 M838 566 l-8 34"
            />
            <Ink x={690} y={712} size={56} at={1.4}>
              الاسم ده بيتغيّر فين؟
            </Ink>
          </svg>
        </>
      )}
      {(step === 2 || step === 3) && (
        <>
          <div className="plain-chat" dir="rtl">
            <header>AI عادي</header>
            <p className="q">يعني إيه parameter؟</p>
            {step === 2 ? (
              <p className="a">
                <Typed text={AI_DEFINITION} at={0.8} />
              </p>
            ) : (
              <>
                <p className="a is-short">اتفضل الكود جاهز:</p>
                <pre className="a-code" dir="ltr">
                  {AI_CODE}
                  <span className="copy">نسخ</span>
                </pre>
              </>
            )}
          </div>
          {step === 3 && (
            <div className="paste" dir="ltr">
              <pre>{AI_CODE}</pre>
              <span className="out">Hello Sara</span>
              <svg viewBox="-60 -60 120 120">
                <Tick at={2.4} />
              </svg>
            </div>
          )}
          <svg className="drawing" viewBox="0 0 1920 1080">
            <g transform="translate(1560 720) scale(.92)">
              <Kid tall={1.1} glasses lost />
            </g>
            <g transform={`translate(1560 ${step === 2 ? 480 : 440})`}>
              <Question size={step === 2 ? 1.25 : 1.75} />
            </g>
          </svg>
          {step === 2 && <p className="aside a1">إجابة صح... بكلمات أنا مش فاهمها</p>}
          {step === 3 && <p className="aside a2">اشتغل! وأنا لسه مش فاهم</p>}
        </>
      )}
      {step === 4 && (
        <>
          <div className="pair" dir="rtl">
            <div className="pair-note">
              كل سنة وانت طيب يا <mark>أحمد</mark>
            </div>
            <pre className="printed" dir="ltr">
              greet(<mark>"أحمد"</mark>)
            </pre>
          </div>
          <svg className="drawing" viewBox="0 0 1920 1080">
            <Pen
              at={1.5}
              len={0.7}
              w={6}
              color="var(--red)"
              d="M700 474 C640 520 640 560 700 604 M700 604 l-36 -4 M700 604 l-2 -36"
            />
            <g transform="translate(1560 660) scale(1)">
              <Kid tall={1.1} glasses />
            </g>
            <g transform="translate(1560 400)">
              <Question size={1.75} gone />
            </g>
          </svg>
          <Line at={1.6} className="low">
            دي رسالة العيد بتاعتي
          </Line>
        </>
      )}
      {step === 5 && (
        <>
          <svg className="drawing" viewBox="0 0 1920 1080">
            {MATCH.map((m, i) => (
              <g key={m.word} transform={`translate(330 ${250 + i * 205})`}>
                <g transform={m.t}>{m.art}</g>
                <Pen
                  at={m.at + 0.5}
                  len={0.45}
                  w={5}
                  color="var(--red)"
                  d="M200 0 C260 -22 320 22 390 0 M390 0 l-24 -16 M390 0 l-22 20"
                />
              </g>
            ))}
          </svg>
          <ul className="match" dir="ltr">
            {MATCH.map((m) => (
              <li key={m.word}>
                <code style={{ ['--at' as string]: `${m.at + 0.8}s` }}>{m.word}</code>
              </li>
            ))}
          </ul>
          <Line at={3.6} className="side">
            عملناها كلها النهارده
          </Line>
        </>
      )}
      {step === 6 && (
        <div className="need" dir="rtl">
          <Line at={0.2}>طب لو اتعلّمنا من حاجة بنعملها؟</Line>
          <Line at={1.4}>
            وAI <mark>يعلّمك</mark>، بدل ما يحل مكانك.
          </Line>
        </div>
      )}
    </>
  );
}

export function Paper({ scene, step, leaving }: { scene: string; step: number; leaving: boolean }) {
  return (
    <div className={`paper ${leaving ? 'is-leaving' : ''}`} dir="rtl">
      <Boil />
      <div className="paper-content" key={`${scene}${step}`}>
        {scene === 'day' && <DayScene step={step} />}
        {scene === 'problem' && <ProblemScene step={step} />}
      </div>
    </div>
  );
}
