"""blender -b -P art/render.py -- <scene> <out folder> <width> <samples> [left,right,top,bottom]

The last part is optional, and renders only a piece of the picture, given as fractions of it."""
import sys, os, time, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector
import kit

name, out, width, samples = sys.argv[sys.argv.index("--") + 1:][:4]
t0 = time.time()
kit.reset()
folder, name = os.path.split(name)  # The landing page has its own folder
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), folder))
scene = importlib.import_module(name)
scene.build()
s = bpy.context.scene
cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); s.collection.objects.link(co); s.camera = co
co.location = scene.CAMERA["loc"]; co.rotation_euler = (Vector(scene.CAMERA["aim"]) - co.location).to_track_quat("-Z", "Y").to_euler(); cam.lens = scene.CAMERA.get("lens", 50)
if "across" in scene.CAMERA: cam.type, cam.ortho_scale = "ORTHO", scene.CAMERA["across"]  # Flat, for scenery that scrolls
s.render.engine = "CYCLES"
s.render.film_transparent = getattr(scene, "CUTOUT", False)
s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces, s.cycles.sample_clamp_indirect = int(samples), True, 5, 6
s.cycles.use_adaptive_sampling = True
s.render.resolution_x, s.render.resolution_y = int(width), round(int(width) * getattr(scene, "SHAPE", 9 / 16))
piece = sys.argv[sys.argv.index("--") + 5:]
if piece:
    left, right, top, bottom = map(float, piece[0].split(","))
    s.render.use_border = s.render.use_crop_to_border = True
    s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = left, right, 1 - bottom, 1 - top
if hasattr(scene, "ANCHORS"):
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    for k, p in scene.ANCHORS.items():
        v = world_to_camera_view(s, co, Vector(p)); print("ANCHOR", k, round(v.x, 4), round(1 - v.y, 4), round(v.z, 2))
vl = bpy.context.view_layer
vl.use_pass_normal = vl.use_pass_z = vl.use_pass_object_index = vl.use_pass_diffuse_color = True
for g in ("sky", "lamp", "screen", "fairy", "lantern", "city"): vl.lightgroups.add(name=g)
vl.cycles.denoising_store_passes = True

# Clean the grain out of every light layer on its own, then save them all in one file.
GROUPS = ("sky", "lamp", "screen", "fairy", "lantern", "city")
ng = bpy.data.node_groups.new("clean", "CompositorNodeTree"); s.compositing_node_group = ng
rl = ng.nodes.new("CompositorNodeRLayers")
fo = ng.nodes.new("CompositorNodeOutputFile")
os.makedirs(out, exist_ok=True)
fo.format.media_type = "MULTI_LAYER_IMAGE"; fo.format.file_format = "OPEN_EXR_MULTILAYER"; fo.format.color_depth = "32"
fo.directory, fo.file_name = out, name + "-layers"
def save(label, kind, socket):
    fo.file_output_items.new(kind, label); ng.links.new(socket, fo.inputs[label])
for g in GROUPS:
    d = ng.nodes.new("CompositorNodeDenoise")
    ng.links.new(rl.outputs[f"Combined_{g}"], d.inputs["Image"])
    ng.links.new(rl.outputs["Denoising Albedo"], d.inputs["Albedo"]); ng.links.new(rl.outputs["Denoising Normal"], d.inputs["Normal"])
    save(g, "RGBA", d.outputs[0])
save("albedo", "RGBA", rl.outputs["Denoising Albedo"]); save("cover", "FLOAT", rl.outputs["Alpha"]); save("normal", "VECTOR", rl.outputs["Normal"]); save("depth", "FLOAT", rl.outputs["Depth"]); save("ids", "FLOAT", rl.outputs["Object Index"])
s.render.filepath = os.path.join(out, name + "-raw.png")
print("BUILT", len(bpy.data.objects), round(time.time() - t0, 1)); t0 = time.time()
bpy.ops.render.render(write_still=True)
print("RENDERED", round(time.time() - t0, 1))
import glob
kit.unpack(max(glob.glob(os.path.join(out, name + "-layers*.exr")), key=os.path.getmtime), os.path.join(out, name + ".npz"))
