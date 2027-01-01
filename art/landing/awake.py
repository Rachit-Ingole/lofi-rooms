"""Morning. The giant cat is up, and the bowl is empty."""
from hero import *
from ornaments import balloon



def awake_cat():
    def paint(c, n):
        if c.y < -.35 and abs(c.x) < .5 - .2 * abs(c.z - 1.1) and .4 < c.z < 1.95: return PALE
        w = c.z * 1.5 + .2 * abs(c.x) + .1 * noise.noise(c * 2)
        if abs(c.x) > .55 and w % 1 < .36: return DARK
        return FUR
    lump([((0, .15, .85), (0, .05, 1.75), 1.02, .72), ((-.55, -.15, .5), (-.6, .1, .55), .58, .58), ((.55, -.15, .5), (.6, .1, .55), .58, .58)], paint, 1500, .055, 10, "body")
    for s in (-1, 1):
        lump([((s * .34, -.62, 1.25), (s * .33, -.86, .28), .27, .22), ((s * .33, -.9, .18), (s * .33, -1.02, .17), .23, .21)], lambda c, n: PALE if c.z < .42 else FUR, 260, .045, 6, "leg")
        lump([((s * .95, -.55, .17), (s * 1.0, -.95, .16), .24, .22)], lambda c, n: PALE if c.y < -.85 else FUR, 150, .045, 5, "foot")
    tail = [(.9, .7, .3), (1.6, .5, .3), (2.0, -.05, .32), (2.1, -.55, .5), (2.0, -.7, .95)]
    with part("tail", (.9, .7, .3)): lump([(tail[i], tail[i + 1], .26 - .015 * i, .25 - .015 * i) for i in range(4)], lambda c, n: PALE if c.z > .72 else DARK if (c.x * 1.6 - c.y) % 1 < .32 else FUR, 420, .05, 6, "tail")
    with part("head", (0, -.05, 2.2)), at(0, -.28, 2.62):
        with at(size=1.28):
            spot, line = head(asleep=False)
            for i, s in enumerate((-1, 1)):  # Eyes that say please, or eyes shut with joy. The pupils are added by the page, so they can look at you.
                mark(f"eye{i}", *spot(s * .295, .08, .02))
                if patch() == "smile": line([(s * (.295 + .15 * t), .125 - .1 * t * t) for t in (-1, -.75, -.5, -.25, 0, .25, .5, .75, 1)], .026, "#33201c")
                else: patch_on(spot, s * .295, .08, .168, "#fffaf0")
        with at(0, 0, .74):  # Somebody still lives up here
            lump([((-.2, .02, -.02), (.25, .02, -.02), .3, .3)], lambda c, n: GRASS, 160, .05, 4, "lawn")
            with at(.02, .0, .22, turn=-6): house(.42, .34, .32, "#f6e6cc", "#2f5d6b", 2)
            with at(-.33, .05, .18): pine(.5)
            with at(.38, .02, .16): tree(.36, "#8cc063")
    with at(0, -.12, 1.95, tilt=18):  # Headphones round the neck
        pipe([(.82 * math.cos(a), .72 * math.sin(a), .0) for a in (math.pi * i / 14 - .35 for i in range(18))], .085, "#f3e4c6", 8)
        for s in (-1, 1):
            with at(s * .74, -.42, -.04, turn=s * 32, tilt=74): cone(.3, .3, -.1, .02, "#fff1d6", 10); cone(.3, .26, .02, .16, "#e0533c", 10); cone(.16, .14, .16, .19, "#f7b267", 10)
    with at(-.0, -2.0, 0):  # The bowl
        lathe([(0, 0), (.7, 0), (.76, .04), (.58, .42), (.5, .42), (.46, .2), (0, .16)], mat("#4a8a80", .05), "bowl", 18)
        with at(0, -.665, .2, tilt=77):
            pipe([(-.16, 0, 0), (.12, 0, 0)], .022, "#fff0d6", 5); cone_fish()
    with part("snack", (0, -2.0, .3)):
        for i in range(17):
            a, r = i * 2.4, .1 * math.sqrt(i)
            with at(r * math.cos(a), -2.0 + r * math.sin(a), .22 + .14 * (1 - r / .45), turn=i * 50, tilt=i * 31): cone(.085, .085, -.03, .03, ("#c98544", "#e0a35c", "#d4683f")[i % 3], 6)


def cone_fish():
    for x in (-.06, .0, .06): pipe([(x, -.06, 0), (x, .06, 0)], .016, "#fff0d6", 4)
    with at(.16, 0, 0): cone(.075, .07, -.01, .02, "#fff0d6", 7)
    with at(-.18, 0, 0, turn=180): add("fin", mesh("fin", [(0, 0, .02), (.1, .08, .02), (.1, -.08, .02)], [(0, 2, 1)]), mat("#fff0d6"))


# full: the bowl is filled. smile: the eyes close.
FRAMES = dict(full=lambda f, n: {}, smile=lambda f, n: {}, tail=lambda f, n: dict(tail=((0, 0, 0), (0, .1 * math.sin(math.tau * f / n), .2 * math.sin(math.tau * f / n)))))


def build():
    backdrop(((0, "#ffd9a0"), (.34, "#ffd9a0"), (.46, "#f3b088"), (.6, "#c99aa8"), (.8, "#86a0bd"), (1, "#6f93b5")))
    town(((46, .5, 2.2, "#d0a096", 40, 1.4), (34, -.9, 1.5, "#b08a84", 48, 1.25), (24, -1.8, 1.0, "#877a72", 50, 1.05), (16, -2.3, .5, "#5f6a5a", 40, .85)), .12)
    frame()
    with at(-1.7, .35, 0, turn=5, size=.735): awake_cat()
    with at(3.85, .7, 0): plant("broad", .26, .42, "#4a8a80", 1.5, "#6f8a4c", group=3)
    with at(-4.0, .75, 0): plant("bush", .22, .32, "#b9623a", 1.5, "#6f8a4c", group=3)
    with at(-3.5, .9, 2.75): hanging_plant(1.0)
    with at(3.4, .4, 2.35, size=.36): balloon()
    pipe([(3.4, .4, 3.4), (3.4, .4, 3.7)], .008, "#d9c39a")
    with at(2.75, -.7, 0, size=2.2): mug("#a8432f")
    dusk("#a9c4e0", 1.5, 1.5, side=1)
    mark("steam", 2.75, -.7, .24)
    pose(FRAMES, hide=() if patch() == "full" else ("snack",))
