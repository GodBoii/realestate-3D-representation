"""Bake diffuse sky bounce on the shipped Home UVs. Run from root with bpy 5.2."""
from pathlib import Path

import bpy

root = Path.cwd()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / "public/home.glb"))
scene = bpy.context.scene
home = bpy.data.objects["Home"]

# Close the same ceiling as apartment.js so sky can only enter through openings.
bpy.ops.mesh.primitive_cube_add(location=(0, 1, 2.46))
ceiling = bpy.context.object
ceiling.dimensions = (22.9, 13.95, 0.13)
ceiling.data.materials.append(bpy.data.materials["plaster"])
sky = bpy.data.lights.new("Balcony sky", "AREA")
sky.shape = "RECTANGLE"
sky.size = 21.8
sky.size_y = 2.22
sky.energy = 210
sky.color = (0.82, 0.91, 1)
window = bpy.data.objects.new(sky.name, sky)
scene.collection.objects.link(window)
window.location = (0, -6.04, 1.2)
window.rotation_euler.x = 1.57079633

image = bpy.data.images.new("Sky bounce", 1536, 1536, alpha=False)
image.colorspace_settings.name = "Non-Color"
for material in home.data.materials:
    nodes = material.node_tree.nodes
    target = nodes.new("ShaderNodeTexImage")
    target.image = image
    nodes.active = target

bpy.ops.object.select_all(action="DESELECT")
home.select_set(True)
bpy.context.view_layer.objects.active = home
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 4
scene.render.threads_mode = "FIXED"
scene.render.threads = 8
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"INDIRECT"}, margin=3)
image.filepath_raw = str(root / "public/sky-bounce.png")
image.file_format = "PNG"
image.save()
