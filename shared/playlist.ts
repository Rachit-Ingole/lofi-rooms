export interface Track {
  title: string;
  artist: string;
  file: string;
  /** Exact length in milliseconds. Every browser and the room rely on it to agree on the time. */
  durationMs: number;
  /** Beats per minute, so the characters can nod in time. */
  bpm: number;
}

// Placeholders made by scripts/make-placeholder-audio.mjs. Swap in real CC0 tracks here.
export const PLAYLIST: readonly Track[] = [
  { title: "Slow Rain", artist: "Placeholder track", file: "/audio/slow-rain.wav", durationMs: 64_000, bpm: 75 },
  { title: "Late Desk", artist: "Placeholder track", file: "/audio/late-desk.wav", durationMs: 60_000, bpm: 80 },
];
