"""The campsite: a tent, a fire and a camper van beside a lake at sunset. Run through render.py."""
import math
from figures import *
from kit import *

LONG_X, LONG_Y, LONG_Z = (1.2, 14, 14), (14, 1.2, 14), (14, 14, 1.2)
CAMERA = dict(loc=(0, -3.2, 1.7), aim=(0, 4, 1.15), lens=32)
FIRE = (-.62, 2.75)

ANCHORS = dict(fire=(*FIRE, .12), firetop=(*FIRE, .72), head=(.62, 2.2, 1.1), laptop=(.3, 2.68, .7), hands=(.32, 2.72, .6), mug=(1.28, 2.42, .52), record=(2.33, 3.3, .66), recordx=(2.498, 3.3, .66), recordy=(2.33, 3.468, .66),
               cat=(-1.72, 2.62, .25), shore=(0, 60, -.15), horizon=(0, 9000, 1.7), lantern=(-2.5, 3.9, 1.1), kettle=(-.62, 2.75, .95), dock=(.02, 11, .1), van=(3.2, 4.4, 1.4))


def build():
    import time
    for part in (ground, grass, tent, fire, person, van, table, trees, shore, clutter, lights, outside):
        t = time.time(); part(); print("PART", part.__name__, round(time.time() - t, 1))


def height(x, y):
    """The ground: gently bumpy, and running down to the water."""
    h = .05 * noise.noise(Vector((x * .5, y * .5, 3))) + .018 * noise.noise(Vector((x * 2, y * 2, 1)))
    near = min(1, math.hypot(x - FIRE[0], y - FIRE[1]) / 1.4)
    edge = 7.7 + .5 * noise.noise(Vector((x * .45, 0, 7)))
    return h * near - max(0, y - edge + .9) ** 2 * .22


def ground():
    n, m = 150, 110
    x0, x1, y0, y1 = -9, 9, -3, 9.2
    v = [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m) for i in range(n + 1) for j in range(m + 1)]
    f = [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)]
    keep = [q for q in f if height(*v[q[0]]) > -.2]
    add("ground", mesh("ground", [(x, y, height(x, y)) for x, y in v], keep), mat("#5c9150", .3, (1.5, 1.5, 1.5)), smooth=True, group=40)
    # Bare earth worn around the fire, and a path to the tent and the lake
    def patch(cx, cy, rx, ry, turn, z=.008):
        pts = []
        for k in range(48):
            a = 2 * math.pi * k / 48
            r = 1 + .16 * noise.noise(Vector((math.cos(a) * 1.7 + cx, math.sin(a) * 1.7 + cy, 4)))
            x, y = rx * r * math.cos(a), ry * r * math.sin(a)
            x, y = cx + x * math.cos(turn) - y * math.sin(turn), cy + x * math.sin(turn) + y * math.cos(turn)
            pts.append((x, y))
        rings = [(cx + (x - cx) * q, cy + (y - cy) * q) for q in (.0, .25, .5, .75, 1) for x, y in pts]
        faces = [(r * 48 + k, r * 48 + (k + 1) % 48, (r + 1) * 48 + (k + 1) % 48, (r + 1) * 48 + k) for r in range(4) for k in range(48)]
        add("earth", mesh("earth", [(x, y, height(x, y) + z) for x, y in rings], faces), mat("#9a7558", .2, (4, 4, 4)), smooth=True, group=40)
    patch(*FIRE, 1.15, .8, 0)
    patch(.2, 4.6, .42, 2.3, .12, .006)
    patch(-1.5, 3.0, .8, .3, .3, .007)


def grass():
    u = rnd.uniform
    for shade, count in (("#6fae58", 1700), ("#4f9455", 1500), ("#96c062", 800)):
        items = []
        while len(items) < count * 4:
            x, y = u(-6.5, 6.5), u(-1.8, 7.7)
            if noise.noise(Vector((x * .8, y * .8, 9))) < u(-.45, .5) or math.hypot((x - FIRE[0]) / 1.2, (y - FIRE[1]) / .85) < 1.02 or abs(x - .1) < .42 and 3 < y < 7 or -.68 < x < 1.78 and y < 1.88:
                continue
            if -3.7 < x < -1.5 and 3.1 < y < 5.6 or x > 1.9 and 4.3 < y < 6.4:
                continue
            z, tall = height(x, y), u(.06, .15)
            for _ in range(4):
                items.append(((x + u(-.03, .03), y + u(-.03, .03), z - .01), u(0, 6.28), u(1.0, 1.5), tall * u(.7, 1.2), .014, u(.2, .9)))
        leaves(items, mat(shade, .25), "grass", group=40)
    for colour, count in (("#f2e2b8", 50), ("#e58a9b", 36), ("#b99be0", 40), ("#f0b04e", 30)):  # Wild flowers, in drifts
        spots = [(u(-4.5, 4.5), u(.2, 6.5)) for _ in range(5)]
        items, stems = [], []
        for _ in range(count):
            cx, cy = rnd.choice(spots)
            x, y = cx + rnd.gauss(0, .3), cy + rnd.gauss(0, .22)
            if math.hypot(x - FIRE[0], y - FIRE[1]) < 1.1 or -.7 < x < 1.8 and y < 1.9 or -3.7 < x < -1.5 and 3.1 < y < 5.6 or x > 1.9 and 4.3 < y < 6.4: continue
            z, tall = height(x, y), u(.12, .24)
            stems.append(((x, y, z), u(0, 6.28), 1.5, tall, .008, .1))
            for k in range(6):
                items.append(((x, y, z + tall), k * 1.047, .35, .026, .02, .4))
        if items: leaves(items, mat(colour, .12), "petals", group=42); leaves(stems, mat("#5c8448"), "stems", group=40)


def tent():
    canvas, inside, wood = mat("#e3bf86", .08), mat("#d99f62", .08), mat("#7a5138", .18, LONG_Z)
    W, H, D = 1.18, 1.86, 2.3
    with at(-2.62, 3.35, 0, turn=-14):
        def side(s):
            def f(u, v):  # u runs back, v runs down
                sag = .09 * math.sin(math.pi * u) * math.sin(math.pi * v) + .012 * math.sin(v * 22 + u * 3) * v
                return (s * (v * W - sag * .7), u * D, H * (1 - v) + .02 - sag * .55 - .05 * math.sin(math.pi * u) * (1 - v))
            return f
        for s in (-1, 1):
            cloth(side(s), 26, 26, canvas, "canvas", .012)
            for k in (.12, .5, .88):  # Seams
                p = [side(s)(k, j / 12) for j in range(13)]
                tube([(x + s * .008, y, z + .008) for x, y, z in p], .006, mat("#b98c55"), "seam")
            # Front flap, rolled back and tied
            def flap(u, v, s=s):
                open_ = .2 + .3 * abs(v - .5) ** 1.4
                x = v * W * (1 - u * open_)
                return (s * x, -.02 - .05 * math.sin(u * math.pi * 3) * v, H * (1 - v) + .01 if u == 0 else max(.02, H * (1 - v) - u * .1 * v))
            cloth(flap, 14, 24, mat("#eccb95", .08), "flap", .01, group=2)
            tube([(s * W * 1.0, .1, .03), (s * (W + .42), -.18, .0)], .005, mat("#efe3cd"), "guy", smooth_path=False)
            tube([(s * W, D - .1, .03), (s * (W + .42), D + .15, 0)], .005, mat("#efe3cd"), "guy", smooth_path=False)
        for y in (-.03, D):  # Poles cross above the ridge
            for s in (-1, 1): tube([(s * W * 1.02, y, 0), (-s * .13, y, H + .22)], .022, wood, "pole", smooth_path=False)
        tube([(0, -.12, H + .03), (0, D + .1, H + .03)], .02, wood, "ridge", smooth_path=False)
        add("back", mesh("back", [(-W, D - .02, 0), (W, D - .02, 0), (0, D - .02, H)], [(0, 1, 2)]), inside)
        box(-W + .05, W - .05, .0, D - .05, .0, .03, mat("#8a5866", .1), .01, "groundsheet")
        with at(.0, 1.2, .1): box(-.62, .62, -.95, .95, -.07, .1, mat("#e6dac6", .06), .06, "mattress")
        def quilt(u, v): return (-.66 + u * 1.32, .22 + v * 1.25, .235 + .025 * noise.noise(Vector((u * 5, v * 5, 2))) - .16 * max(0, abs(u - .5) * 2 - .86) / .14 - (.17 * (1 - v / .06) if v < .06 else 0))
        cloth(quilt, 40, 40, mat("#c96f54", .1, pattern="quilt", scale=1), "quilt", .03, uv_scale=(5, 5))
        for x, y, z, tn, w, m in ((-.3, 1.85, .42, 6, .55, mat("#efe3cd", .05)), (.3, 1.88, .42, -5, .55, mat("#9fb0cf", .05)), (.02, 1.62, .38, 12, .4, mat("#d99a4e", .06, pattern="stripe", color2="#f3dcae", scale=1.4))):
            with at(x, y, z, turn=tn, tilt=56): pillow(w, w * .7, .18, m)
        with at(.02, .75, 1.18):  # Lantern hanging from the ridge
            tube([(0, 0, .2), (0, 0, .62)], .004, mat("#d9c8a4"), "cord", smooth_path=False)
            lathe([(0, .2), (.05, .18), (.075, .14), (.07, .135)], mat("#3a3f55", rough=.4), "cap")
            lathe([(.055, .14), (.065, .07), (.055, 0), (0, 0)], mat("#ffc070", glow=9), "lantern", group=13).lightgroup = "lantern"
            lathe([(0, -.02), (.075, -.02), (.075, .005), (.055, .01)], mat("#3a3f55", rough=.4), "base")
            lamp("POINT", (0, -.14, .05), "#ffa04c", 46, "lantern", .08)
            lamp("POINT", (0, .5, .1), "#ff9a4c", 26, "lantern", .12)
        with at(.92, .06, 0, turn=20): stack_of_books(4, .17, .23)
        # Bunting along the ridge
        for i in range(9):
            x = i / 8
            c = ("#c96f54", "#e8d6b0", "#5d8a9c", "#d99a4e")[i % 4]
            z = H * (1 - abs(x * 2 - 1)) * .985 - .02
            px = (x * 2 - 1) * W
            add("flag", mesh("flag", [(px - .07, -.09, z + .02), (px + .07, -.09, z + .02), (px, -.1, z - .15)], [(0, 1, 2)]), mat(c, .06), group=3)
    # The cat has the best seat
    with at(-1.72, 2.6, .1, turn=12):
        pillow(.86, .7, .22, mat("#7d5a78", .08, pattern="stripe", color2="#c9a0b4", scale=1.6), "cushion")
        with at(0, .0, .09, turn=-14, size=.98): cat("#8f93a8", "#5c6078", "#f0ece4")


def fire():
    x, y = FIRE
    for i in range(13):
        a = i * 2 * math.pi / 13 + rnd.uniform(-.08, .08)
        r = rnd.uniform(.075, .11)
        blob([((x + .4 * math.cos(a), y + .4 * math.sin(a), .035), (x + .4 * math.cos(a) + .03, y + .4 * math.sin(a), .045), r, r * .85)], mat(rnd.choice(("#8d8a94", "#76717f", "#a19a9b")), .18), .018, 4, "stone")
    with at(x, y, 0): lathe([(0, .03), (.28, .025), (.36, .01)], mat("#2c2226", .3), "ash")
    bark, char = mat("#6b4634", .25, (6, 6, 6)), mat("#33232a", .3)
    for i, a in enumerate((.2, 1.35, 2.5, 3.6, 4.7, 5.6)):
        tube([(x + .33 * math.cos(a), y + .33 * math.sin(a), .05), (x + .02 * math.cos(a), y + .02 * math.sin(a), .34)], .04, bark if i % 2 else char, "log", smooth_path=False)
    for i in range(16):
        a, r = rnd.uniform(0, 6.28), rnd.uniform(0, .2)
        blob([((x + r * math.cos(a), y + r * math.sin(a), .05), (x + r * math.cos(a) + .02, y + r * math.sin(a), .055), .03, .024)], mat("#ff7a2c", glow=5), .012, 2, "ember", group=17).lightgroup = "lamp"
    # The flames are drawn by the site. This is their light.
    lamp("POINT", (x, y - .05, .48), "#ff8a3c", 105, "lamp", .16)
    lamp("POINT", (x, y + .1, .85), "#ffa050", 45, "lamp", .2)
    # Kettle on a tripod
    iron = mat("#3a3444", .1, rough=.5)
    for a in (1.0, 3.1, 5.3): tube([(x + .62 * math.cos(a), y + .5 * math.sin(a), 0), (x, y, 1.42)], .014, mat("#7a5138", .2, LONG_Z), "tripod", smooth_path=False)
    tube([(x, y, 1.4), (x, y, 1.1)], .005, iron, "chain", smooth_path=False)
    with at(x, y, .8):
        lathe([(0, 0), (.1, 0), (.125, .04), (.12, .11), (.08, .165), (.05, .175), (.045, .185), (0, .19)], mat("#4d6f86", .1, rough=.4), "kettle")
        lathe([(0, .205), (.014, .2), (.016, .19)], iron, "lid-knob")
        tube([(.1, 0, .06), (.17, 0, .12), (.19, 0, .16)], .016, mat("#4d6f86", .1, rough=.4), "spout")
        tube([(-.1, 0, .13), (-.08, 0, .28), (0, 0, .32), (.08, 0, .28), (.1, 0, .13)], .008, iron, "bail")
    # A log to sit on, and firewood
    with at(-.7, 1.62, .13, turn=6):
        with at(roll=90): lathe([(0, -.62), (.12, -.62), (.13, -.6), (.135, 0), (.125, .6), (.115, .62), (0, .62)], bark, "seat-log", 24)
        for s in (-1, 1):
            with at(s * .622, 0, 0, roll=s * 90): lathe([(0, 0), (.11, 0)], mat("#cfa274", .2, (9, 9, 9)), "cut")
    for i in range(3):  # Marshmallows by the fire
        with at(-.95 + i * .06, 1.63, .27, turn=60 + i * 14, tilt=-4):
            tube([(0, 0, 0), (.0, .62, .03)], .005, mat("#b98d5a"), "stick", smooth_path=False)
            blob([((0, .62, .03), (0, .67, .032), .024, .024)], mat("#f7efe4", .04), .006, 3, "marshmallow")


def person():
    with at(.62, 2.12, 0, turn=30):
        # Folding chair
        sling, metal = mat("#c96f54", .08), mat("#3a3f55", .05, rough=.4)
        def seat(u, v): return (-.27 + .54 * u, -.28 + .52 * v, .36 - .05 * math.sin(math.pi * u) + .03 * v)
        cloth(seat, 12, 10, sling, "sling", .012)
        def back(u, v): return (-.27 + .54 * u, -.27 - .16 * v - .05 * math.sin(math.pi * u), .34 + .52 * v)
        cloth(back, 14, 12, sling, "chair-back", .014)
        for s in (-1, 1):
            tube([(s * .29, -.44, .9), (s * .29, .28, 0)], .013, metal, "leg", smooth_path=False)
            tube([(s * .29, -.36, 0), (s * .29, .28, .56)], .013, metal, "leg", smooth_path=False)
            tube([(s * .29, -.34, .58), (s * .29, .2, .58)], .02, mat("#7a5138", .2, LONG_Y), "arm", smooth_path=False)
        sitter("#d9a04c", "#4a5a78", "#4a2f2a", "#c9d6e8", "#5d8a9c", hands=.635, seat=.42, beanie="#a94f48")
        with at(0, .57, .585): laptop("#d5d9e2")
        # Blanket over the back of the chair
        def throw(u, v): return (-.24 + .48 * u, -.47 - .03 * math.sin(v * 3) - .02 * math.sin(u * 16), .87 - .55 * v)
        cloth(throw, 24, 14, mat("#e8d6b0", .06, pattern="check", color2="#7d5a78", scale=5), "throw", .016, group=2)
    with at(1.28, 2.42, 0):  # Stump for a table
        lathe([(0, 0), (.23, 0), (.2, .05), (.18, .3), (.185, .42), (0, .42)], mat("#6b4634", .25, (12, 12, 2)), "stump", 26)
        lathe([(0, .423), (.165, .423), (.17, .42)], mat("#d8ad7c", .2, (9, 9, 9)), "rings")
        with at(-.05, -.05, .425, turn=30): mug()
        with at(.07, .05, .425, turn=20): stack_of_books(2, .12, .17)


def slab(outline, y0, y1, m, name, bevel=.02):
    """A flat outline (x, z) given thickness along y."""
    n = len(outline)
    v = [(x, y, z) for y in (y0, y1) for x, z in outline]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = mesh(name, v, f)
    me.validate()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = add(name, me, m, bevel=bevel)
    o.modifiers["b"].segments = 5
    return o


def van():
    low, top, chrome, dark, tyre = mat("#4f8a8b", .05, rough=.35), mat("#f0e2c8", .04, rough=.4), mat("#cfd3de", .05, rough=.25), mat("#2b2d3c", .05, rough=.4), mat("#23222c", .08)
    with at(1.98, 4.5, .02, turn=-5):
        slab([(.05, .34), (.0, .62), (.05, 1.02), (3.85, 1.02), (3.9, .62), (3.86, .34)], 0, 1.6, low, "van-low", .08)
        slab([(.06, 1.0), (.14, 1.2), (.44, 1.84), (.62, 1.98), (3.7, 2.0), (3.84, 1.86), (3.86, 1.0)], .015, 1.585, top, "van-top", .1)
        box(.02, 3.9, -.018, .02, 1.0, 1.045, chrome, .008, "trim")
        box(-.06, .1, -.02, 1.62, .38, .5, chrome, .03, "bumper")
        with at(.0, .2, .78, roll=-90): lathe([(0, .05), (.07, .045), (.1, .02), (.115, 0), (.115, -.05)], mat("#ffe9b8", glow=2.4), "headlight").lightgroup = "lantern"
        # Windows: the cab, then three warm ones with curtains
        glass, warm = mat("#5a6a92", .03, rough=.15), mat("#ffbe6e", glow=1.55)
        slab([(.3, 1.14), (.54, 1.72), (.95, 1.72), (.95, 1.14)], -.012, .03, dark, "cab-frame", .02)
        slab([(.35, 1.18), (.57, 1.68), (.91, 1.68), (.91, 1.18)], -.02, .03, glass, "cab-glass", .012)
        for i, x in enumerate((1.12, 2.02, 2.92)):
            box(x - .03, x + .75, -.012, .04, 1.13, 1.75, dark, .03, "frame")
            box(x, x + .72, -.018, .04, 1.16, 1.72, warm, .02, "van-window", group=18).lightgroup = "lantern"
            for s, e in ((1, x), (-1, x + .72)):
                def drape(u, v, s=s, e=e): return (e + s * u * (.2 - .07 * math.sin(v * math.pi)), -.026 + .008 * math.sin(u * 20), 1.71 - v * .54)
                cloth(drape, 24, 8, mat("#c96f54", .08), "van-curtain", .004)
        with at(1.42, -.03, 1.19): lathe([(0, 0), (.04, 0), (.05, .08), (0, .08)], mat("#8a4f3c"), "sill-pot"); leaves([((0, 0, .07), k * .9, .9, .16, .05, .7) for k in range(7)], mat("#3f6a4a"), "sill-plant")
        # Door lines, handle, stripe
        for x in (1.02, 1.98): box(x, x + .012, -.008, .02, .42, 1.8, mat("#3a5f62"), 0, "seam")
        box(1.86, 1.95, -.03, .0, .9, .925, chrome, .006, "handle")
        box(.12, 3.8, -.006, .02, .7, .76, mat("#e8b45c", .05), 0, "stripe")
        for x in (.72, 3.12):
            with at(x, .03, .34, tilt=90):
                lathe([(0, .045), (.375, .045), (.4, .03), (.41, 0)], mat("#33484f", .05), "arch", 48)
                lathe([(0, .09), (.2, .088), (.22, .1), (.3, .1), (.33, .075), (.33, 0)], tyre, "tyre", 40)
                lathe([(0, .13), (.05, .125), (.12, .105), (.19, .1), (.195, .09)], chrome, "hubcap", 32)
        # Roof rack
        for y in (.2, 1.35): tube([(.7, y, 2.1), (3.5, y, 2.1)], .014, chrome, "rack", smooth_path=False)
        for x in (.8, 1.7, 2.6, 3.4): tube([(x, .2, 1.98), (x, .2, 2.1), (x, 1.35, 2.1), (x, 1.35, 1.98)], .012, chrome, "rack", smooth_path=False)
        with at(1.2, .75, 2.12):
            box(-.38, .3, -.4, .35, 0, .3, mat("#a8553f", .1), .03, "case")
            for q in (-.2, .12): box(q, q + .05, -.408, -.395, -.0, .305, mat("#e0b877"), .004, "strap")
        with at(1.86, .7, 2.12): box(-.26, .26, -.35, .35, 0, .22, mat("#5f7050", .1), .03, "case")
        with at(1.86, .7, 2.36, turn=90): pillow(.62, .5, .2, mat("#d99a4e", .08), "bedroll")
        with at(2.75, .28, 2.2, tilt=8):  # Surfboard
            o = blob([((-.95, 0, 0), (.0, 0, 0), .05, .2), ((.0, 0, 0), (.95, 0, 0), .2, .05)], mat("#f0dcb4", .04), .03, 6, "board"); o.scale = (1, .3, 1)
        # Awning
        def awning(u, v): return (1.05 + u * 2.55, -.02 - v * 1.42, 1.96 - v * .22 - .05 * math.sin(math.pi * u) * v + (.012 * math.sin(u * 40) if v > .97 else 0) - (.12 * (v - .93) / .07 if v > .93 else 0))
        cloth(awning, 50, 30, mat("#efe3cd", .05, pattern="stripe", color2="#c96f54", scale=1), "awning", .01, uv_scale=(3.2, 1), group=2)
        for x in (1.1, 3.55):
            tube([(x, -1.38, 0), (x, -1.38, 1.76)], .016, mat("#7a5138", .2, LONG_Z), "awning-pole", smooth_path=False)


def table():
    with at(2.36, 3.3, 0, turn=-4):
        wood = mat("#a56b45", .2, LONG_X)
        for i in range(4): box(-.5, .56, -.27 + i * .137, -.14 + i * .137, .5, .53, wood, .006, "tabletop")
        for s in (-1, 1):
            tube([(s * .4 + .03, -.24, 0), (s * .4 + .03, .22, .5)], .016, mat("#7a5138", .2, LONG_Z), "leg", smooth_path=False)
            tube([(s * .4 + .03, .22, 0), (s * .4 + .03, -.24, .5)], .016, mat("#7a5138", .2, LONG_Z), "leg", smooth_path=False)
        with at(-.03, 0, .53): record_player("#c98a4a", "#c96f54")
        with at(.42, .1, .53): plant("bush", .055, .09, "#e8d6b0", .55, group=3)
        with at(.4, -.15, .53, turn=70): mug("#5d8a9c")
        with at(-.38, -.06, .53):
            lathe([(0, 0), (.05, 0), (.055, .1), (.045, .12), (.03, .13), (0, .13)], mat("#d8ad7c", .1), "jar")
    # A crate of records, and boxes under the awning
    with at(3.15, 3.42, 0, turn=8):
        w = mat("#b98d5a", .16, LONG_X)
        for z in (.02, .15, .28):
            box(-.24, .24, -.2, -.18, z, z + .1, w, .004, "slat"); box(-.24, .24, .18, .2, z, z + .1, w, .004, "slat")
            for s in (-1, 1): box(s * .24 - .01, s * .24 + .01, -.2, .2, z, z + .1, w, .004, "slat")
        for i in range(8):
            with at(0, -.13 + i * .037, .06, tilt=-8): box(-.155, .155, 0, .008, 0, .33, mat(rnd.choice(BOOKS)), .001, "sleeve")
    with at(3.75, 3.7, 0, turn=-12):
        box(-.28, .28, -.2, .2, .0, .36, mat("#5d8a7c", .06), .03, "coolbox"); box(-.29, .29, -.21, .21, .34, .42, mat("#f0e2c8", .05), .03, "lid")
        with at(0, 0, .42): plant("broad", .09, .15, "#c96f54", .6, group=3)


def pine(x, y, tall, wide, shades=("#3b6350", "#2f5247", "#4c7356")):
    """Layered branches that droop, with the light catching the tips."""
    z = height(x, y) if abs(x) < 9 and y < 8 else 0
    with at(x, y, z - .05, turn=rnd.uniform(0, 360)):
        tube([(0, 0, 0), (0, 0, tall * .55), (.02, 0, tall * .98)], .05 * tall ** .5 + .02, mat("#5a3f38", .25, (12, 12, 2)), "trunk", taper=True)
        layers = int(8 + tall * 2.2)
        batch = {c: [] for c in shades}
        for k in range(layers):
            t = k / (layers - 1)
            h, r = tall * (.16 + .82 * t), wide * (1 - t) ** .85 + .06
            count = int(9 + 13 * (1 - t))
            for i in range(count):
                a = i * 2 * math.pi / count + k * .7 + rnd.uniform(-.12, .12)
                batch[rnd.choice(shades)].append(((0, 0, h + rnd.uniform(-.04, .04)), a, rnd.uniform(-.1, .12), r * rnd.uniform(.82, 1.12), r * .42 + .05, rnd.uniform(.55, .85)))
        for c, items in batch.items(): leaves(items, mat(c, .22), "needles", group=41)


def trees():
    for x, y, t, w in ((-4.5, 5.6, 5.4, 1.25), (-3.5, 7.0, 4.3, 1.0), (-5.6, 7.2, 5.8, 1.35), (-2.5, 7.3, 2.9, .75), (4.7, 7.2, 5.2, 1.25), (3.35, 7.35, 3.7, .95), (6.0, 6.6, 6, 1.4), (2.35, 7.5, 2.3, .62), (-6.4, 5.4, 5, 1.3)):
        pine(x, y, t, w)
    # A big trunk close on the left holds the lights and a lantern
    bark = mat("#6d4a3f", .28, (9, 9, 1.4))
    tube([(-3.72, 2.35, -.1), (-3.66, 2.38, 1.2), (-3.7, 2.4, 2.6), (-3.62, 2.4, 4.4)], .19, bark, "big-trunk")
    for a, L, h in ((.4, .9, 2.55), (-.5, .7, 2.9), (.1, 1.1, 3.1)):
        tube([(-3.68, 2.4, h), (-3.68 + L * .6 * math.cos(a), 2.4 + L * .6 * math.sin(a), h + .16), (-3.68 + L * math.cos(a), 2.4 + L * math.sin(a), h + .12)], .035, bark, "bough", taper=True)
    u, items = rnd.uniform, []
    for _ in range(420):
        x = -2.9 + rnd.gauss(0, .42); y, z = 2.4 + rnd.gauss(0, .3), 2.92 + abs(x + 3.1) * .25 + rnd.gauss(0, .12)
        items.append(((x, y, z), u(0, 6.28), u(-.7, .3), u(.12, .22), u(.06, .09), u(.3, 1)))
    leaves(items, mat("#4c7356", .24), "canopy", group=3)
    for left, right, sag in (((-3.7, 2.9, 2.75), (.9, 3.9, 2.98), .42), ((.9, 3.9, 2.98), (4.6, 3.2, 2.7), .36)):
        string_lights([Vector(left).lerp(Vector(right), i / 12) - Vector((0, 0, sag * (1 - (i / 6 - 1) ** 2))) for i in range(13)], .27, 4.5)
    tube([(.9, 3.93, 0), (.9, 3.93, 3.04)], .024, mat("#7a5138", .2, LONG_Z), "light-pole", smooth_path=False)
    with at(-2.42, 2.35, 2.02):
        tube([(0, 0, .24), (0, 0, 1.1)], .004, mat("#d9c8a4"), "cord", smooth_path=False)
        lathe([(0, .24), (.04, .22), (.065, .17), (.06, .165)], mat("#3a3f55", rough=.4), "cap")
        lathe([(.045, .17), (.052, .08), (.045, .01), (0, .01)], mat("#ffc070", glow=8), "lantern", group=13).lightgroup = "lantern"
        lathe([(0, -.02), (.065, -.02), (.06, .012)], mat("#3a3f55", rough=.4), "base")
        lamp("POINT", (.05, -.12, .06), "#ffa04c", 10, "lantern", .06)


def shore():
    u = rnd.uniform
    for _ in range(60):
        x = u(-6, 6)
        y = 7.55 + .5 * noise.noise(Vector((x * .45, 0, 7))) + u(-.35, .35)
        if -.6 < x < .6: continue
        r = u(.06, .2) * (1.5 if rnd.random() < .15 else 1)
        blob([((x, y, height(x, y)), (x + r * .5, y, height(x, y) + r * .1), r, r * .8)], mat(rnd.choice(("#7f7a8c", "#6a6679", "#9a8f98")), .15), .03, 5, "rock")
    items = []
    for _ in range(150):
        x = rnd.choice((-4, -2.6, 1.5, 3.0, 4.8)) + rnd.gauss(0, .3)
        y = 7.9 + rnd.gauss(0, .16)
        items.append(((x, y, -.15), u(0, 6.28), u(1.25, 1.5), u(.4, .85), .035, u(.1, .4)))
    leaves(items, mat("#6f8a52", .2), "reeds", group=3)
    # Jetty and canoe
    wood = mat("#8a6248", .24, LONG_X)
    with at(.02, 7.0, .0):
        for i in range(30): box(-.36, .36, i * .155, i * .155 + .138, .06, .095, wood, .006, "plank")
        for y in (.9, 2.3, 3.7, 4.5):
            for s in (-1, 1): tube([(s * .37, y, -.4), (s * .37, y, .34)], .04, mat("#5f463c", .2, LONG_Z), "post", smooth_path=False)
        with at(.37, 4.5, .36): lathe([(0, .16), (.035, .14), (.05, .1), (.045, 0), (0, 0)], mat("#ffc070", glow=7), "lantern", group=13).lightgroup = "lantern"; lamp("POINT", (0, 0, .2), "#ffa04c", 9, "lantern", .05)
    with at(-1.0, 10.3, -.2, turn=22):
        def hull(a, b):  # a along, b across
            t = a * 2 - 1
            w = .34 * (1 - abs(t) ** 2.6)
            ang = (b - .5) * math.pi
            return (t * 1.5, w * math.sin(ang), .34 - (.32 * (1 - abs(t) ** 6) + .0) * math.cos(ang) + .16 * abs(t) ** 4)
        cloth(hull, 40, 14, mat("#c9553f", .08, rough=.4), "canoe", .02)
        for t in (-.55, .45): box(t - .07, t + .07, -.28, .28, .27, .29, mat("#d8ad7c", .1), .004, "bench")
        tube([(-.8, -.1, .32), (.7, .18, .36)], .014, mat("#d8ad7c"), "paddle", smooth_path=False)


def clutter():
    def rug(a, b): return (-.6 + a * 2.3, .75 + b * 1.05, .022 + height(-.6 + a * 2.3, .75 + b * 1.05) + .006 * noise.noise(Vector((a * 6, b * 6, 0))))
    cloth(rug, 40, 24, mat("#e8d6b0", .06, pattern="check", color2="#b5533f", scale=1), "picnic-rug", .012, uv_scale=(12, 6))
    with at(-.98, 1.2, .02, turn=14, size=.85):  # Basket
        box(-.24, .24, -.16, .16, 0, .22, mat("#b98d5a", .14, (30, 30, 30)), .03, "basket")
        tube([(-.24, 0, .18), (-.2, 0, .38), (0, 0, .46), (.2, 0, .38), (.24, 0, .18)], .013, mat("#94693e"), "basket-handle")
        for i, c in enumerate(("#c94f3f", "#d99a4e", "#8fae5a")): blob([((-.12 + i * .12, -.03, .23), (-.12 + i * .12, -.03, .235), .052, .05)], mat(c, .06), .012, 3, "fruit")
    with at(.62, 1.42, .04, turn=-24):  # Open book
        for s in (-1, 1):
            def page(a, b, s=s): return (s * a * .16, -.11 + b * .22, .012 + .022 * math.sin(a * math.pi * .9))
            cloth(page, 12, 2, mat("#f0e6d0", .04), "page", .008)
        box(-.17, .17, -.118, .118, 0, .006, mat("#4c6e8a"), .003)
    with at(1.36, 1.35, .1, turn=30): pillow(.46, .46, .18, mat("#4c6e8a", .06, pattern="check", color2="#6b90ab", scale=6), "rug-cushion")
    with at(.12, 1.3, .04):  # Lantern on the rug
        lathe([(0, 0), (.055, 0), (.055, .02), (.045, .025)], mat("#3a3f55", rough=.4), "base")
        lathe([(.042, .025), (.05, .08), (.042, .14), (0, .145)], mat("#ffc070", glow=5), "lantern", group=13).lightgroup = "lantern"
        lathe([(.05, .14), (.045, .16), (0, .175)], mat("#3a3f55", rough=.4), "cap")
        lamp("POINT", (0, -.1, .12), "#ffa04c", 5, "lantern", .05)
    # Guitar against the log
    with at(-2.98, 2.78, .0, turn=16, tilt=-13):
        body = blob([((0, 0, .17), (0, 0, .19), .17, .17), ((0, 0, .38), (0, 0, .4), .12, .12)], mat("#c98a4a", .1, LONG_Z, .35), .02, 8, "guitar")
        body.scale = (1, .32, 1)
        with at(0, -.058, .3, tilt=90): lathe([(0, 0), (.043, 0)], mat("#2b1d20"), "hole")
        box(-.024, .024, -.062, -.038, .36, .98, mat("#5a3a33"), .005, "neck"); box(-.036, .036, -.055, -.03, .97, 1.1, mat("#5a3a33"), .008, "headstock"); box(-.05, .05, -.066, -.05, .13, .15, mat("#5a3a33"), .003, "bridge")
    # Mushrooms and ferns close to the camera
    for x, y, s, c in ((-1.95, 1.62, 1.5, "#c9553f"), (-1.78, 1.52, 1.0, "#c9553f"), (-2.1, 1.5, .8, "#c9553f"), (2.2, 1.75, 1.2, "#d99a4e"), (2.34, 1.66, .9, "#d99a4e")):
        with at(x, y, height(x, y) - .005, size=s):
            lathe([(.022, 0), (.016, .05), (.018, .09)], mat("#f0e6d6", .05), "stalk", 14)
            lathe([(.0, .085), (.05, .08), (.058, .09), (.048, .115), (.025, .132), (0, .137)], mat(c, .08), "cap", 24)
            for k in range(5): blob([((.034 * math.cos(k * 1.26), .034 * math.sin(k * 1.26), .122), (.034 * math.cos(k * 1.26), .034 * math.sin(k * 1.26), .1225), .007, .007)], mat("#f7efe4"), .004, 1, "spot")
    for x, y, s in ((-2.35, 1.1, 1.1), (2.42, 1.0, 1.15), (-2.75, 1.9, .8), (2.85, 1.9, .85), (1.72, 6.9, 1.2), (-1.75, 6.2, 1.2)):
        items = []
        for k in range(13):
            a, L = k * 2.4, rnd.uniform(.45, .7) * s
            for q in range(1, 15):
                t = q / 15
                r, z = L * t * .9, L * (1.05 * t - .85 * t * t)
                for e in (-1, 1): items.append(((x + r * math.cos(a), y + r * math.sin(a), height(x, y) + z), a + e * 1.1, .15 - t * .5, .16 * s * (1 - t) + .02, .034 * s, .4))
            tube([(x + L * t * .9 * math.cos(a), y + L * t * .9 * math.sin(a), height(x, y) + L * (1.05 * t - .85 * t * t)) for t in (0, .25, .5, .75, 1)], .005, mat("#4d7a48"), "frond")
        leaves(items, mat("#4f8a58", .2), "fern", group=3)


def lights():
    lamp("AREA", (-3, 14, 3.4), "#ff8f6a", 900, "sky", size=(12, 4), aim=(0, 2, .5))  # The last of the sun, over the water
    lamp("AREA", (2, 3, 9), "#8f7fe0", 420, "sky", size=(9, 9), aim=(0, 3, 0))
    lamp("AREA", (0, -5, 3.4), "#8a7fd8", 170, "sky", size=(7, 2), aim=(0, 3, .8))
    lamp("POINT", (3.6, 3.7, 1.55), "#ffb060", 34, "lantern", .1)  # Under the awning
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#7a5aa6"); w.node_tree.nodes["Background"].inputs[1].default_value = .5
    w.lightgroup = "sky"


def outside():
    """Marks where the lake and sky are. hills.py and the site draw the real view."""
    o = add("sky", mesh("sky", [(-90, 70, -20), (90, 70, -20), (90, 70, 70), (-90, 70, 70)], [(0, 1, 2, 3)]), mat("#c0607a", glow=.6), group=1)
    o.lightgroup = "city"
