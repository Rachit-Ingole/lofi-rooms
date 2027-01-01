"""The giant sleeping cat with a village on its back."""
from sill import *

FUR, DARK, PALE = "#ee9a4f", "#c96b35", "#fff0d6"
GRASS = "#6fae5c"


def cat_paint(c, n):
    if c.x > -.95 and n.z > .5 and c.z > 1.42 + .12 * noise.noise(c * 3): return GRASS if noise.noise(c * 2.4) > -.15 else "#5b9a55"
    if c.z < .3 and n.z < -.3: return shade(FUR, .8)
    w = c.x * 1.0 + .22 * math.sin(c.z * 2.2) + .1 * noise.noise(c * 1.5)
    if c.x > -.7 and c.z > .45 and (w * 1.55) % 1 < .34: return DARK
    return FUR


def head(asleep=True):
    def paint(c, n):
        if c.y < -.3 and c.z < -.1 and abs(c.x) < .42: return PALE
        if c.z > .3 and n.z > -.1 and (abs(c.x) < .06 or .17 < abs(c.x) < .28) and c.y < .3: return DARK
        if abs(c.x) > .62 and abs(c.z - .02) < .07: return DARK
        return FUR
    o = lump([((-.24, 0, 0), (.24, 0, 0), .62, .62), ((-.38, -.12, -.2), (.38, -.12, -.2), .42, .42), ((-.13, -.52, -.2), (.13, -.52, -.2), .2, .2)], paint, 900, .045, 8, "head")
    spot = front(o)
    line = lambda points, r, c: pipe([spot(x, z, r * .5) for x, z in points], r, c)
    for s in (-1, 1):
        with at(s * .47, .02, .4, roll=s * 20, turn=45 + s * 8):
            cone(.29, .01, 0, .52, FUR, 4)
        with at(s * .475, -.1, .43, roll=s * 20, turn=45 + s * 8): cone(.18, .01, 0, .36, "#f2a593", 4)
        if asleep: line([(s * (.31 + .135 * t), -.0 + .075 * t * t) for t in (-1, -.66, -.33, 0, .33, .66, 1)], .021, "#3a2030")
        for z in (-.16, -.24):
            p = spot(s * .34, z)
            pipe([p, (s * .74, p.y + .03, z + (z + .2) * 1.6)], .008, "#fff6e4", 4)
        patch_on(spot, s * .43, -.13, .085, "#f5846b", .85)
    patch_on(spot, 0, -.125, .062, "#a8432f", .68, .02)
    line([(-.11, -.215), (-.08, -.25), (-.045, -.258), (-.015, -.235), (0, -.205), (.015, -.235), (.045, -.258), (.08, -.25), (.11, -.215)], .014, "#7a3b38")
    return spot, line


def body():
    o = lump([((-.55, .05, .85), (.95, .1, .82), .88, .95), ((1.15, -.4, .55), (1.25, -.3, .6), .62, .6), ((-1.0, -.1, .7), (-.6, 0, .8), .68, .8)], cat_paint, 2000, .055, 10, "body")
    tail = [(1.75, .25, .4), (1.95, -.45, .3), (1.6, -1.05, .26), (.9, -1.3, .24), (.2, -1.32, .24), (-.25, -1.22, .25)]
    lump([(tail[i], tail[i + 1], .27 - .012 * i, .26 - .012 * i) for i in range(5)], lambda c, n: PALE if c.x < .12 and c.y < -.8 else DARK if (c.x * 1.7 + c.y * .5) % 1 < .32 else FUR, 520, .05, 6, "tail")
    for x, y in ((-1.45, -1.28), (-.85, -1.22)):
        lump([((x, y + .35, .18), (x - .02, y - .02, .17), .2, .2)], lambda c, n: PALE if c.y < y + .02 else FUR, 160, .05, 5, "paw")
    return o


def village(o):
    z = ground(o)
    def on(x, y, turn=0, size=1): return at(x, y, z(x, y) - .015, turn=turn, size=size)
    for x, y, t, s, k in ((-.42, -.2, -6, 1.15, dict(roof="#c4523f", floors=2)), (.12, .12, 5, 1.2, dict(roof="#2f5d6b", wall="#f6e6cc", floors=2, w=.4)), (.52, -.32, 8, 1.1, dict(roof="#d98a3d", wall="#f3d3b8")),
                          (.98, .08, 14, 1.15, dict(roof="#7a3b30", wall="#f1dfc0", floors=2)), (-.32, .42, -14, 1.15, dict(roof="#3f8078", wall="#f4d9bd", floors=3, w=.3)), (1.35, -.2, 22, .95, dict(roof="#c4523f", wall="#f6e6cc")), (.62, .52, 0, 1.2, dict(roof="#c4523f", floors=2))):
        with on(x, y, t, s): house(**k)
    for x, y, h in ((-.72, .25, .62), (-.78, -.08, .45), (.3, .62, .7), (1.32, .38, .62), (1.55, .1, .42), (.93, .52, .75), (-.05, -.3, .34)):
        with on(x, y, x * 90): pine(h, rnd.choice(("#2f7a68", "#3a8a66", "#27685f")))
    for x, y, h in ((.2, -.42, .34), (.86, -.42, .38), (-.62, -.46, .3), (1.14, -.4, .3)):
        with on(x, y): tree(h, rnd.choice(("#8cc063", "#e58a5c", "#a4c95f")))
    for x, y in ((-.12, -.52), (.78, -.12), (-.6, .1)):
        with on(x, y): street_lamp()
    a, b, c = ((x, y, z(x, y) + h) for x, y, h in ((-.42, -.38, .7), (.1, -.1, .8), (.98, -.12, .72)))
    bulbs([a, b, c], .13)


def sleeper():
    o = body(); mark("nose", -1.7, -1.3, .7); mark("smoke", -.33, .4, 3.05); mark("smoke2", .3, .2, 2.75)
    with at(-1.5, -.62, .74, turn=-14, roll=-5):
        head()
        with at(0, .06, .06, tilt=-4): headphones(.8, .085)
    village(o)


def build():
    backdrop(((0, "#ea9a52"), (.33, "#ea9a52"), (.4, "#d6765a"), (.48, "#96607c"), (.58, "#4f5584"), (.72, "#2f3f6b"), (1, "#26365c")))
    town(((46, .5, 2.2, "#85607a", 40, 1.4), (34, -.9, 1.5, "#5f4d6a", 48, 1.25), (24, -1.8, 1.0, "#41415c", 50, 1.05), (16, -2.3, .5, "#2b3248", 40, .85)), .5)
    frame()
    with at(1.62, .05, 0, size=.86): sleeper()
    branch([(4.9, .2, 3.5), (3.9, .1, 3.32), (2.9, 0, 3.42), (1.9, -.05, 3.2), (1.2, 0, 3.24)], 44)
    paper_lantern(.1, .5, 3.05, .26, watts=16); paper_lantern(-4.1, .6, 2.75, .32, watts=26); paper_lantern(3.72, -.1, 2.55, .33, watts=30)
    with at(-3.9, .75, 0): plant("broad", .26, .4, "#b9623a", 1.45, "#5d7a46", group=3)
    with at(-2.75, -.75, 0, size=2.6): mug("#4a8a80"); mark("steam", 0, 0, .1)
    with at(-1.75, -.55, 0): stack_of_books(2, .6, .8)
    dusk("#6f86c4", 1.0, 1.15)
