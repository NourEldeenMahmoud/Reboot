import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CLIPS, type ClipId } from '../clips';
import { at } from './kit';

const url = (id: string, ext: string) => `/presentation/videos/${id}.${ext}`;

/** Zooms a 1920×1080 frame so the box `f` fills the view (never past the frame's edges). */
function zoomTo(f?: { x: number; y: number; w: number; h: number }): CSSProperties {
  if (!f) return {};
  const k = Math.min(1920 / f.w, 1080 / f.h);
  const x = Math.min(0, Math.max(1920 - 1920 * k, 960 - (f.x + f.w / 2) * k));
  const y = Math.min(0, Math.max(1080 - 1080 * k, 540 - (f.y + f.h / 2) * k));
  return { transform: `translate(${x}px, ${y}px) scale(${k})` };
}

/**
 * Real footage of the game. Plays once and holds its last frame while the presenters talk.
 * Click it to pause; R plays it again.
 */
export function Clip({ id, zoom = true }: { id: ClipId; zoom?: boolean }) {
  const clip = CLIPS[id];
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'wait' | 'play' | 'none'>('wait');
  const [near, setNear] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v || !zoom || !clip.focus) return;
    const tick = () => setNear(v.currentTime >= (clip.focusAt ?? 1.5));
    v.addEventListener('timeupdate', tick);
    return () => v.removeEventListener('timeupdate', tick);
  }, [clip, zoom]);
  return (
    <div className={`pz-clip is-${state}`}>
      <div className="pz-clip-frame" style={near ? zoomTo(clip.focus) : undefined}>
        <img src={url(id, 'jpg')} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
        <video
          ref={video}
          src={url(id, 'mp4')}
          muted
          autoPlay
          playsInline
          preload="auto"
          onPlaying={() => setState('play')}
          onError={() => setState('none')}
          onClick={(e) => {
            const v = e.currentTarget;
            if (v.paused) void v.play();
            else v.pause();
          }}
        />
      </div>
      {state === 'none' && <p className="pz-clip-none">التسجيل ده لسه مش موجود: {id}</p>}
    </div>
  );
}

/** One clip filling the slide, with a short title over it. */
export function FullClip({ id, title, sub }: { id: ClipId; title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="pz-film">
      <Clip key={id} id={id} />
      <header className="pz-film-title">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </header>
      <span className="pz-film-tag">
        تسجيل من اللعبة{CLIPS[id].demo ? '، ببيانات لاعب تجريبية' : ''}
        {CLIPS[id].speed ? `، سرعة ×${CLIPS[id].speed}` : ''}
      </span>
    </div>
  );
}

/** Only the clip's focus box, as large as fits in width × height. */
export function Crop({ id, width, height }: { id: ClipId; width: number; height: number }) {
  const f = CLIPS[id].focus ?? { x: 0, y: 0, w: 1920, h: 1080 };
  const k = Math.min(width / f.w, height / f.h);
  return (
    <div className="pz-crop" style={{ width: f.w * k, height: f.h * k }}>
      <div style={{ transform: `scale(${k}) translate(${-f.x}px, ${-f.y}px)`, transformOrigin: '0 0' }}>
        <Clip id={id} zoom={false} />
      </div>
    </div>
  );
}

/** Two clips next to each other, each cropped to the part that matters. */
export function PairClip({
  title,
  sub,
  clips,
}: {
  title: ReactNode;
  sub?: ReactNode;
  clips: Array<{ id: ClipId; label: string }>;
}) {
  return (
    <div className="pz-film is-pair">
      <header className="pz-film-title">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </header>
      <div className="pz-pair">
        {clips.map((c, i) => {
          return (
            <figure key={c.id} style={at(0.15 + i * 0.3)}>
              <figcaption>{c.label}</figcaption>
              <Crop id={c.id} width={850} height={730} />
            </figure>
          );
        })}
      </div>
      <span className="pz-film-tag">تسجيل من اللعبة</span>
    </div>
  );
}

/** Loads the clips of the next slides ahead of time, so none of them starts with a black frame. */
export function Preload({ ids }: { ids: ClipId[] }) {
  const once = [...new Set(ids)];
  return (
    <div hidden>
      {once.map((id) => (
        <video key={id} src={url(id, 'mp4')} muted preload="auto" />
      ))}
    </div>
  );
}
