"""Cuts the background sounds out of field recordings: blender -b --factory-startup -P scripts/prepare-sounds.py -- <folder of recordings> [sound ...]
Every sound becomes a loop with no audible join. Where the recordings came from is in CREDITS.md.
Writes public/sounds/*.mp3, and src/ambience/recordings.json with the lengths and the moments the picture follows."""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audio import RATE, loudness, read, write

SOURCE, *ONLY = sys.argv[sys.argv.index("--") + 1:]
SPARE = .5  # Seconds of the loop repeated before and after it, so the padding MP3 adds never lands on the join
BOOK = "src/ambience/recordings.json"
random = np.random.default_rng(31)


def tone(x, *points):
    """Turns pitches up or down: (hz, decibels), joined by straight lines."""
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    hz, db = zip(*points)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * 10 ** (np.interp(np.log(f + 1), np.log(hz), db) / 20)[:, None], len(x), axis=0)


def loop(x, seconds, fade=1.5):
    """The end runs into the start. Where they overlap, one fades out as the other fades in."""
    n, k = round(seconds * RATE), round(fade * RATE)
    assert len(x) >= n + k, (len(x) / RATE, seconds, fade)
    out, t = x[:n].copy(), np.linspace(0, np.pi / 2, k)[:, None]
    out[:k] = out[:k] * np.sin(t) + x[n:n + k] * np.cos(t)
    return out


def widen(x, amount=.45):
    """Two ears from one microphone: each side also hears, more quietly, another moment of the same loop."""
    a = x.mean(1); b = np.roll(a, len(a) // 2)
    return np.stack([a + amount * b, amount * a + b], 1)


def soft(x, top):
    """Rounds off the few sharpest peaks instead of cutting them flat."""
    knee = top * .6; over = np.abs(x) > knee; y = x.copy()
    y[over] = np.sign(x[over]) * (knee + (top - knee) * np.tanh((np.abs(x[over]) - knee) / (top - knee)))
    return y


def rain():
    return loop(tone(read(f"{SOURCE}/rain.mp3", 62, 106), (60, 0), (300, 2), (2500, 0), (6000, -4), (14000, -9)), 42), -21, {}


def thunder():
    out = np.zeros((78 * RATE, 2)); at = []
    whole = tone(read(f"{SOURCE}/thunder.wav"), (18, -18), (35, -6), (60, 0), (400, 2), (3000, 0))
    for start, end, place, gain in ((37, 58, 3, 1), (107, 121, 32, 1), (243, 262, 53, 1.5)):
        x = whole[start * RATE:end * RATE] * gain; k = 2 * RATE
        x[:k // 2] *= np.linspace(0, 1, k // 2)[:, None] ** 2; x[-k * 2:] *= np.linspace(1, 0, k * 2)[:, None] ** 2
        out[place * RATE:place * RATE + len(x)] += x
        # The roll is first properly heard where it reaches a third of its loudest
        e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(RATE // 5) * 5 / RATE, "same"))
        at.append(round(place + float(np.argmax(e > e.max() / 3)) / RATE, 2))
    return out, -21, {"thunderTimes": at}


def keyboard():
    """A clicky keyboard, typed key by key: every press and release is its own recording."""
    seconds = 42
    whole = tone(read(f"{SOURCE}/keyboard.ogg"), (70, -12), (200, 0), (5000, 0), (9000, -3), (16000, -9))
    book = json.load(open(f"{SOURCE}/keyboard.json", encoding="utf8"))["definitions"]

    def cut(key, up):
        a, b = book[key]["timing"][up]
        x = whole[int(a * RATE / 1000):int(b * RATE / 1000)].copy(); k = RATE // 500
        x[:k] *= np.linspace(0, 1, k)[:, None]; x[-k * 4:] *= np.linspace(1, 0, k * 4)[:, None]
        return x

    letters = [k for k in book if k.startswith("Key")]
    out, at = np.zeros((seconds * RATE, 2)), []

    def strike(key, t):
        strength = .7 + .5 * random.random()
        for up, when in ((0, t), (1, t + .075 + .045 * random.random())):
            x = cut(key, up); s = int(when * RATE); out[s:s + len(x)] += x * strength
        at.append(round(t, 3))

    t = .4
    while t < seconds - 2.2:
        for _ in range(random.integers(2, 9)):
            strike(letters[random.integers(len(letters))], t); t += .095 + .1 * random.random()
        t += .03
        if random.random() < .2:  # The end of a thought
            strike("Enter", t); t += 1 + 1.7 * random.random()
        else:
            strike("Space", t); t += .13 + .14 * random.random()
    return out, -27, {"keyTimes": at}


def vacuum():
    return widen(loop(tone(read(f"{SOURCE}/vacuum2.wav", 4.5, 25.5), (60, -6), (150, 3), (1200, 0), (3000, -5), (9000, -10)), 19)), -23, {}


def purr():
    # Kept low and round. The top is only the recorder's hiss, and the very bottom only shakes speakers
    x = tone(read(f"{SOURCE}/purr.wav", 8.3, 32.5), (30, -30), (45, -6), (80, 0), (140, 5), (350, 5), (700, -3), (1400, -16), (3000, -40))
    n = int(1.5 * RATE)  # How loud each moment is, over about one breath
    total = np.cumsum(np.pad((x ** 2).mean(1), (n // 2, n // 2), mode="reflect"))
    level = np.sqrt((total[n:] - total[:-n]) / n)
    x *= ((level.mean() / level) ** .6)[:, None]
    return loop(soft(x, 4 * x.std()), 22, 2), -25, {}


def train():
    x = tone(read(f"{SOURCE}/train4.wav", 1.2, 25.8), (30, -10), (70, 0), (300, 0), (1200, -2), (4000, -4))
    # The join goes where the rhythm of the wheels lines up with itself
    m, k = x.mean(1), RATE
    n = max(range(17 * RATE, 23 * RATE, 24), key=lambda n: float(m[:k] @ m[n:n + k]) / np.sqrt(float(m[n:n + k] @ m[n:n + k])))
    main = loop(x, n / RATE, 1)
    bed = widen(loop(tone(read(f"{SOURCE}/train3.wav", 4, 32), (60, 0), (800, 0), (3000, -8)), n / RATE))
    level = np.sqrt((main ** 2).mean())
    return main.mean(1)[:, None] + bed * level * .5 / np.sqrt((bed ** 2).mean()), -21, {}


def fire():
    return widen(loop(tone(read(f"{SOURCE}/fire3.wav", 1, 49.5), (40, -6), (120, 0), (3000, 0), (9000, 2)), 46)), -22, {}


def crickets():
    return widen(loop(tone(read(f"{SOURCE}/crickets2.wav", 60, 107), (80, -14), (300, -6), (1500, 0), (4000, -1), (7000, -5)), 45), .35), -28, {}


SOUNDS = dict(rain=rain, thunder=thunder, keyboard=keyboard, vacuum=vacuum, purr=purr, train=train, fire=fire, crickets=crickets)
for name in ONLY or SOUNDS:
    x, target, moments = SOUNDS[name]()
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = soft(x * 10 ** ((target - loudness(x)) / 20), .8)
    spare = round(SPARE * RATE)
    size = write(f"public/sounds/{name}.mp3", np.concatenate([x[-spare:], x, x[:spare]]), 160)
    book = json.load(open(BOOK, encoding="utf8")) if os.path.exists(BOOK) else {"seconds": {}}
    book["seconds"][name] = round(len(x) / RATE, 5); book.update(moments)
    with open(BOOK, "w", encoding="utf8", newline="\n") as f: f.write(json.dumps(book) + "\n")
    print("SOUND", name, f"{len(x) / RATE:.3f}s {loudness(x):.1f} LUFS, peak {np.abs(x).max():.2f}, {size} KB", flush=True)
