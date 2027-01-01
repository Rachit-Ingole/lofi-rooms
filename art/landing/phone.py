"""Two small islands and a tin-can phone. Calls go straight from friend to friend."""
from ornaments import *
from shelf import *



def can(colour):
    cone(.12, .12, -.13, .13, "#d9d2c0", 12); cone(.124, .124, -.08, .08, colour, 12); cone(.1, .1, .125, .135, "#4a3a34", 12)


def tin_cans():
    with at(-1.45, .1, 0, size=1): books_high = stack(("#7a3b30", "#d9a441", "#2f5d57"), .72)
    with at(1.25, .1, 0): books_high2 = stack(("#2f5d57", "#a8432f", "#e9d3a4", "#4d7f86", "#c98a4f"), .74)
    with part("left", (-1.45, .1, books_high)), at(-1.45, .05, books_high, turn=62):
        critter("cat", "#e0924a", arms=1, size=1.9)
        with at(.02, -.61, .6, tilt=84): can("#a8432f")
    with part("right", (1.25, .1, books_high2)), at(1.25, .05, books_high2, turn=-62):
        critter("panda", "#f1e6d6", "#fbf3e4", arms=1, size=1.9, scarf="#3f7d72")
        with at(-.02, -.61, .6, tilt=84): can("#4d7f86")
    pipe([(-.78, -.27, books_high + .67), (-.3, -.27, books_high + .52), (.2, -.27, books_high2 + .4), (.58, -.27, books_high2 + .67)], .012, "#efe0c0")


def stack(colours, w):
    z = 0
    for i, c in enumerate(colours):
        with at(0, 0, z, turn=(-6, 9, -3, 7, -8)[i]): box(-w, w, -.5, .5, 0, .2, mat(c, .1), .03); box(-w + .04, w + .01, -.51, .46, .03, .17, mat("#efe0c0"), 0)
        z += .2
    return z


nod = lambda name: lambda f, n: {name: ((0, 0, .05 * abs(math.sin(math.tau * f / n))), (0, 0, .07 * math.sin(math.tau * f / n)))}
FRAMES = dict(left=nod("left"), right=nod("right"))


def build():
    shell("#3f5d68")
    with at(-1.55, .05, 0): tin_cans()
    paper_lantern(-1.15, .6, 2.9, .34, watts=34)
    with at(4.3, 1.0, 2.8): hanging_plant(1.1)
    with at(-4.05, .9, 0): plant("broad", .26, .42, "#4a8a80", 1.6, "#5d7a46", group=3)
    with at(2.75, .3, .16, turn=-10, size=.5): boat()
    fairy([(-5, .95, 3.35), (-3, .95, 3.05), (-.6, .95, 3.35), (1.6, .95, 3.1), (3.6, .95, 3.35), (5, .95, 3.2)])
    dusk(side=1)
    pose(FRAMES)
