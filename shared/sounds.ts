export const SOUND_IDS = ["rain", "thunder", "keyboard", "vacuum", "purr", "vinyl", "train", "fire", "crickets"] as const;
export type SoundId = (typeof SOUND_IDS)[number];
/** How loud each sound is for the whole room, from 0 (off) to 1. */
export type Levels = Record<SoundId, number>;

export const FIRST_LEVELS: Partial<Levels> = { rain: 0.4 };

export const isSoundId = (value: unknown): value is SoundId => SOUND_IDS.includes(value as SoundId);

export function fillLevels(some: Partial<Levels>): Levels {
  return Object.fromEntries(SOUND_IDS.map((id) => [id, some[id] ?? 0])) as Levels;
}
