"""Import packed Three.js triangles, preserving corner normals and UV seams."""

import json
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from property_materials import material

CACHE = Path("tools/exterior-cache/properties")
AXES = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], dtype=np.float32)


def xyz(p):
    return Vector((p[0], -p[2], p[1]))


def floor_transform(floor):
    return Matrix.Translation(xyz(floor["origin"])) @ Matrix.Rotation(
        floor["turn"], 4, "Z"
    )


def geometry(name, points, indices, normals, uv, colors, courses):
    # Deduplicate the triangle soup from the furniture batches while keeping
    # per-corner attributes on the loops. Discard zero-area pole triangles.
    p, inv = np.unique(points, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    triangles = inv[indices].reshape(-1, 3)
    valid = (
        (triangles[:, 0] != triangles[:, 1])
        & (triangles[:, 1] != triangles[:, 2])
        & (triangles[:, 0] != triangles[:, 2])
    )
    corners = indices.reshape(-1, 3)[valid].ravel()
    faces = inv[corners].astype(np.int32)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(p))
    mesh.vertices.foreach_set("co", p.astype(np.float32).ravel())
    mesh.loops.add(len(faces))
    mesh.loops.foreach_set("vertex_index", faces)
    mesh.polygons.add(len(faces) // 3)
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(faces), 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces) // 3, dtype=np.bool_))
    mesh.normals_split_custom_set(normals[corners].tolist())
    for key, data in [("UVMap", uv), ("Courses", courses)]:
        if data is not None:
            layer = mesh.uv_layers.new(name=key, do_init=False)
            layer.uv.foreach_set("vector", data[corners].astype(np.float32).ravel())
    if colors is not None:
        layer = mesh.color_attributes.new("Pigment", "FLOAT_COLOR", "CORNER")
        rgba = np.ones((len(faces), 4), dtype=np.float32)
        rgba[:, :3] = colors[corners]
        layer.data.foreach_set("color", rgba.ravel())
    return mesh


def load(name, collection, plot, floor=None):
    spec = json.loads((CACHE / f"{name}.json").read_text(encoding="utf8"))
    raw = np.fromfile(CACHE / f"{name}.bin", dtype="<f4")
    transform = floor_transform(floor) if floor else Matrix.Identity(4)
    materials = {}
    for batch in spec["meshes"]:

        def data(key, columns, batch=batch):
            if key not in batch:
                return None
            start, n = batch[key]
            return raw[start // 4 : start // 4 + n].reshape(-1, columns)

        matrices = data("transforms", 16).reshape(-1, 4, 4).transpose(0, 2, 1)
        tint = data("tints", 3)
        if name == "forecourts" and len(matrices) > 1:
            keep = (abs(matrices[:, 0, 3] - plot["x"]) < 35) & (
                abs(matrices[:, 2, 3] - plot["z"]) < 36
            )
            matrices = matrices[keep]
            tint = tint[keep]
            if not len(matrices):
                continue
        xyz_local = data("xyz", 3)
        linear = matrices[:, :3, :3]
        p = (xyz_local @ linear.transpose(0, 2, 1) + matrices[:, None, :3, 3]).reshape(
            -1, 3
        )
        normals = (data("normal", 3) @ np.linalg.inv(linear)).reshape(-1, 3)
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-8)
        index = data("index", 1)
        if index is None:
            index = np.arange(len(xyz_local))
        idx = (
            index.reshape(1, -1).astype(np.int32)
            + np.arange(len(matrices))[:, None] * len(xyz_local)
        ).ravel()
        rgb = data("rgb", 3)
        if rgb is not None:
            rgb = np.tile(rgb, (len(matrices), 1))
        if tint is not None:
            values = np.repeat(tint, len(xyz_local), axis=0)
            rgb = values if rgb is None else rgb * values
        if name == "forecourts" and tint is None and rgb is not None:
            keep = (abs(p[:, 0] - plot["x"]) < 35) & (abs(p[:, 2] - plot["z"]) < 36)
            idx = idx.reshape(-1, 3)[keep[idx.reshape(-1, 3)].all(axis=1)]
            if not idx.size:
                continue
            used, idx = np.unique(idx.ravel(), return_inverse=True)
            p, normals, rgb = p[used], normals[used], rgb[used]
        uv = data("uv", 2)
        if uv is not None:
            if floor:
                uv = np.tile(uv, (len(matrices), 1))
            else:
                uv = (
                    np.column_stack(
                        (
                            np.where(abs(normals[:, 0]) > 0.6, p[:, 2], p[:, 0]),
                            np.where(abs(normals[:, 1]) > 0.6, p[:, 2], p[:, 1]),
                        )
                    )
                    * 0.38
                )
        key = (
            batch["kind"],
            tuple(batch["color"]),
            batch.get("rough"),
            batch["floor"],
            batch["glow"],
        )
        if key not in materials:
            materials[key] = material(batch, bool(floor))
        mat = materials[key]
        mesh = geometry(
            mat.name,
            p @ AXES.T,
            idx,
            normals @ AXES.T,
            uv,
            rgb,
            p[:, [0, 2]] if batch["floor"] else None,
        )
        obj = bpy.data.objects.new(mat.name, mesh)
        obj.matrix_world = transform
        mesh.materials.append(mat)
        collection.objects.link(obj)
    return spec
