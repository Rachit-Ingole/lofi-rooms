"""One tall wooden shelf at night. Each scene on the landing page is one level of it."""
from poly import *
from figures import laptop, mug, record_player, string_lights

WOOD, EDGE, WALL = "#8a5636", "#a56a40", "#4f6f66"
GRAIN = (1.1, 12, 12)
CAMERA = dict(loc=(0, -9.4, 2.15), aim=(0, 0, 1.42), lens=46)
SHAPE = 9 / 16


def shell(wall=WALL, top=3.62):
    """The board everything stands on, the board above, and the wall behind."""
    box(-7, 7, -1.75, 1.7, -.36, 0, mat(WOOD, .2, GRAIN, .5), .03, "board")
    box(-7, 7, -1.79, -1.7, -.38, .012, mat(EDGE, .2, GRAIN, .5), .025, "edge")
    box(-7, 7, -1.75, 1.7, top, top + .4, mat(shade(WOOD, .8), .2, GRAIN, .5), .03, "board")
    box(-7, 7, 1.6, 1.7, -.4, top + .4, mat(wall, .09), 0, "wall")
    for x in (-5.6, -3.7, -1.8, .1, 2.0, 3.9, 5.8):  # Tongue and groove
        box(x, x + .03, 1.585, 1.6, 0, top, mat(shade(wall, .72), .05), 0, "groove")


def paper_lantern(x, y, z, r=.42, drop=1, colour="#ff9c3c", watts=30, squash=.86):
    """A ribbed paper lantern, lit from inside."""
    with at(x, y, z):
        pipe([(0, 0, r * squash), (0, 0, r * squash + drop)], .012, "#3a241c")
        o = lathe([(r * (math.sin(math.pi * (i + 2) / 32) ** .8) * (1 + .018 * (i % 2)), -r * squash * math.cos(math.pi * (i + 2) / 32)) for i in range(29)], mat(colour, glow=1.5), "lantern", 36, group=13); o.lightgroup = "lantern"
        cone(r * .3, r * .3, r * squash * .94, r * squash * 1.1, "#5a3022"); cone(r * .3, r * .3, -r * squash * 1.1, -r * squash * .94, "#5a3022")
        pipe([(0, 0, -r * squash), (0, 0, -r * squash - .22)], .018, "#b8432f")
        lamp("POINT", (0, -r * 1.25, -.1), "#ffa24a", watts, "lantern", r * .8)


def hanging_plant(size=1.2, cord="#d9c39a"):
    plant("trail", .2, .24, "#b9623a", size, "#5d7a46", group=3)
    for a in (.3, 2.4, 4.5): pipe([(.2 * math.cos(a), .2 * math.sin(a), .2), (0, 0, .75), (0, 0, 1.3)], .009, cord)


def candle():
    cone(.09, .085, 0, .22, "#efe0c0"); pipe([(0, 0, .2), (0, 0, .25)], .006, "#3a241c")
    cone(.026, .002, .24, .34, lit("#ffb347", 7)); lamp("POINT", (0, -.12, .34), "#ff9f45", 9, "lamp", .04)


def patch():
    """The strip being drawn, or nothing for the whole picture."""
    return (os.environ.get("PATCH") or "").split(",")[0]


def pose(frames, hide=()):
    """Puts the moving parts where one frame needs them. render.py is given the strip and the frame as PATCH=<name>,<frame>,<how many>."""
    name, f, n = (os.environ.get("PATCH") or ",0,1").split(",")
    want = frames[name](int(f), int(n)) if name else {}
    for o in list(bpy.context.scene.objects):
        p = o.get("part")
        if p in hide and p != name: bpy.data.objects.remove(o); continue
        if p not in want: continue
        move, turn, size = (*want[p], *((0, 0, 0), (0, 0, 0), 1)[len(want[p]):])
        a = Vector(o["pivot"]); size = size if isinstance(size, tuple) else (size,) * 3
        rot = Matrix.Rotation(turn[2], 4, "Z") @ Matrix.Rotation(turn[1], 4, "Y") @ Matrix.Rotation(turn[0], 4, "X")
        o.matrix_world = Matrix.Translation(a + Vector(move)) @ rot @ Matrix.Diagonal((*size, 1)) @ Matrix.Translation(-a) @ o.matrix_world


def fairy(points, every=.26, watts=1.6):
    string_lights(points, every, watts)


ANCHORS = {}


def mark(name, x=0, y=0, z=0):
    """Notes a spot, so render.py can say where it ends up in the picture."""
    ANCHORS[name] = tuple(kit._stack[-1] @ Vector((x, y, z)))


def dusk(sky="#5f7fb8", power=1.0, warm=1.0, side=-1):
    """Blue evening light from one side, and a soft warm lamp from in front."""
    lamp("AREA", (side * 6, -5, 4.2), sky, 270 * power, "sky", size=(3, 4), aim=(0, 0, 1))
    lamp("AREA", (side * -4.5, -6, 3.4), "#ffad62", 300 * warm, "lamp", size=(1.6, 1.6), aim=(side * -.6, 0, .9))
    world("#46598a", .38 * power)
    bpy.context.scene.world.lightgroup = "sky"
    for o in bpy.context.scene.objects:  # Anything that glows belongs to a light layer
        if o.type in ("MESH", "CURVE") and not o.lightgroup and any(m and m.use_nodes and m.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"].default_value > 0 for m in o.data.materials): o.lightgroup = "lamp"
