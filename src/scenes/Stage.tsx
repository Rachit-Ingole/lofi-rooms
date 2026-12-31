import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import type { SoundId } from "../../shared/sounds.ts";
import { mixer, useLevels } from "../ambience/mixer.ts";
import { KEY_TIMES, SOUND_NAMES, THUNDER_TIMES } from "../ambience/sounds.ts";
import { openPainting, type Painting } from "./painting.ts";
import type { Scene } from "./scenes.ts";
import "./scenes.css";

/** The song's pulse, so everyone in the room nods together. */
export interface Beat {
  seconds: number;
  /** When a beat landed, on this page's own clock, in seconds. */
  from: number;
}

const FRAME_MS = 1000 / 30; // Plenty for a calm picture, and easy on laptop batteries.
const MAX_WIDTH = 1920;
const still = matchMedia("(prefers-reduced-motion: reduce)");

export const Stage = memo(function Stage({ scene, beat }: { scene: Scene; beat: Beat | null }) {
  const levels = useLevels();
  const [shown, setShown] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const pulse = useRef(beat);
  pulse.current = beat;

  useEffect(() => {
    // A canvas can't be used again once its drawing context is closed, so each run gets its own.
    const canvas = document.createElement("canvas");
    holder.current!.appendChild(canvas);
    const stop = new AbortController();
    let painting: Painting | null = null;
    let frame = 0;
    let last = -Infinity;
    let nod = 0;
    const eased = { rain: 0, look: [0, 0] as [number, number] };
    const pointer = { x: 0, y: 0 };

    const resize = () => {
      const width = Math.min(MAX_WIDTH, Math.round(canvas.clientWidth * devicePixelRatio));
      canvas.width = width;
      canvas.height = Math.round((width * 9) / 16);
    };
    const draw = (now: number) => {
      if (!still.matches) frame = requestAnimationFrame(draw);
      if (!painting || now - last < FRAME_MS - 2) return;
      last = now;
      const on = mixer.getLevels();
      const time = still.matches ? 40 : now / 1000;
      eased.rain = still.matches ? on.rain : eased.rain + (on.rain - eased.rain) * 0.04;

      // Hands and lightning follow the sounds themselves, not a separate timer.
      const t = mixer.position("keyboard");
      const press = KEY_TIMES.findLast((k) => k <= t);
      const keys = press === undefined ? 0 : Math.exp(-(t - press) * 14);
      const storm = mixer.position("thunder");
      const since = Math.min(9, ...THUNDER_TIMES.map((at) => storm - at + 0.9).filter((s) => s >= 0));
      const flash = on.thunder > 0 && since < 3 ? Math.exp(-since * 2.6) * (0.55 + 0.45 * Math.cos(since * 31)) : 0;

      const music = pulse.current;
      const phase = music ? (now / 1000 - music.from) / (music.seconds * 2) : 0;
      nod += ((music ? 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI) : 0) - nod) * 0.3;
      eased.look[0] += (pointer.x * 0.009 + Math.sin(time * 0.11) * 0.0035 - eased.look[0]) * 0.05;
      eased.look[1] += (pointer.y * 0.005 + Math.sin(time * 0.083) * 0.0015 - eased.look[1]) * 0.05;

      painting.draw({
        time, flash: still.matches ? 0 : flash, keys, nod, look: still.matches ? [0, 0] : eased.look, rain: eased.rain,
        typing: Number(on.keyboard > 0), vinyl: Number(on.vinyl > 0), purr: Number(on.purr > 0), trains: Number(on.train > 0),
      });
    };
    const again = () => {
      cancelAnimationFrame(frame);
      last = -Infinity;
      frame = requestAnimationFrame(draw);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = event.clientX / innerWidth - 0.5;
      pointer.y = event.clientY / innerHeight - 0.5;
    };

    const watcher = new ResizeObserver(() => { resize(); again(); });
    watcher.observe(canvas);
    addEventListener("pointermove", move);
    still.addEventListener("change", again);
    const unsubscribe = mixer.subscribe(() => still.matches && again());
    canvas.addEventListener("webglcontextlost", () => setShown(false));
    openPainting(canvas, scene.id, stop.signal).then(
      (opened) => {
        if (stop.signal.aborted) return opened.close();
        painting = opened;
        again();
        setShown(true);
      },
      (error) => stop.signal.aborted || console.error(error), // The still picture stays up instead.
    );
    return () => {
      stop.abort();
      cancelAnimationFrame(frame);
      watcher.disconnect();
      removeEventListener("pointermove", move);
      still.removeEventListener("change", again);
      unsubscribe();
      painting?.close();
      canvas.remove();
      setShown(false);
    };
  }, [scene]);

  return (
    <div className="stage">
      <div className="frame" data-shown={shown || undefined} style={{ backgroundImage: `url(/scenes/${scene.id}/still.webp)` }}>
        <div className="painting" ref={holder} />
        <div className={levels.vacuum > 0 ? "robot on" : "robot"}>
          <img src={`/scenes/${scene.id}/robot.webp`} alt="" />
        </div>
      </div>
    </div>
  );
});

/** Rings on the things in the picture that make a sound. Pointing at one that is on shows its volume. */
export function Hotspots({ scene, disabled }: { scene: Scene; disabled: boolean }) {
  const levels = useLevels();
  // A finger can't hover, so the first tap shows the volume and the next one switches the sound off.
  const [tapped, setTapped] = useState<SoundId | null>(null);
  useEffect(() => {
    const away = (event: PointerEvent) => !(event.target as Element).closest(".spot") && setTapped(null);
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, []);
  function press(sound: SoundId, event: MouseEvent) {
    const touch = (event as PointerEvent).pointerType === "touch";
    if (touch) setTapped(sound);
    if (!touch || levels[sound] === 0 || tapped === sound) mixer.toggle(sound);
  }
  return (
    <div className="frame spots">
      {scene.spots.map(({ sound, x, y }) => {
        const level = levels[sound];
        const name = SOUND_NAMES[sound];
        return (
          <div key={sound} className="spot" data-on={level > 0 || undefined} data-low={y > 0.7 || undefined} data-tapped={tapped === sound || undefined} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
            <button aria-pressed={level > 0} aria-label={`${name} sound`} disabled={disabled} onClick={(e) => press(sound, e.nativeEvent)} />
            <label>
              {name}
              {level > 0 && (
                <input
                  type="range" min="0.05" max="1" step="0.01" value={level} disabled={disabled} aria-label={`${name} volume for everyone`}
                  style={{ "--level": `${level * 100}%` } as CSSProperties} onChange={(e) => mixer.set(sound, e.target.valueAsNumber)}
                />
              )}
            </label>
          </div>
        );
      })}
    </div>
  );
}
