/** How wide the picture is drawn, from sharpest to lightest. */
export const WIDTHS = [1920, 1440, 1080] as const;

const SAMPLES = 60;
/** The picture aims for 33 ms. Slower than this on average means the computer can't keep up. */
const TOO_SLOW_MS = 46;
/** A gap this long is a hidden tab or a busy moment, not a slow graphics chip. */
const PAUSE_MS = 300;

/** Watches how long each drawing takes to come round, and says when to draw a lighter picture. */
export class Pace {
  private total = 0;
  private count = 0;

  /** Returns true when the picture should become lighter. */
  add(gapMs: number): boolean {
    if (gapMs > PAUSE_MS) return false;
    this.total += gapMs;
    if (++this.count < SAMPLES) return false;
    const slow = this.total / this.count > TOO_SLOW_MS;
    this.total = this.count = 0;
    return slow;
  }
}
