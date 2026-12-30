"""The view from the study window: a dense hillside of roofs with towers behind it. Drawn as a cut-out, so the site adds the sky."""
import math
import study
from kit import *

CAMERA, CUTOUT = study.CAMERA, True


def build():
    panes = {c: ([], []) for c in ("#ffd08a", "#ffb35c", "#ffe9c4", "#9fc0ff", "#ff9a6b")}

    def lights(x, y, w, top, rows, step=.2, chance=.34, tall=.11):
        for cx in range(int((w - .08) / step)):
            for cz in range(rows):
                if rnd.random() < chance:
                    v, f = panes[rnd.choices(list(panes), (5, 4, 3, 1, 1))[0]]
                    a, b, k = x + .07 + cx * step, top - .24 - cz * tall * 2.1, len(v)
                    v += [(a, y - .02, b), (a + step * .45, y - .02, b), (a + step * .45, y - .02, b + tall), (a, y - .02, b + tall)]
                    f.append((k, k + 1, k + 2, k + 3))

    def block(x, y, w, h, shade, group):
        o = box(x, x + w, y, y + 1.4, -9, h, mat(shade, glow=.62), 0, "building", group=group)
        o.lightgroup = "city"
        return o

    layers = ((30, "#33458a", 26, (1.0, 3.9), (.8, 1.5)), (24, "#263775", 24, (.3, 2.6), (1.0, 1.9)), (18.5, "#1b2859", 20, (-.5, 1.15), (1.1, 2.1)), (14, "#121b42", 17, (-1.0, .22), (1.2, 2.2)))
    for n, (y, shade, count, tall, wide) in enumerate(layers):
        x = -.42 * y - 1
        while x < .58 * y + 1:
            w, h, yy = rnd.uniform(*wide), rnd.uniform(*tall), y + rnd.uniform(-1, 1)
            block(x, yy, w, h, shade, 20 + n)
            lights(x, yy, w, h, 16, .2 if n > 1 else .17, .3 if n > 1 else .38, .1 if n > 1 else .085)
            q = rnd.random()
            if n > 1 and q < .38:  # Pitched roof
                o = add("roof", mesh("roof", [(x - .1, yy - .15, h), (x + w + .1, yy - .15, h), (x + w * .5, yy - .1, h + .42)], [(0, 1, 2)]), mat("#0e1534" if n == 3 else "#16214d", glow=.6), group=30 + n)
                o.lightgroup = "city"
            elif q < .6:  # Water tank
                block(x + w * .55, yy, .34, h + .36, shade, 20 + n)
                o = box(x + w * .2, x + w * .42, yy, yy + .3, h, h + .16, mat(shade, glow=.62), 0, "vent", group=20 + n); o.lightgroup = "city"
            elif q < .78:  # Aerial with a warning light
                o = box(x + w * .5, x + w * .5 + .025, yy, yy + .02, h, h + .75, mat(shade, glow=.62), 0, "aerial", group=20 + n); o.lightgroup = "city"
                o = box(x + w * .5 - .025, x + w * .5 + .05, yy - .03, yy, h + .74, h + .81, mat("#ff5a4a", glow=1.6), 0, "beacon", group=60); o.lightgroup = "city"
            x += w * rnd.uniform(.82, 1.08)
    for c, (v, f) in panes.items():
        add("lit", mesh("lit", v, f), mat(c, glow=.95), group=61).lightgroup = "city"
