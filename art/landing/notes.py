"""A giant to-do list, being ticked off by a small crew."""
from ornaments import *
from shelf import *



def tick(x, z, s=1):
    pipe([(x - .14 * s, 0, z + .02), (x - .03 * s, 0, z - .12 * s), (x + .2 * s, 0, z + .2 * s)], .045 * s, "#4f8a4c", 6)


def notepad():
    with at(-.1, .42, .02, tilt=-11):
        box(-1.12, 1.12, .05, .17, -.08, 2.72, mat("#2f5d57", .06), .05)
        for i in range(3): 
            with at(0, .0 - i * .018, 0): box(-1.02, 1.02, .02, .05, .02, 2.56, mat("#fff4dc", .03), .01)
        for i in range(8):
            with at(-.84 + i * .24, -.02, 2.6): pipe([(0, .14, -.06), (0, .1, .13), (0, -.07, .13), (0, -.1, -.08)], .022, "#3a2620", 5)
        with at(0, -.045, 0):
            box(-.8, .32, -.006, .0, 2.2, 2.3, mat("#e0533c"), 0)
            for i, (w, c) in enumerate(((1.05, "#8a7560"), (.8, "#8a7560"), (1.12, "#8a7560"), (.72, "#8a7560"))):
                z = 1.86 - i * .5
                box(-.84, -.5, -.02, 0, z - .17, z + .17, mat("#5a3a2c"), .02); box(-.8, -.54, -.026, -.018, z - .13, z + .13, mat("#fffaf0", .02), .01)
                box(-.36, -.36 + w, -.006, 0, z + .02, z + .08, mat(c), 0); box(-.36, -.36 + w * .55, -.006, 0, z - .1, z - .06, mat("#c9b697"), 0)
            with at(0, -.05, 0): tick(-.68, 1.86); tick(-.68, 1.36)
            with part("tick", (-.68, -.05, .86)), at(0, -.05, 0): tick(-.68, .86)
    with at(-1.02, -.2, 0, tilt=-13):  # Ladder
        for x in (-.17, .17): box(x - .025, x + .025, -.025, .025, 0, 1.5, mat("#c98a4f", .1), .006)
        for i in range(6): box(-.16, .16, -.02, .02, .16 + i * .22, .2 + i * .22, mat("#e0a868", .1), .005)
    with part("worker", (-1.0, -.16, .62)), at(-1.0, -.13, .62, turn=150): critter("fox", "#e0683f", arms=2, scarf="#3f7d72", size=1.1)
    with part("pencil", (.75, -.62, .5)), at(.75, -.66, .62, roll=74, turn=-8):  # Pencil, carried by two
        cone(.1, .1, -.85, .72, "#e0a640", 6); cone(.1, .025, .72, .95, "#f3d3a6", 6); cone(.027, .003, .945, 1.0, "#3a2620", 6)
        cone(.105, .105, -.95, -.85, "#c9cbe0", 6); cone(.1, .09, -1.1, -.95, "#f58a8a", 6)
    with at(.3, -.7, .02): critter("bear", "#a8714c", "#e9c79d", arms=2, size=1.12)
    with at(1.22, -.7, .02): critter("bunny", "#f7efe6", arms=2, size=1.12, scarf="#e0533c")
    with at(1.55, .1, 0): stack_of_books(1, .1, .1)
    with at(1.5, .2, .02, turn=12):
        for i, c in enumerate(("#e0533c", "#ffb35c", "#4d7f86")):
            with at(0, 0, i * .15, turn=i * 14): box(-.36, .36, -.25, .25, 0, .14, mat(c, .06), .015); box(-.33, .37, -.262, .2, .025, .115, mat("#fff4dc"), 0)
        with at(.05, .0, .45): critter("cat", "#554c58", "#d9cfd0", asleep=True)


# The fox hops up, and the box is ticked
FRAMES = dict(tick=lambda f, n: dict(worker=((0, 0, .2 * math.sin(math.pi * f / (n - 1))), (0, 0, .1 * math.sin(math.pi * f / (n - 1)))), tick=((0, 0, 0), (0, 0, 0), max(.001, min(1, (f - 1) / 3)))))


def build():
    shell("#4f6f62")
    with at(-1.62, .1, 0, turn=5, size=1.02): notepad()
    paper_lantern(-3.55, .55, 2.75, .4, watts=40)
    with at(-3.35, .7, 0): plant("broad", .26, .42, "#b9623a", 1.7, "#5d7a46", group=3)
    with at(2.95, .35, 0, size=.5): ramen()
    mark("steam", 2.9, .3, .5)
    with at(1.5, .95, 0): books(.95, .5, (.5, .78))
    with at(4.3, 1.0, 2.86): hanging_plant(1.0, "#d9c39a")
    fairy([(-5, .9, 3.35), (-2.2, .9, 3.12), (.4, .9, 3.35), (2.6, .9, 3.12), (5, .9, 3.35)])
    dusk(side=1)
    pose(FRAMES)
