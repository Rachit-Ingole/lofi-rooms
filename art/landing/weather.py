"""The cloud machine: every switch is a sound."""
from ornaments import *
from shelf import *



FALL = int(os.environ["PATCH"].split(",")[1]) / int(os.environ["PATCH"].split(",")[2]) if os.environ.get("PATCH", "").startswith("rain") else 0


def machine():
    body, panel = mat("#7d4a2c", .06), mat("#fbe3bd", .05)
    with at(-.15, .2, .02):
        box(-1.15, 1.15, -.42, .45, 0, .78, body, .06)
        with at(0, -.36, .74, tilt=-52): box(-1.05, 1.05, -.05, .05, -.36, .3, panel, .03); \
            [(box(x - .035, x + .035, -.06, -.045, -.26, .2, mat("#5a3a2c"), .01), box(x - .1, x + .1, -.13, -.045, z - .05, z + .05, mat(c), .02)) for x, z, c in ((-.8, .1, "#5f9fa8"), (-.48, -.12, "#ffd34e"), (-.16, .04, "#ff8a4a"), (.16, -.02, "#d98a6a"))]; \
            [cone_at(x, z, c) for x, z, c in ((.55, .06, "#e0533c"), (.85, .06, "#3f7d72"))]
        for x in (-.9, .9):
            with at(x, 0, -.02): cone(.16, .13, 0, .08, "#3a2620", 8)
        # Funnel pipe up to the cloud
        pipe([(.55, .1, .76), (.55, .1, 1.05), (.38, .1, 1.22)], .12, "#e0a640", 9)
        with at(.34, .1, 1.26, roll=-46): cone(.13, .27, 0, .2, "#ffd27a", 10)
        with at(-.8, .1, .78): cone(.17, .17, 0, .3, "#a9e0e8", 10); cone(.19, .15, .3, .36, "#3a2620", 10)
        box(-.36, .16, -.02, .3, .78, .8, mat("#5a3a2c"), 0)
    with part("cloud", (-.1, .2, 2.05)), at(-.1, .2, 2.0):
        cloud([((-.75, 0, 0), (.75, 0, 0), .36, .36), ((-.4, 0, .22), (-.3, 0, .28), .4, .4), ((.25, 0, .3), (.35, 0, .3), .5, .46), ((-.85, 0, .02), (.9, 0, -.02), .28, .3)], "#ebe4d8", 520)
        for s in (-1, 1):  # A dozing face
            pipe([(s * .3, -.5, .1), (s * .22, -.52, .07), (s * .14, -.52, .1)], .018, "#4a2c28", 5)
            with at(s * .4, -.45, -.02, tilt=80, turn=s * 14): cone(.065, .055, 0, .02, "#f7a3b5", 7)
        pipe([(-.05, -.5, 0), (0, -.5, -.025), (.05, -.5, 0)], .012, "#4a2c28", 4)
    with part("rain", (0, .2, 1.6)):
        for i in range(26):
            with at(-.95 + 1.75 * ((i * .618) % 1), .02 + .4 * ((i * .37) % 1), 1.66 - .78 * ((i * .73 + FALL) % 1)): cone(.024, .003, 0, .14, mat("#a9d4e0", glow=.7), 5)
    with part("bolt", (.1, 0, 1.6)):
        v = [(0, 0), (.24, 0), (.13, -.24), (.3, -.24), (-.06, -.72), (.03, -.36), (-.12, -.36)]
        with at(-.12, -.06, 1.74): add("bolt", mesh("bolt", [(x, y, z) for y in (0, .07) for x, z in v], [tuple(range(7)), tuple(range(13, 6, -1))] + [(i, (i + 1) % 7 + 0, (i + 1) % 7 + 7, i + 7) for i in range(7)]), mat("#ffd94a", glow=1.5))
    with at(1.42, -.42, .02):  # A tiny fire in a brazier
        cone(.24, .3, .1, .26, "#3a2a28", 9); [pipe([(.16 * math.cos(a), .16 * math.sin(a), .14), (.25 * math.cos(a), .25 * math.sin(a), 0)], .025, "#3a2a28", 4) for a in (.5, 2.6, 4.7)]
        for t in (20, 80, 140):
            with at(0, 0, .27, turn=t): pipe([(-.2, 0, 0), (.2, 0, .03)], .04, "#8a5a3a", 5)
        with part("fire", (0, 0, .27)), at(0, 0, .26):
            cone(.17, .003, 0, .5, mat("#ff7a3c", glow=1.5), 6)
            with at(.02, -.09, 0, roll=5): cone(.11, .003, 0, .33, mat("#e0a640", glow=1.9), 5)
            with at(-.1, -.03, 0, roll=-14): cone(.09, .003, 0, .3, mat("#ff9a45", glow=1.6), 5)
    with part("cat", (-1.55, -.35, .05)), at(-1.52, -.42, .03, turn=22): critter("cat", "#554c58", "#d9cfd0", asleep=True, size=1.4)


def cone_at(x, z, c):
    with at(x, -.05, z, tilt=90): cone(.13, .11, 0, .09, c, 9)


FRAMES = dict(rain=lambda f, n: {}, bolt=lambda f, n: {}, fire=lambda f, n: dict(fire=((0, 0, 0), (0, .06 * math.sin(f * 2.1), .5 * f), (1 + .08 * math.sin(f * 2.1), 1, 1 + .16 * math.sin(f * 4.2)))),
              cat=lambda f, n: dict(cat=((0, 0, 0), (0, 0, 0), (1 - .02 * math.sin(math.tau * f / n), 1, 1 + .045 * math.sin(math.tau * f / n)))))


def build():
    shell("#566c64")
    with at(-1.55, .1, 0, turn=4): machine()
    for x in (-2.2, -1.1): pipe([(x, .3, 2.3), (x, .3, 3.7)], .008, "#d9c39a")
    with at(-3.75, 1.0, 2.75): hanging_plant(1.3)
    with at(3.15, .6, 0, size=.62): owl()
    with at(1.35, .95, 0): books(.8, .5, (.45, .7))
    fairy([(-5, .95, 3.35), (-3, .95, 3.1), (-.4, .95, 3.35), (1.8, .95, 3.12), (3.6, .95, 3.35), (5, .95, 3.2)])
    dusk(side=1)
    if patch() == "bolt": lamp("POINT", (-1.6, -.9, 1.5), "#ffe9a0", 120, "lamp", .3)
    if patch() == "fire": lamp("POINT", (-.1, -.7, .6), "#ff8a3c", 16, "lamp", .1)
    pose(FRAMES, hide=("rain", "bolt", "fire"))
