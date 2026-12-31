"""People, animals and props shared by the scenes. Everyone faces +y, away from the camera."""
import math
from kit import *


def cat(fur="#e0924a", stripes="#a85a2c", belly="#f8e8cc"):
    """Curled up asleep at the current spot."""
    fur, dark, pale = mat(fur, .12, (5, 5, 5)), mat(stripes, .1), mat(belly, .05)
    spine = [(.2 * math.cos(a) * 1.05, .125 * math.sin(a) + .03, .1 + .028 * math.sin(a)) for a in (math.radians(d) for d in range(-18, 200, 20))]
    size = [.075, .095, .108, .112, .11, .105, .098, .09, .085, .08, .07]
    blob([(spine[i], spine[i + 1], size[i], size[i + 1]) for i in range(10)] + [((-.08, .02, .07), (.1, .02, .07), .085, .09)], fur, .009, 10, "cat", group=10)
    for i in (2, 3, 4, 5, 6):  # Stripes over the back
        c, q = spine[i], size[i] * .97
        out = Vector((c[0], c[1] - .03, 0)).normalized()
        tube([Vector(c) + out * q * math.cos(e) + Vector((0, 0, q * math.sin(e))) for e in (.35, .75, 1.15, 1.55, 1.95)], .011, dark, "stripe", group=10)
    with at(-.13, -.105, .095, turn=8, roll=-7):
        blob([((-.018, .01, .004), (.018, .01, .004), .07, .07), ((0, -.052, -.02), (0, -.055, -.02), .034, .034)], fur, .006, 6, "cat-head", group=10)
        blob([((-.014, -.066, -.028), (.014, -.066, -.028), .021, .021)], pale, .004, 3, "muzzle", group=10)
        for q in (-1, 1):
            with at(q * .048, .012, .05, roll=q * 20): lathe([(.031, -.004), (.024, .022), (.004, .06), (0, .062)], fur, "ear", 14, group=14)
            with at(q * .048, -.002, .052, roll=q * 20): lathe([(.018, 0), (.013, .02), (0, .044)], mat("#e79a86"), "ear-in", 12, group=10)
            tube([(q * .052, -.058, .004), (q * .038, -.069, -.005), (q * .022, -.074, .001)], .0032, mat("#3a2018"), "eye", group=15)
            for w in (-.006, .004): tube([(q * .03, -.082, -.026 + w), (q * .085, -.08, -.03 + w * 3)], .0009, pale, "whisker", smooth_path=False, group=10)
        for x in (-.02, 0, .02): tube([(x, -.054, .05), (x * .9, -.035, .068), (x * .8, -.008, .076)], .005, dark, "mark", group=10)
        blob([((0, -.088, -.02), (0, -.089, -.02), .007, .007)], mat("#d0705f"), .0025, 1, "nose", group=15)
    tube([(.19, -.02, .07), (.2, -.14, .05), (.08, -.21, .045), (-.05, -.215, .04), (-.12, -.2, .035)], .034, fur, "tail", group=16)
    blob([((-.09, -.212, .04), (-.15, -.188, .035), .036, .024)], pale, .005, 4, "tail-tip", group=16)


def sitter(top="#e9dcc3", legs="#46587a", hair="#3b2a3a", socks="#e8d6b0", cups="#e0533c", hands=.82, seat=.52, beanie=None, long_hair=False, look=0):
    """Someone sitting and typing. hands: height of the keyboard. look: how far the head turns, in degrees."""
    cloth_, skin, h = mat(top, .08), mat("#f0b48e", .04), mat(hair, .16, (30, 30, 3))
    d = seat - .52  # How much lower than a desk chair
    elbow, feet = min(.8 + d, hands + .02), max(0, -d) * .9
    # Seen from the side, the sweater stops at the waist and the hips show. From behind, a chair hides them.
    trunk = [((0, -.055, seat + .2), (0, -.03, .86 + d), .15, .15), ((0, -.03, .86 + d), (0, .025, 1.0 + d), .15, .12)] if long_hair else [((0, -.06, seat), (0, 0, .8 + d), .165, .16), ((0, 0, .8 + d), (0, .04, 1.0 + d), .16, .125)]
    blob(trunk + [((-.1, .03, 1.02 + d), (.1, .03, 1.02 + d), .075, .075)]
         + [q for s in (-1, 1) for q in (((s * .17, .03, 1.0 + d), (s * .275, .13, elbow), .066, .058), ((s * .275, .13, elbow), (s * .125, .48, hands), .056, .043))], cloth_, .014, 10, "hoodie", group=7)
    if not long_hair: blob([((-.1, -.06, 1.075 + d), (.1, -.06, 1.075 + d), .05, .05), ((-.08, -.1, 1.02 + d), (.08, -.1, 1.02 + d), .05, .05)], cloth_, .012, 8, "hood", group=7)
    for s in (-1, 1):
        blob([((s * .11, .5, hands + .005), (s * .09, .58, hands + .002), .03, .022)] + [((s * .09 + q, .57, hands + .002), (s * .085 + q * 1.3, .63, hands - .008), .0095, .008) for q in (-.024, -.008, .008, .024)], skin, .005, 3, "hand", group=8)
        if long_hair: continue
        blob([((s * .09, .0, seat + .04), (s * .13, .4, seat + .03), .085, .066), ((s * .13, .4, seat + .03), (s * .13, .3 + feet, .12), .06, .045)], mat(legs, .1), .015, 6, "leg")
        blob([((s * .13, .26 + feet, .05), (s * .14, .42 + feet, .045), .045, .04)], mat(socks, .06), .01, 4, "sock")
    if long_hair:
        rib = mat("#" + "".join(f"{int(int(top[i:i + 2], 16) * .84):02x}" for i in (1, 3, 5)), .06)
        shoe = mat(socks, .06)
        blob([((-.055, -.07, seat + .035), (.055, -.07, seat + .035), .128, .128)] + [q for s in (-1, 1) for q in (
            ((s * .075, -.05, seat + .025), (s * .115, .4, seat + .035), .108, .076), ((s * .115, .4, seat + .035), (s * .115, .35, .3), .073, .06), ((s * .115, .35, .3), (s * .115, .33, .13), .06, .062))], mat(legs, .1), .012, 7, "jeans", group=7)
        ring = lambda x, y, z, w, h, tip=0: [(x + w * math.cos(a), y + h * math.sin(a), z + tip * math.sin(a)) for a in (math.tau * i / 28 for i in range(29))]
        for k in range(3): tube(ring(0, -.062, seat + .098 + k * .02, .128 + k * .008, .13 + k * .007, .012), .0135, rib, "hem", group=7)
        for k in range(3): tube(ring(0, .03 + k * .003, 1.075 + d + k * .016, .066 - k * .003, .064 - k * .003, -.01), .0125, rib, "collar", group=7)
        for s in (-1, 1):
            blob([((s * .13, .47, hands), (s * .118, .515, hands + .002), .046, .042)], rib, .008, 3, "cuff", group=7)
            x, y = s * .115, .33
            blob([((x, y - .015, .06), (x, y - .01, .13), .05, .046), ((x, y - .02, .052), (x, y + .13, .046), .05, .043)], shoe, .008, 4, "shoe")
            box(x - .044, x + .044, y - .06, y + .166, 0, .022, mat("#e6d8bd", .05), .01, "sole")
    with at(0, .045, 1.25 + d, tilt=-9, turn=look):
        jaw = [((0, .03, -.015), (0, .052, -.056), .078, .05)] if long_hair else []
        blob([((0, .02 if long_hair else 0, -.17 if long_hair else -.13), (0, .015 if long_hair else .005, 0), .045, .05), ((0, .01, 0), (0, .02, .03), .098, .1), ((0, .115, -.005), (0, .118, -.01), .014, .012)] + jaw, skin, .008, 4, "head", group=9)
        if long_hair:  # Seen from the side, so there is a face: eyes lowered to the screen, and a little colour
            round_parts = [(.01, 0, .098), (.02, .03, .1)] + [(.03 + .022 * i / 8, -.015 - .041 * i / 8, .078 - .028 * i / 8) for i in range(9)]
            def on(x, z, lift=0):  # A point on the skin, so nothing floats in front of the face
                return (x, max(y + math.sqrt(max(0, r * r - x * x - (z - h) ** 2)) for y, h, r in round_parts) + lift, z)
            for s in (-1, 1):
                tube([on(s * .072, .012), on(s * .056, .003), on(s * .038, .006)], .0042, mat("#3a2430"), "eye", group=8)
                tube([on(s * .076, .042, -.001), on(s * .062, .049, -.001), on(s * .046, .048, -.001)], .0028, h, "brow", group=9)
                blob([(on(s * .06, -.024, -.0176), on(s * .055, -.026, -.0176), .018, .018)], mat("#eea184", .04), .003, 2, "cheek", group=9)
            tube([on(x / 1000, -.053 + .013 * (x / 48) ** 2, -.0008) for x in range(-48, 49, 8)], .0019, mat("#b8634c"), "mouth", group=9)
        strands = [((0, -.012, .035), (0, -.012, .055), .122, .118)]
        for i in range(26):
            a = math.radians(158 + i * (224 / 25))
            r, low = .112, -.27 + .008 * math.sin(i * 1.3) if long_hair else -.115 + .018 * math.sin(i * 2.1)
            strands.append(((r * math.cos(a), r * math.sin(a), .04), (r * 1.1 * math.cos(a), r * 1.1 * math.sin(a) - .004 - (.03 if long_hair else 0), low), .03, .026 if long_hair else .013))
        blob(strands, h, .0065, 3, "hair", group=9)
        z = 0
        if beanie:
            z, wool = .06, mat(beanie, .1)
            lathe([(.136, .045), (.142, .05), (.142, .09), (.136, .096), (.132, .1), (.118, .15), (.085, .185), (.04, .2), (0, .203)], wool, "beanie", group=9)
            blob([((0, 0, .215), (0, 0, .22), .034, .034)], mat("#f0e2c8", .1), .008, 2, "bobble", group=9)
        tube([((.142 + z * .1) * math.cos(a), .01, .035 + z * .4 + (.142 + z * .55) * math.sin(a)) for a in (math.pi * i / 12 for i in range(13))], .011, mat("#f0e2c8", .05, rough=.4), "band", group=9)
        for s in (-1, 1):
            with at(s * .135, .012, .015, roll=s * 90):
                lathe([(0, .036), (.034, .034), (.046, .02), (.047, 0), (.04, -.012), (0, -.012)], mat(cups, .06, rough=.45), "earcup", group=9)


def laptop(colour="#5b6379"):
    """An open laptop with its screen facing -y."""
    dark = mat(colour, 0.05, rough=.4)
    box(-.19, .19, -.13, .13, 0, .016, dark, .006, "laptop")
    for r in range(5):
        for c in range(13):
            box(-.17 + c * .0262, -.149 + c * .0262, -.02 + r * .024, -.001 + r * .024, .015, .0195, mat("#262a3a"), .002, "key", group=5)
    with at(0, .13, .012, tilt=-16):
        box(-.19, .19, 0, .012, 0, .25, dark, .006, "lid")
        box(-.178, .178, -.0015, .001, .012, .24, mat("#cfe9ff", glow=2.6), 0, "screen", group=4).lightgroup = "screen"


def record_player(case="#a8553f", label="#e0a94e"):
    box(-.2, .26, -.19, .19, 0, .1, mat(case, .1, (1.2, 14, 14), .4), .015, "turntable")
    with at(-.02, .0, .102):
        lathe([(0, .008), (.055, .008), (.055, .007), (.165, .007), (.168, 0)], mat("#20202c", .05, rough=.25), "record", group=11)
        lathe([(0, .0095), (.052, .0095)], mat(label), "label", group=11)
    tube([(.2, .13, .145), (.2, -.05, .145), (.11, -.1, .125)], .006, mat("#d5d9e2", rough=.25), "tonearm")
    with at(.2, .13, .1): lathe([(0, .05), (.022, .05), (.026, 0)], mat("#d5d9e2", rough=.25), "pivot")


def mug(colour="#e8d6b0"):
    m = mat(colour, .06)
    lathe([(0, 0), (.036, 0), (.042, .01), (.042, .095), (.037, .095), (.036, .02), (0, .02)], m, "mug")
    lathe([(0, .08), (.037, .08)], mat("#4a2c20", rough=.2), "coffee")
    tube([(.04, 0, .078), (.075, 0, .075), (.075, 0, .03), (.04, 0, .025)], .007, m, "handle")


def string_lights(points, every=.23, light=3, colour="#ffcf85"):
    """Bulbs hanging from a wire through these points."""
    tube(points, .005, mat("#2a2a38"), "wire", smooth_path=False)
    left, n = every / 2, 0
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        while left < (b - a).length:
            p = a.lerp(b, left / (b - a).length)
            with at(p.x, p.y - .01, p.z - .045):
                lathe([(0, .035), (.011, .034), (.012, .015)], mat("#2a2a38"), "socket", 12)
                lathe([(.01, .016), (.024, -.008), (.022, -.026), (0, -.042)], mat(colour, glow=9), "fairy", 14, group=12).lightgroup = "fairy"
                if n % 3 == 0: lamp("POINT", (0, -.05, -.05), "#ffb765", light, "fairy", .05)
            left, n = left + every, n + 1
        left -= (b - a).length
