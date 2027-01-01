import { playAt, type Play } from "../shared/playback.ts";
import { PLAYLIST } from "../shared/playlist.ts";

export interface PlayerView {
  track: number | null;
  /** When the song began, on the room's clock. */
  startedAt: number | null;
  /** The song has downloaded, so pressing play works straight away. */
  ready: boolean;
  playing: boolean;
  failed: boolean;
}

const TICK_MS = 250;
/** Further out than this, jump. Closer than this, speed up or slow down slightly instead. */
const JUMP_S = 0.4;
const CLOSE_ENOUGH_S = 0.02;
const MAX_NUDGE = 0.03;
/** How long to leave the audio alone after a jump, while it gets going again. */
const SETTLE_MS = 500;
/** Without music on, new songs only download while someone has used the page this recently. */
const NEARBY_MS = 60_000;

const USED = ["pointermove", "pointerdown", "keydown", "focus"] as const;

/**
 * Plays whatever the room is playing, at the room's position.
 *
 * Songs are downloaded whole before they play. Cloudflare's static files don't support byte
 * ranges, so a browser can't start a streamed song from the middle, but it can with a local copy.
 */
export class RoomPlayer {
  // One element for every song: browsers only let an element play unprompted once a click has started it.
  private audio = new Audio();
  private files = new Map<number, { url?: string; retryAt?: number }>();
  private loaded: number | null = null;
  private play: Play | null = null;
  private current: Play | null = null;
  private wanted = false;
  private settleUntil = 0;
  private usedAt = performance.now();
  private view: PlayerView = { track: null, startedAt: null, ready: false, playing: false, failed: false };
  private timer: number;
  private closed = false;

  constructor(
    private readonly roomNow: () => number | null,
    private readonly onChange: (view: PlayerView) => void,
  ) {
    this.audio.preservesPitch = true;
    this.audio.addEventListener("ended", this.tick);
    this.timer = window.setInterval(this.tick, TICK_MS);
    for (const event of USED) window.addEventListener(event, this.used, { passive: true });
  }

  private used = (): void => {
    this.usedAt = performance.now();
  };

  setPlay(play: Play): void {
    this.play = play;
    this.tick();
  }

  /** Must be called from a click, because browsers block sound until then. */
  start(): void {
    this.wanted = true;
    this.tick();
  }

  stop(): void {
    this.wanted = false;
    this.audio.pause();
    this.tick();
  }

  setVolume(volume: number): void {
    this.audio.volume = volume;
  }

  close(): void {
    this.closed = true;
    clearInterval(this.timer);
    for (const event of USED) window.removeEventListener(event, this.used);
    this.audio.pause();
    this.audio.removeAttribute("src");
    for (const { url } of this.files.values()) if (url) URL.revokeObjectURL(url);
    this.files.clear();
  }

  private tick = (): void => {
    const now = this.roomNow();
    if (!this.play || now === null || this.closed) return;
    this.current = playAt(this.play, now, PLAYLIST);
    const { track, startedAt } = this.current;

    if (this.wanted || performance.now() - this.usedAt < NEARBY_MS) this.load(track);
    const url = this.files.get(track)?.url;
    if (url) {
      const next = (track + 1) % PLAYLIST.length;
      // The next song waits until someone is listening, so just opening a room stays light.
      if (this.wanted && !this.play.repeat) this.load(next);
      this.forgetAllBut(track, next);
      if (this.loaded !== track) {
        this.audio.src = url;
        this.loaded = track;
        this.settleUntil = 0;
      }
      if (this.wanted) this.follow((now - startedAt) / 1000);
    } else if (!this.audio.paused) {
      this.audio.pause(); // The room has moved on to a song that is still downloading.
    }
    this.show({
      track,
      startedAt,
      ready: url !== undefined,
      playing: this.wanted,
      failed: this.files.get(track)?.retryAt !== undefined,
    });
  };

  private follow(target: number): void {
    const { audio } = this;
    if (performance.now() < this.settleUntil) return;
    const drift = audio.currentTime - target;
    if (audio.paused || Math.abs(drift) > JUMP_S) {
      audio.currentTime = Math.max(0, target);
      audio.playbackRate = 1;
      this.settleUntil = performance.now() + SETTLE_MS;
      if (audio.paused) {
        audio.play().catch((error: DOMException) => {
          // The browser wants another click, so go back to showing the play button.
          if (error.name === "NotAllowedError") this.stop();
        });
      }
    } else {
      audio.playbackRate = Math.abs(drift) < CLOSE_ENOUGH_S ? 1 : 1 - Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, drift));
    }
  }

  private load(track: number): void {
    const file = this.files.get(track);
    if (file && (file.retryAt === undefined || performance.now() < file.retryAt)) return;
    // Keep retryAt while trying again, so the page doesn't flicker between failed and loading.
    this.files.set(track, file ? { retryAt: Infinity } : {});
    fetch(PLAYLIST[track]!.file)
      .then((response) => {
        // A missing file comes back as the page itself, so check the type too.
        if (!response.ok || !response.headers.get("Content-Type")?.startsWith("audio/")) throw new Error("No such song");
        return response.blob();
      })
      .then((blob) => {
        if (!this.closed && this.files.has(track)) this.files.set(track, { url: URL.createObjectURL(blob) });
      })
      .catch(() => {
        if (this.files.has(track)) this.files.set(track, { retryAt: performance.now() + 5000 });
      })
      .finally(this.tick);
  }

  private forgetAllBut(...keep: number[]): void {
    for (const [track, { url }] of this.files) {
      if (keep.includes(track) || track === this.loaded) continue;
      if (url) URL.revokeObjectURL(url);
      this.files.delete(track);
    }
  }

  private show(view: PlayerView): void {
    const old = this.view;
    if (
      old.track === view.track &&
      old.startedAt === view.startedAt &&
      old.ready === view.ready &&
      old.playing === view.playing &&
      old.failed === view.failed
    ) {
      return;
    }
    this.view = view;
    this.onChange(view);
  }
}
