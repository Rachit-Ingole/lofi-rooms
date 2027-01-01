"""Building blocks for the landing page: soft, chunky shapes, painted patch by patch."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import kit
from kit import *
from mathutils.bvhtree import BVHTree


def fine_ball():
    """Rounder balls than the rooms use, because these characters are seen up close."""
    if kit._ball is None or len(kit._ball[0]) < 600:
        bm = kit.bmesh.new()
        kit.bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
        kit._ball = ([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces])
        bm.free()


def lump(parts, paint, faces=0, voxel=.05, smooth=8, name="lump", **k):
    """Melts capsules into one soft body. paint(middle, normal) picks the colour of each spot."""
    fine_ball()
    o = blob(parts, None, voxel * .4, smooth * 3, name)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = me
    me.materials.clear()
    me.shade_smooth()
    slots = {}
    for p in me.polygons:
        c = paint(p.center, p.normal) if callable(paint) else paint
        if c not in slots:
            slots[c] = len(slots)
            me.materials.append(mat(c, .07))
        p.material_index = slots[c]
    return o


def ground(o):
    """Finds the height of a body's surface at x, y."""
    tree = BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [p.vertices for p in o.data.polygons])
    def height(x, y):
        hit = tree.ray_cast(Vector((x, y, 50)), Vector((0, 0, -1)))[0]
        return hit.z if hit else 0
    return height


def front(o):
    """Finds the front of a body at x, z: the point and the way it faces. Faces are drawn on with this, so nothing sinks in."""
    tree = BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [p.vertices for p in o.data.polygons])
    def spot(x, z, lift=.012):
        p, n = tree.ray_cast(Vector((x, -50, z)), Vector((0, 1, 0)))[:2]
        return p + n * lift
    return spot


def patch_on(spot, x, z, r, colour, tall=1, lift=.012):
    """A round patch that follows the surface, like paint."""
    rings, n = 7, 36
    v = [spot(x, z, lift)] + [spot(x + r * i / rings * math.sin(math.tau * k / n), z + r * tall * i / rings * math.cos(math.tau * k / n), lift) for i in range(1, rings + 1) for k in range(n)]
    f = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)] + [(1 + i * n + k, 1 + (i + 1) * n + k, 1 + (i + 1) * n + (k + 1) % n, 1 + i * n + (k + 1) % n) for i in range(rings - 1) for k in range(n)]
    return add("patch", mesh("patch", v, f), mat(colour, .02), True)


def cone(r0, r1, z0, z1, m, sides=7, name="cone"):
    m = mat(m, .06) if isinstance(m, str) else m
    n = sides if sides == 3 else 30
    o = lathe([(0, z0), (r0, z0), (r1, z1), (0, z1)], m, name, n)
    return o


def ball(r, m, detail=1, squash=1, name="ball"):
    return lathe([(r * math.sin(math.pi * i / 16), -r * squash * math.cos(math.pi * i / 16)) for i in range(17)], mat(m, .06) if isinstance(m, str) else m, name, 28)


def pipe(points, r, colour, sides=5):
    """A bent bar with soft corners."""
    return tube(points, r, mat(colour, .05) if isinstance(colour, str) else colour, "pipe")


def lit(colour="#ffc46b", glow=5):
    return mat(colour, glow=glow)


def pine(h=.5, colour="#2f7a68"):
    cone(h * .07, h * .06, 0, h * .25, "#6b4334", 5)
    for i, (a, b, r) in enumerate(((.18, .55, .3), (.42, .78, .23), (.66, 1.0, .16))):
        with at(turn=i * 25): cone(h * r, 0.002, h * a, h * b, colour, 7)


def tree(h=.45, colour="#6fae5c"):
    cone(h * .07, h * .05, 0, h * .5, "#6b4334", 5)
    with at(0, 0, h * .7): ball(h * .3, colour)
    with at(h * .16, 0, h * .56): ball(h * .19, colour)


def house(w=.34, d=.3, h=.3, wall="#f1dfc0", roof="#c4523f", floors=1, chimney=True):
    """Faces -y. Every window has its light on."""
    H = h * floors
    box(-w / 2, w / 2, -d / 2, d / 2, -.25, H, mat(wall, .05), .008)
    e, r = .045, h * .62
    v = [(-w / 2 - e, -d / 2 - e, H - .02), (w / 2 + e, -d / 2 - e, H - .02), (w / 2 + e, d / 2 + e, H - .02), (-w / 2 - e, d / 2 + e, H - .02), (0, -d / 2 - e, H + r), (0, d / 2 + e, H + r)]
    add("roof", mesh("roof", v, [(0, 3, 5, 4), (1, 4, 5, 2), (0, 4, 1), (2, 5, 3), (0, 1, 2, 3)]), mat(roof, .06))
    tri = [(-w / 2 + .02, -d / 2 - e - .003, H + .005), (w / 2 - .02, -d / 2 - e - .003, H + .005), (0, -d / 2 - e - .003, H + r * .8)]
    add("gable", mesh("gable", tri, [(0, 1, 2)]), mat(wall, .05))
    wood = mat("#7a4a38", .05)
    def pane(x, z, s=.05):
        box(x - s - .012, x + s + .012, -d / 2 - .012, -d / 2, z - s - .012, z + s + .012, wood, 0)
        box(x - s, x + s, -d / 2 - .017, -d / 2 - .011, z - s, z + s, lit(), 0)
        box(x - .006, x + .006, -d / 2 - .021, -d / 2 - .015, z - s, z + s, wood, 0)
    for f in range(floors):
        z = h * f + h * .55
        if f == 0:
            box(-w * .3 - .045, -w * .3 + .055, -d / 2 - .014, -d / 2, 0, h * .7, mat("#4c6e8a", .05), .004)
            pane(w * .22, z)
        else:
            pane(-w * .24, z); pane(w * .24, z)
        with at(turn=90): 
            box(-.05, .05, -w / 2 - .012, -w / 2, z - .05, z + .05, lit(), 0)
        with at(turn=-90):
            box(-.05, .05, -w / 2 - .012, -w / 2, z - .05, z + .05, lit(), 0)
    if chimney: box(w * .2, w * .2 + .07, .02, .09, H, H + r + .06, mat("#8a4a40", .05), .006)


def street_lamp(h=.42):
    pipe([(0, 0, 0), (0, 0, h), (.07, 0, h + .03)], .011, "#3a2620", 4)
    with at(.085, 0, h - .005): ball(.035, lit("#ffcf85", 9))
    lamp("POINT", (.085, -.03, h - .06), "#ffb35c", 1.2, "lamp", .04)


def bulbs(points, every=.16):
    """String lights hung between points, sagging in the middle."""
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        n = max(3, int((b - a).length / every))
        path = [a.lerp(b, i / n) - Vector((0, 0, .32 * (b - a).length * .5 * (1 - (2 * i / n - 1) ** 2))) for i in range(n + 1)]
        pipe(path, .006, "#33241f", 4)
        for i, p in enumerate(path[1:-1]):
            with at(*(p - Vector((0, 0, .025)))): ball(.024, lit(("#ffd27a", "#ff9d7a", "#ffe9b8")[i % 3], 7))


def rock(parts, top, side="#a5859f", under="#8a6d92", faces=900, seed=0):
    """A floating island: soft top, crumbling underside."""
    def paint(c, n):
        if n.z > .55: return top if noise.noise(c * 2 + Vector((seed, 0, 0))) > -.18 else shade(top, .88)
        return side if noise.noise(c * 3) > -.05 else under
    return lump(parts, paint, faces, .06, 5, "rock")


def shade(colour, k):
    return "#" + "".join(f"{min(255, int(int(colour[i:i + 2], 16) * k)):02x}" for i in (1, 3, 5))


def headphones(r, tube_r=.07, band="#f3e4c6", cup="#e0533c", spread=1.0):
    """Around the current spot, over the top (z) with cups at -x and +x."""
    pipe([(r * spread * math.cos(a), 0, r * math.sin(a)) for a in (math.pi * i / 14 for i in range(15))], tube_r, band, 8)
    for s in (-1, 1):
        with at(s * r * spread * .97, 0, -.04, roll=s * 90):
            cone(.36 * r, .42 * r, -.16 * r, -.04 * r, "#fff1d6", 10)
            cone(.42 * r, .38 * r, -.04 * r, .16 * r, cup, 10)
            cone(.24 * r, .2 * r, .16 * r, .2 * r, "#f7b267", 10)


@contextmanager
def part(name, pivot=(0, 0, 0)):
    """Everything made inside can move on its own on the site, around the pivot."""
    before = set(bpy.data.objects)
    yield
    at_ = kit._stack[-1] @ Vector(pivot)
    for o in set(bpy.data.objects) - before:
        if "part" not in o: o["part"], o["pivot"] = name, tuple(at_)


def critter(kind="cat", colour="#ee9a4f", belly="#fff0d6", phones=None, scarf=None, asleep=False, arms=0, size=1):
    """A little animal sitting on the ground, facing -y, about .5 tall. arms: 0 down, 1 forward, 2 up."""
    ink_ = "#33203a"
    with at(size=size):
        lump([((0, 0, .13), (0, .01, .2), .135, .115)], lambda c, n: belly if c.y < -.06 and abs(c.x) < .075 and c.z < .24 else colour, 150, .02, 4, "body")
        for s in (-1, 1):
            with at(s * .07, -.1, .035): ball(.045, shade(colour, .92), 1, .8)
            z, y, x = ((.14, -.09, .1), (.2, -.16, .09), (.38, -.05, .19))[arms]
            pipe([(s * .1, -.02, .22), (s * x, y, z)], .032, shade(colour, .95), 5)
        with at(0, -.02, .37, size=.94):
            snout = dict(bear=.05, capybara=.085, dog=.06).get(kind, .02)
            def paint(c, n):
                if kind in ("bear", "capybara", "cat", "dog") and c.y < -.115 and c.z < -.0 and abs(c.x) < .075: return belly if kind != "capybara" else shade(colour, .8)
                if kind == "panda": return colour
                return colour
            lump([((-.045, 0, 0), (.045, 0, 0), .135, .135), ((0, -.09, -.035), (0, -.1 - snout, -.035), .07, .065)], paint, 190, .02, 4, "head")
            front = -.142
            for s in (-1, 1):
                if kind == "cat":
                    with at(s * .1, 0, .09, roll=s * 20, turn=45): cone(.062, .004, 0, .12, colour, 4)
                elif kind == "bunny":
                    with at(s * .055, .01, .1, roll=s * 10): cone(.03, .042, 0, .13, colour, 6); cone(.042, .012, .13, .25, colour, 6)
                    with at(s * .055, -.022, .12, roll=s * 10): cone(.02, .024, 0, .13, "#f4a9a0", 5)
                elif kind == "frog":
                    with at(s * .075, -.03, .12): ball(.05, colour)
                elif kind == "mouse":
                    with at(s * .13, .01, .11, tilt=82): cone(.085, .085, -.014, .014, colour, 9); cone(.056, .056, .014, .02, "#f4a9a0", 9)
                elif kind == "fox":
                    with at(s * .1, 0, .08, roll=s * 16, turn=45): cone(.066, .004, 0, .15, colour, 4)
                else:
                    with at(s * .115, .0, .1): ball(.045, shade(colour, .85))
                ex, ez = (.075, .13) if kind == "frog" else (.075, .015)
                ey = -.075 if kind == "frog" else front
                if asleep: pipe([(s * (ex + .025), ey - .002, ez + .006), (s * ex, ey - .012, ez - .008), (s * (ex - .025), ey - .008, ez + .004)], .006, ink_, 4)
                else:
                    with at(s * ex, ey, ez): ball(.019, ink_)
                with at(s * .108, front + .025, -.035, tilt=80, turn=s * 35): cone(.024, .02, 0, .008, "#f5846b", 6)
            if kind != "frog":
                with at(0, -.16 - snout, -.012): ball(.018, ink_ if kind != "bunny" else "#a8432f")
            if phones: headphones(.165, .017, "#fff1d6", phones)
        if scarf:
            with at(0, -.01, .265): cone(.115, .1, -.03, .035, scarf, 9)
            box(.03, .085, -.15, -.12, .1, .26, mat(scarf, .05), .004)


def birdie(colour="#fbf6ea", bill="#f5922f", tie=None, tall=.34):
    """A goose, or a duck when it is not tall."""
    lump([((0, .1, .27), (0, -.06, .27), .13, .15), ((0, .2, .33), (0, .3, .4), .07, .03)], colour, 150, .02, 4, "body")
    lump([((0, -.13, .34), (0, -.15, .34 + tall), .065, .048), ((0, -.16, .38 + tall), (0, -.19, .37 + tall), .072, .066)], colour, 130, .017, 4, "neck")
    with at(0, -.24, .365 + tall, tilt=95): cone(.036, .012, 0, .11, bill, 6)
    for s in (-1, 1):
        with at(s * .06, -.205, .4 + tall): ball(.013, "#33203a")
        lump([((s * .13, -.04, .3), (s * .12, .16, .33), .06, .03)], shade(colour, .93), 50, .02, 3, "wing")
        pipe([(s * .06, 0, .15), (s * .06, 0, .02)], .014, bill, 4)
        with at(s * .06, -.04, .01): box(-.045, .045, -.06, .05, -.01, .012, mat(bill, .05), .004)
    if tie:
        for s in (-1, 1):
            with at(0, -.205, .37, roll=s * 90): cone(.012, .045, 0, .075, tie, 4)


def cloud(parts, colour="#efe6ff", faces=380):
    return lump(parts, lambda c, n: colour if n.z > -.35 else shade(colour, .86), faces, .06, 5, "cloud")


def night(warm=(-.6, -1.6, 2.2), power=60):
    lamp("AREA", (-4, -4, 6), "#a9b4ff", 420, "moon", size=(3, 3), aim=(0, 0, .4))
    lamp("AREA", (5, -1, 3.5), "#ff8ec2", 170, "rim", size=(3, 3), aim=(0, 0, .5))
    lamp("AREA", (-1, -3, -4), "#b18cff", 75, "under", size=(4, 2), aim=(0, 0, -.6))
    if power: lamp("AREA", warm, "#ffbe78", power, "warm", size=(1.2, 1.2), aim=(0, 0, .3))


def world(colour="#7a6ac0", strength=.55):
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    b = w.node_tree.nodes["Background"]
    b.inputs[0].default_value, b.inputs[1].default_value = rgb(colour), strength
