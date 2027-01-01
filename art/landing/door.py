"""The waiting room: one door in the sky, and a goose who takes the job seriously."""
from ornaments import *
from shelf import *



def doorway():
    frame = mat("#fff0d6", .05)
    with at(.15, .25, .02):
        box(-.68, -.5, -.12, .12, 0, 2.02, frame, .03); box(.5, .68, -.12, .12, 0, 2.02, frame, .03); box(-.74, .74, -.15, .15, 1.98, 2.18, frame, .04)
        box(-.5, .5, .1, .125, .04, 1.98, mat("#ffd58a", glow=3.2), 0)  # Warm light behind it
        for x, z, s in ((-.18, 1.1, 1), (.2, 1.42, .7), (.1, .62, .6)):
            with at(x, .085, z, tilt=90, roll=0): cone(.09 * s, .09 * s, 0, .008, "#fff4d8", 5)
        lamp("AREA", (0, .05, 1.0), "#ffbe6b", 26, "warm", size=(.8, 1.6), aim=(0, -3, .3))
        with part("door", (-.48, -.06, 0)), at(-.48, -.06, 0, turn=-34):
            box(0, .96, -.05, .05, .04, 1.96, mat("#a8432f", .06), .025)
            for z0, z1 in ((.18, .82), (.98, 1.3)):
                for x in (.12, .53): box(x, x + .31, -.066, -.04, z0, z1, mat("#bd5a40", .05), .02)
            with at(.48, -.06, 1.62, tilt=90): cone(.18, .18, 0, .03, "#fff0d6", 12); cone(.14, .14, .02, .036, lit("#ffd58a", 3), 12)
            with at(.86, -.1, .92): ball(.055, "#e0a640")
        pipe([(.0, -.13, 2.18), (0, -.13, 2.36), (0, -.4, 2.36), (0, -.4, 2.24)], .02, "#3a2620", 4)
        with at(0, -.4, 2.06): cone(.13, .06, 0, .16, "#e0a640", 10); 
        with at(0, -.4, 2.05): ball(.035, "#3a2620")
    box(-.42, .74, -.62, -.12, .03, .07, mat("#4d7f86", .1), .015); box(-.36, .68, -.56, -.18, .07, .076, mat("#6d9a98", .1), 0)
    with at(1.3, -.28, .05, turn=-24, size=1.55): birdie(tie="#e0533c")  # The goose
    with at(1.02, -.72, .05, turn=-8):  # Guest list on a stand
        cone(.12, .03, 0, .05, "#3a2620", 8); pipe([(0, 0, 0), (0, 0, .5)], .02, "#3a2620", 4)
        with at(0, 0, .52, tilt=-50): box(-.17, .17, -.02, .02, -.2, .2, mat("#2f5d57"), .015); box(-.14, .14, -.026, -.018, -.17, .15, mat("#fff4dc"), 0); [box(-.1, .08, -.031, -.025, z, z + .02, mat("#8a7560"), 0) for z in (-.1, -.03, .04, .09)]
    with part("guest", (-.95, -.5, .05)), at(-.95, -.5, .04, turn=42): critter("bunny", "#f7efe6", size=1.45, scarf="#ffb35c")
    with part("guest2", (-1.55, -.12, .05)), at(-1.55, -.12, .04, turn=34): critter("frog", "#86c06a", "#e6f2c4", size=1.3)
    with at(-.78, -.85, .04, turn=20):  # Suitcase
        box(-.18, .18, -.08, .08, 0, .26, mat("#a8553f", .08), .03); box(-.185, .185, -.085, .085, .1, .13, mat("#e0a640"), .005)
        pipe([(-.07, 0, .25), (-.07, 0, .32), (.07, 0, .32), (.07, 0, .25)], .015, "#3a2620", 4)
    with at(-1.05, .35, .04): street_lamp(.95)


def arriving(f, n):
    """The door swings open, then the bunny hops in, then the frog."""
    swing = min(1, f / 2.5)
    out = dict(door=((0, 0, 0), (0, 0, .55 - 1.5 * swing)))
    for name, start, x, y in (("guest", 1, 1.12, 1.35), ("guest2", 6, 1.7, .95)):
        t = min(1, max(0, (f - start) / 5))
        out[name] = ((x * t, y * t ** 1.6, .16 * abs(math.sin(math.pi * 2.5 * t))), (0, 0, 2.3 * min(1, t * 2)), .001 if t == 1 else 1 - .15 * t)
    return out


FRAMES = dict(door=arriving)


def build():
    shell("#46606a")
    with at(1.25, .62, 0, size=1.06): doorway()
    paper_lantern(3.35, .6, 2.78, .38, watts=36)
    with at(3.55, .9, 0): plant("bush", .24, .34, "#b9623a", 1.7, "#6f8a4c", group=3)
    with at(-3.4, .85, 0): stack_of_books(3, .7, .95)
    with at(-3.4, .6, .14, size=1.5): candle()
    with at(-1.95, -.1, .22, turn=18, size=.42): paper_plane()
    with at(-.75, 1.0, 2.75): hanging_plant(.9)
    fairy([(-5, .95, 3.1), (-2.6, .95, 3.35), (0, .95, 3.12), (2.4, .95, 3.35), (5, .95, 3.1)])
    dusk()
    pose(FRAMES)
