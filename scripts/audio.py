"""Shared by the scripts that prepare sound. Runs inside Blender, which brings numpy and an audio reader and writer."""
import math, os
import aud
import numpy as np

RATE = 48_000


def read(path, start=0, end=None):
    sound = aud.Sound(path)
    rate = sound.specs[0]
    x = sound.data().astype(np.float64)[int(start * rate):None if end is None else int(end * rate)]
    if rate != RATE:  # Stretch the spectrum onto the new rate
        n = round(len(x) * RATE / rate)
        f = np.fft.rfft(x, axis=0)
        g = np.zeros((n // 2 + 1, x.shape[1]), complex)
        k = min(len(f), len(g)); g[:k] = f[:k]
        x = np.fft.irfft(g, n, axis=0) * n / len(x)
    return x


def write(path, x, kbps):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    aud.Sound.buffer(x.astype(np.float32), RATE).write(path, RATE, 2, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, kbps * 1000)
    return os.path.getsize(path) // 1000


def weigh(x):
    """The two filters of ITU-R BS.1770, which stand in for the ear. Applied to the spectrum of each block."""
    f = np.fft.rfftfreq(x.shape[1], 1 / RATE)
    s = 1j * f / 1681.974; shelf = (1.584893 * s * s + 1.258721 / .7071752 * s + 1) / (s * s + s / .7071752 + 1)
    s = 1j * f / 38.13547; high = s * s / (s * s + s / .500327 + 1)
    return np.fft.rfft(x, axis=1) * (shelf * high)[None, :, None]


def loudness(x):
    """In LUFS, the unit streaming services level songs with."""
    n, h = int(.4 * RATE), int(.1 * RATE)
    p = []
    for i in range(0, len(x) - n, h * 200):
        y = weigh(np.stack([x[j:j + n] for j in range(i, min(i + h * 200, len(x) - n), h)]))
        p.append((2 * np.abs(y) ** 2).sum((1, 2)) / n / n)
    p = np.concatenate(p); p = p[p > 10 ** ((-70 + .691) / 10)]
    return -.691 + 10 * math.log10(p[p > p.mean() / 10].mean())
