"""python art/landing/cel.py <render.npz> <out.png>: turns a render into a painting: flat steps of light, brown ink, warm lamps and dusk-blue shadows."""
import os, sys
import cv2
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from finish import ink, load, paint

GROUPS = ("sky", "lamp", "screen", "fairy", "lantern", "city")
TURN_UP = dict(lantern=2.2, fairy=2.2, lamp=1.25)  # Lanterns and fairy lights carry the mood
step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def cel(source, w=None, corner=(0, 0), tall=None):
    """source: a file, or its contents. For a piece of a bigger picture, w and tall are the size of the whole and corner is where the piece starts."""
    z, get, rgb = load(source)
    total = sum(rgb(g) * (np.array([1.06, .97, .8]) * TURN_UP[g] if g in TURN_UP else 1) for g in GROUPS)
    h, wide = total.shape[:2]
    w, tall = w or wide, tall or h
    albedo = np.clip(rgb("albedo"), 0, 1)
    glowing = step(total.max(2) / (albedo.max(2) + .05), 7, 12)[..., None] * (albedo.max(2, keepdims=True) > .9) + (albedo.max(2, keepdims=True) < .004)
    light = total / (albedo + .015)
    bright = light.max(2, keepdims=True) + 1e-5
    t = 1 - np.exp(-bright * 1.15)
    t = cv2.bilateralFilter(t.astype(np.float32), 0, .08, w / 500)[..., None]
    # Four flat steps with a narrow soft edge between them, mixed with the real light so big walls still fade
    flat = .13 + .2 * step(t, .16, .21) + .25 * step(t, .37, .42) + .24 * step(t, .6, .65) + .2 * step(t, .8, .85)
    level = t * .42 + flat * .58
    tint = light / bright
    tint = tint * .82 + .18
    img = albedo ** .92 * tint * level * 1.25
    peak = total.max(2, keepdims=True) + 1e-5
    img = img * (1 - glowing) + total / peak * (1 - np.exp(-peak * 1.1)) * glowing  # Keeps lit windows amber instead of letting them burn out to yellow
    bloom = np.maximum(total - .8, 0).clip(0, 5)
    img = img + cv2.GaussianBlur(bloom, (0, 0), w / 110) * .16 + cv2.GaussianBlur(bloom, (0, 0), w / 22) * .13
    img = np.where(img <= .0031308, img * 12.92, 1.055 * np.power(np.maximum(img, 1e-6), 1 / 2.4) - .055)
    # Paper lanterns are painted by hand: bright in the middle, deep orange at the edge, with ribs
    paper = ((np.round(get("ids.V")) == 13) & (rgb("lantern").max(2) > .6))[..., None]
    facing, up = np.clip(-get("normal.Y"), 0, 1)[..., None], get("normal.Z")[..., None]
    warm = step(facing, .1, 1) * .75 + .25 * step(facing - .25 * up, .3, .75)
    skin = np.array([.89, .43, .17]) * (1 - warm) + np.array([1.0, .83, .5]) * warm
    skin = skin * (1 - .13 * step(np.cos(np.arcsin(np.clip(up, -1, 1)) * 17), .72, .95))
    img = np.where(paper, skin, img)
    bulb = step(rgb("fairy").max(2), 1.2, 2.4)[..., None]
    img = img * (1 - bulb) + np.array([1.0, .86, .55]) * bulb
    img = paint(np.clip(img, 0, 1.2), max(2, round(w / 700)))
    line = ink(get, h, wide, 14) * np.where(np.round(get("ids.V")) == 3, .4, 1)  # Lighter lines on leaves
    line = np.maximum(line, cv2.GaussianBlur(line, (0, 0), w / 2600) * 1.25).clip(0, 1)[..., None]
    img = img * (1 - line * .8) + np.array([.13, .065, .06]) * line * .8
    # Shadows lean to blue-green, highlights to amber
    grey = img.mean(2, keepdims=True)
    img = img + (1 - step(grey, 0, .45)) * np.array([-.012, .012, .03]) + step(grey, .35, .9) * np.array([.03, .008, -.035])
    grain = cv2.GaussianBlur(np.random.default_rng(3).normal(0, 1, (tall, w)).astype(np.float32), (0, 0), .7)[corner[1]:corner[1] + h, corner[0]:corner[0] + wide, None]
    return np.clip(img + grain * .012, 0, 1), np.clip(get("cover.V"), 0, 1)


if __name__ == "__main__":
    img, cover = cel(sys.argv[1])
    out = (np.dstack([img, cover]) * 255 + .5).astype(np.uint8)
    cv2.imwrite(sys.argv[2], cv2.cvtColor(out, cv2.COLOR_RGBA2BGRA) if cover.min() < .5 else cv2.cvtColor(out[..., :3], cv2.COLOR_RGB2BGR))
