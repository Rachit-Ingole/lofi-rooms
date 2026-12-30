// Every background sound is made here from noise and simple tones, so there are no recordings to license.
// Each one is a loop with no audible join: noise is cross-faded, and single hits wrap past the end.

export const SOUND_IDS = ["rain", "thunder", "keyboard", "vacuum", "purr", "vinyl", "train"] as const;
export type SoundId = (typeof SOUND_IDS)[number];

export const SOUND_NAMES: Record<SoundId, string> = {
  rain: "Rain",
  thunder: "Thunder",
  keyboard: "Keyboard",
  vacuum: "Vacuum",
  purr: "Cat purr",
  vinyl: "Vinyl crackle",
  train: "Train",
};

export const LOOP_SECONDS: Record<SoundId, number> = {
  rain: 18, thunder: 52, keyboard: 26, vacuum: 14, purr: 12, vinyl: 20, train: 16,
};

type Random = () => number;
export function randomFrom(seed: number): Random {
  let s = seed;
  return () => (s = (s * 48_271) % 2_147_483_647) / 2_147_483_647;
}

/** When each key is hit, in seconds: words, short gaps, and pauses to think. The capybara's paws use this too. */
export const KEY_TIMES: readonly number[] = (() => {
  const random = randomFrom(31);
  const times: number[] = [];
  let t = 0.3;
  while (t < LOOP_SECONDS.keyboard - 1.2) {
    const letters = 3 + Math.floor(random() * 7);
    for (let i = 0; i < letters && t < LOOP_SECONDS.keyboard - 0.4; i++) {
      times.push(t);
      t += 0.085 + random() * 0.11;
    }
    t += random() < 0.22 ? 0.9 + random() * 1.4 : 0.12 + random() * 0.2;
  }
  return times;
})();

/** When each roll of thunder starts, in seconds. The sky lights up just before. */
export const THUNDER_TIMES: readonly number[] = [4, 22, 39];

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

const makers: Record<SoundId, (sr: number, random: Random) => Float32Array> = {
  rain(sr, random) {
    const soft = lowPass(sr, 5200), body = lowPass(sr, 420), deep = lowPass(sr, 160);
    const out = steady(sr, LOOP_SECONDS.rain, (i) => {
      const white = random() * 2 - 1;
      const mid = soft(white);
      const gust = 1 + 0.18 * Math.sin((2 * Math.PI * i) / sr / 9);
      return (0.2 * (mid - body(mid)) + 0.9 * deep(white)) * gust;
    });
    for (let d = 0; d < LOOP_SECONDS.rain * 26; d++) {
      const pitch = 900 + random() * 2600, loud = 0.02 + 0.07 * random() ** 3;
      hit(out, sr, random() * LOOP_SECONDS.rain, 0.03, (t) => loud * Math.sin(2 * Math.PI * pitch * (1 - 3 * t) * t) * Math.exp(-170 * t));
    }
    return out;
  },

  thunder(sr, random) {
    const out = new Float32Array(sr * LOOP_SECONDS.thunder);
    THUNDER_TIMES.forEach((at, k) => {
      const low = lowPass(sr, 130 + k * 35), lower = lowPass(sr, 260);
      const swells = Array.from({ length: 5 }, () => ({ t: random() * 3.2, size: 0.4 + random() }));
      hit(out, sr, at, 9, (t) => {
        const swell = swells.reduce((sum, s) => sum + (t > s.t ? s.size * Math.min(1, (t - s.t) / 0.18) * Math.exp(-1.25 * (t - s.t)) : 0), 0);
        return lower(low(random() * 2 - 1)) * 4.4 * swell * Math.min(1, (9 - t) / 2);
      });
    });
    return out;
  },

  keyboard(sr, random) {
    const out = new Float32Array(sr * LOOP_SECONDS.keyboard);
    KEY_TIMES.forEach((at, k) => {
      const big = KEY_TIMES[k + 1] === undefined || KEY_TIMES[k + 1]! - at > 0.2; // A space or return, so a deeper knock.
      const pitch = (big ? 165 : 235) + random() * 70, loud = 0.75 + random() * 0.35;
      const dull = lowPass(sr, big ? 2400 : 3600);
      hit(out, sr, at, 0.09, (t) => loud * (dull(random() * 2 - 1) * 0.7 * Math.exp(-230 * t) + 0.42 * Math.sin(2 * Math.PI * pitch * t) * Math.exp(-62 * t)));
      const up = lowPass(sr, 4200);
      hit(out, sr, at + 0.06 + random() * 0.03, 0.03, (t) => loud * up(random() * 2 - 1) * 0.2 * Math.exp(-300 * t));
    });
    return out;
  },

  vacuum(sr, random) {
    const air = lowPass(sr, 1500), low = lowPass(sr, 260), round = lowPass(sr, 900);
    let phase = 0;
    return steady(sr, LOOP_SECONDS.vacuum, (i) => {
      const t = i / sr;
      phase += (112 + 3 * Math.sin(2 * Math.PI * 0.23 * t)) / sr;
      const motor = round(((phase % 1) * 2 - 1) * 0.5 + Math.sin(4 * Math.PI * phase) * 0.3);
      const wind = air(random() * 2 - 1);
      return (0.36 * motor + 0.85 * (wind - 0.5 * low(wind))) * (0.88 + 0.12 * Math.sin(2 * Math.PI * 0.17 * t));
    });
  },

  purr(sr, random) {
    const n = sr * LOOP_SECONDS.purr;
    const out = new Float32Array(n);
    const dull = lowPass(sr, 480), duller = lowPass(sr, 700);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const breath = (t % 3) / 3; // In for the first half, out for the second, with a tiny gap between.
      const half = (breath * 2) % 1;
      const rate = breath < 0.5 ? 27 : 24;
      const shape = Math.sin(Math.PI * half) ** 0.6 * (breath < 0.5 ? 0.8 : 1);
      const pulse = Math.max(0, Math.sin(2 * Math.PI * rate * (t % 1.5))) ** 3;
      out[i] = duller(dull((random() * 2 - 1) * 1.6 + 0.35 * Math.sin(2 * Math.PI * 95 * t))) * pulse * shape;
    }
    return out;
  },

  vinyl(sr, random) {
    const hiss = lowPass(sr, 3200);
    const out = steady(sr, LOOP_SECONDS.vinyl, () => 0.035 * hiss(random() * 2 - 1));
    for (let c = 0; c < LOOP_SECONDS.vinyl * 13; c++) {
      const loud = 0.05 + 0.5 * random() ** 5, dull = lowPass(sr, 1800 + random() * 3500);
      hit(out, sr, random() * LOOP_SECONDS.vinyl, 0.012, (t) => loud * dull(random() * 2 - 1) * 2 * Math.exp(-480 * t));
    }
    return out;
  },

  train(sr, random) {
    const rumble = lowPass(sr, 170), air = lowPass(sr, 700);
    const out = steady(sr, LOOP_SECONDS.train, (i) => {
      const white = random() * 2 - 1;
      return 1.5 * rumble(white) * (0.85 + 0.15 * Math.sin((2 * Math.PI * i) / sr / 4)) + 0.1 * air(white);
    });
    for (let at = 0; at < LOOP_SECONDS.train; at += 1.6) {
      for (const [gap, loud] of [[0, 0.5], [0.17, 0.4], [0.62, 0.26], [0.79, 0.2]] as const) {
        const dull = lowPass(sr, 1100);
        hit(out, sr, at + gap, 0.14, (t) => loud * (dull(random() * 2 - 1) * Math.exp(-60 * t) + 0.55 * Math.sin(2 * Math.PI * 92 * t) * Math.exp(-32 * t)));
      }
    }
    return out;
  },
};

/** How loud each sound is on average at full level, matched by ear-weight rather than peak. */
const LOUDNESS: Record<SoundId, number> = { rain: 0.11, thunder: 0.12, keyboard: 0.05, vacuum: 0.1, purr: 0.1, vinyl: 0.03, train: 0.12 };

export function renderSound(id: SoundId, sampleRate: number): Float32Array {
  const out = makers[id](sampleRate, randomFrom(7 + SOUND_IDS.indexOf(id) * 101));
  let sum = 0;
  let peak = 0;
  for (const x of out) {
    sum += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  const gain = Math.min(LOUDNESS[id] / Math.sqrt(sum / out.length), 0.85 / peak);
  for (let i = 0; i < out.length; i++) out[i]! *= gain;
  return out;
}
