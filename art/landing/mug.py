"""Break time: a capybara soaking in a giant coffee, next to a giant alarm clock."""
from ornaments import *
from shelf import *



def clock():
    with at(0, 0, .82):
        with at(tilt=90):
            cone(.7, .74, -.22, -.12, "#a8402e", 20); cone(.74, .74, -.12, .2, "#c4532f", 20); cone(.6, .6, .2, .215, "#fff4dc", 20)
        for i in range(12):
            a = math.tau * i / 12
            with at(.5 * math.cos(a), -.222, .5 * math.sin(a)): box(-.02, .02, -.004, .004, -.02 - .02 * (i % 3 == 0), .02 + .02 * (i % 3 == 0), mat("#5a3a2c"), 0)
        with part("hand", (0, -.24, 0)): box(-.022, .022, -.252, -.236, -.08, .44, mat("#3a2620"), .005)
        with part("hour", (0, -.23, 0)), at(0, 0, 0, roll=60): box(-.03, .03, -.238, -.225, -.05, .28, mat("#3a2620"), .005)
        with at(0, -.255, 0, tilt=90): cone(.05, .04, 0, .02, "#c4532f", 8)
        for s in (-1, 1):
            with at(s * .42, 0, .72, roll=s * 32): cone(.26, .22, 0, .1, "#e0a640", 12); cone(.22, .06, .1, .2, "#e0a640", 12)
            pipe([(s * .3, 0, -.6), (s * .46, -.02, -.82)], .055, "#3a2620", 6)
        pipe([(-.18, 0, .74), (-.16, 0, 1.06), (.16, 0, 1.06), (.18, 0, .74)], .03, "#3a2620", 5)


def capybara():
    """Eyes shut, not a care in the world."""
    fur, nose = "#b57d4c", "#8a5a3a"
    lump([((0, .02, .12), (0, .02, .24), .15, .14)], fur, 150, .02, 4, "body")
    for s in (-1, 1): pipe([(s * .12, -.04, .2), (s * .15, -.17, .185)], .034, "#a06c40", 5)
    with at(0, 0, .39):
        lump([((-.035, .03, .02), (.035, .03, .02), .12, .12), ((-.03, -.1, -.01), (.03, -.1, -.01), .095, .095), ((-.03, -.2, -.02), (.03, -.2, -.02), .08, .08)], lambda c, n: nose if c.y < -.262 and c.z > -.03 and abs(c.x) < .06 else fur, 240, .02, 4, "head")
        for s in (-1, 1):
            with at(s * .09, .06, .125): ball(.03, nose)
            pipe([(s * .125, -.06, .06), (s * .125, -.095, .045), (s * .115, -.13, .06)], .0085, "#33203a", 4)
            with at(s * .026, -.285, .012): ball(.009, "#33203a")
            with at(s * .108, -.17, -.04, tilt=80, turn=s * 60): cone(.024, .02, 0, .01, "#f5846b", 6)


def break_time():
    with at(-.55, -.05, 0):
        with at(0, 0, .0): cone(1.12, 1.22, 0, .09, "#f3e4c6", 22)
        lathe([(0, .09), (.62, .09), (.78, .3), (.84, 1.12), (.74, 1.12), (.7, .4), (0, .3)], mat("#4a8a80", .04), "mug", 18)
        for z in (.42, .56): 
            lathe([(.795 + (z - .3) * .073, z), (.805 + (z - .3) * .073, z + .02), (.8 + (z - .3) * .073, z + .07)], mat("#fff0d6"), "band", 18)
        pipe([(-.78, .0, .92), (-1.12, 0, .9), (-1.2, 0, .62), (-1.06, 0, .36), (-.76, 0, .36)], .085, "#4a8a80", 7)
        cone(.76, .76, .9, .98, "#7a4a30", 18)
        with at(.1, -.35, .985): cone(.17, .17, 0, .004, "#c98d5e", 9)
        with part("bather", (.05, .1, .9)), at(.02, .08, .74, turn=12, size=1.75):
            capybara()
            with at(0, .0, .53): ball(.055, "#ffb13b", 1, .85); cone(.012, .02, .045, .065, "#4d8a4a", 5)
        with part("float", (-.42, -.25, .98)):
            for x, y in ((-.44, -.2), (-.28, -.42), (.5, -.2)):
                with at(x, y, .95, turn=x * 90): box(-.09, .09, -.09, .09, 0, .12, mat("#fff6ea", .04), .03)
        with at(.42, .28, 1.12, turn=-35): box(-.16, .16, -.02, .02, -.36, .12, mat("#f58a8a", .06), .01)
        with at(.63, -.86, .1, turn=30, tilt=-14):
            for x in (-.12, .12): box(x - .02, x + .02, -.02, .02, 0, 1.05, mat("#c98a4f", .1), .005)
            for i in range(5): box(-.12, .12, -.016, .016, .12 + i * .19, .155 + i * .19, mat("#e0a868", .1), .004)
    with at(1.35, .15, .02, turn=8): clock()
    with at(.72, -.72, .02, turn=8): critter("cat", "#f4c98a", size=.95, scarf="#4d7f86")


FRAMES = dict(bather=lambda f, n: dict(bather=((0, 0, -1.0 * f / (n - 1)),)), hand=lambda f, n: dict(hand=((0, 0, 0), (0, math.tau * f / n, 0))))


def build():
    shell("#446668")
    with at(1.5, .1, 0, turn=-3, size=1.02): break_time()
    paper_lantern(.0, .7, 2.82, .36, watts=30)
    with at(3.4, 1.05, 2.78): hanging_plant(1.25)
    mark("steam", .7, -.1, 1.15); mark("steam2", 1.3, .1, 1.15)
    with at(-3.45, .8, 0): stack_of_books(4, .8, 1.0)
    with at(-3.4, .7, .15): plant("rosette", .2, .26, "#d98a3d", 1.5, "#6f8a5c", group=3)
    with at(-1.6, -.7, 0):  # A biscuit on a plate
        cone(.3, .4, 0, .05, "#e9dcc0"); cone(.2, .2, .05, .1, "#c98a4f"); [ball_at(.1 * math.cos(a), .1 * math.sin(a), .1) for a in (.4, 1.9, 3.3, 5.1)]
    with at(-2.15, .75, 0): stack_of_books(2, .7, 1.0); cone(.05, .05, .1, .42, "#a56a40")  # The whale is a toy on a stand
    with at(-2.15, .75, .47, turn=-8, size=.34): whale()
    fairy([(-5, .95, 3.1), (-2.4, .95, 3.35), (.6, .95, 3.1), (3, .95, 3.35), (5, .95, 3.15)])
    dusk()
    pose(FRAMES)


def ball_at(x, y, z):
    with at(x, y, z): ball(.028, "#4a2c20")
