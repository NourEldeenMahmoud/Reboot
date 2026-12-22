import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HubFace } from '../../game/ui/hud/HubVoiceButton';
import { useDeck } from '../deck';
import { cartDelivered, cartLine, stage } from '../stage/director';

/** Delay helper: `style={at(0.4)}` starts an entrance 0.4 s after the beat begins. */
export const at = (seconds: number): CSSProperties => ({ ['--at' as string]: `${seconds}s` });

export function Head({
  children,
  sub,
  className = '',
}: {
  children: ReactNode;
  sub?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`pz-head ${className}`}>
      <h1>{children}</h1>
      {sub && <p>{sub}</p>}
    </header>
  );
}

export function Card({
  children,
  className = '',
  delay = 0,
  style,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  style?: CSSProperties;
}) {
  return (
    <section className={`pz-card ${className}`} style={{ ...at(delay), ...style }}>
      {children}
    </section>
  );
}

/** What the real cart is doing right now, sampled for the overlay. */
export function useCart(): { line: number; delivered: number } {
  const [s, set] = useState({ line: 0, delivered: 0 });
  useEffect(() => {
    const id = window.setInterval(() => {
      const line = cartLine();
      const delivered = cartDelivered();
      set((v) => (v.line === line && v.delivered === delivered ? v : { line, delivered }));
    }, 90);
    return () => window.clearInterval(id);
  }, []);
  return s;
}

/** Sixteen crates in four trips: the job, counted by the real cart. */
export function Gauge({
  value,
  goal = 16,
  label = 'المركز',
}: {
  value: number;
  goal?: number;
  label?: string;
}) {
  return (
    <div className={`pz-gauge ${value >= goal ? 'is-full' : ''}`} dir="rtl">
      <div className="pz-gauge-top">
        <span>{label}</span>
        <b dir="ltr">
          {Math.min(value, goal)}
          <i>/{goal}</i>
        </b>
      </div>
      <div className="pz-crates">
        {Array.from({ length: goal }, (_, i) => (
          <i key={i} className={i < value ? 'is-in' : ''} />
        ))}
      </div>
    </div>
  );
}

export function Hub({
  size = 150,
  mood,
  talking = false,
}: {
  size?: number;
  mood?: 'celebrate' | 'playful' | 'concern';
  talking?: boolean;
}) {
  return (
    <div
      className="hv-mini pz-hub"
      data-mood={mood}
      style={{ width: size, height: size * 0.94, ['--amplitude' as string]: talking ? 0.6 : 0 }}
    >
      <HubFace speaking={false} level={talking ? 0.6 : 0} />
    </div>
  );
}

export function Say({
  children,
  who = 'hub',
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  who?: 'hub' | 'me';
  delay?: number;
  className?: string;
}) {
  return (
    <div className={`pz-say from-${who} ${className}`} style={at(delay)}>
      {children}
    </div>
  );
}

export function Typing({ text, delay = 0, speed = 42 }: { text: string; delay?: number; speed?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let id = 0;
    const t = window.setTimeout(() => {
      id = window.setInterval(() => setN((v) => Math.min(text.length, v + 1)), speed);
    }, delay * 1000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(id);
    };
  }, [text, delay, speed]);
  return (
    <span className="pz-typing">
      <span>{text.slice(0, n)}</span>
      <span aria-hidden="true" style={{ visibility: 'hidden' }}>
        {text.slice(n)}
      </span>
    </span>
  );
}

/** Pins a label to something in the 3D city. */
export function Follow({
  to,
  children,
  className = '',
  dy = 0,
  delay = 0,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  dy?: number;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const run = () => {
      const n = ref.current;
      const p = stage.track.get(to);
      if (n) {
        const { k, x, y } = useDeck.getState().fit;
        const on = Boolean(p?.on);
        n.style.opacity = on ? '1' : '0';
        if (p && on) n.style.transform = `translate(${(p.x - x) / k}px, ${(p.y - y) / k + dy}px)`;
      }
      id = requestAnimationFrame(run);
    };
    run();
    return () => cancelAnimationFrame(id);
  }, [to, dy]);
  return (
    <div className={`pz-follow ${className}`} ref={ref}>
      <div style={at(delay)}>{children}</div>
    </div>
  );
}
