"""Build one editable Cycles file per property and render the selected views."""

import argparse
import json
import math
from pathlib import Path

import bpy  # isort: split

import bmesh
from mathutils import Vector
from property_mesh import CACHE, floor_transform, load, xyz

ROOT = Path.cwd()
OUTPUT = ROOT / "studies"
# Local Three.js coordinates in metres. Eye, subject, focal length in mm.
EXTERIORS = {
    "pearl": ((-117, 67, -44), (0, 42, 0), 38),
    "saffron": ((-22, 23, 63), (0, 14, 1), 34),
    "canopy": ((-101, 65, 26), (0, 36, -2), 37),
    "meridian": ((-99, 94, 164), (0, 75, 0), 36),
    "haven": ((37, 85, 134), (0, 51, 0), 39),
}
# Additional views complement the room cameras from the interactive plan.
SHOTS = {
    "pearl1": [("reception", (-2.85, 1.49, 2.7), (0.2, 1.41, -3.55), 25)],
    "pearl14": [
        ("salon", (-2.52, 1.39, 0.71), (-4.75, 1.09, -3.65), 26),
        ("king", (3.25, 1.29, -0.02), (5.58, 1.23, -4.05), 26),
    ],
    "pearl21": [("pool", (-6.68, 1.88, 0.72), (0.88, 0.86, -1.68), 21)],
    "saffron1": [
        ("courtyard", (2.55, 1.55, 5.62), (-0.9, 1.83, -1.7), 21),
        ("arcade", (-3.41, 1.34, 1.92), (-6, 1.16, -0.9), 23),
    ],
    "saffron4": [
        ("salon", (2.77, 1.33, 0.12), (4.81, 1.21, -3.98), 25),
        ("king", (-3.25, 1.34, -0.27), (-5.56, 1.29, -4.1), 25),
    ],
    "saffron7": [("bar", (-3.44, 1.48, 1.96), (0.28, 1.39, -3.57), 29)],
    "canopy1": [("lobby", (2.65, 1.52, 3.39), (-0.65, 1.48, -3.96), 28)],
    "canopy12": [
        ("terrace", (-4.54, 1.26, -2.7), (-0.57, 1.01, -4.53), 25),
        ("living", (2.57, 1.39, 4.82), (-0.16, 1.18, -0.25), 23),
    ],
    "canopy18": [("garden", (6.79, 1.54, 4.7), (-1.19, 1.26, -2.74), 23)],
    "meridian1": [("lobby", (-3.32, 1.47, 2.52), (0.3, 1.46, -3.21), 27)],
    "meridian34": [
        ("boardroom", (0.37, 1.48, 5.64), (0, 1.31, -2.18), 22),
        ("lounge", (-4.2, 1.27, 0.18), (-6.5, 1.03, -4), 26),
    ],
    "meridian36": [("club", (1.27, 1.51, 5.36), (3.68, 1.3, -2), 22)],
    "haven1": [("tea-house", (0.83, 1.46, 1.23), (-0.15, 1.34, -3.67), 25)],
    "haven12": [("tatami", (-0.75, 1.08, 0.71), (-2.48, 0.95, -3.85), 27)],
    "haven18": [
        ("bridge", (-5.14, 1.39, 0.56), (3.95, 1.48, -0.2), 22),
        ("corner", (-5.39, 1.32, 0.58), (-8.21, 1.11, -3.86), 27),
    ],
    "haven19": [("spa", (-5.73, 1.14, -0.83), (-8.12, 0.92, -3.46), 25)],
}


def camera(scene, name, eye, target, lens):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.clip_end = 8000
    data.clip_start = 0.035
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.location = eye
    o.rotation_euler = (target - eye).to_track_quat("-Z", "Y").to_euler()
    return o


def clear_site(obj, plot, margin):
    # Remove complete connected footprints touching the new plot. The podium
    # and tree crowns are separate components in the shared city mesh.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    todo = [
        v
        for v in bm.verts
        if abs(v.co.x - plot["x"]) < margin and abs(v.co.y + plot["z"]) < margin
    ]
    if obj.name == "Worli skyline":
        # Large footprints can enclose an entire plot without having any
        # vertex inside it. Check each roof's full extent like offSite().
        for face in bm.faces:
            if abs(face.normal.z) < 0.7:
                continue
            xs = [v.co.x - plot["x"] for v in face.verts]
            zs = [-v.co.y - plot["z"] for v in face.verts]
            if (
                min(xs) < margin
                and max(xs) > -margin
                and min(zs) < margin
                and max(zs) > -margin
            ):
                todo.append(face.verts[0])
    seen = set(todo)
    while todo:
        v = todo.pop()
        for edge in v.link_edges:
            other = edge.other_vert(v)
            if other not in seen:
                seen.add(other)
                todo.append(other)
    bmesh.ops.delete(bm, geom=list(seen), context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()


def configure(scene, interior, device):
    scene.render.engine = "CYCLES"
    scene.cycles.device = device
    scene.cycles.samples = 36 if interior else 28
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.transparent_max_bounces = 18
    scene.cycles.volume_bounces = 1
    scene.cycles.sample_clamp_indirect = 6
    scene.render.resolution_x, scene.render.resolution_y = (
        (1920, 1200) if interior else (1728, 2160)
    )
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.23 if interior else -0.12
    scene.render.use_motion_blur = False


def sources(scene, spec, transform):
    for i, lamp in enumerate(spec["lamps"]):
        data = bpy.data.lights.new("Warm wash", "POINT")
        data.energy = 24 * lamp["power"]
        data.color = lamp["color"]
        data.shadow_soft_size = min(0.38, 0.12 + 0.075 * math.sqrt(lamp["power"]))
        o = bpy.data.objects.new(f"Pool of light {i + 1}", data)
        o.location = transform @ xyz(lamp["xyz"])
        scene.collection.objects.link(o)


def bounce(scene, transform, identifier):
    # Window and ceiling bounce in the local room frame. Preserve the
    # reflected skyline by keeping the large fill panels out of glossy rays.
    for i, (eye, target, power, size) in enumerate(FILLS.get(identifier, [])):
        data = bpy.data.lights.new("Soft fill", "AREA")
        data.energy = power
        data.shape = "DISK"
        data.size = size
        data.color = (1, 0.87, 0.74) if i % 2 else (0.87, 0.93, 1)
        lamp = bpy.data.objects.new(f"Bounce {i + 1}", data)
        lamp.location = transform @ xyz(eye)
        lamp.rotation_euler = (
            (transform @ xyz(target) - lamp.location)
            .to_track_quat("-Z", "Y")
            .to_euler()
        )
        lamp.visible_glossy = False
        scene.collection.objects.link(lamp)


# Position, aim, watts and emitter diameter. Kept inside each partition.
FILLS = {
    "pearl1": [((-2, 2.94, -0.6), (0, 1, -3.8), 340, 3.4)],
    "pearl14": [
        ((3.45, 2.78, -1.54), (5.5, 0.7, -4), 210, 2.4),
        ((-6.8, 2.93, -1), (-4.7, 0.8, -4), 235, 2.6),
    ],
    "saffron1": [
        ((-5.6, 3.73, 0.9), (-6, 0.8, -0.9), 164, 2.6),
        ((3.1, 4, 3), (0, 1, -1), 210, 3),
    ],
    "saffron4": [
        ((6.5, 2.75, -1), (4.7, 1, -4), 262, 2.7),
        ((-4, 2.76, -1), (-5.5, 0.8, -4), 200, 2.4),
    ],
    "saffron7": [((1.6, 3, 0.2), (0, 1, -3.6), 112, 2.5)],
    "canopy1": [((-2.4, 2.97, -1), (0, 1, -3.7), 315, 3.2)],
    "canopy12": [
        ((-1.65, 2.82, 2.18), (0, 0.7, 0.1), 245, 2.2),
        ((-2.39, 3.8, -3.14), (0, 1, -5), 120, 3),
    ],
    "meridian1": [
        ((-3.2, 2.94, -1), (0, 1, -3.7), 371, 3.4),
        ((3, 2.82, 1), (3, 1, -3), 175, 2.8),
    ],
    "meridian34": [
        ((-1.7, 2.58, 1.8), (0, 1, -0.8), 213, 2.4),
        ((-8, 2.92, -2), (-6.5, 1, -4.5), 263, 2.6),
        ((1.35, 2.62, -3.8), (0, 1, -1), 136, 2),
    ],
    "meridian36": [
        ((2.8, 2.89, 1), (5, 0.9, -1), 262, 2.8),
        ((-2, 2.98, -1), (0, 1, -3.6), 304, 2.7),
    ],
    "haven1": [((-1.82, 2.86, -1), (0, 1, -3.6), 198, 2.6)],
    "haven12": [((-3.4, 2.74, -1.42), (-2.32, 0.65, -4), 179, 2.35)],
    "haven18": [
        ((-9.72, 2.79, -1), (-8, 0.7, -3.8), 253, 2.35),
        ((7, 2.9, -1), (8, 0.8, -3.3), 207, 2.4),
    ],
    "haven19": [
        ((-9.72, 2.84, -1.85), (-8, 0.6, -3.3), 195, 2.2),
        ((7, 2.9, -1), (8, 0.8, -3.3), 207, 2.4),
    ],
}


def coastal_air(scene, daylight):
    world = scene.world
    tint = next(n for n in world.node_tree.nodes if n.type == "MIX_RGB")
    tint.inputs[2].default_value = (
        (0.89, 0.96, 1, 1) if daylight else (0.88, 0.84, 0.92, 1)
    )
    world.name = "Marine daylight" if daylight else "Copper dusk"
    # Dense near the water, clear above the skyline. Coordinates are in metres.
    tree = scene.objects["Marine haze"].active_material.node_tree
    scatter = next(n for n in tree.nodes if n.type == "VOLUME_SCATTER")
    scatter.inputs["Anisotropy"].default_value = 0.44 if daylight else 0.59
    position = tree.nodes.new("ShaderNodeNewGeometry")
    position.location = (-1020, 0)
    height = tree.nodes.new("ShaderNodeSeparateXYZ")
    height.location = (-790, 0)
    density = tree.nodes.new("ShaderNodeMapRange")
    density.location = (-560, 0)
    density.interpolation_type = "SMOOTHERSTEP"
    density.inputs["From Max"].default_value = 165
    density.inputs["To Min"].default_value = 0.00084 if daylight else 0.00112
    density.inputs["To Max"].default_value = 0.00019
    tree.links.new(position.outputs["Position"], height.inputs[0])
    tree.links.new(height.outputs["Z"], density.inputs[0])
    tree.links.new(density.outputs[0], scatter.inputs["Density"])


def build(plot, device):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "tools/Worli.blend"))
    exterior = bpy.context.scene
    key = plot["id"]
    exterior.name = "00 | " + plot["name"]
    for name in ["Home", "Camera"]:
        bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    for name in ["Worli skyline", "Street canopy", "Tree trunks"]:
        clear_site(bpy.data.objects[name], plot, 19 if name == "Worli skyline" else 23)
    context = bpy.data.collections.new("Mumbai | shoreline and skyline")
    for o in list(exterior.objects):
        exterior.collection.objects.unlink(o)
        context.objects.link(o)
    exterior.collection.children.link(context)
    sun = bpy.data.objects["Sun"]
    direction = {
        "pearl": (1, 0.49, -0.47),
        "saffron": (0.58, 1, -0.51),
        "canopy": (0.92, 1, -0.85),
        "meridian": (1, 0.42, -0.28),
        "haven": (0.69, 1, -0.32),
    }[key]
    sun.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    daylight = key in {"canopy", "meridian"}
    coastal_air(exterior, daylight)
    sun.data.angle = math.radians(1.3 if daylight else 3.2)
    if daylight:
        env = next(
            n for n in exterior.world.node_tree.nodes if n.type == "TEX_ENVIRONMENT"
        )
        env.image = bpy.data.images.load(str(ROOT / "public/day.hdr"))
        sun.data.color = (1, 0.86, 0.68) if key == "canopy" else (1, 0.76, 0.53)
    forecourt = bpy.data.collections.new("Approach and gardens")
    exterior.collection.children.link(forecourt)
    load("forecourts", forecourt, plot)
    shell = bpy.data.collections.new(plot["name"] + " | exterior")
    exterior.collection.children.link(shell)
    load(key, shell, plot)
    configure(exterior, False, device)
    eye, target, lens = EXTERIORS[key]
    anchor = xyz((plot["x"], -7, plot["z"]))
    exterior.camera = camera(
        exterior, "Exterior", anchor + xyz(eye), anchor + xyz(target), lens
    )
    shots = [(exterior, exterior.camera, "exterior")]
    for floor in plot["floors"]:
        level = floor["level"]
        identifier = key + str(level)
        scene = bpy.data.scenes.new(f"{level:02d} | " + floor["label"])
        configure(scene, True, device)
        scene.world = exterior.world
        scene.collection.children.link(context)
        fitted = bpy.data.collections.new(f"Level {level} | joinery and finishes")
        scene.collection.children.link(fitted)
        spec = load(identifier, fitted, plot, floor)
        if spec["outdoor"]:
            scene.view_settings.exposure = -0.35
        transform = floor_transform(floor)
        sources(scene, spec, transform)
        bounce(scene, transform, identifier)
        for room in spec["rooms"]:
            x, z, yaw = room["x"], room["z"], room["yaw"]
            camera(
                scene,
                room["name"],
                transform @ xyz((x, 1.57, z)),
                transform @ xyz((x - math.sin(yaw), 1.445, z - math.cos(yaw))),
                23,
            )
        for label, eye, target, lens in SHOTS[identifier]:
            cam = camera(
                scene,
                "Study | " + label,
                transform @ xyz(eye),
                transform @ xyz(target),
                lens,
            )
            if scene.camera is None:
                scene.camera = cam
            shots.append((scene, cam, label))
    for scene, cam, label in shots:
        if scene.camera == cam:
            scene.render.filepath = f"//{label}.png"
    return shots


def run(plot, args, device):
    key = plot["id"]
    target = (CACHE / "proofs" if args.preview else OUTPUT) / key
    target.mkdir(parents=True, exist_ok=True)
    shots = build(plot, device)
    if not args.preview:
        bpy.ops.file.pack_all()
        for image in bpy.data.images:
            if image.packed_file:
                image.filepath = "//../../public/" + Path(image.filepath).name
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(
            filepath=str(target / f"{key}.blend"), compress=True, relative_remap=False
        )
    for scene, cam, label in shots:
        if args.only and label not in args.only:
            continue
        if args.preview:
            scene.render.resolution_percentage = 24
            scene.cycles.samples = 4
        scene.camera = cam
        scene.render.filepath = str((target / f"{label}.png").resolve())
        print(key, label, flush=True)
        bpy.ops.render.render(scene=scene.name, write_still=True)


if __name__ == "__main__":
    plots = json.loads((CACHE / "plots.json").read_text(encoding="utf8"))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--only", nargs="+")
    parser.add_argument("--property", choices=[p["id"] for p in plots])
    args = parser.parse_args()
    prefs = bpy.context.preferences.addons["cycles"].preferences
    device = "CPU"
    if any(d.type == "OPTIX" for d in prefs.get_devices_for_type("OPTIX")):
        prefs.compute_device_type = "OPTIX"
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        device = "GPU"
    for plot in plots:
        if args.property in (None, plot["id"]):
            run(plot, args, device)
