"""Ornaments: the small characters that turn up around the shelves."""
from poly import *


def whale():
    """A sky whale with a lighthouse on its back."""
    skin, deep, belly = "#4a7282", "#3c6070", "#e8ecff"
    def paint(c, n):
        if c.z > .98 and n.z > .45 and -.9 < c.x < .95: return "#6fae5c"
        if c.z < .3: return belly
        return deep if noise.noise(c * 1.6) > .16 else skin
    o = lump([((-1.35, 0, .55), (.3, 0, .6), .72, .74), ((.3, 0, .6), (1.7, 0, .72), .72, .26), ((-1.7, 0, .42), (-1.2, 0, .42), .5, .6)], paint, 1100, .05, 8, "body", waterline=.3)
    with part("tail", (1.7, 0, .75)):
        lump([((1.65, 0, .74), (2.2, 0, 1.0), .25, .14), ((2.2, 0, 1.0), (2.62, -.42, 1.28), .15, .07), ((2.2, 0, 1.0), (2.62, .42, 1.28), .15, .07)], deep, 170, .035, 4, "tail")
    for name, y in (("fin", -.62), ("fin2", .62)):
        with part(name, (-.55, y, .3)): lump([((-.55, y, .32), (-.15, y * 1.75, .02), .2, .09), ((-.15, y * 1.75, .02), (.12, y * 1.95, -.06), .1, .05)], deep, 90, .035, 4, "fin")
    side = BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [p.vertices for p in o.data.polygons])
    skinned = lambda x, z: side.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))[0] - Vector((0, .012, 0))  # A point on the near side
    pipe([skinned(x, z) for x, z in ((-1.62, .6), (-1.54, .555), (-1.44, .545), (-1.34, .565), (-1.27, .61))], .026, "#2a1a18", 5)  # Asleep on the wing
    pipe([skinned(x, z) for x, z in ((-2.1, .3), (-1.95, .3), (-1.8, .305), (-1.66, .335), (-1.56, .39))], .018, "#2a1a18", 5)
    with at(*skinned(-1.4, .43), tilt=82, turn=-6): cone(.085, .075, -.01, .016, "#f7a3b5", 8)
    z = ground(o)
    def on(x, y, **k): return at(x, y, z(x, y) - .02, **k)
    with on(-.25, .05):  # Lighthouse
        cone(.24, .19, 0, .34, "#fff0d6", 9); cone(.19, .165, .34, .56, "#e0533c", 9); cone(.165, .14, .56, .8, "#fff0d6", 9); cone(.2, .2, .8, .84, "#3a2620", 9)
        cone(.11, .11, .84, 1.0, lit("#ffe08a", 7), 8); cone(.19, .01, 1.0, 1.16, "#e0533c", 9); lamp("POINT", (0, -.3, .95), "#ffc46b", 5, "lamp", .08)
    with on(.4, -.12, turn=12, size=1.1): house(.32, .28, .26, "#f6e6cc", "#2f5d6b")
    with on(-.72, -.08, turn=-8): house(.3, .26, .24, "#f1dfc0", "#c4523f")
    for x, y, h in ((-.55, .3, .5), (.1, .3, .55), (.68, .12, .4), (.08, -.3, .28)):
        with on(x, y): pine(h)
    bulbs([(-1.75, -.12, 1.08), (-.72, -.3, 1.62), (.42, -.32, 1.6), (1.5, -.1, 1.05)], .15)


from poly import *



def boat():
    """A frog fishing for stars from a cloud."""
    with part("sea", (0, 0, 0)): cloud([((-1.2, 0, -.3), (1.2, 0, -.3), .36, .34), ((-.7, .35, -.2), (.8, .35, -.16), .4, .42), ((-.9, -.35, -.36), (.7, -.35, -.38), .3, .3)], "#c9c4cc", 420)
    with part("boat", (0, 0, .1)):
        n, m = 12, 4  # The hull, front to back
        def hull(u, v):
            a = (u - .5) * 2; w = .42 * (1 - abs(a) ** 2.4) + .02; k = (v - .5) * 2
            return (a * 1.05, w * k * 1.05, .08 + .4 * abs(k) ** 1.7 + .22 * abs(a) ** 3)
        cloth(hull, n, m * 2, mat("#c9613f", .07), "hull", .05)
        for s in (0, 1): pipe([hull(i / 14, s) for i in range(15)], .035, "#ffe0a8", 6)
        for x in (-.35, .42): box(x - .1, x + .1, -.36, .36, .3, .35, mat("#a4663f", .1), .01)
        with at(-.32, 0, .34, turn=52): critter("frog", "#86c06a", "#e6f2c4", arms=1, size=1.35, scarf="#e0533c")
        pipe([(-.12, -.12, .58), (.5, -.2, 1.15), (1.15, -.26, 1.42), (1.42, -.28, 1.36)], .018, "#6b4334", 5)
        with at(-1.0, 0, .66): pipe([(0, 0, -.1), (0, 0, .28), (-.14, 0, .3)], .018, "#3a2620", 4)
        with at(-1.14, 0, .82): cone(.06, .07, -.07, .07, lit("#ffcf85", 7), 7); cone(.08, .02, .07, .12, "#3a2620", 7); lamp("POINT", (0, -.12, 0), "#ffb35c", 2.5, "lamp", .05)
    with part("star", (1.42, -.28, 1.36)):
        pipe([(1.42, -.28, 1.36), (1.42, -.28, .62)], .006, "#fff1d6", 4)
        v = [((.24 if i % 2 == 0 else .105) * math.sin(i * math.pi / 5), (.24 if i % 2 == 0 else .105) * math.cos(i * math.pi / 5)) for i in range(10)]
        with at(1.42, -.28, .42): add("star", mesh("star", [(x, 0, z) for x, z in v] + [(0, -.09, 0), (0, .09, 0)], [(i, (i + 1) % 10, 10) for i in range(10)] + [((i + 1) % 10, i, 11) for i in range(10)]), mat("#ffd95a", glow=1.1))


GORES = ("#ff8a6b", "#fff0d6", "#f7b84b", "#fff0d6")


def balloon():
    """A bear up early in a hot-air balloon."""
    seg, rows = 16, [(.24, .95), (.55, 1.25), (.84, 1.65), (.95, 2.05), (.86, 2.45), (.58, 2.78), (.2, 2.95)]
    v = [(r * math.cos(a), r * math.sin(a), z) for r, z in rows for a in (math.tau * i / seg for i in range(seg))]
    for i in range(seg):
        f = [(k * seg + i, k * seg + (i + 1) % seg, (k + 1) * seg + (i + 1) % seg, (k + 1) * seg + i) for k in range(len(rows) - 1)]
        used = sorted({q for a in f for q in a})
        add("gore", mesh("gore", [v[q] for q in used], [tuple(used.index(q) for q in a) for a in f]), mat(GORES[(i // 2) % 4], .04))
    cone(.2, .05, 2.95, 3.0, "#e0533c", seg); cone(.25, .22, .9, .97, "#e0533c", seg)
    for x in (-.24, .24):
        for y in (-.2, .2): pipe([(x * .85, y * .85, .95), (x, y, .42)], .012, "#6b4334", 4)
    box(-.3, .3, -.26, .26, 0, .4, mat("#c98a4f", .1), .04); box(-.33, .33, -.29, .29, .36, .43, mat("#a4663f", .1), .02)
    for z in (.12, .24): box(-.31, .31, -.27, .27, z, z + .025, mat("#a4663f", .1), .004)
    with at(0, -.03, .2): critter("bear", "#a8714c", "#e9c79d", arms=2, scarf="#3f7d72", size=1.05)
    with at(0, .0, .8): cone(.05, .003, 0, .16, lit("#ffb347", 5), 6)
    for i, x in enumerate((-.2, 0, .2)): 
        with at(x, -.3, .34, roll=180): cone(.055, .002, 0, .1, ("#4d7f86", "#d98a6a", "#3f7d72")[i], 3)


def paper_plane():
    """A mouse delivering a room link by paper plane."""
    white, fold = mat("#fff6e6", .03), mat("#e9d9ef", .03)
    nose, tail = (-1.25, 0, .2), 1.0
    def sheet(pts, m):
        o = add("wing", mesh("wing", pts, [tuple(range(len(pts)))]), m)
        s = o.modifiers.new("t", "SOLIDIFY"); s.thickness, s.offset = .025, 0
    for s in (-1, 1):
        sheet([nose, (tail, s * .1, .32), (tail, s * .95, .5)], white)
        sheet([nose, (tail, s * .1, .32), (tail, 0, -.14)], fold)
    with at(.35, 0, .27, turn=-62): critter("mouse", "#a9a0a0", "#f4e9f2", arms=1, scarf="#e0533c", size=1.15)
    with part("tails", (.62, 0, .6)):
        pipe([(.52, .02, .56), (.78, .05, .6), (1.0, .02, .55), (1.22, .05, .62)], .035, "#e0533c", 5)
    with at(.02, -.12, .3, turn=-50, tilt=24):  # The letter
        box(-.17, .17, -.012, .012, 0, .24, mat("#fffaf0"), .006)
        for q in (-1, 1): pipe([(q * .16, -.016, .23), (0, -.018, .11)], .006, "#b9a5c9", 4)
        with at(0, -.02, .12): ball(.032, "#e0533c")


def ramen():
    """Midnight ramen, with a duck in it."""
    lathe([(0, 0), (.42, 0), (.45, .1), (.62, .16), (1.0, .5), (1.12, .86), (1.02, .86), (.9, .56), (0, .5)], mat("#d9503f", .05), "bowl", 20)
    lathe([(1.075, .66), (1.1, .72), (1.13, .78)], mat("#fff0d6"), "band", 20)
    cone(1.0, 1.0, .66, .7, "#e8a04a", 20)
    for i in range(15):  # Noodles
        a, r = i * 2.4, .2 + .55 * ((i * .618) % 1)
        pipe([(r * math.cos(a + k * .55), r * math.sin(a + k * .55) * .95, .71 + .045 * math.sin(k * 2 + i)) for k in range(6)], .034, "#ffe2a0", 5)
    for x, y, t in ((.5, -.42, 20), (.72, -.1, 70)):  # Eggs
        with at(x, y, .75, turn=t, tilt=18): cone(.17, .16, 0, .06, "#fffaf0", 9); cone(.09, .08, .06, .075, "#ffab3d", 8)
    with at(-.62, -.38, .76, tilt=24, turn=-20):  # Fish cake
        cone(.17, .17, 0, .05, "#fffaf0", 12); pipe([(.09 * (1 - k / 14) * math.cos(k * .8), .09 * (1 - k / 14) * math.sin(k * .8), .056) for k in range(13)], .013, "#ff7fa3", 4)
    for i in range(3):
        with at(-.55 + i * .13, .62 - i * .02, .7, tilt=-14, roll=-8 + i * 6): box(-.17, .17, -.012, .012, 0, .52, mat("#27463f", .1), .004)
    for i in range(9):
        with at(.62 * math.cos(i * 1.9), .5 * math.sin(i * 1.9), .74): cone(.035, .035, 0, .03, "#6fbf5a", 6)
    for y in (-.05, .07): pipe([(.3, .55 + y, .82), (1.55, .2 + y * 1.6, 1.3)], .03, "#6b3a2c", 5)
    with part("duck", (-.05, -.1, .72)), at(-.05, -.08, .5, turn=24, size=1.35):
        birdie("#ffd44f", tall=.06)


def owl():
    """An owl who has been reading since dusk."""
    z = 0
    for i, (c, w, h, t) in enumerate((("#7a3b30", 1.0, .24, -6), ("#e0533c", .92, .2, 9), ("#3f7d72", .86, .22, -12), ("#ffb35c", .78, .18, 5))):
        with at(0, 0, z, turn=t):
            box(-w, w, -.62 * w, .62 * w, 0, h, mat(c, .05), .03); box(-w + .05, w + .012, -.62 * w - .012, .62 * w - .05, .035, h - .035, mat("#fff4dc", .04), 0)
        z += h
    with part("owl", (-.1, .05, z)), at(-.12, .08, z):
        brown, pale = "#9a6d4f", "#f3dcb8"
        lump([((0, 0, .26), (0, 0, .5), .27, .25)], lambda c, n: pale if c.y < -.1 and abs(c.x) < .16 and c.z < .42 else brown, 300, .03, 5, "owl")
        for s in (-1, 1):
            with at(s * .115, -.215, .55, tilt=82, turn=s * 10): cone(.115, .11, 0, .03, "#fff6e6", 10); cone(.05, .045, .03, .045, "#33203a", 8)
            with at(s * .115, -.25, .55, tilt=82, turn=s * 10): lathe([(.118, 0), (.135, .01), (.118, .02)], mat("#e0a640"), "glasses", 12)
            with at(s * .15, 0, .69, roll=s * 26): cone(.07, .004, 0, .16, brown, 4)
            lump([((s * .26, -.04, .42), (s * .27, -.12, .18), .09, .05)], shade(brown, .82), 60, .025, 4, "wing")
            with at(s * .1, -.2, .015): cone(.06, .05, 0, .03, "#f5922f", 5)
        with at(0, -.255, .47, tilt=110): cone(.04, .003, 0, .09, "#f5922f", 4)
    with at(-.12, -.42, z, tilt=0):  # An open book
        for s in (-1, 1):
            with at(0, 0, .03, roll=-s * 14): box(min(0, s * .3), max(0, s * .3), -.17, .17, 0, .03, mat("#fffaf0"), .006); box(min(0, s * .32), max(0, s * .32), -.19, .19, -.02, 0, mat("#2f5d57"), .004)
    with at(.52, .12, z):  # Reading lamp
        cone(.12, .1, 0, .04, "#3a2620", 9); pipe([(0, 0, 0), (.08, 0, .42), (-.14, -.1, .74)], .02, "#e0a640", 5)
        with at(-.18, -.12, .7, roll=20): cone(.15, .06, -.08, .08, "#e0a640", 9); cone(.11, .11, -.085, -.075, lit("#ffe9b0", 7), 9)
        lamp("POINT", (-.2, -.2, .52), "#ffb35c", 7, "lamp", .06)
