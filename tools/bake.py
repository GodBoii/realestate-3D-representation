import pathlib

import bpy

root = pathlib.Path.cwd()
bpy.ops.wm.open_mainfile(filepath=str(root / "tools/Aurelia.blend"))
s = bpy.context.scene
home = bpy.data.objects["Home"]
for ob in list(s.objects):
    if ob != home:
        bpy.data.objects.remove(ob, do_unlink=True)
home.select_set(True)
bpy.context.view_layer.objects.active = home
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(
    angle_limit=0.86, island_margin=0.0025, margin_method="FRACTION"
)
bpy.ops.object.mode_set(mode="OBJECT")
im = bpy.data.images.new("Occlusion", 2048, 2048, alpha=False)
im.colorspace_settings.name = "Non-Color"
for m in home.data.materials:
    n = m.node_tree.nodes.new("ShaderNodeTexImage")
    n.image = im
    m.node_tree.nodes.active = n
s.render.engine = "CYCLES"
s.cycles.samples = 24
s.cycles.bake_type = "AO"
s.render.bake.margin = 4
bpy.ops.object.bake(type="AO", margin=4)
im.filepath_raw = str(root / "public/ao.png")
im.file_format = "PNG"
im.save()
bpy.ops.export_scene.gltf(filepath=str(root / "public/home.glb"), export_format="GLB")

# Diffuse irradiance from the apartment fixtures, independent of sun direction.
lightmap = bpy.data.images.new("Interior illumination", 2048, 2048, alpha=False)
lightmap.colorspace_settings.name = "Non-Color"
for material in home.data.materials:
    material.node_tree.nodes.active.image = lightmap


def fixture(x, y, z, watts, size):
    lamp = bpy.data.lights.new("Warm downlight", "AREA")
    lamp.energy = watts
    lamp.size = size
    lamp.color = (1, 0.66, 0.36)
    obj = bpy.data.objects.new(lamp.name, lamp)
    s.collection.objects.link(obj)
    obj.location = (x, y, z)


for x, y in [(-7.9, -2.2), (7.9, -2.2), (7.9, 4.6)]:
    for side in (-1, 1):
        fixture(x + side * 2.2, y + 1, 1.58, 5, 0.44)
    fixture(x, y - 0.92, 2.26, 16, 1.6)
for x in (-3.4, 3.4):
    for y in (-4, -0.6, 3.7, 6.5):
        fixture(x, y, 2.28, 9, 0.43)
for x, y in [(0, -2.86), (0, 2.13), (0, 5), (-6.4, 4.6), (-10, 5)]:
    fixture(x, y, 2.14, 16, 1.28)
s.cycles.samples = 48
s.cycles.max_bounces = 3
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=4)
lightmap.filepath_raw = str(root / "public/interior-light.png")
lightmap.file_format = "PNG"
lightmap.save()
