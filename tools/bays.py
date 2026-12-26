"""Render four facade types as one mipmapped Cycles texture."""

import random
from pathlib import Path

import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 14
s.cycles.use_denoising = True
s.render.resolution_x = s.render.resolution_y = 2048
s.render.resolution_percentage = 100
s.world = bpy.data.worlds.new("Overcast")
s.world.color = (0.62, 0.7, 0.84)
s.view_settings.view_transform = "AgX"
s.view_settings.exposure = 0.22
rng = random.Random(734)
vertices, faces, indices = [], [], []


def block(x, y, z, w, d, h, c):
    i = len(vertices)
    vertices.extend(
        (x + a * w * 0.5, y + b * d * 0.5, z + k * h * 0.5)
        for k in (-1, 1)
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))
    )
    faces.extend([[i + 3, i + 2, i + 1, i], [i + 4, i + 5, i + 6, i + 7]])
    for j in range(4):
        a, b = i + j, i + (j + 1) % 4
        faces.append([a, b, b + 4, a + 4])
    indices.extend([c] * 6)


for ix in range(-1, 17):
    for iz in range(-1, 17):
        kind = int(ix >= 8) + 2 * int(iz >= 8)
        x, z = (ix + 0.5) * 3, iz * 3

        def box(u, y, v, w, d, h, c, x=x, z=z):
            block(x + u, y, z + v, w, d, h, c)

        plaster = [0, 1, 2, 3][kind]
        box(0, 0.27, 1.5, 3, 0.22, 3, 4)
        width = [1.84, 2.48, 2.9, 2.32][kind]
        bottom = [0.92, 0.52, 0.12, 0.21][kind]
        top = [2.45, 2.69, 2.91, 2.65][kind]
        if kind == 0 and ix % 4 == 0:
            box(0, 0, 1.5, 3, 0.22, 3, 0)
            for j in range(18):
                box(0.38, -0.19, 1 + j * 0.07, 0.82, 0.18, 0.044, 5)
            continue
        for side in [-1, 1]:
            box(side * (3 + width) / 4, 0, 1.5, (3 - width) / 2, 0.32, 3, plaster)
        box(0, 0, bottom / 2, width, 0.32, bottom, plaster)
        box(0, 0, (top + 3) / 2, width, 0.32, 3 - top, plaster)
        panes = [2, 3, 3, 4][kind]
        for j in range(panes):
            u = -width / 2 + width * (j + 0.5) / panes
            box(
                u,
                0.123,
                (top + bottom) / 2,
                width / panes,
                0.025,
                top - bottom,
                rng.choice([4, 4, 6, 7, 8]),
            )
            box(
                u - width / panes / 2,
                0.06,
                (top + bottom) / 2,
                0.057,
                0.12,
                top - bottom,
                5,
            )
            if rng.random() < 0.27:
                for k in range(7):
                    box(
                        u - width / panes * 0.41 + k * 0.039,
                        0.087,
                        (top + bottom) / 2,
                        0.039,
                        0.018,
                        top - bottom,
                        rng.choice([9, 10]),
                    )
        box(0, 0.05, top - 0.45, width, 0.09, 0.057, 5)
        box(
            0,
            -0.16,
            top + 0.036,
            width + 0.08,
            0.74 if kind == 0 else 0.24,
            0.075,
            plaster,
        )
        if kind == 3 or (kind == 1 and ix % 3):
            box(0, -0.46, 0.08, 3, 1.2, 0.16, plaster)
            for j in range(17):
                box(-1.48 + j * 0.184, -1.01, 0.69, 0.029, 0.029, 1.08, 5)
            for h in [0.34, 1.22]:
                box(0, -1.01, h, 3, 0.05, 0.044, 5)
            if rng.random() < 0.55:
                box(0.89, -0.54, 0.38, 0.63, 0.39, 0.44, 11)
                for j in range(16):
                    box(
                        rng.uniform(0.55, 1.24),
                        -0.56,
                        0.62,
                        0.076,
                        0.115,
                        rng.uniform(0.25, 0.78),
                        12,
                    )
        elif kind == 0 and rng.random() < 0.43:
            box(-0.54, -0.4, 0.54, 0.94, 0.44, 0.61, 10)
            for j in range(10):
                box(-0.63, -0.634, 0.34 + j * 0.043, 0.65, 0.042, 0.024, 5)
        if kind == 2:
            box(0, -0.17, 0.23, 3, 0.13, 0.46, 6)
            box(0, -0.24, 0.07, 3, 0.12, 0.042, 5)
        if kind == 3:
            box(1.39, -0.49, 1.5, 0.21, 1.28, 3, 3)

mesh = bpy.data.meshes.new("Window bays")
mesh.from_pydata(vertices, [], faces)
palette = [
    (0.63, 0.53, 0.43),
    (0.46, 0.45, 0.4),
    (0.15, 0.22, 0.24),
    (0.77, 0.72, 0.62),
    (0.018, 0.024, 0.03),
    (0.047, 0.046, 0.04),
    (0.06, 0.095, 0.12),
    (0.021, 0.04, 0.055),
    (0.13, 0.15, 0.15),
    (0.38, 0.31, 0.24),
    (0.56, 0.53, 0.46),
    (0.25, 0.097, 0.043),
    (0.053, 0.11, 0.028),
]
for col in palette:
    m = bpy.data.materials.new("Finish")
    m.diffuse_color = (*col, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*col, 1)
    mesh.materials.append(m)
for p, c in zip(mesh.polygons, indices, strict=True):
    p.material_index = c
s.collection.objects.link(bpy.data.objects.new("Bays", mesh))
sun = bpy.data.objects.new("Raking light", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3.2
sun.data.angle = 0.13
sun.rotation_euler = (0.64, 0.52, 0)
s.collection.objects.link(sun)
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
s.collection.objects.link(cam)
cam.location = (24, -15, 24)
cam.rotation_euler = (1.57079632679, 0, 0)
cam.data.type = "ORTHO"
cam.data.ortho_scale = 48
s.camera = cam
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 96
s.render.filepath = str(Path("public/bays.jpg").resolve())
bpy.ops.render.render(write_still=True)
