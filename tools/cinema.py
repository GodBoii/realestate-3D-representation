"""Build an editable Cycles shot from the original tower and Worli footprints."""

import json
import math
import sys
from itertools import pairwise
from pathlib import Path

import bpy
from coastal_air import coastal_air
from mathutils import Vector

root = Path.cwd()
public = root / "public"
bpy.ops.wm.open_mainfile(filepath=str(root / "tools/Aurelia.blend"))
s = bpy.context.scene
bpy.data.objects["Home"].hide_render = True
s.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
if any(d.type == "OPTIX" for d in prefs.get_devices_for_type("OPTIX")):
    prefs.compute_device_type = "OPTIX"
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    s.cycles.device = "GPU"
s.cycles.samples = 32
s.cycles.max_bounces = 6
s.cycles.volume_bounces = 1
s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = 1920, 2160
s.render.resolution_percentage = 100
s.render.use_motion_blur = True
s.render.motion_blur_shutter = 0.5
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.view_settings.exposure = -0.12


def node(owner, kind, x, y):
    return_node = owner.node_tree.nodes.new("ShaderNode" + kind)
    return_node.location = (x, y)
    return return_node


def surface(name, color, roughness):
    mat = bpy.data.materials.new(name)
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def texture(mat, name, kind, y, vector):
    tex = node(mat, "TexImage", -890, y)
    tex.image = bpy.data.images.load(
        str(public / (name + kind + ".jpg")), check_existing=True
    )
    if kind != "Diffuse":
        tex.image.colorspace_settings.name = "Non-Color"
    mat.node_tree.links.new(vector, tex.inputs["Vector"])
    return tex.outputs["Color"]


def masonry(mat, name):
    link = mat.node_tree.links.new
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    uv = node(mat, "TexCoord", -1120, 140).outputs["UV"]
    normal = node(mat, "NormalMap", -580, -430)
    normal.inputs["Strength"].default_value = 0.38
    link(texture(mat, name, "nor_gl", -460, uv), normal.inputs["Color"])
    link(normal.outputs["Normal"], bsdf.inputs["Normal"])
    link(texture(mat, name, "Rough", -140, uv), bsdf.inputs["Roughness"])
    ao = node(mat, "AmbientOcclusion", -385, 480)
    ao.inputs["Distance"].default_value = 0.65
    ao.samples = 4
    link(texture(mat, name, "Diffuse", 445, uv), ao.inputs["Color"])
    link(ao.outputs["Color"], bsdf.inputs["Base Color"])


for name in ["stone", "concrete"]:
    masonry(bpy.data.materials[name], name)
for obj in list(s.objects):
    if obj.hide_render:
        continue
    mesh = obj.data
    uv = mesh.uv_layers.new()
    for face in mesh.polygons:
        axis = max(range(3), key=lambda i: abs(face.normal[i]))
        for j in face.loop_indices:
            x, y, z = mesh.vertices[mesh.loops[j].vertex_index].co + obj.location
            uv.data[j].uv = ((y if axis == 0 else x) / 3, (y if axis == 2 else z) / 3)
    bevel = obj.modifiers.new("Edge glints", "BEVEL")
    bevel.width, bevel.segments = 0.009, 2
    bevel.harden_normals = True

for name in ["leaf", "green"]:
    inputs = bpy.data.materials[name].node_tree.nodes["Principled BSDF"].inputs
    inputs["Subsurface Weight"].default_value = 0.32
    inputs["Subsurface Scale"].default_value = 0.14
    inputs["Subsurface Radius"].default_value = (0.55, 1, 0.23)
for name, strength in [("lit", 2.2), ("dim", 0.35), ("gold", 0.64)]:
    inputs = bpy.data.materials[name].node_tree.nodes["Principled BSDF"].inputs
    inputs["Emission Color"].default_value = (1, 0.46, 0.15, 1)
    inputs["Emission Strength"].default_value = strength

glass = bpy.data.materials["glass"].node_tree.nodes["Principled BSDF"].inputs
glass["Roughness"].default_value = 0.085
glass["Metallic"].default_value = 0.8


def geometry(name, verts, faces, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    s.collection.objects.link(obj)
    mesh.materials.append(mat)
    return obj


# Continuous curved balcony screens with bronze caps around each slab.
balustrade = surface("Sea glass", (0.21, 0.39, 0.43), 0.12)
graph = balustrade.node_tree
mix = node(balustrade, "MixShader", 260, 20)
graph.nodes["Material Output"].location = (520, 20)
mix.inputs[0].default_value = 0.24
graph.links.new(
    node(balustrade, "BsdfTransparent", -130, -620).outputs[0], mix.inputs[1]
)
graph.links.new(graph.nodes["Principled BSDF"].outputs[0], mix.inputs[2])
graph.links.new(mix.outputs[0], graph.nodes["Material Output"].inputs[0])
rail = []
for corner, (x, y) in enumerate([(10, 6.5), (-10, 6.5), (-10, -6.5), (10, -6.5)]):
    for j in range(13):
        a = (corner + j / 12) * math.pi / 2
        rail.append((x + 3.28 * math.cos(a), y + 3.28 * math.sin(a)))
verts, faces = [], []
for level in range(31):
    for low, high in [(0.48, 1.42), (1.42, 1.48), (0.46, 0.5)]:
        for a, b in zip(rail, rail[1:] + rail[:1]):
            i = len(verts)
            verts.extend(
                (*p, level * 3.6 + z)
                for p, z in [(a, low), (b, low), (b, high), (a, high)]
            )
            faces.append((i, i + 1, i + 2, i + 3))
screens = geometry("Balcony screens", verts, faces, balustrade)
screens.data.materials.append(bpy.data.materials["bronze"])
for f in screens.data.polygons:
    f.material_index = int((f.index // len(rail)) % 3 != 0)

# Vertical bronze reveals break the light behind the west-facing glazing.
verts, faces = [], []
for level in range(30):
    if level == 14:
        continue
    for j in range(-16, 17):
        i = len(verts)
        for z in [0.5, 3.58]:
            verts.extend(
                (x, j * 0.35 + y, z + level * 3.6)
                for x, y in [(-11.8, 0), (-11.58, 0.055), (-11.58, 0.1), (-11.8, 0.045)]
            )
        for k in range(4):
            a, b = i + k, i + (k + 1) % 4
            faces.append((a, b, b + 4, a + 4))
geometry("West sun fins", verts, faces, bpy.data.materials["bronze"])

site = json.loads((public / "worli.json").read_text())
verts, faces = [], []
for base, top, rings in site["buildings"]:
    ring = rings[0][:-1]
    n = len(ring)
    if n < 3:
        continue
    start = len(verts)
    verts.extend((x, -z, h - 7) for h in (base, top) for x, z in ring)
    faces.append(tuple(range(start + n, start + 2 * n)))
    for i in range(n):
        a, b = start + i, start + (i + 1) % n
        faces.append((a, b, b + n, a + n))
city = surface("Distant bays", (0.32, 0.34, 0.37), 0.7)
blocks = geometry("Worli skyline", verts, faces, city)
blocks.data.materials.append(surface("Weathered roofs", (0.23, 0.21, 0.2), 0.82))
uv = blocks.data.uv_layers.new()
for face in blocks.data.polygons:
    if abs(face.normal.z) > 0.7:
        face.material_index = 1
        continue
    for j in face.loop_indices:
        x, y, z = verts[blocks.data.loops[j].vertex_index]
        uv.data[j].uv = ((y if abs(face.normal.x) > 0.7 else x) / 48, z / 48)
atlas = node(city, "TexImage", -560, 100)
atlas.image = bpy.data.images.load(str(public / "bays.jpg"))
city.node_tree.links.new(
    atlas.outputs[0], city.node_tree.nodes["Principled BSDF"].inputs[0]
)

# Lay out the local road network at its sampled deck elevations.
verts, faces = [], []
for width, level, path in site["roads"]:
    if level < 0:
        continue
    for a, b in pairwise(path):
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dz)
        if length < 0.01:
            continue
        i = len(verts)
        for p, side in [(a, -1), (b, -1), (b, 1), (a, 1)]:
            scale = side * width * 0.5 / length
            height = p[2] if len(p) > 2 else -6.79
            verts.append((p[0] + dz * scale, -p[1] + dx * scale, height))
        faces.append((i, i + 1, i + 2, i + 3))
road_count = len(faces)
for line in site["curbs"]:
    for a, b in pairwise(line):
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dz)
        if length < 0.01:
            continue
        i = len(verts)
        for p, side in [(a, -1), (b, -1), (b, 1), (a, 1)]:
            verts.append(
                (
                    p[0] + side * dz * 0.16 / length,
                    -p[1] + side * dx * 0.16 / length,
                    -6.73,
                )
            )
        faces.append((i, i + 1, i + 2, i + 3))
roads = geometry(
    "Worli streets", verts, faces, surface("Asphalt", (0.053, 0.057, 0.064), 0.62)
)
roads.data.materials.append(surface("Kerbs", (0.39, 0.35, 0.31), 0.8))
for f in roads.data.polygons:
    f.material_index = int(f.index >= road_count)

# Broken centre lines follow graded road segments in local metres.
verts, faces = [], []
for width, level, path in site["roads"]:
    if level < 0 or width < 6:
        continue
    distance = 0
    for a, b in pairwise(path):
        delta = Vector((b[0] - a[0], a[1] - b[1]))
        length = delta.length
        if length < 0.01:
            continue
        lateral = Vector((-delta.y, delta.x)).normalized() * 0.085
        first = a[2] if len(a) > 2 else -6.79
        end = b[2] if len(b) > 2 else -6.79
        for k in range(math.floor(distance / 7), math.ceil((distance + length) / 7)):
            start = max(0, k * 7 - distance)
            stop = min(length, k * 7 + 3 - distance)
            if stop <= start:
                continue
            i = len(verts)
            for u, side in [(start, -1), (stop, -1), (stop, 1), (start, 1)]:
                p = Vector((a[0], -a[1])) + delta * (u / length) + side * lateral
                verts.append((*p, first + (end - first) * u / length + 0.026))
            faces.append((i, i + 1, i + 2, i + 3))
        distance += length
geometry("Lane markings", verts, faces, surface("Road paint", (0.74, 0.72, 0.65), 0.66))

# Batch the canopy silhouettes instead of creating thousands of scene objects.
verts, faces = [], []
trunks, sides = [], []
groves = json.loads((public / "groves.json").read_text())
for height in (50.88, 108.48):
    for x in (-11.4, 11.4):
        for z in range(-7, 8, 2):
            groves.append((x, height, z, 2.6 + 0.5 * math.cos(z + x), z * x))
    for x in range(-9, 10, 2):
        groves.append((x, height, 8, 1.6 + 0.3 * math.sin(x), x))
for x, y, z, h, angle in groves:
    if math.hypot(x, z) > 600:
        continue
    offset = len(trunks)
    for layer in (0, 1):
        for k in range(6):
            a = k * math.pi / 3
            r = h * (0.027 - layer * 0.015)
            trunks.append(
                (x + r * math.sin(a), -z + r * math.cos(a), y + layer * h * 0.66)
            )
            if layer:
                i, j = offset + k, offset + (k + 1) % 6
                sides.append((i, j, j + 6, i + 6))
    for j in range(4):
        a = angle + 1.8 * j
        cx, cy = x + 0.2 * h * math.sin(a), -z + 0.2 * h * math.cos(a)
        start = len(verts)
        for k in range(5):
            t = math.pi * k / 4
            for m in range(7):
                r = h * 0.28 * math.sin(t) * (1 + 0.16 * math.cos(m * 3 + t + a))
                verts.append(
                    (
                        cx + r * math.sin(m * math.tau / 7),
                        cy + r * math.cos(m * math.tau / 7),
                        y + h * (0.64 + 0.32 * math.cos(t) + 0.07 * math.sin(a)),
                    )
                )
                if k:
                    u, v = start + k * 7 + m, start + k * 7 + (m + 1) % 7
                    faces.append((u - 7, v - 7, v, u))
geometry("Tree trunks", trunks, sides, bpy.data.materials["wood"])
leaves = surface("Almond trees", (0.062, 0.132, 0.045), 0.85)
trees = geometry("Street canopy", verts, faces, leaves)
for polygon in trees.data.polygons:
    polygon.use_smooth = True
link = leaves.node_tree.links.new
clusters = node(leaves, "TexNoise", -790, 0)
clusters.inputs["Scale"].default_value = 2.4
clusters.inputs["Detail"].default_value = 5
link(node(leaves, "TexCoord", -1010, 0).outputs["Object"], clusters.inputs[0])
ramp = node(leaves, "ValToRGB", -506, 150)
ramp.color_ramp.elements[0].position = 0.29
ramp.color_ramp.elements[0].color = (0.008, 0.025, 0.012, 1)
ramp.color_ramp.elements[1].position = 0.71
ramp.color_ramp.elements[1].color = (0.16, 0.25, 0.065, 1)
link(clusters.outputs[0], ramp.inputs[0])
foliage = leaves.node_tree.nodes["Principled BSDF"]
link(ramp.outputs[0], foliage.inputs[0])
relief = node(leaves, "Bump", -422, -160)
relief.inputs["Distance"].default_value = 0.38
link(clusters.outputs[0], relief.inputs["Height"])
link(relief.outputs[0], foliage.inputs["Normal"])

land = surface("Shore", (0.19, 0.165, 0.14), 0.85)
for i, rings in enumerate(site["land"]):
    path = [(x, -z, -7.05) for x, z in rings[0][:-1]]
    geometry(f"Coast {i}", path, [tuple(range(len(path)))], land)
sea = surface("Arabian Sea", (0.012, 0.074, 0.088), 0.115)
sea.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.39
geometry(
    "Tide",
    [
        (x, y, -7.5)
        for x, y in [(-6000, -6000), (6000, -6000), (6000, 6000), (-6000, 6000)]
    ],
    [(0, 1, 2, 3)],
    sea,
)
noise = node(sea, "TexNoise", -750, 0)
noise.inputs["Scale"].default_value = 1.6
noise.inputs["Detail"].default_value = 5
bump = node(sea, "Bump", -400, 0)
bump.inputs["Distance"].default_value = 0.064
link = sea.node_tree.links.new
link(node(sea, "TexCoord", -1000, 0).outputs["Object"], noise.inputs[0])
link(noise.outputs[0], bump.inputs["Height"])
link(bump.outputs[0], sea.node_tree.nodes["Principled BSDF"].inputs["Normal"])

s.world = bpy.data.worlds.new("Monsoon dusk")

env = node(s.world, "TexEnvironment", -600, 220)
env.image = bpy.data.images.load(str(public / "sunset.hdr"))
sky_tint = node(s.world, "MixRGB", -330, 220)
sky_tint.blend_type = "MULTIPLY"
sky_tint.inputs[0].default_value = 1
sky_tint.inputs[2].default_value = (1, 0.79, 0.7, 1)
s.world.node_tree.links.new(env.outputs[0], sky_tint.inputs[1])
s.world.node_tree.links.new(
    sky_tint.outputs[0], s.world.node_tree.nodes["Background"].inputs[0]
)
bpy.ops.object.light_add(type="SUN", location=(-120, -72, 90))
sun = bpy.context.object
sun.rotation_euler = Vector((1, 0.42, -0.29)).to_track_quat("-Z", "Y").to_euler()
sun.data.energy = 4.8
sun.data.color = (1, 0.54, 0.28)
sun.data.angle = math.radians(2.5)

bpy.ops.mesh.primitive_cube_add(size=2, location=(0, 0, 130))
air = bpy.context.object
air.name = "Marine haze"
air.scale = (1400, 1400, 145)
air.display_type = "WIRE"
fog = bpy.data.materials.new("Forward scattering")
fog.node_tree.nodes.remove(fog.node_tree.nodes["Principled BSDF"])
volume = node(fog, "VolumeScatter", -240, 0)
volume.inputs["Density"].default_value = 0.00085
volume.inputs["Anisotropy"].default_value = 0.52
fog.node_tree.links.new(
    volume.outputs[0], fog.node_tree.nodes["Material Output"].inputs["Volume"]
)
air.data.materials.append(fog)
coastal_air(s, daylight=False)
sun.data.angle = math.radians(3.2)

bpy.ops.object.camera_add()
s.camera = cam = bpy.context.object
cam.data.clip_end = 8000
cam.data.lens = 43
s.render.fps = 24
s.frame_end = 120
for frame, point in [(1, (-118, -153, 94)), (120, (-151, -101, 76))]:
    cam.location = point
    cam.rotation_euler = (
        (Vector((0, 0, 52)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    )
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)
s.frame_set(60)
preview = "--preview" in sys.argv
if preview:
    s.render.resolution_percentage = 30
    s.cycles.samples = 6
else:
    bpy.ops.file.make_paths_relative()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(root / "tools/Worli.blend"), compress=True)
s.render.filepath = str(
    root / ("tools/exterior-cache/study.png" if preview else "tools/Worli.png")
)
bpy.ops.render.render(write_still=True)
