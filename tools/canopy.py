"""Cycles canopy projections, low-poly foreground shrubs and exposure-matched skies."""

import math
from pathlib import Path

import bpy
from mathutils import Vector

root = Path.cwd()
cache = root / "tools/exterior-cache"
public = root / "public"
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 18
s.cycles.use_denoising = True
s.cycles.transparent_max_bounces = 18
s.render.film_transparent = True
s.render.resolution_percentage = 100
s.render.resolution_x = s.render.resolution_y = 640
s.view_settings.view_transform = "AgX"
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 95
for name in ["sunset", "day"]:
    image = bpy.data.images.load(str(cache / (name + ".hdr")))
    s.view_settings.exposure = -1.6 if name == "sunset" else -0.69
    image.save_render(str(public / (name + "-sky.jpg")), scene=s)


def append(asset, names):
    with bpy.data.libraries.load(str(cache / (asset + ".blend")), link=False) as (
        _src,
        dest,
    ):
        dest.objects = names
    for ob in dest.objects:
        s.collection.objects.link(ob)
        ob.hide_render = False
        ob.hide_viewport = False
        ob.location = (0, 0, 0)
    return dest.objects


shrubs = append("shrub", ["shrub_02_a_LOD2", "shrub_02_c_LOD2"])
for ob in shrubs:
    for m in ob.data.materials:
        m.surface_render_method = "DITHERED"
bpy.ops.export_scene.gltf(filepath=str(public / "shrubs.glb"), export_format="GLB")
for ob in shrubs:
    ob.hide_render = True
tree = append("tree", ["island_tree_02_LOD0"])[0]
s.world = bpy.data.worlds.new("Sky")
s.world.use_nodes = True
nodes = s.world.node_tree.nodes
sky = nodes.new("ShaderNodeTexEnvironment")
sky.image = image
s.world.node_tree.links.new(sky.outputs[0], nodes.get("Background").inputs[0])
s.view_settings.exposure = 0.55
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
s.collection.objects.link(cam)
cam.data.type = "ORTHO"
cam.data.ortho_scale = 4.7
s.camera = cam
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = "RGBA"
for j, a in enumerate((0, 1.7, 3.4)):
    target = Vector((0, 0, 1.84))
    cam.location = target + Vector(
        (10 * math.sin(a), 10 * math.cos(a), 1.4 if j < 2 else 12)
    )
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    s.render.filepath = str(public / f"canopy-{j}.png")
    bpy.ops.render.render(write_still=True)
