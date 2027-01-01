"""The campsite in the rain: the fire is out, and the camper and the cat have moved into the tent. Run through render.py."""
import campsite
from campsite import *

CAMERA = campsite.CAMERA
TENT = dict(x=-2.62, y=3.35, turn=-14)
SEAT = (-.41, .78, .24)  # Where the camper and the cat are, seen from the tent
CAT = (.25, .44, .25)
OUTDOORS = ("throw", "page", "stick", "marshmallow", "ember", "guitar", "hole", "neck", "headstock", "bridge")  # Packed away before it got wet


def inside(x, y, z):
    a = math.radians(TENT["turn"])
    return (TENT["x"] + x * math.cos(a) - y * math.sin(a), TENT["y"] + x * math.sin(a) + y * math.cos(a), z)


ANCHORS = {**campsite.ANCHORS, "cat": inside(CAT[0], CAT[1], CAT[2] + .1), "head": inside(SEAT[0], SEAT[1], SEAT[2] + .6), "hands": inside(SEAT[0] + .09, SEAT[1] - .32, SEAT[2] + .21)}


def camper():
    """The same person as by the fire, from the front: cross-legged, facing +y, with a laptop in their lap."""
    wool, rib, jeans, sock, skin, h = mat("#d9a04c", .08), mat("#bd863a", .06), mat("#4a5a78", .1), mat("#c9d6e8", .06), mat("#f3bd98", .03), mat("#4a2f2a", .16, (30, 30, 3))
    # Legs: knees out to the sides, one shin crossed in front of the other, and a foot showing under each knee
    for s, y in ((1, .33), (-1, .25)):
        knee, ankle = (s * .29, .15, .105), (-s * .1, y, .06)
        blob([((s * .08, -.03, .1), knee, .105, .083), (knee, ankle, .078, .054)], jeans, .009, 8, "leg")
        tube([(-s * .085 + .056 * math.cos(a) * .3, y + .056 * math.cos(a), .061 + .056 * math.sin(a)) for a in (math.tau * i / 16 for i in range(17))], .011, mat("#62759a", .06), "turn-up")
        blob([(ankle, (-s * .17, y - .005, .055), .043, .046), ((-s * .17, y - .005, .055), (-s * .25, y + .035, .05), .047, .04)], sock, .007, 6, "sock")
    # Hoodie: narrow shoulders and a soft, loose middle
    blob([((0, -.05, .12), (0, -.03, .3), .165, .158), ((0, -.03, .3), (0, 0, .46), .155, .1), ((-.085, 0, .475), (.085, 0, .475), .068, .068)]
         + [q for s in (-1, 1) for q in (((s * .125, .005, .465), (s * .225, .06, .29), .066, .064), ((s * .225, .06, .29), (s * .125, .235, .235), .063, .05))], wool, .01, 8, "hoodie", group=7)
    blob([((-.085, -.06, .53), (.085, -.06, .53), .058, .058), ((-.1, -.03, .535), (-.05, .065, .505), .045, .032), ((.1, -.03, .535), (.05, .065, .505), .045, .032)], wool, .009, 6, "hood")
    for s in (-1, 1):
        tube([(s * .034, .09, .5), (s * .04, .125, .455), (s * .036, .14, .405)], .0055, mat("#f0e2c8"), "string")
        blob([((s * .125, .235, .235), (s * .112, .262, .228), .053, .05)], rib, .008, 3, "cuff")
        blob([((s * .105, .28, .222), (s * .09, .315, .215), .032, .028)] + [((s * .09 + q, .32, .214), (s * .088 + q * 1.2, .358, .205), .0115, .0095) for q in (-.024, -.008, .008, .024)], skin, .005, 4, "hand", group=8)
    with at(0, .33, .178, size=.9): laptop("#d5d9e2")
    with at(0, .045, .68, tilt=-11, turn=-6, roll=3, size=1.1): face(skin, h)


def face(skin, h):
    """Looking down at the screen, calm and a little sleepy, drawn as simply as the faces in the other scenes."""
    round_parts = [((0, 0, .015), .104), ((0, .022, .012), .09), ((-.026, .03, -.03), .07), ((.026, .03, -.03), .07), ((0, .046, -.068), .04)]
    blob([((0, -.015, -.16), (0, -.005, -.03), .037, .042), ((0, .11, -.022), (0, .114, -.027), .0125, .0105)] + [(c, (c[0], c[1] + .001, c[2]), q, q) for c, q in round_parts], skin, .0055, 7, "head", group=9)
    def on(x, z, lift=.0005):  # A point on the skin
        return (x, max(c[1] + math.sqrt(max(0, q * q - (x - c[0]) ** 2 - (z - c[2]) ** 2)) for c, q in round_parts) + lift, z)
    line = mat("#4a2c30", .02)
    for s in (-1, 1):
        # Lowered lids: one soft curve each, a touch thicker towards the outside
        tube([on(s * x, z) for x, z in ((.022, -.008), (.03, -.0135), (.041, -.0165), (.052, -.0145), (.061, -.007))], .0029, line, "eye", group=8)
        tube([on(s * x, z) for x, z in ((.05, -.015), (.058, -.0105), (.0665, -.007))], .0032, line, "lash", group=8)
        tube([on(s * x, z, -.001) for x, z in ((.027, .0235), (.042, .0285), (.058, .0245))], .0026, mat("#7a5044", .05), "brow", group=9)
        blob([(on(s * .056, -.036, -.0155), on(s * .05, -.037, -.0155), .0172, .0172)], mat("#eda888", .03), .003, 3, "cheek", group=9)
    tube([on(x / 1000, -.062 + .0045 * (x / 13) ** 2, -.0006) for x in range(-13, 14, 2)], .0019, mat("#b8634c"), "mouth", group=9)
    # Hair: loose sides down to the jaw, and a fringe that falls to one side
    locks = [((0, -.02, .03), (0, -.02, .05), .118, .114)]
    for i in range(22):
        a = math.radians(166 + i * (208 / 21))
        x, y, low = math.cos(a), math.sin(a), -.105 - .016 * math.sin(i * 2.1) - .02 * max(0, -math.sin(a))
        locks += [((.108 * x, .108 * y, .04), (.118 * x, .117 * y, -.03), .029, .026), ((.118 * x, .117 * y, -.03), (.112 * x, .116 * y, low), .026, .008)]
    for x0, x1, z, r in ((.045, .03, .034, .02), (.03, -.008, .027, .023), (.008, -.042, .021, .024), (-.022, -.07, .012, .023), (-.05, -.09, -.012, .02), (.062, .078, .022, .02), (.076, .094, -.012, .017)):
        locks.append((on(x0, .082, -.006), on(x1, z, -.001), r, .007))
    blob(locks, h, .0055, 3, "hair", group=9)
    lathe([(.134, .058), (.141, .062), (.1425, .098), (.137, .105), (.134, .108), (.122, .15), (.092, .185), (.045, .202), (0, .205)], mat("#a94f48", .1), "beanie", group=9)
    for i in range(36):  # Ribbed brim
        a = math.tau * i / 36
        tube([(.1405 * math.cos(a), .1405 * math.sin(a), .064), (.1415 * math.cos(a), .1415 * math.sin(a), .098)], .0042, mat("#ad554d", .05), "rib", smooth_path=False, group=9)
    blob([((0, 0, .218), (0, 0, .222), .036, .036)], mat("#f0e2c8", .1), .008, 2, "bobble", group=9)
    tube([(.148 * math.cos(a), -.005, .03 + .188 * math.sin(a)) for a in (math.pi * i / 16 for i in range(17))], .0105, mat("#f0e2c8", .05, rough=.4), "band", group=9)
    for s in (-1, 1):
        with at(s * .132, .005, .0, roll=s * 90): lathe([(0, .038), (.034, .036), (.047, .021), (.048, 0), (.041, -.012), (0, -.012)], mat("#5d8a9c", .06, rough=.45), "earcup", group=9)


def build():
    # Everything is built as usual and then cleared away, so the rest of the picture matches the dry one exactly.
    leaving = []
    def away(part):
        def made(*a, **k):
            before = set(bpy.data.objects)
            result = part(*a, **k)
            leaving.extend(set(bpy.data.objects) - before)
            return result
        return made
    usual = {name: getattr(campsite, name) for name in ("cat", "sitter", "laptop")}
    for name, part in usual.items(): setattr(campsite, name, away(part))
    campsite.build()
    bpy.context.view_layer.update()  # Lamps don't know where they are until this
    for o in list(bpy.data.objects):
        x, y, _ = o.matrix_world.translation
        kind = o.name.split(".")[0]
        if kind in OUTDOORS or o.lightgroup == "lamp" or kind == "box" and math.hypot(x - .62, y - 1.42) < .1 or kind in ("book", "pages") and math.hypot(x - 1.35, y - 2.47) < .12:
            leaving.append(o)
        if o.type == "LIGHT" and o.lightgroup == "lantern" and math.dist((x, y), inside(0, .9, 0)[:2]) < .7: leaving.append(o)  # Too close to the camper's face
        if kind == "flag" and abs(sum(v.co.x for v in o.data.vertices) / 3 - .295) < .05: leaving.append(o)  # Hangs in front of the hat
        if kind == "mattress": o.matrix_world @= Matrix.Diagonal((1, .92, 1, 1))  # Keeps its edge under the quilt
        if kind in ("cord", "cap", "lantern", "base") and o.type != "LIGHT" and math.dist((x, y), inside(.02, .75, 0)[:2]) < .05:  # The tent's lantern, now behind them on the bed
            if kind == "cord": leaving.append(o)
            else: o.matrix_world.translation += Vector(inside(.2, .75, -.45)) - Vector(inside(0, 0, 0))
    for o in set(leaving): bpy.data.objects.remove(o)
    with at(TENT["x"], TENT["y"], 0, turn=TENT["turn"]):
        with at(*SEAT, turn=196):
            camper()
        lamp("POINT", (.5, -.25, 1.05), "#ffd2a0", 14, "lantern", .2)
        lamp("POINT", (.3, 1.8, .95), "#ffa65a", 26, "lantern", .14)
        with at(*CAT, turn=24, size=.95): cat("#8f93a8", "#5c6078", "#f0ece4")
