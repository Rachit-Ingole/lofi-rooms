"""What goes past the night train, as three strips: mountains, villages, and trees close to the line.
Each strip ends where it begins, so the site can scroll it for ever. Drawn flat, as a cut-out."""
import math
from kit import *

W, BAND = 48, 9  # Each strip is 48 wide and up to 9 tall, on a sheet 27 tall
CAMERA, CUTOUT = dict(loc=(0, -60, 13.5), aim=(0, 0, 13.5), across=W), True
MOON = "#a9c4ff"


def hazy(colour, haze, amount):
    m = mat(colour, .14, (.12, .12, .12)).copy()
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = rgb(haze), amount
    return m


def around(x, wide, seed, f=1.0):
    """Noise that repeats every W."""
    a = 2 * math.pi * x / W
    return noise.noise(Vector((math.cos(a) * wide * f + seed, math.sin(a) * wide * f, seed)))


def land(base, y, depth, height, m, group, snow=None, line=99):
    """A repeating hillside. height(x, t) with t from front (0) to back (1)."""
    nx, ny = 420, 26
    v = [(-W / 2 - .5 + (W + 1) * i / nx, y + depth * j / ny, base + height(-W / 2 - .5 + (W + 1) * i / nx, j / ny)) for i in range(nx + 1) for j in range(ny + 1)]
    f = [(i * (ny + 1) + j, (i + 1) * (ny + 1) + j, (i + 1) * (ny + 1) + j + 1, i * (ny + 1) + j + 1) for i in range(nx) for j in range(ny)]
    edge = len(v)  # A skirt down to the foot of the strip, so nothing shows underneath
    v += [(v[i * (ny + 1)][0], y, base) for i in range(nx + 1)]
    f += [(edge + i, edge + i + 1, (i + 1) * (ny + 1), i * (ny + 1)) for i in range(nx)]
    me = mesh("land", v, f); me.materials.append(m)
    if snow:
        me.materials.append(snow)
        for p in me.polygons:
            if p.center.z - base > line + .9 * noise.noise(p.center * .8): p.material_index = 1
    add("land", me, None, smooth=True, group=group)


def everywhere(x, make):
    """Repeats whatever crosses the join on the other side."""
    make(x)
    if x < -W / 2 + 4: make(x + W)
    if x > W / 2 - 4: make(x - W)


def firs(spots, m, group, rows=6):
    v, f = [], []
    def one(x, y, z, t):
        for k in range(rows):
            z0, r, k0, n = t * k * .82 / rows, t * .23 * (1 - k / rows * .92), len(v), 10
            v.extend([(x + r * math.cos(6.283 * i / n) * rnd.uniform(.75, 1.15), y + r * math.sin(6.283 * i / n), z + z0 + t * rnd.uniform(.02, .07)) for i in range(n)] + [(x, y, z + z0 + t * 1.75 / rows)])
            f.extend([(k0 + i, k0 + (i + 1) % n, k0 + n) for i in range(n)])
    for x, y, z, t in spots: everywhere(x, lambda q: one(q, y, z, t))
    add("firs", mesh("firs", v, f), m, group=group)


def build():
    u = rnd.uniform
    # Mountains, at the top of the sheet
    def peaks(x, t):
        v = sum(a * (1 - abs(around(x, 1.25, 3.3 + t * .4, f)) * 2) for a, f in ((1, 1), (.42, 2.1), (.2, 4.3), (.09, 8.7), (.04, 17)))
        return .8 + 6.9 * max(0, v / 1.75) ** 1.15 * math.sin(math.pi * min(1, .12 + t * .8)) ** .7
    def foothills(x, t): return .5 + 2.3 * (.55 + around(x, 1.9, 21 + t * .4) + .35 * around(x, 5, 9 + t)) * math.sin(math.pi * min(1, .15 + t * .7))
    land(18, 6, 12, peaks, hazy("#6f83c0", "#3c5c9c", .16), 20, hazy("#dfe8ff", "#8fb0e8", .22), 4.5)
    land(18, 0, 5, foothills, hazy("#3f5a94", "#27457e", .12), 21)
    # Villages between dark hills
    def hills(x, t): return max(.12, 1.5 + 2.2 * around(x, 1.4, 41 + t * .5) + .5 * around(x, 4, 7 + t)) * math.sin(math.pi * min(1, .1 + t * .55))
    land(9, 0, 10, hills, hazy("#2f4c6c", "#1c3a62", .09), 22)
    firs([(x, y := u(2, 8), 9 + hills(x, y / 10) - .08, u(.45, 1.05)) for x in (u(-W / 2, W / 2) for _ in range(520)) if noise.noise(Vector((x * .35, 5, 1))) > -.12], hazy("#24425a", "#17325a", .07), 23)
    glow = {c: ([], []) for c in ("#ffc877", "#ffb052", "#ffe3b0")}
    for centre, count in ((-17, 9), (-3.5, 15), (6, 6), (16.5, 12)):
        for _ in range(count):
            x, y = centre + rnd.gauss(0, 1.9), u(.3, 3.4)
            z, w, h = 9 + hills(x, y / 10) - .08, u(.42, .75), u(.3, .5)
            box(x, x + w, y, y + .5, z, z + h, hazy(rnd.choice(("#7d86a8", "#8a7f92", "#5f7598")), "#223c66", .08), 0, "house", group=24)
            add("roof", mesh("roof", [(x - .06, y - .06, z + h - .02), (x + w + .06, y - .06, z + h - .02), (x + w + .06, y + .25, z + h + .3), (x - .06, y + .25, z + h + .3)], [(0, 1, 2, 3)]), hazy(rnd.choice(("#5a4058", "#42486e", "#6a4a54")), "#1c3058", .07), group=24)
            for k in range(int(w / .2)):
                if rnd.random() < .72:
                    v, f = glow[rnd.choice(list(glow))]; a, b, n = x + .06 + k * .2, z + h * .42, len(v)
                    v += [(a, y - .02, b), (a + .09, y - .02, b), (a + .09, y - .02, b + .13), (a, y - .02, b + .13)]; f.append((n, n + 1, n + 2, n + 3))
    with at(-3.1, 2.2, 9 + hills(-3.1, .22) - .08):  # A church above the biggest village
        stone = hazy("#8a90b0", "#2a4570", .1)
        box(-.22, .22, 0, .44, 0, 1.5, stone, 0, "tower", group=25); add("spire", mesh("spire", [(-.28, -.05, 1.5), (.28, -.05, 1.5), (.28, .5, 1.5), (-.28, .5, 1.5), (0, .22, 2.6)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), hazy("#42486e", "#1c3058", .07), group=25)
        box(-.08, .08, -.02, 0, 1.05, 1.25, mat("#ffe3b0", glow=1.6), 0, "clock", group=26).lightgroup = "city"
    for c, (v, f) in glow.items(): add("lit", mesh("lit", v, f), mat(c, glow=1.7), group=26).lightgroup = "city"
    # Close to the line: a bank with firs, bushes and a fence
    def bank(x, t): return .75 + .5 * around(x, 2.2, 63) + .25 * around(x, 7, 5) + t * .5
    land(0, 0, 3, bank, hazy("#16283c", "#0c1c36", .05), 27)
    near = hazy("#1b3242", "#0c1f38", .05)
    spots, x = [], -W / 2
    while x < W / 2:
        gap = around(x, 1.7, 77) > .12
        if not gap: spots.append((x, y := u(.4, 2.6), bank(x, y / 3) - .1, u(2.4, 7.3) * (.7 + .5 * abs(around(x, 3, 88)))))
        x += u(.35, 1.1) if not gap else u(1.2, 2)
    firs([(a, b, c, min(d, 7.6)) for a, b, c, d in spots], near, 28, 9)
    items = []
    for _ in range(900):
        x = u(-W / 2, W / 2)
        for q in ([x, x + W] if x < -W / 2 + 1 else [x, x - W] if x > W / 2 - 1 else [x]): items.append(((q, u(-.1, .6), bank(x, 0) - .1), u(0, 6.28), u(.7, 1.5), u(.2, .55), .06, u(.2, .9)))
    leaves(items, near, "bushes", group=29)
    moon = bpy.data.lights.new("city", "SUN"); moon.color, moon.energy, moon.angle = rgb(MOON)[:3], 2.0, .05
    o = bpy.data.objects.new("moon", moon); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector((-.75, .42, -.6)).to_track_quat("-Z", "Y").to_euler(); o.lightgroup = "city"
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#4a69b0"); w.node_tree.nodes["Background"].inputs[1].default_value = .42; w.lightgroup = "city"
