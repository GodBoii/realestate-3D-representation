"""Illustrative tree clusters in the gaps between mapped structures and roads."""

import json
import math
import random
from pathlib import Path

from shapely import LineString, Point, Polygon, STRtree, box, prepare, union_all

public = Path("public")
site = json.loads((public / "worli.json").read_text())
land = union_all([Polygon(r[0], r[1:]).buffer(0) for r in site["land"]]).buffer(-6)
prepare(land)
solids = [box(-31, -23, 38, 23)]
for b, h, r in site["buildings"]:
    if b < 8 and math.hypot(*r[0][0]) < 1200:
        solids.append(Polygon(r[0], r[1:]).buffer(2.1))
for w, layer, line in site["roads"]:
    if layer >= 0:
        solids.append(LineString(line).buffer(w * 0.5 + 1.7))
index = STRtree(solids)
rng = random.Random(83721)
plants = []
occupied = set()
for i in range(1850):
    cx, cz = rng.uniform(-900, 900), rng.uniform(-900, 900)
    if math.hypot(cx, cz) > 890:
        continue
    for j in range(rng.randrange(2, 10)):
        x, z = cx + rng.gauss(0, 9), cz + rng.gauss(0, 9)
        p = Point(x, z)
        cell = (round(x / 6), round(z / 6))
        if (
            cell in occupied
            or not land.contains(p)
            or len(index.query(p, predicate="intersects"))
        ):
            continue
        occupied.add(cell)
        plants.append(
            [
                round(v, 2)
                for v in (x, -7.1, z, rng.uniform(6, 15), rng.random() * math.pi)
            ]
        )
# Keep the entire avenue planting clear of parallel lanes, bends and slip roads.
for width, layer, path in site["roads"]:
    if layer or width < 4.8:
        continue
    line = LineString(path)
    station = rng.uniform(5, 12)
    while station < line.length:
        p = line.interpolate(station)
        q = line.interpolate(station - 0.5)
        sign = rng.choice((-1, 1))
        offset = sign * (width / 2 + rng.uniform(2, 4)) / max(p.distance(q), 0.001)
        x, z = p.x - (p.y - q.y) * offset, p.y + (p.x - q.x) * offset
        station += rng.uniform(8, 18)
        cell = round(x / 6), round(z / 6)
        tree = Point(x, z)
        if (
            cell in occupied
            or not land.contains(tree)
            or len(index.query(tree, predicate="intersects"))
        ):
            continue
        occupied.add(cell)
        plants.append(
            [
                round(v, 2)
                for v in (x, -7.1, z, rng.uniform(6.2, 12.8), rng.random() * math.pi)
            ]
        )

(public / "groves.json").write_text(json.dumps(plants, separators=(",", ":")))
print(len(plants))
