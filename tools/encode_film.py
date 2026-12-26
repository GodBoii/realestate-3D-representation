"""Encode a silent 24 fps architectural camera sequence from tools/film.mjs."""

import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg

master = "--master" in sys.argv
frames = Path("tools/exterior-cache/frames")
if any(not (frames / f"{i:04d}.jpg").is_file() for i in range(360)):
    raise FileNotFoundError("Run node tools/film.mjs to render the 360 frames first.")
subprocess.run(
    [
        imageio_ffmpeg.get_ffmpeg_exe(),
        "-v",
        "error",
        "-y",
        "-framerate",
        "24",
        "-i",
        str(frames / "%04d.jpg"),
        "-frames:v",
        "360",
        "-vf",
        "scale=1920:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p,eq=contrast=1.055:saturation=1.08",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-c:v",
        "libx264",
        "-crf",
        "16" if master else "21",
        "-preset",
        "fast",
        "-threads",
        "4",
        "-movflags",
        "+faststart",
        "Aurelia-Exterior-1080p.mp4" if master else "public/aurelia-exterior.mp4",
    ],
    check=True,
)
