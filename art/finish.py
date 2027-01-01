"""python art/finish.py <render.npz> <out.png>: mixes the light layers, then adds colour, paint and ink."""
import sys
import cv2
import numpy as np

LEVELS = dict(sky=1.0, lamp=1.0, screen=1.0, fairy=1.0, lantern=1.0, city=1.0)


def load(path):
    z = path if isinstance(path, dict) else np.load(path)
    get = lambda key: next(z[k] for k in z if k.endswith(key))
    rgb = lambda key: np.dstack([get(f"{key}.{c}") for c in "RGB"])
    return z, get, rgb


def tone(x, exposure=1.0):
    """Soft shoulder that keeps lamps coloured instead of white."""
    x = np.maximum(x * exposure, 0)
    peak = x.max(2, keepdims=True) + 1e-6
    squeezed = 1 - np.exp(-peak * 1.35)
    y = x / peak * squeezed
    white = np.clip((peak - 2.0) / 26, 0, 0.6)
    y = y * (1 - white) + squeezed * white
    return np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(np.maximum(y, 1e-6), 1 / 2.4) - 0.055)


def ink(get, h, w, near=8):
    """Lines where shapes meet or surfaces turn, like a drawing."""
    n = np.dstack([get(f"normal.{c}") for c in "XYZ"])
    d = np.log(np.clip(get("depth.V"), 0.1, 100))
    ids = get("ids.V")
    def diff(a, f):
        return np.maximum(f(a, np.roll(a, 1, 0)), f(a, np.roll(a, 1, 1)))
    turn = diff(n, lambda a, b: 1 - (a * b).sum(2))
    step = diff(d, lambda a, b: np.abs(a - b))
    other = diff(ids, lambda a, b: (np.abs(a - b) > 0.5).astype(np.float32))
    line = np.clip((turn - 0.25) * 1.6, 0, 0.55)
    line = np.maximum(line, np.clip((step - 0.02) * 14, 0, 1))
    line = np.maximum(line, other * 0.75)
    soft = np.where(np.isin(np.round(ids), (40, 42)), 0.0, np.where(np.round(ids) == 41, 0.45, 1.0))  # Grass and pine needles are too fine to outline
    line = line * np.maximum(soft, np.roll(soft, 1, 0) * 0.5)
    far = np.clip((d - np.log(near)) / 0.5, 0, 1)  # The world outside has no ink
    return line * (1 - far)


def paint(img, radius):
    """Kuwahara filter: flattens noise into small brush dabs and keeps edges."""
    img = img.astype(np.float32)
    k = radius + 1
    g = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
    m, mg, ms = cv2.blur(img, (k, k)), cv2.blur(g, (k, k)), cv2.blur(g * g, (k, k))
    best, val = np.zeros_like(img), np.full(g.shape, 1e9, np.float32)
    o = radius // 2 + radius % 2
    for dy in (-o, o):
        for dx in (-o, o):
            t = np.float32([[1, 0, dx], [0, 1, dy]])
            mv = lambda a: cv2.warpAffine(a, t, (g.shape[1], g.shape[0]), borderMode=cv2.BORDER_REPLICATE)
            v = mv(ms) - mv(mg) ** 2
            pick = v < val
            val[pick] = v[pick]
            best[pick] = mv(m)[pick]
    return best


def finish(path, levels=LEVELS):
    z, get, rgb = load(path)
    total = sum(rgb(g) * v for g, v in levels.items())
    h, w = total.shape[:2]
    glow = cv2.GaussianBlur(np.maximum(total - 0.9, 0).clip(0, 6), (0, 0), w / 90) + cv2.GaussianBlur(np.maximum(total - 0.9, 0).clip(0, 6), (0, 0), w / 28) * 0.7
    img = tone(total + glow * 0.35, 1.25)
    img = paint(img, max(2, round(w / 640)))
    line = ink(get, h, w)[..., None]
    img = img * (1 - line * 0.72) + np.array([0.07, 0.05, 0.13]) * line * 0.72
    grey = img.mean(2, keepdims=True)
    img = grey + (img - grey) * 1.12
    img = img * 0.93 + np.array([0.022, 0.02, 0.05])
    return np.clip(img, 0, 1)


if __name__ == "__main__":
    out = finish(sys.argv[1])
    cover = load(sys.argv[1])[1]("cover.V")
    if cover.min() < 0.5:  # A cut-out, shown on a flat colour
        out = out * cover[..., None] + np.array([0.2, 0.25, 0.5]) * (1 - cover[..., None])
    cv2.imwrite(sys.argv[2], cv2.cvtColor((out * 255).astype(np.uint8), cv2.COLOR_RGB2BGR))
