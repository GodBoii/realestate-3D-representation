"""Shared Cycles atmosphere for the Worli flyby and the property studies."""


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
    # The packed Worli scene already has this profile. Reuse it on each plot.
    if "Marine density" in tree.nodes:
        density = tree.nodes["Marine density"]
        density.inputs["To Min"].default_value = 0.00084 if daylight else 0.00112
        return
    position = tree.nodes.new("ShaderNodeNewGeometry")
    position.location = (-1020, 0)
    height = tree.nodes.new("ShaderNodeSeparateXYZ")
    height.location = (-790, 0)
    density = tree.nodes.new("ShaderNodeMapRange")
    density.name = "Marine density"
    density.location = (-560, 0)
    density.interpolation_type = "SMOOTHERSTEP"
    density.inputs["From Max"].default_value = 165
    density.inputs["To Min"].default_value = 0.00084 if daylight else 0.00112
    density.inputs["To Max"].default_value = 0.00019
    tree.links.new(position.outputs["Position"], height.inputs[0])
    tree.links.new(height.outputs["Z"], density.inputs[0])
    tree.links.new(density.outputs[0], scatter.inputs["Density"])
