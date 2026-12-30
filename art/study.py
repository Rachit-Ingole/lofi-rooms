"""The study: a small attic room on a rainy night. Run through render.py."""
import math
from kit import *

WOOD, DARK, PALE = "#9a6242", "#6b4334", "#c8976a"
LONG_X, LONG_Y, LONG_Z = (1.2, 14, 14), (14, 1.2, 14), (14, 14, 1.2)
WALL = "#8492b4"
CAMERA = dict(loc=(0.05, -2.75, 1.62), aim=(1.52, 4, 1.13), lens=34.5)


# Points the site needs to find on the finished picture
ANCHORS = dict(window=(1.4, 4, 1.95), sill=(2.0, 3.9, 1.5), laptop=(1.34, 3.4, 1.0), mug=(1.86, 3.2, .9), record=(-1.04, 2.8, .72), recordx=(-.872, 2.8, .72), recordy=(-1.04, 2.968, .72),
               cat=(3.5, 2.12, .82), lamp=(.37, 3.78, 1.3), lantern=(3.0, 2.72, .25), shelf=(-1.5, 3.6, 1.9), monitor=(2.02, 3.65, 1.07), floor0=(-1.5, 2.36, 0), floor1=(2.9, 2.36, 0), head=(.94, 2.8, 1.25), neck=(.94, 2.8, 1.08))


def build():
    import time
    for part in (shell, window, desk, person, shelf, bed, records, wall_things, floor_things, lights, outside):
        t = time.time(); part(); print("PART", part.__name__, round(time.time() - t, 1))


def shell():
    x = -2.2
    while x < 4.7:
        y = -4 - rnd.uniform(0, 1.2)
        while y < 4:
            L = rnd.uniform(1.2, 2.0)
            box(x, x + 0.145, y, min(y + L, 4.05) - 0.004, -0.05, 0, mat("#8a5a44", 0.22, LONG_Y, 0.5), 0.004, "plank")
            y += L
        x += 0.149
    w = mat(WALL, 0.05)
    x0, x1, z0, z1 = 0.05, 2.75, 1.02, 2.62  # The window hole
    box(-2.3, x0, 4, 4.15, 0, 3.1, w, 0); box(x1, 4.7, 4, 4.15, 0, 3.1, w, 0)
    box(x0, x1, 4, 4.15, 0, z0, w, 0); box(x0, x1, 4, 4.15, z1, 3.1, w, 0)
    box(4.6, 4.75, -4, 4.1, 0, 3.1, w, 0); box(-2.4, -2.2, -4, 4.1, 0, 3.1, w, 0)
    box(-2.3, 4.7, -4, 4.1, 3.0, 3.1, mat("#76809f", 0.05), 0)
    for y in (3.2, 1.7, 0.2):
        box(-2.3, 4.7, y, y + 0.16, 2.84, 3.01, mat(DARK, 0.2, LONG_X), 0.015, "beam")
    trim = mat("#5d4a52", 0.1, LONG_X)
    box(-2.2, 4.6, 3.97, 4.0, 0, 0.13, trim); box(4.57, 4.6, -4, 4, 0, 0.13, trim)


def window():
    f = mat("#6d4a3f", 0.15, LONG_X)
    x0, x1, z0, z1 = 0.05, 2.75, 1.02, 2.62
    for a, b, c, d in ((x0 - .07, x1 + .07, z1 - .02, z1 + .08), (x0 - .07, x0 + .05, z0, z1), (x1 - .05, x1 + .07, z0, z1)):
        box(a, b, 3.93, 4.16, c, d, f, 0.012, "frame")
    box(x0 - 0.12, x1 + 0.12, 3.8, 4.16, z0 - 0.05, z0 + 0.01, f, 0.012, "sill")
    third = (x1 - x0) / 3
    for i in (1, 2):
        box(x0 + third * i - .04, x0 + third * i + .04, 4.0, 4.1, z0, z1, f, 0.01, "frame")
    for i in range(3):
        box(x0 + third * i + third / 2 - .013, x0 + third * i + third / 2 + .013, 4.03, 4.07, z0, z1, f, 0.004, "bar")
    for z in (1.55, 2.1):
        box(x0, x1, 4.03, 4.07, z - .013, z + .013, f, 0.004, "bar")
    # Curtains, tied back
    tube([(x0 - 0.35, 3.86, 2.76), (x1 + 0.35, 3.86, 2.76)], 0.016, mat("#3d3442", rough=.4), "rail", smooth_path=False)
    for side, edge in ((1, x0 - 0.3), (-1, x1 + 0.3)):
        def drape(u, v, side=side, edge=edge):
            z = 2.74 - v * 2.0
            w = 0.24 + 0.3 * abs(math.cos(min(v / 0.62, 1.35) * math.pi / 2)) ** 1.3
            return (edge + side * u * w, 3.86 + 0.045 * math.sin(u * 38 + 2 * v) * (0.5 + 0.5 * abs(v - .6)), z)
        cloth(drape, 70, 30, mat("#b9776a", 0.1, (20, 20, 1)), "curtain", 0.006, group=2)
        box(min(edge, edge + side * 0.27), max(edge, edge + side * 0.27), 3.79, 3.93, 1.47, 1.53, mat("#e0b060"), 0.01, "tie")
    # Things on the sill
    for x, k, r, h, c, s in ((0.24, "rosette", .055, .08, "#d08a5c", .8), (0.45, "bush", .05, .08, "#e8d6b0", .55), (2.35, "blade", .06, .09, "#5d8a9c", .38), (2.58, "rosette", .05, .07, "#c96f54", .7)):
        with at(x, 3.9, 1.03):
            plant(k, r, h, c, s, group=3)


def desk():
    top, leg = mat("#a56b45", 0.2, LONG_X, 0.45), mat("#7d4f38", 0.18, LONG_Z)
    x0, x1, y0, y1, z = -0.05, 2.55, 3.05, 3.92, 0.74
    box(x0, x1, y0, y1, z, z + .045, top, 0.01, "desktop")
    box(x0 + .03, x0 + .09, y0 + .05, y1 - .05, 0, z, leg, name="side")
    for i in range(3):
        a = 0.02 + i * 0.235
        box(1.88, 2.5, y0 + .04, y1 - .02, a, a + .225, leg, 0.01, "drawer")
        box(1.91, 2.47, y0 + .022, y0 + .05, a + .015, a + .21, mat("#96603f", 0.2, LONG_X), 0.01, "front")
        with at(2.19, y0 + .012, a + .11, tilt=90):
            lathe([(0, .012), (.012, .012), (.017, 0), (.01, -.012)], mat("#d8b070", rough=.3), "knob")
    # Laptop
    dark, lit = mat("#5b6379", 0.05, rough=.4), mat("#cfe9ff", glow=2.6)
    with at(1.4, 3.36, z + .046, turn=-36):
        box(-.19, .19, -.13, .13, 0, .016, dark, .006, "laptop")
        for r in range(5):
            for c in range(13):
                box(-.17 + c * .0262, -.149 + c * .0262, -.02 + r * .024, -.001 + r * .024, .015, .0195, mat("#262a3a"), .002, "key", group=5)
        with at(0, .13, .012, tilt=-16):
            box(-.19, .19, 0, .012, 0, .25, dark, .006, "lid")
            box(-.178, .178, -.0015, .001, .012, .24, lit, 0, "screen", group=4).lightgroup = "screen"
    # Second screen, a mug, papers, pens
    with at(2.02, 3.66, z + .045, turn=-22):
        lathe([(0, 0), (.1, 0), (.1, .01), (.02, .018), (.016, .14)], dark, "stand")
        box(-.27, .27, -.01, .025, .12, .46, dark, .01, "monitor")
        box(-.255, .255, -.012, -.009, .135, .445, mat("#23304f", 0), 0, "monitor-screen", group=6)
        for i, (a, b, c) in enumerate(((.0, .2, "#8fd0c0"), (.03, .3, "#e8c27a"), (.03, .17, "#c9d6ff"), (.06, .25, "#e58a6b"), (.03, .33, "#8fd0c0"), (.0, .12, "#c9d6ff"), (.03, .26, "#e8c27a"), (.0, .22, "#c9d6ff"))):
            o = box(-.235 + a, -.235 + b, -.014, -.0125, .41 - i * .033, .42 - i * .033, mat(c, glow=2.2), 0, "code", group=6); o.lightgroup = "screen"
    with at(1.86, 3.2, z + .045, turn=30):
        lathe([(0, 0), (.036, 0), (.042, .01), (.042, .095), (.037, .095), (.036, .02), (0, .02)], mat("#e8d6b0", .06), "mug")
        lathe([(0, .08), (.037, .08)], mat("#4a2c20", rough=.2), "coffee")
        tube([(.04, 0, .078), (.075, 0, .075), (.075, 0, .03), (.04, 0, .025)], .007, mat("#e8d6b0", .06), "handle")
    with at(.42, 3.4, z + .046, turn=-9):
        for i in range(4):
            with at(0, 0, i * .002, turn=i * 5):
                box(-.105, .105, -.148, .148, 0, .0015, mat("#efe6d2"), 0, "paper")
        for i in range(9):
            box(-.08, .02 + rnd.uniform(0, .06), .1 - i * .022, .103 - i * .022, .0085, .0092, mat("#6a7390"), 0, "writing")
        tube([(.05, -.1, .014), (.1, .04, .014)], .0045, mat("#d06a4a"), "pen", smooth_path=False)
    with at(.12, 3.7, z + .045):
        lathe([(0, 0), (.042, 0), (.042, .11), (.037, .11), (.037, .01), (0, .01)], mat("#5d8a7c"), "jar")
        for c in ("#d99a4e", "#c96f54", "#e8d6b0", "#4c6e8a", "#7d5a78"):
            tube([(rnd.uniform(-.015, .015), rnd.uniform(-.015, .015), .02), (rnd.uniform(-.05, .05), rnd.uniform(-.03, .03), rnd.uniform(.16, .21))], .0045, mat(c), "pencil", smooth_path=False)
    with at(.86, 3.72, z + .046, turn=12):
        t = stack_of_books(3, .15, .21)
    with at(2.42, 3.4, z + .046, turn=8):
        stack_of_books(4, .17, .23)
        with at(0, 0, .15):
            plant("bush", .045, .07, "#c96f54", .5, group=3)
    # Lamp: arm and shade
    metal = mat("#e0a94e", 0.08, rough=.35)
    with at(.22, 3.72, z + .045, turn=180):
        lathe([(0, 0), (.085, 0), (.085, .014), (.02, .028)], metal, "lamp-base")
        tube([(0, 0, .02), (.13, 0, .3)], .009, metal, "arm", smooth_path=False)
        tube([(.13, 0, .3), (-.13, -.06, .56)], .009, metal, "arm", smooth_path=False)
        with at(-.15, -.065, .55, roll=24):
            lathe([(.016, .06), (.03, .05), (.05, .02), (.105, -.07), (.1, -.07), (.045, .015), (0, .03)], metal, "shade")
            lathe([(0, .0), (.024, -.018), (.028, -.04), (.018, -.06), (0, -.066)], mat("#ffd9a0", glow=14), "bulb", seg=16).lightgroup = "lamp"
            lamp("POINT", (0, 0, -.08), "#ffae5c", 34, "lamp", .035)


def person():
    hood, skin, hair = mat("#e9dcc3", .08), mat("#f0b48e", .04), mat("#3b2a3a", .16, (30, 30, 3))
    with at(.94, 2.8, 0, turn=-36):
        # Chair
        seat, metal = mat("#5a4660", .1), mat("#2f3044", .05, rough=.4)
        with at(0, -.03, .44):
            pillow(.5, .48, .13, seat, "seat")
        with at(0, -.31, .82, tilt=82):
            pillow(.44, .42, .1, seat, "chair-back")
        tube([(0, -.25, .4), (0, -.38, .5), (0, -.36, .78)], .02, metal, "spine")
        tube([(0, 0, .1), (0, 0, .42)], .028, metal, "post", smooth_path=False)
        for i in range(5):
            a = i * 2 * math.pi / 5 + .3
            tube([(0, 0, .12), (.27 * math.cos(a), .27 * math.sin(a), .07)], .018, metal, "foot", smooth_path=False)
            with at(.27 * math.cos(a), .27 * math.sin(a), .032, turn=math.degrees(a), roll=90):
                lathe([(0, -.016), (.03, -.016), (.03, .016), (0, .016)], metal, "wheel")
        # Body leaning a little towards the desk
        blob([((0, -.06, .52), (0, 0, .8), .165, .16), ((0, 0, .8), (0, .04, 1.0), .16, .125), ((-.1, .03, 1.02), (.1, .03, 1.02), .075, .075),
              ((-.17, .03, 1.0), (-.27, .13, .8), .066, .058), ((-.27, .13, .8), (-.12, .48, .82), .056, .043),
              ((.17, .03, 1.0), (.28, .14, .8), .066, .058), ((.28, .14, .8), (.13, .48, .82), .056, .043)], hood, .014, 10, "hoodie", group=7)
        blob([((-.1, -.06, 1.075), (.1, -.06, 1.075), .05, .05), ((-.08, -.1, 1.02), (.08, -.1, 1.02), .05, .05)], hood, .012, 8, "hood", group=7)
        for s in (-1, 1):
            blob([((s * .11, .5, .825), (s * .09, .58, .822), .03, .022)] + [((s * .09 + d, .57, .822), (s * .085 + d * 1.3, .63, .812), .0095, .008) for d in (-.024, -.008, .008, .024)], skin, .005, 3, "hand", group=8)
            blob([((s * .09, .0, .56), (s * .13, .4, .55), .085, .066), ((s * .13, .4, .55), (s * .13, .3, .12), .06, .045)], mat("#46587a", .1), .015, 6, "leg")
            blob([((s * .13, .26, .05), (s * .14, .42, .045), .045, .04)], mat("#e8d6b0", .06), .01, 4, "sock")
        # Head
        with at(0, .045, 1.25, tilt=-9):
            blob([((0, 0, -.13), (0, .005, 0), .045, .05), ((0, .01, 0), (0, .02, .03), .098, .1)], skin, .01, 4, "head", group=9)
            strands = [((0, -.012, .035), (0, -.012, .055), .122, .118)]
            for i in range(26):
                a = math.pi * (1.0 + (i / 25) * 1.0) if True else 0
                a = math.radians(158 + i * (224 / 25))
                r, low = .112, -.115 + .018 * math.sin(i * 2.1)
                strands.append(((r * math.cos(a), r * math.sin(a), .04), (r * 1.1 * math.cos(a), r * 1.1 * math.sin(a) - .004, low), .03, .013))
            blob(strands, hair, .0065, 3, "hair", group=9)
            band, cup = mat("#f0e2c8", .05, rough=.4), mat("#e0533c", .06, rough=.45)
            tube([(.142 * math.cos(a), .01, .035 + .142 * math.sin(a)) for a in (math.pi * i / 12 for i in range(13))], .011, band, "band", group=9)
            for s in (-1, 1):
                with at(s * .135, .012, .015, roll=s * 90):
                    lathe([(0, .036), (.034, .034), (.046, .02), (.047, 0), (.04, -.012), (0, -.012)], cup, "earcup", group=9)


def shelf():
    w = mat(WOOD, .2, LONG_Z)
    with at(-2.0, 3.6, 0):
        W, H, D = 1.62, 2.35, .38
        box(0, .035, 0, D, 0, H, w); box(W - .035, W, 0, D, 0, H, w); box(0, W, D - .02, D, 0, H, mat("#5a3a33", .1), 0)
        zs = [.06, .5, .9, 1.28, 1.65, 2.0, H - .035]
        for z in zs:
            box(.0, W, .0, D, z, z + .032, mat(WOOD, .2, LONG_X), .006, "board")
        box(.8, .83, .02, D, .5, 1.65, w)
        def on(i, x):
            return at(x, .06, zs[i] + .034)
        with on(0, .06): books(.55, .22, (.24, .34))
        for x in (.66, 1.12):
            with at(x, .02, zs[0] + .034):
                box(0, .42, .0, .3, 0, .3, mat("#b98d5a", .12, (30, 30, 30)), .02, "basket")
                box(.15, .27, -.006, .0, .19, .22, mat("#5a3a33"), .004, "handle")
        with on(1, .06): books(.7)
        with on(1, .87): books(.34, tall=(.2, .3))
        with on(1, 1.36):
            with at(.08, .1): plant("rosette", .07, .1, "#e8d6b0", .9, group=3)
        with on(2, .06): books(.3)
        with on(2, .4):
            stack_of_books(3, .2, .22)
            with at(.0, .1, .11): lathe([(0, 0), (.04, 0), (.055, .05), (.03, .1), (.016, .13), (.022, .15)], mat("#5d8a9c", .1, rough=.3), "vase")
        with on(2, .87): books(.62)
        with on(3, .08):  # A small radio
            box(0, .32, .02, .16, 0, .2, mat("#c96f54", .06), .025, "radio")
            for i in range(7): box(.03, .16, .012, .022, .04 + i * .02, .048 + i * .02, mat("#3a2b30"), 0, "grille")
            with at(.24, .02, .13, tilt=90): lathe([(0, .006), (.04, .006), (.045, 0)], mat("#f0e2c8"), "dial")
            tube([(.28, .1, .2), (.36, .1, .42)], .003, mat("#cfd3de", rough=.3), "aerial", smooth_path=False)
        with on(3, .5): books(.27)
        with on(3, .87): books(.42)
        with on(3, 1.44): 
            with at(0, .1): plant("trail", .075, .11, "#d99a4e", .55, group=3)
        with on(4, .06): books(.5, tall=(.16, .24))
        with on(4, .75):  # Camera and a globe
            box(-.06, .08, .05, .1, 0, .09, mat("#3a3f55"), .01, "camera")
            with at(.01, .05, .045, tilt=90): lathe([(0, .05), (.026, .05), (.03, 0)], mat("#1f2233", rough=.3), "lens")
        with on(4, 1.02):
            with at(.08, .1): 
                lathe([(0, 0), (.06, 0), (.05, .015), (.012, .025), (.01, .06)], mat("#d8b070"), "globe-stand")
                with at(0, 0, .15): lathe([(.092 * math.sin(math.pi * i / 14), -.092 * math.cos(math.pi * i / 14)) for i in range(15)], mat("#4f8296", .35), "globe")
        with on(4, 1.25): books(.32, tall=(.18, .27))
        with on(5, .1): books(.35, tall=(.16, .22))
        with on(5, .62):
            with at(0, .1): plant("rosette", .055, .08, "#c96f54", .7, group=3)
        with on(5, .8): books(.55, tall=(.16, .25))
        with at(.3, .2, H): plant("trail", .12, .17, "#e8d6b0", 1.25, "#5f9a5c", group=3)
        with at(1.2, .2, H): plant("bush", .1, .14, "#7d5a78", 1.0, "#3f7d5a", group=3)
        with at(.75, .2, H):
            box(-.17, .14, -.13, .13, 0, .2, mat("#b98d5a", .1), .01, "box")


def bed():
    w = mat(WOOD, .2, LONG_Y)
    x0, x1, y0, y1, top = 3.18, 4.58, .55, 3.95, .52
    box(x0, x1, y0, y1, .04, top - .08, w, .012, "bed")
    for i in range(3):
        a = y0 + .06 + i * 1.12
        box(x0 - .02, x0 + .01, a, a + 1.05, .09, .37, mat("#b27850", .18, LONG_Y), .012, "bed-drawer")
        with at(x0 - .028, a + .52, .23, roll=-90): lathe([(0, .012), (.014, .012), (.018, 0)], mat("#d8b070", rough=.3), "knob")
    with at((x0 + x1) / 2, (y0 + y1) / 2, top + .02):
        o = box(-.68, .68, -1.68, 1.68, -.12, .11, mat("#e6dac6", .06), .06, "mattress")
    def quilt(u, v):
        y = y0 - .03 + v * 2.15
        s = u * 1.75
        fold = .018 * math.sin(y * 9 + s * 3) + .014 * noise.noise(Vector((s * 3, y * 3, 1)))
        if s < 1.4:
            return (x1 - s, y, top + .15 + fold)
        d = s - 1.4
        return (x0 - .035 - .02 * math.sin(y * 13) * d * 3, y, top + .15 - d + fold * (1 - d))
    cloth(quilt, 60, 70, mat("#c96f54", .1, pattern="quilt", scale=1), "quilt", .035, uv_scale=(4.5, 5.5))
    with at(3.85, 2.72, top + .17, tilt=0):
        def throw(u, v): return (-.66 + u * 1.32, -.1 + v * .34 + .02 * math.sin(u * 9), .03 + .03 * math.sin(v * math.pi) + .012 * math.sin(u * 26))
        cloth(throw, 50, 12, mat("#efe0c4", .08), "fold", .05)
    for x, y, z, tn, tl, w1, m in ((4.2, 3.62, .5, 4, 62, .62, mat("#efe3cd", .05)), (3.55, 3.66, .5, -4, 64, .6, mat("#9fb0cf", .05)),
                              (3.92, 3.42, .42, 12, 58, .46, mat("#d99a4e", .06, pattern="stripe", color2="#f3dcae", scale=1.4)), (3.46, 3.33, .34, -16, 50, .4, mat("#4c6e8a", .06, pattern="check", color2="#6b90ab", scale=6)), (4.32, 3.22, .36, 24, 46, .4, mat("#c96f54", .08))):
        with at(x, y, top + z - .08, turn=tn, tilt=tl): pillow(w1, w1 * .72, .2, m)
    # Cat, curled up asleep on the quilt with its face to the room
    fur, dark, pale = mat("#e0924a", .12, (5, 5, 5)), mat("#a85a2c", .1), mat("#f8e8cc", .05)
    with at(3.5, 2.12, top + .165, turn=-38, size=.86):
        spine = [(.2 * math.cos(a) * 1.05, .125 * math.sin(a) + .03, .1 + .028 * math.sin(a)) for a in (math.radians(d) for d in range(-18, 200, 20))]
        size = [.075, .095, .108, .112, .11, .105, .098, .09, .085, .08, .07]
        blob([(spine[i], spine[i + 1], size[i], size[i + 1]) for i in range(10)] + [((-.08, .02, .07), (.1, .02, .07), .085, .09)], fur, .009, 10, "cat", group=10)
        for i in (2, 3, 4, 5, 6):  # Stripes over the back
            c, q = spine[i], size[i] * .97
            out = Vector((c[0], c[1] - .03, 0)).normalized()
            tube([Vector(c) + out * q * math.cos(e) + Vector((0, 0, q * math.sin(e))) for e in (.35, .75, 1.15, 1.55, 1.95)], .011, dark, "stripe", group=10)
        with at(-.13, -.105, .095, turn=8, roll=-7):
            blob([((-.018, .01, .004), (.018, .01, .004), .07, .07), ((0, -.052, -.02), (0, -.055, -.02), .034, .034)], fur, .006, 6, "cat-head", group=10)
            blob([((-.014, -.066, -.028), (.014, -.066, -.028), .021, .021)], pale, .004, 3, "muzzle", group=10)
            for q in (-1, 1):
                with at(q * .048, .012, .05, roll=q * 20): lathe([(.031, -.004), (.024, .022), (.004, .06), (0, .062)], fur, "ear", 14, group=14)
                with at(q * .048, -.002, .052, roll=q * 20): lathe([(.018, 0), (.013, .02), (0, .044)], mat("#e79a86"), "ear-in", 12, group=10)
                tube([(q * .052, -.058, .004), (q * .038, -.069, -.005), (q * .022, -.074, .001)], .0032, mat("#3a2018"), "eye", group=15)
                for w in (-.006, .004): tube([(q * .03, -.082, -.026 + w), (q * .085, -.08, -.03 + w * 3)], .0009, pale, "whisker", smooth_path=False, group=10)
            for x in (-.02, 0, .02): tube([(x, -.054, .05), (x * .9, -.035, .068), (x * .8, -.008, .076)], .005, dark, "mark", group=10)
            blob([((0, -.088, -.02), (0, -.089, -.02), .007, .007)], mat("#d0705f"), .0025, 1, "nose", group=15)
        tube([(.19, -.02, .07), (.2, -.14, .05), (.08, -.21, .045), (-.05, -.215, .04), (-.12, -.2, .035)], .034, fur, "tail", group=16)
        blob([((-.09, -.212, .04), (-.15, -.188, .035), .036, .024)], pale, .005, 4, "tail-tip", group=16)


def records():
    w = mat(WOOD, .2, LONG_Y)
    with at(-.42, 2.55, 0, turn=90):  # Low cabinet in front of the shelf
        box(0, .5, 0, 1.75, .1, .6, w, .012, "cabinet")
        for y in (.03, .6, 1.17):
            box(-.03, .005, y, y + .55, .13, .57, mat("#b27850", .18, LONG_Z), .012, "door")
            with at(-.034, y + (.08 if y > 1 else .47), .36, roll=-90): lathe([(0, .012), (.012, .012), (.016, 0)], mat("#d8b070", rough=.3), "knob")
        for y in (.1, 1.6):
            for x in (.03, .42): box(x, x + .05, y, y + .05, 0, .1, mat(DARK))
        with at(.25, .62, .6, turn=90):
            box(-.2, .26, -.19, .19, 0, .1, mat("#a8553f", .1, LONG_X, .4), .015, "turntable")
            with at(-.02, .0, .102):
                lathe([(0, .008), (.055, .008), (.055, .007), (.165, .007), (.168, 0)], mat("#20202c", .05, rough=.25), "record", group=11)
                lathe([(0, .0095), (.052, .0095)], mat("#e0a94e"), "label", group=11)
            tube([(.2, .13, .145), (.2, -.05, .145), (.11, -.1, .125)], .006, mat("#d5d9e2", rough=.25), "tonearm")
            with at(.2, .13, .1): lathe([(0, .05), (.022, .05), (.026, 0)], mat("#d5d9e2", rough=.25), "pivot")
        with at(.1, 1.08, .6, turn=90):
            for i in range(9):
                with at(0, .02 * i, 0, tilt=-9): box(-.155, .155, 0, .008, 0, .31, mat(rnd.choice(BOOKS)), .001, "sleeve")
        with at(.25, 1.5, .6): plant("broad", .11, .17, "#5d7a9c", .72, "#4a8a78", group=3)
        with at(.16, .16, .6):
            lathe([(0, 0), (.045, 0), (.045, .07), (.04, .072), (.038, .06), (0, .06)], mat("#e6cfa2", .05), "candle-jar")


def wall_things():
    # Pinboard, right of the window
    with at(3.42, 3.99, 1.78):
        box(-.34, .34, -.03, 0, -.27, .27, mat("#6d4a3f", .15, LONG_X), .01, "board-frame"); box(-.31, .31, -.034, -.02, -.24, .24, mat("#c39a6b", .2), 0, "cork")
        for x, z, s, c, r in ((-.2, .08, .1, "#efe6d2", 4), (-.05, .1, .09, "#e8c27a", -6), (.12, .06, .13, "#9fb0cf", 3), (-.18, -.1, .11, "#d98a78", -4), (.0, -.09, .09, "#efe6d2", 7), (.19, -.13, .09, "#8fb59a", -5)):
            with at(x, -.036, z, roll=r):
                box(-s / 2, s / 2, -.003, 0, -s * .6, s * .6, mat(c), 0, "note")
                blob([((0, -.008, s * .5), (0, -.012, s * .5), .008, .008)], mat("#d9604a"), .003, 1, "pin")
    # Right wall: pictures and a shelf
    with at(4.595, 2.55, 2.0, turn=90):
        for x, z, a, b, c1, c2 in ((-.55, .02, .42, .56, "#2f4a6b", "#e8a05c"), (.02, .12, .34, .34, "#c96f54", "#f0dcb4"), (.03, -.24, .3, .24, "#5d8a7c", "#f0dcb4"), (.5, .0, .38, .5, "#e8d6b0", "#7d5a78")):
            box(x - a / 2, x + a / 2, .0, .025, z - b / 2, z + b / 2, mat(DARK, .1), .006, "picture-frame")
            box(x - a / 2 + .025, x + a / 2 - .025, -.004, .01, z - b / 2 + .025, z + b / 2 - .025, mat(c1, .1), 0, "picture")
            with at(x, -.005, z + .02, tilt=90): lathe([(0, 0), (min(a, b) * .22, 0)], mat(c2, .05), "sun")
    with at(4.58, 1.1, 1.72, turn=90):
        box(-.6, .6, 0, .22, 0, .03, mat(WOOD, .2, LONG_X), .006, "shelf")
        with at(-.55, -.02, .03): books(.4, .16)
        with at(.02, .0, .03): plant("trail", .08, .12, "#c96f54", .75, group=3)
        with at(.35, .0, .03): plant("blade", .075, .11, "#e8d6b0", .42, group=3)
    # Hanging plants
    for x, y, z, k, c, s, g in ((-.18, 2.95, 1.98, "trail", "#d9b48a", .95, "#5f9a5c"), (2.92, 3.45, 2.12, "trail", "#8d6a86", .8, "#7fb069")):
        with at(x, y, z):
            plant(k, .13, .16, c, s, g, group=3)
            for i in range(3):
                a = i * 2.1
                tube([(.135 * math.cos(a), .135 * math.sin(a), .12), (0, 0, .62), (0, 0, 2.9 - z)], .004, mat("#d9c8a4"), "cord", smooth_path=False)
    # Fairy lights along the beam and down the right wall
    pts = []
    for i in range(27):
        t = i / 26
        pts.append((-1.9 + t * 6.3, 3.1, 2.82 - .13 * abs(math.sin(t * math.pi * 4.5)) - .02))
    tube(pts, .005, mat("#2a2a38"), "wire")
    for i, (x, y, z) in enumerate(pts[1:-1]):
        with at(x, y - .01, z - .045):
            lathe([(0, .035), (.011, .034), (.012, .015)], mat("#2a2a38"), "socket", 12)
            lathe([(.01, .016), (.024, -.008), (.022, -.026), (0, -.042)], mat("#ffcf85", glow=9), "fairy", 14, group=12).lightgroup = "fairy"
            if i % 3 == 0: lamp("POINT", (0, -.05, -.05), "#ffb765", 3, "fairy", .05)


def floor_things():
    def rug(u, v): return (.1 + u * 2.75, .35 + v * 2.0, .012 + .004 * noise.noise(Vector((u * 6, v * 6, 0))))
    cloth(rug, 40, 30, mat("#d8c3a8", .08, pattern="grid", color2="#8a5866", scale=1), "rug", .014, uv_scale=(4.5, 3.3))
    for x in (.08, 2.86):
        for i in range(48):
            y = .36 + i * 1.98 / 47
            tube([(x, y, .012), (x + (.07 if x > 1 else -.07), y + rnd.uniform(-.015, .015), .006)], .005, mat("#e6d5b8"), "fringe")
    with at(2.98, 1.62, .0, turn=20): stack_of_books(5, .22, .29)
    with at(1.75, 1.98, .02, turn=-28):  # Open book
        for s in (-1, 1):
            def page(u, v, s=s): return (s * u * .16, -.11 + v * .22, .012 + .022 * math.sin(u * math.pi * .9))
            cloth(page, 12, 2, mat("#f0e6d0", .04), "page", .008)
        box(-.17, .17, -.118, .118, 0, .006, mat("#4c6e8a"), .003)
    with at(2.3, 1.55, .02, turn=35):
        with at(0, 0, .07): pillow(.55, .55, .2, mat("#7d5a78", .08, pattern="stripe", color2="#c9a0b4", scale=1.6), "floor-cushion")
    for i, (x, y, t) in enumerate(((.12, 2.02, 24), (.3, 1.95, 8))):  # Slippers
        with at(x, y, .02, turn=t):
            blob([((0, -.08, .012), (0, .06, .014), .036, .042)], mat("#e8d6b0", .06), .008, 3, "sole")
            blob([((0, .03, .035), (0, .07, .03), .042, .036)], mat("#c97a6a", .08), .008, 3, "slipper")
    with at(2.86, 3.55, 0): plant("broad", .17, .3, "#d8b48c", 1.18, "#3f7d5a", group=3)
    # Close to the camera, for depth
    with at(-.98, .42, 0, size=1.05): plant("broad", .17, .28, "#c96f54", 1.05, "#3f7d5a", group=3)
    with at(2.75, -.35, .0, size=1.1): plant("blade", .16, .26, "#5d7a9c", .92, "#4a8a78", group=3)
    # Paper lamp on the floor beside the bed
    with at(3.0, 2.72, 0):
        lathe([(0, 0), (.1, 0), (.1, .02), (0, .02)], mat(DARK), "lantern-base")
        o = lathe([(.05, .03)] + [(.05 + .1 * math.sin(math.pi * i / 14) + (.004 if i % 2 else 0), .03 + .4 * i / 14) for i in range(15)], mat("#ffb869", glow=1.5), "lantern", group=13); o.lightgroup = "lantern"
        lamp("POINT", (-.24, -.1, .3), "#ff9a4c", 7, "lantern", .14)


def lights():
    lamp("AREA", (1.4, 4.9, 2.7), "#7f9dff", 170, "sky", size=(3.6, 2.4), aim=(1.4, 1.4, .3))
    lamp("AREA", (.6, -3.4, 2.7), "#7f8ae0", 150, "sky", size=(5, 1.6), aim=(1.6, 3, .8))
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#4a55a0"); w.node_tree.nodes["Background"].inputs[1].default_value = .55
    w.lightgroup = "sky"


def outside():
    """Only marks where the window is, and gives it something to reflect. city.py draws the real view."""
    sky = add("sky", mesh("sky", [(-14, 30, -8), (18, 30, -8), (18, 30, 14), (-14, 30, 14)], [(0, 1, 2, 3)]), mat("#2b3b78", glow=.55), group=1)
    sky.lightgroup = "city"
