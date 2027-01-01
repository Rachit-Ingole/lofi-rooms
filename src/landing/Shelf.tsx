import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import notes from "./art.json";

type Box = { x: number; y: number; w: number; h: number; across: number; down: number };
type Art = Record<string, { spots: Record<string, number[]>; strips: Record<string, Box> }>;
const ART = notes as Art;

/** Turns true while the element is on, or nearly on, the screen, so nothing moves out of sight. */
function useNear() {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setNear(entry!.isIntersecting), { rootMargin: "30% 0px" });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, near] as const;
}

/** One level of the shelf: a painting across the page, with words on its empty side. */
export function Shelf({ art, about, words, focus, first, children }: {
  art: string;
  about: string;
  words: ReactNode;
  /** The part of the picture to keep on narrow screens, from 0 (left) to 100 (right). The words go on the other side. */
  focus: number;
  first?: boolean;
  children?: ReactNode;
}) {
  const [ref, near] = useNear();
  return (
    <section ref={ref} className="shelf" data-shelf={art} data-side={focus > 50 ? "left" : "right"} data-near={near || undefined} style={{ "--focus": focus / 100 } as CSSProperties}>
      <div className="picture">
        <div className="canvas">
          <img src={`/shelf/${art}.webp`} srcSet={`/shelf/${art}-small.webp 1280w, /shelf/${art}.webp 1920w`} sizes="(max-width: 860px) 100vw, max(100vw, 142vh)" width="1920" height="1080" alt={about} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} decoding={first ? "sync" : "async"} draggable={false} />
          {children}
        </div>
      </div>
      <div className="words">{words}</div>
    </section>
  );
}

/**
 * A part of a painting that moves, drawn frame by frame. Give `seconds` to loop it, or `at` to hold one frame and glide to it.
 * Only `transform` changes, so it costs the browser very little.
 */
export function Strip({ art, name, seconds, at, hidden, className = "" }: { art: string; name: string; seconds?: number; at?: number; hidden?: boolean; className?: string }) {
  const box = ART[art]!.strips[name]!;
  const count = box.across * box.down;
  const [shown, setShown] = useState(at ?? 0);
  useEffect(() => {
    if (at === undefined || at === shown) return;
    const timer = setTimeout(() => setShown(shown + Math.sign(at - shown)), 95);
    return () => clearTimeout(timer);
  }, [at, shown]);
  const style = {
    left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%`,
    "--across": box.across, "--down": box.down, "--time": `${seconds ?? 0}s`,
    ...(at !== undefined && { "--column": shown % box.across, "--row": Math.floor(shown / box.across) }),
  } as CSSProperties;
  return (
    <span className={`strip ${className}`} style={style} data-loop={(seconds !== undefined && count > 1) || undefined} data-off={hidden || undefined} aria-hidden="true">
      <span><img src={`/shelf/${art}-${name}.webp`} alt="" loading="lazy" draggable={false} /></span>
    </span>
  );
}

/** Puts something at a marked spot of a painting. */
export function Spot({ art, at, className, children }: { art: string; at: string; className?: string; children?: ReactNode }) {
  const [x, y] = ART[art]!.spots[at]!;
  return <span className={className} style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true">{children}</span>;
}

/** Steam from a hot drink. */
export function Steam({ art, at = "steam", big }: { art: string; at?: string; big?: boolean }) {
  return (
    <Spot art={art} at={at} className={big ? "steam big" : "steam"}>
      <svg viewBox="0 0 40 100"><path d="M20 98C8 80 32 66 20 48S30 18 18 2" /><path d="M27 98c10-16-8-28 3-46s-6-30 3-44" /></svg>
    </Spot>
  );
}
