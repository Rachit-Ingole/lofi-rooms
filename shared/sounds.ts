import type { SceneId } from "./scenes.ts";

export const SOUND_IDS = ["rain", "thunder", "keyboard", "vacuum", "purr", "vinyl", "train", "fire", "crickets"] as const;
export type SoundId = (typeof SOUND_IDS)[number];
/** How loud each sound is for the whole room, from 0 (off) to 1. */
export type Levels = Record<SoundId, number>;

export const isSoundId = (value: unknown): value is SoundId => SOUND_IDS.includes(value as SoundId);

/** What a room hears: the levels people have chosen, and until then light rain, except at the campsite, where it would put the fire out. */
export function levelsIn(scene: SceneId, chosen: Partial<Levels>): Levels {
  const first: Partial<Levels> = { rain: scene === "campsite" ? 0 : 0.4 };
  return Object.fromEntries(SOUND_IDS.map((id) => [id, chosen[id] ?? first[id] ?? 0])) as Levels;
}
