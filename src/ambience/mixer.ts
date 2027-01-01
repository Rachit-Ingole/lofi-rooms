import { useSyncExternalStore } from "react";
import { levelsIn, SOUND_IDS, type Levels, type SoundId } from "../../shared/sounds.ts";
import { savedScene } from "../scenes/scenes.ts";
import { LOOP_SECONDS, renderVinyl, SPARE_SECONDS } from "./sounds.ts";

const FADE_S = 0.5;
/** Dragging a slider sends its level to the room this often at most. */
const SEND_MS = 500;
/** How long to trust your own change while the room hasn't confirmed it. */
const CONFIRM_MS = 3000;
const OWN_VOLUME = "lofi-background";

const RETRY_MS = 5000;
/** Unpacked, a sound takes about 15 MB of memory, so let go of it once it has been off for a while. */
const FORGET_MS = 60_000;

const loudness = (level: number) => level ** 1.6; // Closer to how loudness is heard than a straight line.

async function load(context: AudioContext, id: SoundId): Promise<AudioBuffer> {
  if (id === "vinyl") {
    const samples = renderVinyl(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }
  const response = await fetch(`/sounds/${id}.mp3`);
  if (!response.ok) throw new Error(`The ${id} sound answered ${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

/** Plays the background sounds. The room shares which ones are on and how loud; your own volume is only yours. */
class Mixer {
  private levels = levelsIn(savedScene().id, {});
  /** The sounds in the current scene. The others keep their levels for when it changes back. */
  private heard: ReadonlySet<SoundId> = new Set();
  private room = this.levels;
  /** Changes made here that the room hasn't confirmed yet, so a slider never jumps back under your finger. */
  private mine = new Map<SoundId, { level: number; sending?: number; expiry?: number }>();
  private sentAt = new Map<SoundId, number>();
  private send: ((id: SoundId, level: number) => void) | null = null;
  /** What each sound goes back to when it is switched on again. */
  private last = new Map<SoundId, number>();
  private ownVolume = Number(localStorage.getItem(OWN_VOLUME) ?? 1);
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private playing = new Map<SoundId, { source: AudioBufferSourceNode; gain: GainNode; startedAt: number }>();
  /** Fetched the first time each sound is switched on. */
  private buffers = new Map<SoundId, AudioBuffer | "loading">();
  private forgetting = new Map<SoundId, number>();
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getLevels = (): Levels => this.levels;
  getOwnVolume = (): number => this.ownVolume;

  /** Sends changes to a room. Returns a function that stops. */
  connect(send: (id: SoundId, level: number) => void): () => void {
    this.send = send;
    return () => {
      if (this.send === send) this.send = null;
    };
  }

  /** Takes over the room's levels. */
  sync(room: Levels): void {
    this.room = room;
    for (const [id, change] of this.mine) if (change.sending === undefined && room[id] === change.level) this.settle(id);
    this.refresh();
  }

  hearOnly(sounds: readonly SoundId[]): void {
    this.heard = new Set(sounds);
    if (this.context) for (const id of SOUND_IDS) this.apply(this.context, id);
  }

  toggle(id: SoundId): void {
    this.set(id, this.levels[id] > 0 ? 0 : (this.last.get(id) ?? 0.5));
  }

  set(id: SoundId, wanted: number): void {
    const level = Math.round(wanted * 100) / 100;
    const change = this.mine.get(id) ?? { level };
    change.level = level;
    this.mine.set(id, change);
    clearTimeout(change.expiry);
    change.sending ??= window.setTimeout(() => {
      change.sending = undefined;
      this.sentAt.set(id, performance.now());
      this.send?.(id, change.level);
      change.expiry = window.setTimeout(() => {
        this.settle(id);
        this.refresh();
      }, CONFIRM_MS);
    }, Math.max(0, (this.sentAt.get(id) ?? -Infinity) + SEND_MS - performance.now()));
    this.refresh();
    this.start();
  }

  setOwnVolume(volume: number): void {
    this.ownVolume = volume;
    localStorage.setItem(OWN_VOLUME, String(volume));
    if (this.context) this.output!.gain.setTargetAtTime(loudness(volume), this.context.currentTime, 0.05);
    for (const listener of this.listeners) listener();
  }

  /** Must first be called from a click, because browsers block sound until then. */
  start(): void {
    if (!this.context) {
      this.context = new AudioContext({ latencyHint: "playback" });
      this.output = new GainNode(this.context, { gain: loudness(this.ownVolume) });
      this.output.connect(this.context.destination);
    }
    if (this.context.state !== "running") void this.context.resume();
    for (const id of SOUND_IDS) this.apply(this.context, id);
  }

  /** Where a sound is in its loop, in seconds. Keeps moving while the browser still blocks sound. */
  position(id: SoundId): number {
    const now = this.playing.get(id);
    const t = now && this.context?.state === "running" ? this.context.currentTime - now.startedAt : performance.now() / 1000;
    return t % LOOP_SECONDS[id];
  }

  private settle(id: SoundId): void {
    clearTimeout(this.mine.get(id)?.expiry);
    this.mine.delete(id);
  }

  private refresh(): void {
    const before = this.levels;
    const next = { ...this.room };
    for (const [id, change] of this.mine) next[id] = change.level;
    if (SOUND_IDS.every((id) => next[id] === before[id])) return;
    for (const id of SOUND_IDS) if (before[id] >= 0.05) this.last.set(id, before[id]);
    this.levels = next;
    for (const listener of this.listeners) listener();
    if (this.context) for (const id of SOUND_IDS) this.apply(this.context, id);
  }

  private apply(context: AudioContext, id: SoundId): void {
    const level = this.heard.has(id) ? this.levels[id] : 0;
    const now = this.playing.get(id);
    if (level === 0) {
      if (!now) return;
      now.gain.gain.setTargetAtTime(0, context.currentTime, FADE_S / 4);
      now.source.stop(context.currentTime + FADE_S);
      this.playing.delete(id);
      this.forgetting.set(id, window.setTimeout(() => this.buffers.delete(id), FORGET_MS));
      return;
    }
    if (now) {
      now.gain.gain.setTargetAtTime(loudness(level), context.currentTime, 0.05);
      return;
    }
    clearTimeout(this.forgetting.get(id));
    const buffer = this.buffers.get(id);
    if (!buffer) this.fetch(context, id);
    if (!buffer || buffer === "loading") return;
    const from = id === "vinyl" ? 0 : SPARE_SECONDS;
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: from / 2, loopEnd: from / 2 + LOOP_SECONDS[id] });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setTargetAtTime(loudness(level), context.currentTime, FADE_S / 2);
    source.connect(gain).connect(this.output!);
    source.start(0, from);
    this.playing.set(id, { source, gain, startedAt: context.currentTime });
  }

  private fetch(context: AudioContext, id: SoundId): void {
    this.buffers.set(id, "loading");
    load(context, id).then(
      (buffer) => {
        this.buffers.set(id, buffer);
        this.apply(context, id); // It may have been switched off again by now.
      },
      (error) => {
        console.warn(error);
        setTimeout(() => {
          this.buffers.delete(id);
          this.apply(context, id);
        }, RETRY_MS);
      },
    );
  }
}

export const mixer = new Mixer();
export const useLevels = (): Levels => useSyncExternalStore(mixer.subscribe, mixer.getLevels);
export const useRaining = (): boolean => useSyncExternalStore(mixer.subscribe, () => mixer.getLevels().rain > 0);
export const useOwnVolume = (): number => useSyncExternalStore(mixer.subscribe, mixer.getOwnVolume);
