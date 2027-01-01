"""Everyone rides the same record."""
from shelf import *

FRAMES = dict(spin=lambda f, n: dict(spin=((0, 0, .025 * abs(math.sin(math.tau * 2 * f / n))), (0, 0, -math.tau * f / n))))


def player():
    wood = mat("#a2502f", .14, (1.2, 14, 14), .45)
    box(-1.75, 1.75, -1.3, 1.3, -.02, .42, wood, .07)
    box(-1.68, 1.68, -1.23, 1.23, .42, .47, mat("#ecd3a2", .05), .03)
    for x in (-1.4, 1.4):
        for y in (-1, 1):
            with at(x, y, -.12): cone(.16, .2, 0, .12, "#3a2620", 8)
    with at(-.38, 0, .47): cone(1.13, 1.13, 0, .035, "#c9b79a", 28)
    with part("spin", (-.38, 0, .5)), at(-.38, 0, .51):
        cone(1.06, 1.06, 0, .045, "#241d26", 32)
        for r in (1.0, .86, .72, .58, .46): lathe([(r, .046), (r - .035, .05), (r - .07, .046)], mat("#3a2a28", rough=.5), "groove", 32)
        with at(0, 0, .05): cone(.36, .36, -.01, .012, "#ffb35c", 20); cone(.27, .27, .005, .02, "#fff0d6", 20); cone(.05, .03, .01, .09, "#4a3a34", 8)
        for i, k in enumerate((dict(kind="cat", colour="#ee9a4f", phones="#e0533c"), dict(kind="bunny", colour="#f7efe6", phones="#4d7f86"), dict(kind="bear", colour="#a8714c", belly="#e9c79d", phones="#f2b84b"), dict(kind="frog", colour="#86c06a", belly="#e6f2c4", phones="#b76ad0"), dict(kind="fox", colour="#e0683f", phones="#3f7d72"))):
            a = math.tau * i / 5 - 1.2
            with at(.74 * math.cos(a), .74 * math.sin(a), .05, turn=math.degrees(a) + 90): critter(arms=2 if i in (0, 3) else 0, size=1.12, **k)
    with at(1.25, .82, .47):
        cone(.26, .24, 0, .12, "#4a3a34", 12); cone(.13, .13, .12, .34, "#f3e4c6", 10)
    with at(1.25, .82, .72):
        pipe([(0, .22, 0), (0, -.9, 0), (-.34, -1.35, -.02)], .045, "#f3e4c6", 6)
        with at(0, .28, 0, tilt=90): cone(.12, .12, -.1, .1, "#4a3a34", 8)
        with at(-.37, -1.39, -.05, turn=-37): box(-.08, .08, -.14, .12, -.05, .05, mat("#e0533c"), .015)
    for i, c in enumerate(("#e0533c", "#ffb35c")):
        with at(1.05 + i * .4, -.98, .47): cone(.14, .12, 0, .13, c, 9); box(-.015, .015, -.12, 0, .13, .145, mat("#fff0d6"), 0)


def build():
    shell("#5a7058")
    with at(1.55, -.25, .16, turn=-9, size=.98): player()
    paper_lantern(3.05, .5, 2.72, .46, watts=46)
    # Sleeves leaning on the wall, a trailing plant above, a mug that is still hot
    for i, c in enumerate(("#2f5d57", "#c4532f", "#d9a441", "#7a3b30", "#e9d3a4")):
        with at(-.62 + i * .035, 1.02 + i * .1, .0, tilt=-8, turn=4 - i * 2): box(-.62, .62, 0, .03, 0, 1.24, mat(c, .12), .008, "sleeve")
    with at(-.62, 1.0, .62, tilt=82): cone(.36, .36, 0, .012, "#e9b85a"); cone(.2, .2, .012, .02, "#7a3b30")
    with at(.35, .9, 2.6): hanging_plant(1.7)
    with at(-1.28, -.85, 0, size=2.6): mug("#3f6f6a")
    mark("steam", -1.28, -.85, .27)
    with at(-3.35, .85, 0): books(1.3, .5, (.75, 1.15))
    with at(-3.55, .1, 0): plant("bush", .24, .32, "#c98a4f", 1.5, "#6f8a4c", group=3)
    fairy([(-5, .9, 3.3), (-3.2, .9, 3.02), (-1.2, .9, 3.3), (1.0, .9, 3.05), (3, .9, 3.35), (5, .9, 3.1)])
    dusk()
    pose(FRAMES)
