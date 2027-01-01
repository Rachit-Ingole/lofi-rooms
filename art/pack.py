"""python art/pack.py <render folder> <scene>: turns the renders into the small files the site uses, in public/scenes."""
import os
import sys
import cv2
import numpy as np
from PIL import Image
from finish import finish, ink, load, paint

src, name = sys.argv[1:3]
out = f"public/scenes/{name}".replace("_rain", "/rain")
os.makedirs(out, exist_ok=True)

# view: the render behind the scene. sway: which things the air moves, and how much.
SCENES = dict(
    study=dict(view="city", sway={3: 1, 2: 0.35}, sky_ends=0.56),  # The sky also shows through gaps in the floorboards
    campsite=dict(view="campsite_hills", sway={3: 1, 2: 0.3, 41: 0.3, 40: 0.12}, sky_ends=0.75),
    campsite_rain=dict(sway={3: 1, 2: 0.3, 41: 0.3, 40: 0.12}, sky_ends=0.75),  # Shares the view. The fire is out, so it has no light
    train=dict(view="train_view", sway={3: 1, 2: 0.45}, sky_ends=0.62),
)
scene = SCENES[name]


def encode(x):
    """Squeezes bright light into 0..1. The shader undoes this, so it matches `decode` there."""
    x = np.maximum(x, 0)
    return np.power(x / (1 + x), 1 / 2.2)


def save(file, a, quality=86, **k):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{out}/{file}.webp", quality=quality, method=6, exact=True, **k)


def save_map(file, a, levels):
    """Maps must not bleed between colours the way photos do, so they are stored exactly, in fewer steps."""
    a = np.round(np.clip(a, 0, 1) * levels) / levels
    Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(f"{out}/{file}.webp", lossless=True, quality=100, method=6)


def bloom(x, w):
    over = np.maximum(x - 0.8, 0).clip(0, 6)
    return x + 0.35 * cv2.GaussianBlur(over, (0, 0), w / 90) + 0.25 * cv2.GaussianBlur(over, (0, 0), w / 28)


z, get, rgb = load(f"{src}/{name}.npz")
ids = get("ids.V")
h, w = ids.shape
soft = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s * w / 1920)
one = lambda *n: np.isin(np.round(ids), n)
ids[int(h * scene["sky_ends"]):][ids[int(h * scene["sky_ends"]):] == 1] = 0

for g in ("sky", "lamp", "screen", "fairy", "lantern"):
    if g == "lamp" and "view" not in scene: continue
    layer = encode(bloom(rgb(g), w))
    save(g, layer if g == "screen" else paint(layer, max(2, round(w / 640))), 84 if g in ("sky", "lamp") else 78)

# Ink, the window opening, and what can sway.
save_map("lines", np.dstack([soft(ink(get, h, w) * ~one(1), 0.5), soft(one(1), 0.6), sum(k * soft(one(i), 5) for i, k in scene["sway"].items())]), 24)
# How near things are, the head, and the cat. All soft, so a small picture is plenty.
near = np.clip((1 / np.clip(get("depth.V"), 2.2, 7.5) - 1 / 7.5) / (1 / 2.2 - 1 / 7.5), 0, 1).astype(np.float32)
near = cv2.GaussianBlur(cv2.dilate(near, np.ones((9, 9))), (0, 0), 9 * w / 1920)
small = lambda a: cv2.resize(a, (480, 270), interpolation=cv2.INTER_AREA)
save_map("moves", np.dstack([small(near), small(soft(one(9), 5)), small(soft(one(10, 14, 15, 16), 5))]), 84)

if "view" in scene:
    z, get, rgb = load(f"{src}/{scene['view']}.npz")
    cover = np.clip(get("cover.V"), 0, 1)
    city = encode(paint(rgb("city"), 2))
    save("city", np.dstack([city, cover]), 84)

if name == "study":
    z, get, rgb = load(f"{src}/robot.npz")
    cover = np.clip(get("cover.V"), 0, 1)
    ys, xs = np.where(cover > 0.05)
    cut = (slice(max(ys.min() - 4, 0), ys.max() + 5), slice(max(xs.min() - 4, 0), xs.max() + 5))
    save("robot", np.dstack([finish(f"{src}/robot.npz"), cover])[cut], 88)
print({f: os.path.getsize(f"{out}/{f}") // 1000 for f in sorted(os.listdir(out))})
