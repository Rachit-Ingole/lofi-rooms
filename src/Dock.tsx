import { useState, type ReactNode } from "react";
import { PLAYLIST } from "../shared/playlist.ts";
import type { SoundId } from "../shared/sounds.ts";
import { mixer, useLevels, useOwnVolume, useRaining } from "./ambience/mixer.ts";
import { SOUND_NAMES } from "./ambience/sounds.ts";
import { DockButton, Icon } from "./Icon.tsx";
import type { PlayerView } from "./player.ts";
import { SCENES, spotsIn, type Scene } from "./scenes/scenes.ts";

interface DockProps {
  view: PlayerView | null;
  online: boolean;
  tasksLeft: number;
  tasksOpen: boolean;
  onTasks: () => void;
  scene: Scene;
  onScene: (scene: Scene) => void;
  onPlay: () => void;
  onPause: () => void;
  onSkip: () => void;
  onPick: (track: number) => void;
  repeat: boolean;
  onRepeat: () => void;
  onVolume: (volume: number) => void;
  voice: ReactNode;
  /** What your timer shows, if it is on. */
  clock: ReactNode;
}

export function Dock(props: DockProps) {
  const { view, online, tasksLeft, tasksOpen, onTasks, scene, onScene, onPlay, onPause, onSkip, onPick, repeat, onRepeat, onVolume, voice, clock } = props;
  const levels = useLevels();
  const spots = spotsIn(scene, useRaining());
  const ownVolume = useOwnVolume();
  const track = view?.track == null ? null : PLAYLIST[view.track]!;
  const loading = !view?.ready;
  const status = view?.failed ? "Download failed. Trying again." : view?.playing ? track?.artist : loading ? "Loading…" : "Press play to join in";

  return (
    <>
      <nav className="dock" aria-label="Room controls">
        <button className="song" popoverTarget="songs" title="Choose a song">
          <span className="note"><Icon><path d="M9 17.5V5.5l10-2v12M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" /></Icon></span>
          <strong>{track?.title ?? "Finding the song"}</strong>
          <small>{status}</small>
        </button>
        <div className="now">
          <DockButton label={repeat ? "Repeating this song" : "Repeat for all"} onClick={onRepeat} disabled={!online} on={repeat} pressed={repeat}>
            <path d="M5 11V9.5a3 3 0 0 1 3-3h10.5M15.5 3.5l3 3-3 3M19 13v1.5a3 3 0 0 1-3 3H5.5M8.5 20.5l-3-3 3-3" />
          </DockButton>
          <button className="play" onClick={view?.playing ? onPause : onPlay} disabled={loading && !view?.playing} aria-label={view?.playing ? "Pause" : "Play"}>
            <Icon fill>{view?.playing ? <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /> : <path d="M8 4.8v14.4L19.5 12z" />}</Icon>
          </button>
          <DockButton label="Skip for all" onClick={onSkip} disabled={!online}>
            <path d="M6 5.5v13l9-6.5zM18 5.5v13" />
          </DockButton>
        </div>
        <div className="apps">
          {voice}
          <DockButton label="Sounds" popover="sounds" on={spots.some(({ sound }) => levels[sound] > 0)}>
            <path d="M6 4v7M6 15v5M12 4v2M12 10v10M18 4v9M18 17v3M3.5 13h5M9.5 8h5M15.5 15h5" />
          </DockButton>
          {SCENES.length > 1 && (
            <DockButton label="Scenes" popover="scenes">
              <path d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.01" />
            </DockButton>
          )}
          <DockButton label="React" popover="react">
            <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM8.3 13.8c.8 1.5 2.1 2.3 3.7 2.3s2.9-.8 3.7-2.3M9 9.5h.01M15 9.5h.01" />
          </DockButton>
          <DockButton label="Timer" popover="timer" text={clock}>
            <path d="M12 21a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM12 9.5v4l2.5 1.5M9.5 3h5M12 3v3" />
          </DockButton>
          <DockButton label="Tasks" onClick={onTasks} on={tasksOpen} pressed={tasksOpen} badge={tasksLeft} badgeText={`${tasksLeft} left`}>
            <path d="M4 6.5l1.5 1.5L8 5M4 16.5l1.5 1.5L8 15M12 7h8M12 17h8" />
          </DockButton>
          <Invite />
        </div>
      </nav>

      <div id="songs" popover="auto" className="panel songs">
        <h2>Songs</h2>
        <ol>
          {PLAYLIST.map((song, i) => (
            <li key={song.file}>
              <button aria-current={i === view?.track || undefined} disabled={!online} onClick={() => onPick(i)}>
                <span>{song.title}</span>
                <small>{length(song.durationMs)}</small>
              </button>
            </li>
          ))}
        </ol>
        <p className="quiet">Starts the song for everyone in the room. All songs by HoliznaCC0.</p>
      </div>

      <div id="sounds" popover="auto" className="panel sounds">
        <h2>Sounds</h2>
        <h3>For everyone in the room</h3>
        <ul>
          {spots.map(({ sound }) => <SoundRow key={sound} id={sound} level={levels[sound]} disabled={!online} />)}
        </ul>
        <h3>Volume just for you</h3>
        <MusicLevel onVolume={onVolume} />
        <label className="music">
          <span>Background sounds</span>
          <input type="range" min="0" max="1" step="0.01" value={ownVolume} onChange={(e) => mixer.setOwnVolume(e.target.valueAsNumber)} />
        </label>
        <p className="quiet">Each scene has its own sounds. Keyboard recorded by <a href="https://mechvibes.com" target="_blank" rel="noreferrer">Mechvibes</a>.</p>
      </div>

      <div id="scenes" popover="auto" className="panel scenes">
        <h2 id="scenes-title">Scenes</h2>
        <div role="radiogroup" aria-labelledby="scenes-title">
          {SCENES.map((s) => (
            <label key={s.id}>
              <input type="radio" name="scene" checked={s.id === scene.id} disabled={!online} onChange={() => onScene(s)} />
              <img src={`/scenes/${s.id}/still.webp`} alt="" loading="lazy" width="320" height="180" />
              <span>{s.title}</span>
            </label>
          ))}
        </div>
        <p className="quiet">Changes the scene for everyone in the room.</p>
      </div>
    </>
  );
}

function length(ms: number): string {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function Invite() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      setState("copied");
    } catch {
      setState("failed"); // Some browsers refuse; the address bar still has the link.
    }
    setTimeout(() => setState("idle"), 2500);
  }
  const label = state === "copied" ? "Link copied" : state === "failed" ? "Copy the address" : "Invite";
  return (
    <DockButton label={label} onClick={copy}>
      <path d="M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M18.5 8v6M15.5 11h6" />
    </DockButton>
  );
}

function MusicLevel({ onVolume }: { onVolume: (volume: number) => void }) {
  const [volume, setVolume] = useState(1);
  return (
    <label className="music">
      <span>Music</span>
      <input
        type="range" min="0" max="1" step="0.01" value={volume}
        onChange={(e) => {
          setVolume(e.target.valueAsNumber);
          onVolume(e.target.valueAsNumber);
        }}
      />
    </label>
  );
}

function SoundRow({ id, level, disabled }: { id: SoundId; level: number; disabled: boolean }) {
  const on = level > 0;
  return (
    <li>
      <label>
        <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={() => mixer.toggle(id)} />
        <span>{SOUND_NAMES[id]}</span>
      </label>
      <input
        type="range" min="0" max="1" step="0.01" value={level} disabled={disabled} aria-label={`${SOUND_NAMES[id]} level`}
        onChange={(e) => mixer.set(id, e.target.valueAsNumber)}
      />
    </li>
  );
}
