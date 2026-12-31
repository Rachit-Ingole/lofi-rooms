"""What lies across the lake from the campsite: a wooded shore, hills and mountains. A cut-out, so the site adds the sky and the water."""
import campsite, math
from kit import *

CAMERA, CUTOUT = campsite.CAMERA, True


def hazy(colour, haze, amount):
    """Paint seen through evening air."""
    m = mat(colour, .16, (.05, .05, .05))
    m = m.copy()
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = rgb(haze), amount
    return m


def ridge(y, depth, tall, colour, seed, group, rough=1.0, snow=None, valley=.35):
    nx, ny, wide = 230, 36, y * 1.5
    def h(x, t):
        p = Vector((x / wide * 5.2 + seed, t * 1.6, seed))
        v, a, f = 0, 1, 1
        for _ in range(6):
            v += a * (1 - abs(noise.noise(p * f)) * 2); a *= .5 * rough; f *= 2.05
        middle = 1 - valley * math.exp(-(x / wide * 3.4 + .12) ** 2 * 3)
        return tall * max(0, v / 1.9) ** 1.5 * middle * math.sin(math.pi * min(1, t * 1.05 + .02)) ** .8 - .3
    v = [(-wide / 2 + wide * i / nx, y + depth * j / ny, h(-wide / 2 + wide * i / nx, j / ny)) for i in range(nx + 1) for j in range(ny + 1)]
    f = [(i * (ny + 1) + j, (i + 1) * (ny + 1) + j, (i + 1) * (ny + 1) + j + 1, i * (ny + 1) + j + 1) for i in range(nx) for j in range(ny)]
    me = mesh("ridge", v, f)
    me.materials.append(colour)
    if snow:
        me.materials.append(snow)
        for p in me.polygons:
            if p.center.z > tall * (.5 + .16 * noise.noise(p.center * .22)): p.material_index = 1
    return add("ridge", me, None, smooth=True, group=group), h


def woods(y, count, tall, m, spread, group):
    v, f = [], []
    for _ in range(count):
        x, yy, t = rnd.uniform(-spread, spread), y + rnd.uniform(0, 5), rnd.uniform(*tall)
        t *= 1 + .5 * noise.noise(Vector((x * .13, 2, y)))
        for k in range(5):  # Stacked cones
            z0, r, k0, n = t * k * .17, t * .2 * (1 - k * .17), len(v), 9
            v += [(x + r * math.cos(6.283 * i / n) * rnd.uniform(.8, 1.1), yy + r * math.sin(6.283 * i / n), z0 + t * .06 - .2) for i in range(n)] + [(x, yy, z0 + t * .36 - .2)]
            f += [(k0 + i, k0 + (i + 1) % n, k0 + n) for i in range(n)]
    add("woods", mesh("woods", v, f), m, group=group)


def build():
    ridge(170, 60, 58, hazy("#8f7fb8", "#c07a9e", .3), 3.3, 30, .95, hazy("#ffd9cc", "#e09aa0", .34), .5)
    ridge(120, 36, 26, hazy("#6d5a96", "#9a5a92", .2), 8.1, 31, .9)
    ridge(84, 26, 11, hazy("#4d4a80", "#6a4480", .13), 14.7, 32, .85)
    woods(66, 520, (2.2, 4.4), hazy("#3a4672", "#5a3f7c", .1), 62, 33)
    woods(60, 420, (1.8, 3.6), hazy("#2c3a5c", "#40306a", .06), 56, 34)
    box(-60, 60, 59.6, 67, -.6, .05, hazy("#34406a", "#40306a", .06), 0, "bank", group=35)
    # A cabin with its lights on, and a jetty light
    with at(-9.5, 59.4, 0, turn=8):
        box(-1.5, 1.5, 0, 2, 0, 1.5, hazy("#6b4a5c", "#40306a", .05), 0, "cabin", group=36)
        add("roof", mesh("roof", [(-1.8, -.3, 1.45), (1.8, -.3, 1.45), (1.8, 1, 2.6), (-1.8, 1, 2.6)], [(0, 1, 2, 3)]), hazy("#40365c", "#40306a", .08), group=36)
        for x in (-.95, .1, .8): box(x, x + .42, -.03, 0, .5, 1.05, mat("#ffc877", glow=2.2), 0, "lit", group=61).lightgroup = "city"
    for x, z in ((9.5, .5), (15.2, .7), (24, .5), (-24, .6)): box(x, x + .3, 59.3, 59.4, z, z + .3, mat("#ffc877", glow=1.8), 0, "lit", group=61).lightgroup = "city"
    sun = bpy.data.lights.new("city", "SUN"); sun.color, sun.energy, sun.angle = rgb("#ffab7a")[:3], 3.4, .05
    o = bpy.data.objects.new("sun", sun); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector((.86, .16, -.42)).to_track_quat("-Z", "Y").to_euler(); o.lightgroup = "city"
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#8468b8"); w.node_tree.nodes["Background"].inputs[1].default_value = .55; w.lightgroup = "city"
