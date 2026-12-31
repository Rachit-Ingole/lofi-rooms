export interface Track {
  title: string;
  artist: string;
  file: string;
  /** Exact length in milliseconds. Every browser and the room rely on it to agree on the time. */
  durationMs: number;
  /** Beats per minute, so the characters can nod in time. */
  bpm: number;
}

const holizna = (title: string, name: string, durationMs: number, bpm: number): Track => ({ title, artist: "HoliznaCC0", file: `/audio/${name}.mp3`, durationMs, bpm });

// Levelled and trimmed by scripts/prepare-music.py, which also prints the lengths. Where each song came from is in CREDITS.md.
export const PLAYLIST: readonly Track[] = [
  holizna("The Best of Times", "the-best-of-times", 167_953, 80),
  holizna("Lucid", "lucid", 144_637, 74.5),
  holizna("Waiting Around", "waiting-around", 151_386, 95),
  holizna("Orchid", "orchid", 191_897, 100),
  holizna("Spring at Last", "spring-at-last", 137_080, 70),
  holizna("Ocean Breeze", "ocean-breeze", 197_617, 85),
  holizna("Into the Mist", "into-the-mist", 129_553, 75),
  holizna("Complicated Feelings", "complicated-feelings", 159_121, 67.5),
  holizna("When I Was Human", "when-i-was-human", 152_948, 84.76),
  holizna("Projector Screen", "projector-screen", 136_675, 70),
  holizna("Reminders", "reminders", 144_529, 83),
  holizna("Sense of Purpose", "sense-of-purpose", 121_099, 80),
  holizna("Break From Reality", "break-from-reality", 206_921, 80),
  holizna("On the Other Side of Bad", "on-the-other-side-of-bad", 181_520, 78),
  holizna("Forgotten Keep Sakes", "forgotten-keep-sakes", 191_789, 110),
  holizna("Ease Into Night", "ease-into-night", 151_849, 79),
];
