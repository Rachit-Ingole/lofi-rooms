export interface Track {
  title: string;
  artist: string;
  file: string;
  /** Exact length in milliseconds. Every browser and the room rely on it to agree on the time. */
  durationMs: number;
}

// Placeholders made by scripts/make-placeholder-audio.mjs. Swap in real CC0 tracks here.
export const PLAYLIST: readonly Track[] = [
  { title: "Placeholder: Slow Rain", artist: "Lofi Rooms", file: "/audio/slow-rain.wav", durationMs: 64_000 },
  { title: "Placeholder: Late Desk", artist: "Lofi Rooms", file: "/audio/late-desk.wav", durationMs: 60_000 },
];
