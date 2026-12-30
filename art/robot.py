"""The robot vacuum and its passenger, as a cut-out."""
from kit import *

CAMERA, CUTOUT, SHAPE = dict(loc=(-.2, -2.2, .95), aim=(0, 0, .115), lens=135), True, .8


def build():
    shell, dark = mat("#e8ecf4", .05, rough=.35), mat("#2b3048", rough=.3)
    lathe([(0, .018), (.17, .018), (.18, .03), (.18, .07), (.168, .084), (0, .088)], shell, "body")
    lathe([(.181, .036), (.182, .046), (.181, .056)], dark, "bumper")
    lathe([(0, .089), (.05, .089), (.05, .1), (.044, .104), (0, .104)], dark, "turret")
    with at(.12, -.03, .087): lathe([(0, 0), (.009, .001), (0, .004)], mat("#7dffc0", glow=5), "light").lightgroup = "lamp"
    duck, beak = mat("#ffd44f", .05), mat("#f5922f")
    with at(-.02, 0, .1, turn=8):
        blob([((-.045, 0, .045), (.035, 0, .04), .05, .046), ((-.085, 0, .07), (-.06, 0, .055), .016, .03), ((.045, 0, .06), (.05, 0, .1), .03, .03), ((.052, 0, .125), (.052, 0, .13), .043, .042)], duck, .006, 6, "duck")
        blob([((.09, 0, .12), (.112, 0, .117), .015, .01)], beak, .004, 2, "beak")
        for s in (-1, 1):
            blob([((.074, s * .032, .14), (.0745, s * .0325, .14), .0065, .0065)], dark, .002, 1, "eye")
            blob([((-.05, s * .047, .055), (.0, s * .05, .045), .02, .024)], mat("#f7c23a", .05), .005, 4, "wing")
    lamp("AREA", (-1.2, -1.2, 1.8), "#ffd9b0", 42, "lamp", size=(1, 1), aim=(0, 0, .1))
    lamp("AREA", (1.4, .6, 1.4), "#8fa4ff", 40, "sky", size=(1, 1), aim=(0, 0, .1))
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = rgb("#8088c8"); w.node_tree.nodes["Background"].inputs[1].default_value = .55; w.lightgroup = "sky"
