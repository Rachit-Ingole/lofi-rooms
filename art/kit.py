"""Building blocks for the 3D scenes. Everything is made in code, so there is nothing to license."""
import bpy, bmesh, math, random
from contextlib import contextmanager
from mathutils import Matrix, Vector, noise

rnd = random.Random(4)
_stack = [Matrix()]
_mats = {}
_ball = None


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


@contextmanager
def at(x=0, y=0, z=0, turn=0, tilt=0, roll=0, size=1):
    """Everything made inside is moved, turned (degrees) and scaled together."""
    r = math.radians
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(r(turn), 4, "Z") @ Matrix.Rotation(r(tilt), 4, "X") @ Matrix.Rotation(r(roll), 4, "Y") @ Matrix.Scale(size, 4)
    _stack.append(_stack[-1] @ m)
    yield
    _stack.pop()


def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def mat(color, vary=0.12, grain=None, rough=0.75, glow=0, pattern=None, color2=None, scale=6, through=0):
    """grain: stretch of the wood grain per axis. vary: how uneven the paint is."""
    key = (color, vary, grain, rough, glow, pattern, color2, scale, through)
    if key in _mats:
        return _mats[key]
    m = _mats[key] = bpy.data.materials.new(color)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n.get("Principled BSDF")
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.25
    if glow:
        b.inputs["Base Color"].default_value = rgb(color)
        b.inputs["Emission Color"].default_value = rgb(color)
        b.inputs["Emission Strength"].default_value = glow
        return m
    co = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = grain or (3, 3, 3)
    l.new(co.outputs["Object"], mp.inputs["Vector"])
    ns = n.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 1.6
    ns.inputs["Detail"].default_value = 5
    l.new(mp.outputs["Vector"], ns.inputs["Vector"])
    base = n.new("ShaderNodeRGB")
    base.outputs[0].default_value = rgb(color)
    out = base.outputs[0]
    if pattern:
        mp2 = n.new("ShaderNodeMapping")
        mp2.inputs["Scale"].default_value = (scale,) * 3
        l.new(co.outputs["UV"], mp2.inputs["Vector"])
        if pattern == "quilt":
            t = n.new("ShaderNodeTexVoronoi")
            t.distance, t.inputs["Randomness"].default_value = "CHEBYCHEV", 0
            ramp = n.new("ShaderNodeValToRGB")
            ramp.color_ramp.interpolation = "CONSTANT"
            cols = ["#c96f54", "#e8c9a0", "#4c6e8a", "#d99a4e", "#f0dfc4", "#7d5a78", "#5d8a7c"]
            while len(ramp.color_ramp.elements) < len(cols):
                ramp.color_ramp.elements.new(0.5)
            for i, c in enumerate(cols):
                ramp.color_ramp.elements[i].position = i / len(cols)
                ramp.color_ramp.elements[i].color = rgb(c)
            sep = n.new("ShaderNodeSeparateColor")
            l.new(mp2.outputs["Vector"], t.inputs["Vector"])
            l.new(t.outputs["Color"], sep.inputs[0])
            l.new(sep.outputs[0], ramp.inputs[0])
            out = ramp.outputs[0]
        else:
            t = n.new("ShaderNodeTexBrick" if pattern == "grid" else "ShaderNodeTexWave" if pattern == "stripe" else "ShaderNodeTexChecker")
            l.new(mp2.outputs["Vector"], t.inputs["Vector"])
            if pattern == "grid":
                t.offset = 0
                t.inputs["Color1"].default_value = t.inputs["Color2"].default_value = rgb(color)
                t.inputs["Mortar"].default_value = rgb(color2)
                t.inputs["Mortar Size"].default_value = 0.035
                t.inputs["Brick Width"].default_value = t.inputs["Row Height"].default_value = 0.5
                t.inputs["Scale"].default_value = 1
                out = t.outputs[0]
            elif pattern == "stripe":
                mix = n.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                gt = n.new("ShaderNodeMath")
                gt.operation, gt.inputs[1].default_value = "GREATER_THAN", 0.62
                l.new(t.outputs["Fac"], gt.inputs[0])
                l.new(gt.outputs[0], mix.inputs["Factor"])
                mix.inputs[6].default_value, mix.inputs[7].default_value = rgb(color), rgb(color2)
                out = mix.outputs[2]
            else:
                t.inputs["Color1"].default_value, t.inputs["Color2"].default_value = rgb(color), rgb(color2)
                t.inputs["Scale"].default_value = 1
                out = t.outputs[0]
    info = n.new("ShaderNodeObjectInfo")
    ad = n.new("ShaderNodeMath")
    ad.operation = "ADD"
    l.new(ns.outputs[0], ad.inputs[0])
    half = n.new("ShaderNodeMath")
    half.operation, half.inputs[1].default_value = "MULTIPLY", 0.35
    l.new(info.outputs["Random"], half.inputs[0])
    l.new(half.outputs[0], ad.inputs[1])
    rng = n.new("ShaderNodeMapRange")
    rng.inputs["From Min"].default_value, rng.inputs["From Max"].default_value = 0.3, 1.0
    rng.inputs["To Min"].default_value, rng.inputs["To Max"].default_value = 1 - vary * 2, 1 + vary * 2
    l.new(ad.outputs[0], rng.inputs[0])
    hsv = n.new("ShaderNodeHueSaturation")
    l.new(rng.outputs[0], hsv.inputs["Value"])
    l.new(out, hsv.inputs["Color"])
    l.new(hsv.outputs[0], b.inputs["Base Color"])
    if through:
        b.inputs["Transmission Weight"].default_value = through
    return m


def add(name, me, material, smooth=False, bevel=0.0, subdiv=0, group=0):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = _stack[-1]
    if material and not me.materials:
        me.materials.append(material)
    if smooth:
        me.shade_smooth()
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 2, "ANGLE"
    if subdiv:
        s = o.modifiers.new("s", "SUBSURF")
        s.levels = s.render_levels = subdiv
    o.pass_index = group or len(bpy.data.objects) % 4000 + 10
    return o


def mesh(name, verts, faces, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs:
        layer = me.uv_layers.new()
        for loop in me.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    me.update()
    return me


def box(x0, x1, y0, y1, z0, z1, m, bevel=0.008, name="box", **k):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = mesh(name, v, f)
    c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    for p in me.vertices:
        p.co -= c
    with at(*c):
        return add(name, me, m, bevel=bevel, **k)


def lathe(profile, m, name="lathe", seg=40, **k):
    """Spins a list of (radius, height) into a pot, cup, bulb and so on."""
    v = [(r * math.cos(a), r * math.sin(a), z) for r, z in profile for a in (2 * math.pi * i / seg for i in range(seg))]
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(profile) - 1) for j in range(seg)]
    o = add(name, mesh(name, v, f), m, smooth=True, **k)
    s = o.modifiers.new("t", "EDGE_SPLIT")
    s.split_angle = math.radians(40)
    return o


def tube(points, r, m, name="tube", taper=False, smooth_path=True, **k):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", r, 3, True
    s = cu.splines.new("NURBS" if smooth_path else "POLY")
    s.points.add(len(points) - 1)
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1)
        s.points[i].radius = 1 - 0.8 * i / (len(points) - 1) if taper else 1
    if smooth_path:
        s.use_endpoint_u, s.order_u = True, min(4, len(points))
    o = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = _stack[-1]
    cu.materials.append(m)
    o.pass_index = k.get("group") or len(bpy.data.objects) % 4000 + 10
    return o


def blob(parts, m, voxel=0.02, smooth=8, name="blob", **k):
    """Melts tapered capsules (p0, p1, r0, r1) into one soft body."""
    global _ball
    if _ball is None:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
        _ball = ([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces])
        bm.free()
    v, f = [], []
    for p0, p1, r0, r1 in parts:
        p0, p1 = Vector(p0), Vector(p1)
        steps = max(1, int((p1 - p0).length / (min(r0, r1) * 0.35)))
        for i in range(steps + 1):
            t, k0 = i / steps, len(v)
            c, r = p0.lerp(p1, t), r0 + (r1 - r0) * t
            v += [c + q * r for q in _ball[0]]
            f += [[k0 + j for j in face] for face in _ball[1]]
    me = mesh(name, v, f)
    o = add(name, me, m, **k)
    r = o.modifiers.new("r", "REMESH")
    r.mode, r.voxel_size, r.use_smooth_shade = "VOXEL", voxel, True
    s = o.modifiers.new("s", "SMOOTH")
    s.iterations, s.factor = smooth, 0.5
    return o


def pillow(w, d, h, m, name="pillow", **k):
    n, v, uv, f = 18, [], [], []
    for side in (1, -1):
        for i in range(n + 1):
            for j in range(n + 1):
                a, b = 2 * i / n - 1, 2 * j / n - 1
                puff = max(0, (1 - a ** 4) * (1 - b ** 4)) ** 0.5
                pinch = 1 - 0.09 * (1 - abs(a)) * abs(b) ** 3 - 0.09 * (1 - abs(b)) * abs(a) ** 3
                wr = 0.02 * noise.noise(Vector((a * 2.2 + w * 9, b * 2.2, side))) * puff
                v.append((a * w / 2 * pinch, b * d / 2 * pinch, side * h / 2 * puff + wr))
                uv.append((i / n, j / n))
    for s in range(2):
        for i in range(n):
            for j in range(n):
                q = [s * (n + 1) ** 2 + (i + x) * (n + 1) + j + y for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))]
                f.append(q if s == 0 else q[::-1])
    return add(name, mesh(name, v, f, uv), m, smooth=True, subdiv=1, **k)


def cloth(fn, nu, nv, m, name="cloth", thick=0.02, uv_scale=(1, 1), **k):
    v = [fn(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    uv = [(i / nu * uv_scale[0], j / nv * uv_scale[1]) for i in range(nu + 1) for j in range(nv + 1)]
    f = [(i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1) for i in range(nu) for j in range(nv)]
    o = add(name, mesh(name, v, f, uv), m, smooth=True, **k)
    if thick:
        s = o.modifiers.new("t", "SOLIDIFY")
        s.thickness = thick
    return o


def leaves(items, m, name="leaves", **k):
    """items: (base, azimuth, elevation, length, width, droop) in radians."""
    v, f = [], []
    n = 9
    for base, az, el, L, W, droop in items:
        p, o0 = Vector(base), len(v)
        side = Vector((-math.sin(az), math.cos(az), 0))
        for i in range(n + 1):
            t = i / n
            e = el - droop * t
            d = Vector((math.cos(az) * math.cos(e), math.sin(az) * math.cos(e), math.sin(e)))
            up = side.cross(d)
            w = W * math.sin(math.pi * min(1, t * 0.97 + 0.03) ** 0.75) * 0.5
            v += [p + side * w - up * w * 0.35, p.copy(), p - side * w - up * w * 0.35]
            p = p + d * L / n
        for i in range(n):
            a = o0 + i * 3
            f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    return add(name, mesh(name, v, f), m, smooth=True, **k)


GREENS = ["#5f9a5c", "#3f7d5a", "#7fb069", "#4a8a78", "#8fae5a"]


def pot(r, h, color, saucer=True):
    m = mat(color, 0.1)
    lathe([(0, 0), (r * 0.72, 0), (r * 0.95, h * 0.82), (r * 1.06, h * 0.82), (r * 1.06, h), (r * 0.92, h), (r * 0.88, h * 0.88), (0, h * 0.88)], m, "pot")
    if saucer:
        lathe([(0, -0.012), (r * 0.95, -0.012), (r * 1.05, 0.018), (r * 0.7, 0.01)], m, "saucer")


def plant(kind, r, h, color, size=1.0, green=None, **k):
    """A potted plant standing at the current spot. Kinds: broad, blade, bush, rosette, trail."""
    pot(r, h, color, kind != "trail")
    g = green or rnd.choice(GREENS)
    m, items = mat(g, 0.22), []
    u, tau = rnd.uniform, 2 * math.pi
    if kind == "broad":
        for i in range(13):
            a, e, s = i * 2.4 + u(-0.2, 0.2), u(0.75, 1.45), u(0.35, 0.8) * size
            tip = Vector((math.cos(a) * math.cos(e) * s * 0.75, math.sin(a) * math.cos(e) * s * 0.75, h + math.sin(e) * s * 0.75))
            tube([(0, 0, h * 0.8), (tip.x * 0.35, tip.y * 0.35, tip.z * 0.65 + h * 0.3), tip], 0.007 * size, mat("#4d7a48"), "stem", **k)
            items.append((tip, a, e * 0.55, u(0.3, 0.44) * size, u(0.17, 0.25) * size, u(0.9, 1.6)))
    elif kind == "blade":
        for i in range(15):
            a, q = u(0, tau), u(0, r * 0.6)
            items.append(((q * math.cos(a), q * math.sin(a), h * 0.85), a, u(1.25, 1.52), u(0.45, 0.95) * size, u(0.055, 0.085) * size, u(0, 0.35)))
    elif kind == "bush":
        for i in range(150):
            a, e, s = u(0, tau), math.asin(u(-0.15, 1)), u(0.1, 0.27) * size
            items.append(((s * math.cos(a) * math.cos(e), s * math.sin(a) * math.cos(e), h + 0.16 * size + s * math.sin(e)), a, e, u(0.07, 0.12) * size, u(0.035, 0.055) * size, u(0.2, 0.9)))
        for i in range(6):
            a = i * tau / 6
            tube([(0, 0, h * 0.8), (0.05 * size * math.cos(a), 0.05 * size * math.sin(a), h + 0.2 * size)], 0.006, mat("#6b4a35"), "twig")
    elif kind == "rosette":
        for i in range(26):
            items.append(((0, 0, h * 0.9), i * 2.4, 0.15 + 1.2 * i / 26, (0.17 - 0.09 * i / 26) * size, 0.055 * size, -0.4))
    elif kind == "trail":
        for i in range(11):
            a, L, sway = u(0, tau), u(0.25, 1.0) * size, u(0.1, 0.24)
            pts = [(0.4 * r * math.cos(a), 0.4 * r * math.sin(a), h * 0.9), (1.15 * r * math.cos(a), 1.15 * r * math.sin(a), h + 0.05)]
            for j in range(1, 7):
                pts.append(((r * 1.2 + sway * 0.3 * math.sin(j)) * math.cos(a + 0.08 * j), (r * 1.2 + 0.02 * j) * math.sin(a + 0.08 * j), h - L * j / 6))
            tube(pts, 0.004, mat("#4d7a48"), "vine", **k)
            for j in range(int(L * 26)):
                t = 1 + (j / (L * 26)) * (len(pts) - 2)
                p = Vector(pts[int(t)]).lerp(Vector(pts[min(int(t) + 1, len(pts) - 1)]), t % 1)
                items.append((p, a + (1 if j % 2 else -1) * u(0.5, 1.3), u(-0.3, 0.4), u(0.07, 0.11), u(0.05, 0.075), u(0.8, 1.5)))
        for i in range(24):
            items.append(((0, 0, h * 0.9), u(0, tau), u(0.4, 1.3), u(0.1, 0.17), 0.075, 1.2))
    return leaves(items, m, "leaves", **k)


BOOKS = ["#b5533f", "#d99a4e", "#e8d6b0", "#4c6e8a", "#5d8a7c", "#7d5a78", "#c97a6a", "#33475f", "#8a9a5b", "#a8743f"]


def books(length, depth=0.17, tall=(0.17, 0.27)):
    """A row of books along x, spines towards -y."""
    x = 0
    while x < length - 0.03:
        w, h = rnd.uniform(0.018, 0.045), rnd.uniform(*tall)
        lean = 0
        if rnd.random() < 0.08 and x + 0.1 < length:
            lean, x = 14, x + 0.05
        c = rnd.choice(BOOKS)
        with at(x + w / 2, 0, 0, roll=-lean):
            box(-w / 2, w / 2, 0, depth, 0, h, mat(c, 0.1), 0.004, "book")
            box(-w / 2 + 0.003, w / 2 - 0.003, 0.004, depth + 0.001, h - 0.002, h + 0.001, mat("#efe3c8"), 0, "pages")
            if rnd.random() < 0.6:
                for z in rnd.sample([0.2, 0.3, 0.72, 0.8], 2):
                    box(-w / 2 - 0.0008, w / 2 + 0.0008, -0.0012, 0.01, h * z, h * z + 0.008, mat("#f1d9a0"), 0, "band")
        x += w + 0.002


def stack_of_books(n, w=0.2, d=0.27):
    z = 0
    for _ in range(n):
        h, s = rnd.uniform(0.022, 0.045), rnd.uniform(0.85, 1.05)
        with at(0, 0, z, turn=rnd.uniform(-14, 14)):
            box(-w / 2 * s, w / 2 * s, -d / 2 * s, d / 2 * s, 0, h, mat(rnd.choice(BOOKS), 0.1), 0.004, "book")
            box(-w / 2 * s + 0.006, w / 2 * s + 0.002, -d / 2 * s - 0.002, d / 2 * s - 0.008, 0.005, h - 0.005, mat("#efe3c8"), 0, "pages")
        z += h
    return z


def lamp(kind, loc, color, watts, group, radius=0.05, size=(1, 1), aim=None):
    d = bpy.data.lights.new(group, kind)
    d.color, d.energy = rgb(color)[:3], watts
    if kind == "AREA":
        d.shape, d.size, d.size_y = "RECTANGLE", *size
    else:
        d.shadow_soft_size = radius
    o = bpy.data.objects.new(group, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = _stack[-1] @ Vector(loc)
    if aim:
        o.rotation_euler = (Vector(aim) - o.location).to_track_quat("-Z", "Y").to_euler()
    o.lightgroup = group
    return o


def unpack(path, target):
    """Saves every pass of a render as numpy, so finish.py can read it without extra packages."""
    import numpy as np
    import OpenImageIO as oiio
    f, i, out = oiio.ImageInput.open(path), 0, {}
    while f.seek_subimage(i, 0):
        spec = f.spec()
        px = f.read_image(i, 0, 0, spec.nchannels, "float")
        for c, full in enumerate(spec.channelnames):
            out[full if "." in full and full.count(".") > 1 else f"{spec.getattribute('name') or i}.{full}"] = px[..., c].astype(np.float32)
        i += 1
    np.savez(target, **out)
    print("PASSES", sorted(out))
