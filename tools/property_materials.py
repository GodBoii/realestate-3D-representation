"""Cycles counterparts of the procedural finishes in the property viewer."""

from pathlib import Path

import bpy

PUBLIC = Path.cwd() / "public"


def material(spec, interior):
    kind = spec["kind"]
    color = (*spec["color"], 1)
    name = ("Inlaid " if spec["floor"] else "") + kind.title()
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    tree = mat.node_tree
    link = tree.links.new
    bsdf = tree.nodes["Principled BSDF"]
    inp = bsdf.inputs
    inp["Base Color"].default_value = color
    inp["Roughness"].default_value = spec.get("rough", 0.22)
    inp["Metallic"].default_value = spec.get("metal", 0)

    def node(kind, x, y):
        n = tree.nodes.new("ShaderNode" + kind)
        n.location = (x, y)
        return n

    def multiply(a, b, x, y, strength=1):
        n = node("MixRGB", x, y)
        n.blend_type = "MULTIPLY"
        n.inputs[0].default_value = strength
        for i, src in enumerate([a, b], 1):
            if isinstance(src, tuple):
                n.inputs[i].default_value = src
            else:
                link(src, n.inputs[i])
        return n.outputs[0]

    def noise(scale, amount):
        coord = node("TexCoord", -1050, -170)
        n = node("TexNoise", -800, -170)
        link(coord.outputs["Object"], n.inputs["Vector"])
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 4
        bump = node("Bump", -340, -260)
        bump.inputs["Distance"].default_value = amount
        link(n.outputs[0], bump.inputs["Height"])
        link(bump.outputs[0], inp["Normal"])
        return n.outputs[0]

    if kind in {"concrete", "oak", "linen", "stone", "plaster", "ground", "cloth"}:

        def image(suffix, y):
            n = node("TexImage", -1290, y)
            n.image = bpy.data.images.load(
                str(PUBLIC / (kind + suffix + ".jpg")), check_existing=True
            )
            if suffix != "Diffuse":
                n.image.colorspace_settings.name = "Non-Color"
            return n.outputs[0]

        diffuse = multiply(
            image("Diffuse", 490), color, -935, 490, 0.78 if kind != "oak" else 0.57
        )
        if spec.get("tints"):
            tint = node("VertexColor", -922, 700)
            diffuse = multiply(diffuse, tint.outputs[0], -658, 490)
        if spec["floor"]:
            # A second UV set follows the floor axes even on rotated hotel floors.
            uv = node("UVMap", -1270, 935)
            uv.uv_map = "Courses"
            grout = node("TexBrick", -963, 1070)
            link(uv.outputs[0], grout.inputs[0])
            grout.offset = 0.46 if kind == "oak" else 0
            grout.inputs["Color1"].default_value = (0.82, 0.77, 0.7, 1)
            grout.inputs["Color2"].default_value = (1, 1, 1, 1)
            grout.inputs["Mortar"].default_value = (0.14, 0.115, 0.09, 1)
            grout.inputs["Scale"].default_value = 1
            grout.inputs["Mortar Size"].default_value = 0.0025
            grout.inputs["Mortar Smooth"].default_value = 0.001
            grout.inputs["Brick Width"].default_value = 2.21 if kind == "oak" else 1.25
            grout.inputs["Row Height"].default_value = 0.173 if kind == "oak" else 1.25
            diffuse = multiply(diffuse, grout.outputs[0], -650, 670)
            inp["Coat Weight"].default_value = 0.26
            inp["Coat Roughness"].default_value = 0.17
        ao = node("AmbientOcclusion", -368, 475)
        ao.samples = 4
        ao.inputs["Distance"].default_value = 0.17 if interior else 0.62
        link(diffuse, ao.inputs["Color"])
        # Cycles already traces indirect light. Keep some bounce in deep seams.
        contact = node("MixRGB", -135, 500)
        contact.inputs[0].default_value = 0.48
        link(diffuse, contact.inputs[1])
        link(ao.outputs[0], contact.inputs[2])
        link(contact.outputs[0], inp["Base Color"])
        normal = node("NormalMap", -766, -406)
        normal.uv_map = "UVMap"
        normal.inputs["Strength"].default_value = {
            "stone": 0.25,
            "oak": 0.32,
            "linen": 0.52,
            "concrete": 0.55,
        }.get(kind, 0.39)
        link(image("nor_gl", -343), normal.inputs["Color"])
        link(normal.outputs[0], inp["Normal"])
        if spec["floor"]:
            seam = node("Bump", -318, -385)
            seam.invert = True
            seam.inputs["Distance"].default_value = 0.0012
            link(grout.outputs["Fac"], seam.inputs["Height"])
            link(normal.outputs[0], seam.inputs["Normal"])
            link(seam.outputs[0], inp["Normal"])
        rough = node("MapRange", -643, 32)
        rough.inputs["To Min"].default_value = max(0.085, spec["rough"] * 0.44)
        rough.inputs["To Max"].default_value = min(1, spec["rough"] * 1.3)
        link(image("Rough", 55), rough.inputs[0])
        # Metre-scale wear crosses tile boundaries independently of the scan.
        grain = node("TexNoise", -950, -835)
        link(node("TexCoord", -1220, -835).outputs["Object"], grain.inputs[0])
        grain.inputs["Scale"].default_value = 1.6 if spec["floor"] else 3.8
        grain.inputs["Detail"].default_value = 5
        wear = node("MapRange", -615, -830)
        wear.inputs["To Min"].default_value = -0.115
        wear.inputs["To Max"].default_value = 0.115
        link(grain.outputs["Fac"], wear.inputs[0])
        finish = node("Math", -355, 55)
        finish.operation = "ADD"
        finish.use_clamp = True
        link(rough.outputs[0], finish.inputs[0])
        link(wear.outputs[0], finish.inputs[1])
        link(finish.outputs[0], inp["Roughness"])
        if spec["floor"]:
            polish = node("Math", -150, -390)
            polish.operation = "MULTIPLY_ADD"
            polish.inputs[1].default_value = 0.32
            polish.inputs[2].default_value = 0.075
            link(finish.outputs[0], polish.inputs[0])
            link(polish.outputs[0], inp["Coat Roughness"])
        if kind in {"linen", "cloth"}:
            inp["Sheen Weight"].default_value = 0.28
            inp["Subsurface Weight"].default_value = 0.09
            inp["Subsurface Scale"].default_value = 0.002
    elif kind == "foliage":
        vc = node("VertexColor", -433, 73)
        link(vc.outputs[0], inp["Base Color"])
        inp["Subsurface Weight"].default_value = 0.19
        inp["Subsurface Scale"].default_value = 0.003
        inp["Subsurface Radius"].default_value = (0.53, 1, 0.32)
        # Open leaf meshes have no interior for random-walk scattering.
        leaf = node("BsdfTranslucent", 35, -620)
        link(vc.outputs[0], leaf.inputs["Color"])
        mix = node("MixShader", 335, 150)
        mix.inputs[0].default_value = 0.23
        link(bsdf.outputs[0], mix.inputs[1])
        link(leaf.outputs[0], mix.inputs[2])
        tree.nodes["Material Output"].location = (555, 150)
        link(mix.outputs[0], tree.nodes["Material Output"].inputs[0])
    elif kind == "glaze":
        # Thin translucent slip under a polished vitreous coat.
        inp["Subsurface Weight"].default_value = 0.12
        inp["Subsurface Scale"].default_value = 0.0016
        inp["Coat Weight"].default_value = 0.62
        inp["Coat Roughness"].default_value = 0.095
        speckle = noise(92, 0.00032)
        tint = node("MapRange", -510, 230)
        tint.inputs["To Min"].default_value = 0.47
        tint.inputs["To Max"].default_value = 1.35
        link(speckle, tint.inputs[0])
        link(multiply(color, tint.outputs[0], -240, 310), inp["Base Color"])
    elif kind == "glass":
        # Thin windows preserve the skyline through successive partitions.
        inp["Roughness"].default_value = 0.065
        inp["Metallic"].default_value = 0.88
        # Each pane has two faces. A symmetric facing term avoids total
        # internal reflection on the rear face of the thin-sheet approximation.
        f = node("LayerWeight", -840, 285)
        falloff = node("Math", -615, 285)
        falloff.operation = "POWER"
        falloff.inputs[1].default_value = 5
        link(f.outputs["Facing"], falloff.inputs[0])
        strength = node("Math", -388, 285)
        strength.operation = "MULTIPLY_ADD"
        strength.inputs[1].default_value = 0.52
        strength.inputs[2].default_value = 0.026
        link(falloff.outputs[0], strength.inputs[0])
        mix = node("MixShader", 275, 180)
        tree.nodes["Material Output"].location = (510, 175)
        link(strength.outputs[0], mix.inputs[0])
        link(node("BsdfTransparent", -83, 445).outputs[0], mix.inputs[1])
        link(bsdf.outputs[0], mix.inputs[2])
        link(mix.outputs[0], tree.nodes["Material Output"].inputs[0])
    elif kind == "lamp":
        inp["Emission Color"].default_value = (1, 0.51, 0.19, 1)
        inp["Emission Strength"].default_value = (
            5 if interior else (1.02 if spec["glow"] < 1 else 3.8)
        )
        if not interior and spec["glow"] < 1:
            coord = node("TexCoord", -975, 135)
            ripple = node("TexNoise", -735, 130)
            ripple.inputs["Scale"].default_value = 2.1
            link(coord.outputs["Object"], ripple.inputs[0])
            link(ripple.outputs[0], inp["Emission Strength"])
    elif kind == "water":
        noise(2.95, 0.097)
        inp["Emission Color"].default_value = (0.008, 0.29, 0.34, 1)
        inp["Emission Strength"].default_value = 0.28
        inp["Base Color"].default_value = (0.012, 0.24, 0.29, 1)
        inp["IOR"].default_value = 1.333
        inp["Roughness"].default_value = 0.077
        inp["Coat Weight"].default_value = 0.36
        inp["Coat Roughness"].default_value = 0.06
    elif kind == "mirror":
        inp["Metallic"].default_value = 1
        inp["Roughness"].default_value = 0.017
        inp["Base Color"].default_value = (0.91, 0.94, 0.99, 1)
    elif kind == "facade":
        inp["Metallic"].default_value = 0.76
        inp["Coat Weight"].default_value = 0.61
        inp["Coat Roughness"].default_value = 0.06
        noise(0.37, 0.011)
    elif kind == "brass":
        inp["Metallic"].default_value = 0.86
        inp["Anisotropic"].default_value = 0.36
        noise(135, 0.00042)
    return mat
