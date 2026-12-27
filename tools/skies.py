"""Filter Poly Haven radiance in linear space and align north for Three.js."""

from pathlib import Path

import bpy
import numpy as np

root = Path.cwd()
for name, offset, exposure in [("sunset", 0.116, 0.48), ("day", 0.448, 0.88)]:
    source = bpy.data.images.load(str(root / f"tools/exterior-cache/{name}.hdr"))
    w, h = source.size
    data = np.empty(w * h * 4, np.float32)
    source.pixels.foreach_get(data)
    rgba = data.reshape(512, h // 512, 1024, w // 1024, 4).mean((1, 3))
    # The directional light provides the hard solar component. Keep the
    # circumsolar glow and reflection highlights without counting the sun twice.
    rgb = rgba[:, :, :3]
    rgb *= exposure
    rgb /= 1 + rgb.max(axis=2, keepdims=True) / 24
    image = bpy.data.images.new(name, 1024, 512, float_buffer=True)
    image.pixels.foreach_set(np.roll(rgba, round((0.5 - offset) * 1024), 1).ravel())
    image.file_format = "HDR"
    image.filepath_raw = str(root / f"public/{name}.hdr")
    image.save()
