const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const HZ = [44_100, 48_000, 32_000];

/** How long an MP3 really is, in seconds, from counting its frames. */
export function mp3Seconds(file: Buffer): number {
  let at = file.toString("latin1", 0, 3) === "ID3" ? 10 + file.subarray(6, 10).reduce((n, b) => n * 128 + b, 0) : 0;
  let seconds = 0;
  while (at + 4 <= file.length && file[at] === 0xff && (file[at + 1]! & 0xfe) === 0xfa) {
    const b = file[at + 2]!;
    const hz = HZ[(b >> 2) & 3]!;
    at += Math.floor((144_000 * KBPS[b >> 4]!) / hz) + ((b >> 1) & 1);
    seconds += 1152 / hz;
  }
  if (at < file.length - 256) throw new Error(`Lost track of the frames at byte ${at} of ${file.length}`);
  return seconds;
}
