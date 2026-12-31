import type { SoundId } from "../../shared/sounds.ts";
import recordings from "./recordings.json";

// Every background sound is a recording cut into a loop by scripts/prepare-sounds.py, except the vinyl crackle, which is made here.

export const SOUND_NAMES: Record<SoundId, string> = {
  rain: "Rain",
  thunder: "Thunder",
  keyboard: "Keyboard",
  vacuum: "Vacuum",
  purr: "Cat purr",
  vinyl: "Vinyl crackle",
  train: "Train",
  fire: "Campfire",
  crickets: "Crickets",
};

export const LOOP_SECONDS: Record<SoundId, number> = { ...recordings.seconds, vinyl: 20 };

/** Each file repeats this much of its loop before and after it, so the silence MP3 adds never lands on the join. */
export const SPARE_SECONDS = 0.5;

/** When each key is hit, in seconds. The hands in the picture use this too. */
export const KEY_TIMES: readonly number[] = recordings.keyTimes;

/** When each roll of thunder is first heard, in seconds. The sky lights up just before. */
export const THUNDER_TIMES: readonly number[] = recordings.thunderTimes;

type Random = () => number;
export function randomFrom(seed: number): Random {
  let s = seed;
  return () => (s = (s * 48_271) % 2_147_483_647) / 2_147_483_647;
}

/** Rounds off everything above `hz`. */
function lowPass(sr: number, hz: number): (x: number) => number {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / sr);
  let y = 0;
  return (x) => (y += k * (x - y));
}

/** Steady noise, cross-faded so the end runs into the start. */
function steady(sr: number, seconds: number, sample: (i: number) => number): Float32Array {
  const n = Math.round(sr * seconds);
  const fade = Math.round(sr * 1.5);
  const out = new Float32Array(n);
  for (let i = 0; i < n + fade; i++) {
    const x = sample(i);
    if (i < fade) out[i] = x * Math.sin(((i / fade) * Math.PI) / 2);
    else if (i < n) out[i] = x;
    else out[i - n]! += x * Math.cos((((i - n) / fade) * Math.PI) / 2);
  }
  return out;
}

/** Adds one short sound at a moment, wrapping past the end of the loop. */
function hit(out: Float32Array, sr: number, at: number, seconds: number, wave: (t: number) => number): void {
  const start = Math.round(at * sr);
  const count = Math.round(seconds * sr);
  for (let i = 0; i < count; i++) out[(start + i) % out.length]! += wave(i / sr);
}

const VINYL_LOUDNESS = 0.03;

/** Dust and scratches on a record: faint hiss with little pops. */
export function renderVinyl(sr: number): Float32Array {
  const random = randomFrom(512);
  const hiss = lowPass(sr, 3200);
  const out = steady(sr, LOOP_SECONDS.vinyl, () => 0.035 * hiss(random() * 2 - 1));
  for (let c = 0; c < LOOP_SECONDS.vinyl * 13; c++) {
    const loud = 0.05 + 0.5 * random() ** 5, dull = lowPass(sr, 1800 + random() * 3500);
    hit(out, sr, random() * LOOP_SECONDS.vinyl, 0.012, (t) => loud * dull(random() * 2 - 1) * 2 * Math.exp(-480 * t));
  }
  let sum = 0;
  let peak = 0;
  for (const x of out) {
    sum += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  const gain = Math.min(VINYL_LOUDNESS / Math.sqrt(sum / out.length), 0.85 / peak);
  for (let i = 0; i < out.length; i++) out[i]! *= gain;
  return out;
}
