"""A wide windowsill over a hillside town: dusk at the top of the page, dawn at the bottom."""
from shelf import *

LEAVES = ("#d98a2f", "#c4602a", "#e0a640", "#a8432f")


def backdrop(colours):
    """The sky, as smooth bands of light. colours: (height from 0 to 1, colour)."""
    m = bpy.data.materials.new("sky"); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n.get("Principled BSDF"); co = n.new("ShaderNodeTexCoord"); sep = n.new("ShaderNodeSeparateXYZ"); ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    while len(e) < len(colours): e.new(.5)
    for i, (h, c) in enumerate(colours): e[i].position, e[i].color = h, rgb(c)
    l.new(co.outputs["UV"], sep.inputs[0]); l.new(sep.outputs["Y"], ramp.inputs[0])
    l.new(ramp.outputs[0], b.inputs["Emission Color"]); b.inputs["Base Color"].default_value = (0, 0, 0, 1); b.inputs["Emission Strength"].default_value = 1
    add("sky", mesh("sky", [(-40, 60, -14), (40, 60, -14), (40, 60, 26), (-40, 60, 26)], [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)]), m, group=1).lightgroup = "city"


def town(shades, lights, seed=5):
    """Layers of hill with houses on them, paler as they get further away."""
    r = random.Random(seed)
    flat = lambda c: mat(c, glow=.75)
    for y, base, high, shade_, count, size in shades:
        top = lambda x: base + high * (.5 * math.sin(x * .16 + y) + .3 * math.sin(x * .37 + y * 2) + .12 * math.sin(x * .9 + y))
        xs = [-34 + i * .5 for i in range(137)]
        add("ridge", mesh("ridge", [(x, y, -14) for x in xs] + [(x, y, top(x)) for x in xs], [(i, i + 1, i + 138, i + 137) for i in range(136)]), flat(shade_), group=20).lightgroup = "city"
        for _ in range(count):
            x = r.uniform(-.55, .55) * (y + 9)
            z, w, h = top(x) - r.uniform(0, 1.1) * size, size * r.uniform(.7, 1.2), size * r.uniform(.7, 1.5)
            if r.random() < .42:  # A tree
                with at(x, y - .3, z): blob([((0, 0, .3 * size), (0, 0, .75 * size), .42 * size, .3 * size)], flat(shade(shade_, r.uniform(.82, .95))), .16 * size, 3, "tree", group=21).lightgroup = "city"
                continue
            wall = flat(shade(shade_, r.uniform(1.05, 1.22)))
            box(x, x + w, y - .4, y - .3, z - 1, z + h, wall, 0, "home", group=22).lightgroup = "city"
            add("roof", mesh("roof", [(x - .12 * size, y - .42, z + h), (x + w + .12 * size, y - .42, z + h), (x + w * .8, y - .42, z + h + .4 * size), (x + w * .2, y - .42, z + h + .4 * size)], [(0, 1, 2, 3)]), flat(shade(shade_, .8)), group=23).lightgroup = "city"
            for i in range(int(w / size * 2.2)):
                for k in range(int(h / size * 1.9)):
                    if r.random() < lights:
                        a, b = x + (.16 + i * .42) * size, z + h - (.36 + k * .46) * size
                        box(a, a + .2 * size, y - .45, y - .44, b, b + .24 * size, mat(r.choice(("#ffc46b", "#ffae4f", "#ffd894")), glow=1.5), 0, "lit", group=24).lightgroup = "city"


def frame(wood="#7a4a30"):
    """The board everything stands on, the window frame at each side, and a curtain."""
    w = mat(wood, .2, (12, 12, 1.1), .5)
    box(-8, 8, -1.75, 1.5, -.36, 0, mat("#96603c", .2, GRAIN, .5), .03, "board")
    box(-8, 8, -1.79, -1.7, -.38, .012, mat("#b0734a", .2, GRAIN, .5), .025, "edge")
    for x in (-4.62, 4.62): box(x - .2, x + .2, 1.3, 1.6, 0, 4.4, w, .03, "post")
    box(-5, 5, 1.3, 1.6, 0, .13, w, .03, "rail"); box(-5, 5, 1.3, 1.6, 3.62, 4.4, w, .03, "head")


def branch(points, leaves_, seed=2, size=.34):
    """A maple branch, with leaves shaped like stars."""
    r = random.Random(seed)
    pipe(points, .035, "#5a3524")
    v = [((1 if i % 2 == 0 else .42) * (1.15 if i == 0 else .82 if i in (4, 6) else 1) * math.sin(i * math.pi / 5), (1 if i % 2 == 0 else .42) * (1.15 if i == 0 else .82 if i in (4, 6) else 1) * math.cos(i * math.pi / 5)) for i in range(10)]
    for i in range(leaves_):
        t = r.uniform(0, len(points) - 1.001); a, b = Vector(points[int(t)]), Vector(points[int(t) + 1]); p = a.lerp(b, t % 1)
        s = size * r.uniform(.65, 1.15)
        with at(p.x + r.uniform(-.34, .34), p.y - r.uniform(.02, .3), p.z + r.uniform(-.44, .2), turn=r.uniform(-50, 50), tilt=r.uniform(-34, 34), roll=r.uniform(0, 360)):
            add("leaf", mesh("leaf", [(x * s, 0, z * s) for x, z in v] + [(0, -.05 * s, 0)], [(k, (k + 1) % 10, 10) for k in range(10)]), mat(r.choice(LEAVES), .14, through=.0), group=3)
