// Makes the two placeholder tracks from scratch (no samples), so the repo has nothing to license.
// Run with: npm run audio:placeholder
import { writeFileSync } from "node:fs";

const RATE = 22_050;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** A repeatable random source, so running this twice gives identical files. */
function randomFrom(seed) {
  let s = seed;
  return () => ((s = (s * 1_664_525 + 1_013_904_223) >>> 0) / 2 ** 31 - 1);
}

function render({ seconds, beat, chords, melody, seed }) {
  const n = seconds * RATE;
  const out = new Float32Array(n);
  const random = randomFrom(seed);

  // Adds one note. Wraps past the end, so the track loops without a click.
  const note = (at, length, gain, wave) => {
    const start = Math.round(at * RATE);
    const count = Math.round(length * RATE);
    for (let i = 0; i < count; i++) out[(start + i) % n] += gain * wave(i / RATE, i / count);
  };

  const beats = Math.round(seconds / beat);
  for (let b = 0; b < beats; b += 4) {
    const chord = chords[(b / 4) % chords.length];
    chord.forEach((midi, i) =>
      note(b * beat + i * 0.03, beat * 4.4, 0.07, (t, x) => {
        const wobble = t * hz(midi) + 0.003 * hz(midi) * 0.2 * Math.sin(2 * Math.PI * 0.7 * t);
        const tone = Math.sin(2 * Math.PI * wobble) + 0.25 * Math.sin(4 * Math.PI * wobble) * Math.exp(-3 * t);
        return tone * Math.min(1, t / 0.02) * Math.exp(-0.7 * t) * (1 - x);
      }),
    );
    note(b * beat, beat * 3, 0.16, (t, x) => Math.sin(2 * Math.PI * hz(chord[0] - 12) * t) * Math.min(1, t / 0.01) * (1 - x));
    for (const hit of [0, 2.5]) {
      note((b + hit) * beat, 0.25, 0.4, (t) => Math.sin(2 * Math.PI * (48 * t + 5 * (1 - Math.exp(-30 * t)))) * Math.exp(-16 * t));
    }
    for (const hit of [1, 3]) {
      let low = 0;
      note((b + hit) * beat, 0.18, 0.22, (t) => (low += 0.35 * (random() - low)) * Math.exp(-24 * t));
    }
    for (let h = 0; h < 8; h++) {
      const swing = h % 2 ? 0.58 : 0;
      note((b + Math.floor(h / 2) + swing) * beat, 0.04, 0.035, (t) => random() * Math.exp(-90 * t));
    }
    const midi = melody[(b / 4) % melody.length];
    if (midi) {
      note((b + 1.5) * beat, beat * 2, 0.07, (t, x) => Math.sin(2 * Math.PI * hz(midi) * t) * Math.min(1, t / 0.01) * Math.exp(-2 * t) * (1 - x));
    }
  }

  // Soft rain and the odd vinyl crackle, then a gentle low-pass to take the edge off.
  let rain = 0;
  let smooth = 0;
  for (let i = 0; i < n; i++) {
    rain += 0.08 * (random() - rain);
    const crackle = random() > 0.9997 ? random() * 0.12 : 0;
    smooth += 0.45 * (out[i] + rain * 0.09 + crackle - smooth);
    out[i] = Math.tanh(smooth * 1.3) * 0.8;
  }
  return out;
}

function wav(samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buffer.writeInt16LE(Math.round(s * 32_767), 44 + i * 2));
  return buffer;
}

const tracks = {
  // 64 s: 80 beats of 0.8 s
  "slow-rain": {
    seconds: 64, beat: 0.8, seed: 7,
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
    melody: [76, 0, 74, 71, 0],
  },
  // 60 s: 80 beats of 0.75 s
  "late-desk": {
    seconds: 60, beat: 0.75, seed: 21,
    chords: [[57, 60, 64, 67], [50, 54, 57, 60], [55, 59, 62, 66], [48, 52, 55, 59]],
    melody: [0, 78, 74, 0, 79],
  },
};

for (const [name, track] of Object.entries(tracks)) {
  const file = new URL(`../public/audio/${name}.wav`, import.meta.url);
  const data = wav(render(track));
  writeFileSync(file, data);
  console.log(`${name}.wav  ${track.seconds}s  ${(data.length / 1e6).toFixed(1)} MB`);
}
