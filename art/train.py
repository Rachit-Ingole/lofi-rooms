"""The night train: a small wood-panelled cabin with a wide window. Run through render.py."""
import math
from figures import *
from kit import *

LONG_X, LONG_Y, LONG_Z = (1.2, 14, 14), (14, 1.2, 14), (14, 14, 1.2)
WOOD, DARK, GREEN = "#96593a", "#5e3a30", "#4d7d74"
CAMERA = dict(loc=(0, -2.25, 1.42), aim=(0, 2.2, 1.17), lens=30)
SIDE, BACK = 1.75, 2.2  # Where the walls are
X0, X1, Z0, Z1 = -1.38, 1.38, .98, 2.16  # The window

ANCHORS = dict(head=(-1.16, 1.36, 1.26), neck=(-1.2, 1.36, 1.09), hands=(-.66, 1.47, .8), laptop=(-.52, 1.5, .95), cat=(1.3, 1.2, .66), record=(.47, 1.74, .86), recordx=(.638, 1.74, .86), recordy=(.47, 1.908, .86),
               cup=(-.02, 1.52, .84), lamp=(-.02, 1.98, 1.1), w00=(X0, BACK, Z1), w11=(X1, BACK, Z0))


def build():
    import time
    for part in (shell, window, benches, table, person, racks, wall_things, floor_things, lights, outside):
        t = time.time(); part(); print("PART", part.__name__, round(time.time() - t, 1))


def shell():
    wood, dark, green, brass = mat(WOOD, .2, LONG_Z), mat(DARK, .2, LONG_X), mat(GREEN, .06), mat("#d9a850", .06, rough=.3)
    x = -SIDE
    while x < SIDE:  # Floorboards
        box(x, x + .118, -3, BACK, -.05, 0, mat("#6f4636", .22, LONG_Y, .45), .004, "plank"); x += .122
    # The window wall, with a hole in it
    for a, b, c, d, m in ((-SIDE, X0, 0, 2.7, green), (X1, SIDE, 0, 2.7, green), (X0, X1, 0, Z0, green), (X0, X1, Z1, 2.7, green)): box(a, b, BACK, BACK + .12, c, d, m, 0)
    for s in (-1, 1): box(min(s * SIDE, s * (SIDE + .1)), max(s * SIDE, s * (SIDE + .1)), -3, BACK, 0, 2.7, green, 0)
    # Panelling up to the sill, all the way round
    x = -SIDE
    while x < SIDE - .01:
        box(x + .005, x + .245, BACK - .02, BACK + .01, .12, .9, wood, .008, "panel"); x += .25
    for s in (-1, 1):
        y = -.6
        while y < BACK:
            a = s * (SIDE - .02); box(min(a, s * SIDE), max(a, s * SIDE), y + .005, y + .245, .12, 1.3, wood, .008, "panel"); y += .25
        a = s * (SIDE - .045); box(min(a, s * SIDE), max(a, s * SIDE), -3, BACK, 1.3, 1.36, dark, .01, "rail")
        a = s * (SIDE - .03); box(min(a, s * SIDE), max(a, s * SIDE), -3, BACK, 1.385, 1.4, brass, .004, "brass")
    box(-SIDE, SIDE, BACK - .045, BACK, 0, .12, dark, .01, "skirting")
    # A rounded ceiling with slats
    def vault(u, v): return (-SIDE + 2 * SIDE * u, -3 + (BACK + 3.05) * v, 2.34 + .34 * math.sin(math.pi * u) ** .6)
    cloth(vault, 40, 2, mat("#d8bd92", .06), "ceiling", 0)
    for i in range(1, 14):
        u = i / 14
        x, _, z = vault(u, 0)
        box(x - .012, x + .012, -3, BACK, z - .02, z + .01, mat(WOOD, .2, LONG_Y), .004, "slat")
    for y in (1.9, .4):
        pts = [vault(i / 20, 0) for i in range(21)]
        tube([(x, y, z - .02) for x, _, z in pts], .035, mat(DARK, .2, LONG_X), "rib")


def window():
    frame, brass = mat("#7d4a33", .16, LONG_X), mat("#d9a850", .06, rough=.3)
    for a, b, c, d in ((X0 - .09, X1 + .09, Z1 - .01, Z1 + .09), (X0 - .09, X1 + .09, Z0 - .09, Z0 + .01), (X0 - .09, X0 + .01, Z0, Z1), (X1 - .01, X1 + .09, Z0, Z1)):
        box(a, b, BACK - .05, BACK + .13, c, d, frame, .025, "frame")
    for a, b, c, d in ((X0, X1, Z1 - .03, Z1 - .01), (X0, X1, Z0 + .01, Z0 + .03), (X0 + .01, X0 + .03, Z0, Z1), (X1 - .03, X1 - .01, Z0, Z1)):
        box(a, b, BACK - .012, BACK + .05, c, d, brass, .004, "brass")
    box(-.022, .022, BACK - .01, BACK + .08, Z0, Z1, frame, .008, "middle")
    box(X0, X1, BACK + .0, BACK + .06, 1.76, 1.79, frame, .008, "bar")
    box(X0 - .14, X1 + .14, BACK - .14, BACK + .02, Z0 - .1, Z0 - .065, frame, .012, "sill")
    for x in (-.7, .7): box(x - .07, x + .07, BACK - .03, BACK + .0, 1.79, 1.815, brass, .006, "catch")
    # Curtains on a brass rail
    tube([(X0 - .3, BACK - .1, 2.3), (X1 + .3, BACK - .1, 2.3)], .013, brass, "rail", smooth_path=False)
    for s, edge in ((1, X0 - .28), (-1, X1 + .28)):
        def drape(u, v, s=s, edge=edge):
            w = .17 + .25 * abs(math.cos(min(v / .66, 1.3) * math.pi / 2)) ** 1.4
            return (edge + s * u * w, BACK - .1 + .032 * math.sin(u * 34 + 2 * v) * (.5 + .5 * abs(v - .6)), 2.29 - v * 1.33)
        cloth(drape, 60, 26, mat("#b5533f", .1, (20, 20, 1)), "curtain", .006, group=2)
        box(min(edge, edge + s * .2), max(edge, edge + s * .2), BACK - .155, BACK - .05, 1.4, 1.45, mat("#e8c27a"), .01, "tie")
        for i in range(7):
            with at(edge + s * (.02 + i * .06), BACK - .1, 2.3, roll=90): lathe([(.016, -.004), (.024, 0), (.016, .004)], brass, "ring", 12)


def benches():
    plush, dark, brass = mat("#a8483f", .1, (4, 4, 4)), mat(DARK, .2, LONG_Y), mat("#d9a850", .06, rough=.3)
    for s in (-1, 1):
        with at(s * SIDE, 0, 0, size=1):
            f = lambda a, b: (min(s * -a, s * -b), max(s * -a, s * -b))
            box(*f(.0, .66), -.1, 2.12, .0, .3, dark, .02, "base")
            for i in range(3): box(*f(.655, .675), -.05 + i * .72, .62 + i * .72, .06, .26, mat(WOOD, .2, LONG_Y), .012, "drawer")
            for i in range(3):  # Seat and back, buttoned
                a = -.08 + i * .735
                box(*f(.1, .7), a, a + .725, .3, .47, plush, .06, "seat")
                box(*f(.0, .17), a, a + .725, .47, 1.12, plush, .05, "back")
                for y in (.2, .52):
                    for z in (.68, .92):
                        with at(s * -.172, a + y, z, roll=s * -90): lathe([(0, .008), (.013, .004), (.016, -.004)], brass, "button", 12)
            box(*f(.0, .2), -.1, 2.12, 1.12, 1.17, dark, .015, "cap")
            box(*f(.0, .62), -.16, -.1, .0, 1.05, dark, .03, "end")
    # Across from the traveller: cushions, a folded blanket, a cat, a book left open
    for x, y, z, tn, tl, w, m in ((1.47, 1.86, .7, -76, 62, .44, mat("#e8c27a", .06, pattern="stripe", color2="#f7e6c0", scale=1.4)), (1.44, 1.55, .67, -100, 58, .38, mat("#4c6e8a", .06, pattern="check", color2="#6b90ab", scale=6)), (-1.52, 1.9, .7, 78, 64, .44, mat("#e8d6b0", .06)), (-1.5, .62, .68, 98, 60, .4, mat("#5d8a7c", .06, pattern="stripe", color2="#8fb59a", scale=1.6))):
        with at(x, y, z, turn=tn, tilt=tl): pillow(w, w * .8, .17, m)
    def blanket(u, v): return (1.02 + u * .62 if u > .12 else 1.02 - .01 * math.sin(v * 30), .86 + v * .66, .5 + .018 * math.sin(v * 21) * u + .008 * math.sin(u * 30) if u > .12 else .5 - (.12 - u) * 2.4)
    cloth(blanket, 34, 30, mat("#c96f54", .1, pattern="quilt", scale=1), "blanket", .022, uv_scale=(4, 4))
    with at(1.3, 1.2, .5, turn=-24, size=.98): cat("#efdcc0", "#b98a5e", "#fbf4e6")
    with at(1.24, .42, .48, turn=-58):
        for s in (-1, 1):
            def page(a, b, s=s): return (s * a * .14, -.1 + b * .2, .012 + .02 * math.sin(a * math.pi * .9))
            cloth(page, 12, 2, mat("#f0e6d0", .04), "page", .008)
        box(-.15, .15, -.108, .108, 0, .006, mat("#7d5a78"), .003)


def table():
    top, brass = mat("#a9683f", .2, LONG_X, .4), mat("#d9a850", .06, rough=.3)
    box(-.8, .8, 1.3, 2.12, .7, .74, top, .02, "tabletop"); box(-.81, .81, 1.292, 1.302, .705, .735, brass, .004, "edge")
    lathe_at = ((0, 1.85),)
    for x, y in lathe_at:
        with at(x, y, 0): lathe([(0, 0), (.17, 0), (.17, .02), (.05, .05), (.035, .12), (.035, .6), (.07, .7)], brass, "column")
    z = .74
    def runner(u, v): return (-.17 + .34 * u, 1.29 + v * .83, z + .006) if v > .02 else (-.17 + .34 * u, 1.285, z - .2)
    cloth(runner, 4, 40, mat("#e8d6b0", .06, pattern="stripe", color2="#b5533f", scale=1), "runner", .005, uv_scale=(2, 1))
    with at(-.02, 1.98, z):  # Lamp with a pleated shade
        lathe([(0, 0), (.075, 0), (.075, .012), (.02, .03), (.012, .06), (.02, .11), (.011, .15), (.011, .27)], brass, "lamp-base")
        lathe([(.068, .4), (.13, .23)] , mat("#ffb765", glow=3.2), "shade", 44).lightgroup = "lamp"
        for i in range(22):
            a = i * 6.283 / 22; tube([(.069 * math.cos(a), .069 * math.sin(a), .401), (.132 * math.cos(a), .132 * math.sin(a), .23)], .0022, mat("#d98a4a"), "pleat", smooth_path=False)
        lamp("POINT", (0, -.02, .33), "#ffae5c", 13, "lamp", .06); lamp("POINT", (0, -.1, .17), "#ffae5c", 13, "lamp", .08)
    with at(.47, 1.74, z): record_player("#4d7d74", "#e8b45c")
    with at(-.02, 1.52, z, turn=-20): mug()
    with at(.2, 1.44, z, turn=18):
        lathe([(0, 0), (.055, 0), (.09, .012), (.086, .014), (0, .006)], mat("#e9e2d6", .04), "plate")
        for x, y, r in ((-.02, .0, .0), (.03, .02, 40)):
            with at(x, y, .02, turn=r): blob([((-.03, 0, .008), (.0, .012, .012), .012, .016), ((.0, .012, .012), (.03, 0, .008), .016, .012)], mat("#d08d45", .12), .005, 3, "croissant")
    with at(-.27, 1.92, z, turn=14):
        t = stack_of_books(4, .15, .21)
        with at(0, 0, t): plant("rosette", .045, .06, "#c96f54", .62, group=3)
    with at(.28, 2.02, z):  # Wild flowers in a bottle
        lathe([(0, 0), (.032, 0), (.034, .07), (.014, .1), (.014, .14), (.011, .14)], mat("#5d8a9c", .08, rough=.2), "bottle")
        items = []
        for i, c in enumerate(("#f2e2b8", "#e58a9b", "#b99be0", "#f0b04e", "#f2e2b8")):
            a = i * 1.3; tip = (.075 * math.cos(a), .05 * math.sin(a), .25 + .03 * (i % 3))
            tube([(0, 0, .1), (tip[0] * .4, tip[1] * .4, .19), tip], .003, mat("#5c8448"), "stem", group=3)
            leaves([(tip, k * .785, .95, .045, .034, .5) for k in range(8)], mat(c, .1), "petals", group=3)
    with at(-.36, 1.4, z, turn=-12):  # Notebook and pen
        box(-.075, .075, -.1, .1, 0, .012, mat("#33475f"), .003, "notebook"); box(-.07, .07, -.095, .095, .012, .0135, mat("#efe6d2"), 0, "paper")
        tube([(.02, -.06, .018), (.06, .05, .018)], .004, mat("#d06a4a"), "pen", smooth_path=False)


def person():
    with at(-1.26, 1.36, 0, turn=-79):
        sitter("#c98f9a", "#3f4a6a", "#7a4630", "#e8c27a", "#e8b45c", hands=.8, seat=.55, long_hair=True, look=10)
        with at(0, .66, .741): laptop("#d5d9e2")


def racks():
    brass, dark = mat("#d9a850", .06, rough=.3), mat(DARK, .2, LONG_Y)
    for s in (-1, 1):
        for x in (.12, .28, .44): tube([(s * (SIDE - x), -.6, 1.93), (s * (SIDE - x), 2.1, 1.93)], .011, brass, "bar", smooth_path=False)
        tube([(s * (SIDE - .5), -.6, 1.99), (s * (SIDE - .5), 2.1, 1.99)], .014, brass, "rim", smooth_path=False)
        for y in (.1, 1.1, 2.02): tube([(s * SIDE, y, 1.76), (s * (SIDE - .2), y, 1.86), (s * (SIDE - .5), y, 1.99)], .013, brass, "bracket")
    def case(x, y, z, w, d, h, c, strap="#e0b877", turn=0):
        with at(x, y, z, turn=turn):
            box(-w / 2, w / 2, -d / 2, d / 2, 0, h, mat(c, .1), .025, "case")
            for q in (-.28, .28): box(-w / 2 - .006, w / 2 + .006, d * q - .018, d * q + .018, -.004, h + .006, mat(strap), .004, "strap")
            for a in (-1, 1):
                for b in (-1, 1): blob([((a * w * .47, b * d * .47, h * .95), (a * w * .47, b * d * .465, h * .95), .02, .02)], mat("#8a5a3a"), .008, 2, "corner")
    case(-1.49, 1.72, 1.945, .36, .6, .24, "#a8553f"); case(-1.47, .98, 1.945, .36, .55, .19, "#4c6e8a", "#e8d6b0"); case(-1.48, 1.0, 2.14, .3, .42, .13, "#8a9a5b")
    case(1.48, 1.78, 1.945, .36, .52, .2, "#5d7a55", "#e8d6b0"); case(1.48, .4, 1.945, .36, .55, .24, "#7d5a78")
    with at(1.47, 1.16, 1.945):  # Hat box
        lathe([(0, 0), (.165, 0), (.165, .16), (0, .16)], mat("#e8c9a0", .05, pattern="stripe", color2="#c96f54"), "hatbox"); lathe([(0, .175), (.172, .17), (.174, .12), (.17, .12)], mat("#c96f54", .05), "hatbox-lid")
    for x, y, c, s, g in ((-1.2, 1.94, "#e8d6b0", .62, "#5f9a5c"), (1.2, 1.9, "#c96f54", .5, "#7fb069")):  # Plants hung from the rack
        with at(x, y, 1.7):
            plant("trail", .075, .1, c, s, g, group=3)
            for i in range(3):
                a = i * 2.1; tube([(.08 * math.cos(a), .08 * math.sin(a), .08), (0, 0, .29)], .003, mat("#d9c8a4"), "cord", smooth_path=False)
    pts = [Vector((-1.62, 2.06, 2.44)).lerp(Vector((1.62, 2.06, 2.44)), i / 30) - Vector((0, 0, .1 * abs(math.sin(i / 30 * math.pi * 4)))) for i in range(31)]
    string_lights(pts, .16, 1.3)


def wall_things():
    brass = mat("#d9a850", .06, rough=.3)
    for s in (-1, 1):  # Reading lamps
        with at(s * (SIDE - .02), .98, 1.55, turn=0):
            with at(roll=s * -90): lathe([(0, .02), (.045, .018), (.05, 0)], brass, "plate")
            tube([(0, 0, 0), (s * -.1, -.0, .0), (s * -.13, 0, .06)], .009, brass, "arm")
            with at(s * -.13, 0, .06):
                lathe([(.02, .09), (.035, .08), (.075, -.02), (.071, -.02), (.03, .07)], mat("#f3d9a6", glow=.9), "shade").lightgroup = "lantern"
                lathe([(0, .03), (.022, .01), (.018, -.02), (0, -.03)], mat("#ffd9a0", glow=12), "bulb", 14, group=13).lightgroup = "lantern"
                lamp("POINT", (s * -.02, 0, -.06), "#ffa656", 9, "lantern", .05)
    for s, y, z, a, b, c1, c2 in ((-1, 1.62, 1.6, .34, .3, "#2f4a6b", "#e8a05c"), (1, 1.62, 1.6, .34, .3, "#e8d6b0", "#b5533f"), (1, .36, 1.6, .4, .3, "#5d8a7c", "#f0dcb4")):  # Travel posters
        with at(s * (SIDE - .002), y, z, turn=-s * 90 if s > 0 else 90):
            box(-a / 2, a / 2, -.025, 0, -b / 2, b / 2, mat(DARK, .1), .006, "picture-frame"); box(-a / 2 + .022, a / 2 - .022, -.029, -.01, -b / 2 + .022, b / 2 - .022, mat(c1, .1), 0, "picture")
            with at(.03, -.03, .03, tilt=90): lathe([(0, 0), (.055, 0)], mat(c2, .05), "sun")
            add("hill", mesh("hill", [(-a / 2 + .022, -.0315, -b / 2 + .022), (a / 2 - .022, -.0315, -b / 2 + .022), (a / 2 - .022, -.0315, -.02), (.02, -.0315, -.07), (-.06, -.0315, .0), (-a / 2 + .022, -.0315, -.06)], [(0, 1, 2, 3, 4, 5)]), mat(c2, .1))
    # A coat and scarf on a hook by the left bench
    with at(-SIDE + .07, .3, 1.78):
        tube([(-.06, 0, .0), (.02, 0, .0), (.03, 0, .035)], .008, brass, "hook")
        def coat(u, v):
            a = (u - .5) * math.pi; r = .05 + .15 * v ** .45
            return (.02 + .11 * math.cos(a) * (.4 + .6 * v ** .5) + .012 * math.sin(u * 30) * v, r * 1.1 * math.sin(a), .0 - v * .78)
        cloth(coat, 40, 20, mat("#d2a24c", .08), "coat", .014, group=3)
        def scarf(u, v): return (.15 + .015 * math.sin(v * 9), -.05 + .09 * u + .03 * v, .0 - v * .62)
        cloth(scarf, 6, 24, mat("#b5533f", .06, pattern="stripe", color2="#f0dcb4", scale=1), "scarf", .012, uv_scale=(1, 3), group=3)


def floor_things():
    def rug(u, v): return (-.62 + 1.24 * u, -.6 + v * 2.55, .012)
    cloth(rug, 20, 40, mat("#8a3f42", .08, pattern="grid", color2="#e0b060", scale=1), "rug", .012, uv_scale=(2.5, 5))
    with at(.72, 1.18, .02, turn=-28):  # Rucksack against the bench
        blob([((0, 0, .1), (0, .01, .34), .14, .12), ((0, -.09, .12), (0, -.09, .2), .08, .075)], mat("#5f7050", .1), .014, 6, "rucksack")
        blob([((-.03, -.02, .37), (.03, -.02, .37), .115, .115)], mat("#6d7f5a", .1), .014, 5, "flap")
        for s in (-1, 1): box(s * .05 - .012, s * .05 + .012, -.172, -.12, .2, .33, mat("#8a5a3a"), .006, "strap"); box(s * .05 - .017, s * .05 + .017, -.176, -.165, .22, .245, mat("#d9a850", .06, rough=.3), .003, "buckle")
        tube([(-.05, .02, .46), (0, .02, .53), (.05, .02, .46)], .008, mat("#8a5a3a"), "loop")


def lights():
    lamp("AREA", (0, 3.0, 2.1), "#7fa8ff", 95, "sky", size=(2.8, 1.4), aim=(0, .6, .2))  # Moonlight
    lamp("AREA", (0, -2.6, 2.2), "#6f86d8", 44, "sky", size=(2.6, 1.4), aim=(0, 2, .9))
    lamp("POINT", (0, .5, 2.36), "#ffb878", 15, "lantern", .22)
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#47609c"); w.node_tree.nodes["Background"].inputs[1].default_value = .4
    w.lightgroup = "sky"


def outside():
    """Marks where the window is. train_view.py and the site draw what goes past."""
    o = add("sky", mesh("sky", [(-14, 20, -8), (14, 20, -8), (14, 20, 14), (-14, 20, 14)], [(0, 1, 2, 3)]), mat("#24406a", glow=.55), group=1)
    o.lightgroup = "city"
