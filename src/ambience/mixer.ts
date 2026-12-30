import { useSyncExternalStore } from "react";
import { LOOP_SECONDS, renderSound, SOUND_IDS, type SoundId } from "./sounds.ts";

export type Levels = Record<SoundId, number>;

const SAVED = "lofi-sounds";
const FADE_S = 0.5;

function load(): Levels {
  const levels = Object.fromEntries(SOUND_IDS.map((id) => [id, id === "rain" ? 0.4 : 0])) as Levels;
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? "{}") as Partial<Record<SoundId, unknown>>;
    for (const id of SOUND_IDS) {
      const level = saved[id];
      if (typeof level === "number" && level >= 0 && level <= 1) levels[id] = level;
    }
  } catch {
    // A damaged setting isn't worth stopping for; the defaults are fine.
  }
  return levels;
}

/** Plays the background sounds. They belong to this browser only and mix with the room's song. */
class Mixer {
  private levels = load();
  /** What each sound goes back to when it is switched on again. */
  private last = new Map<SoundId, number>();
  private context: AudioContext | null = null;
  private playing = new Map<SoundId, { source: AudioBufferSourceNode; gain: GainNode; startedAt: number }>();
  private buffers = new Map<SoundId, AudioBuffer>();
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getLevels = (): Levels => this.levels;

  toggle(id: SoundId): void {
    this.set(id, this.levels[id] > 0 ? 0 : (this.last.get(id) ?? 0.5));
  }

  set(id: SoundId, level: number): void {
    if (this.levels[id] > 0) this.last.set(id, this.levels[id]);
    this.levels = { ...this.levels, [id]: level };
    localStorage.setItem(SAVED, JSON.stringify(this.levels));
    for (const listener of this.listeners) listener();
    this.start();
  }

  /** Must first be called from a click, because browsers block sound until then. */
  start(): void {
    this.context ??= new AudioContext({ latencyHint: "playback" });
    if (this.context.state !== "running") void this.context.resume();
    for (const id of SOUND_IDS) this.apply(this.context, id);
  }

  /** Where a sound is in its loop, in seconds. Keeps moving while the browser still blocks sound. */
  position(id: SoundId): number {
    const now = this.playing.get(id);
    const t = now && this.context?.state === "running" ? this.context.currentTime - now.startedAt : performance.now() / 1000;
    return t % LOOP_SECONDS[id];
  }

  private apply(context: AudioContext, id: SoundId): void {
    const level = this.levels[id];
    const now = this.playing.get(id);
    if (level === 0) {
      if (!now) return;
      now.gain.gain.setTargetAtTime(0, context.currentTime, FADE_S / 4);
      now.source.stop(context.currentTime + FADE_S);
      this.playing.delete(id);
      return;
    }
    const loud = level ** 1.6; // Closer to how loudness is heard than a straight line.
    if (now) {
      now.gain.gain.setTargetAtTime(loud, context.currentTime, 0.05);
      return;
    }
    let buffer = this.buffers.get(id);
    if (!buffer) {
      const samples = renderSound(id, context.sampleRate);
      buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
      this.buffers.set(id, buffer);
    }
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setTargetAtTime(loud, context.currentTime, FADE_S / 2);
    source.connect(gain).connect(context.destination);
    source.start();
    this.playing.set(id, { source, gain, startedAt: context.currentTime });
  }
}

export const mixer = new Mixer();
export const useLevels = (): Levels => useSyncExternalStore(mixer.subscribe, mixer.getLevels);
