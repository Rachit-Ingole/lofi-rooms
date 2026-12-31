"""Levels, trims and encodes the songs: blender -b --factory-startup -P scripts/prepare-music.py -- <folder of originals> [song ...]
Blender is only here for its audio reader and writer. Writes public/audio/*.mp3 and prints the exact lengths."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audio import RATE, loudness, read, write

SOURCE, *ONLY = sys.argv[sys.argv.index("--") + 1:]
TARGET, PEAK = -16.5, 10 ** (-1 / 20)  # LUFS, and the highest peak
SONGS = """the-best-of-times lucid orchid waiting-around complicated-feelings projector-screen into-the-mist ocean-breeze
when-i-was-human ease-into-night spring-at-last on-the-other-side-of-bad reminders break-from-reality sense-of-purpose forgotten-keep-sakes""".split()


for name in ONLY or SONGS:
    x = read(f"{SOURCE}/{name}.mp3")
    # Silence before and after, leaving a breath at the end
    loud = np.where(np.convolve((x ** 2).mean(1), np.ones(2400) / 2400, "same") > 1e-6)[0]
    x = x[max(0, loud[0] - 1200):min(len(x), loud[-1] + int(.9 * RATE))]
    # Very wide mixes go hollow on a phone's single speaker, so the sides are brought in
    middle, side = x.mean(1), (x[:, 0] - x[:, 1]) / 2
    side *= min(1, .55 * math.sqrt((middle ** 2).mean() / (side ** 2).mean()))
    x = np.stack([middle + side, middle - side], 1)
    k = int(.03 * RATE); x[:k] *= np.linspace(0, 1, k)[:, None]
    k = int(.6 * RATE); x[-k:] *= np.cos(np.linspace(0, math.pi / 2, k))[:, None]
    was = loudness(x)
    x *= min(10 ** ((TARGET - was) / 20), PEAK / np.abs(x).max())
    size = write(f"public/audio/{name}.mp3", x, 192)
    print("SONG", name, f"{was:.1f} -> {loudness(x):.1f} LUFS", "ms", round(len(x) / RATE * 1000), "KB", size, flush=True)
