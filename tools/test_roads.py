"""Check shared grades and access to the local motor road network."""

import json
import math
import subprocess
from collections import defaultdict
from itertools import pairwise
from pathlib import Path

import shapely as geo
from road_network import STREET

site = json.loads(Path("public/worli.json").read_text())
neighbors = defaultdict(set)
heights = {}
local = set()
roads = []
for width, layer, path in site["roads"]:
    assert len(path) >= 2
    for a, b in pairwise(path):
        x, z = tuple(a[:2]), tuple(b[:2])
        length = math.dist(x, z)
        assert length > 0
        for p in (a, b):
            coord = tuple(p[:2])
            y = p[2] if layer else STREET
            assert heights.setdefault(coord, y) == y, ("step", coord, y, heights[coord])
        assert abs(heights[x] - heights[z]) <= length * (
            0.09 if layer < 0 else 0.076
        ), ("steep grade", a, b)
        if width >= 3.5:
            neighbors[x].add(z)
            neighbors[z].add(x)
    if width >= 4.8 and geo.LineString(path).distance(geo.Point(0, 0)) < 420:
        local.add(tuple(path[0][:2]))
    if layer == 0 and width >= 3.5:
        roads.append(geo.LineString(path).buffer(width / 2 - 0.1, quad_segs=3))

queue = [(28.1, 9)]
connected = set(queue)
while queue:
    p = queue.pop()
    for q in neighbors[p] - connected:
        connected.add(q)
        queue.append(q)
assert not local - connected, ("Disconnected streets", local - connected)
for p in [
    (37.18, 21.3),
    (50.73, 2.1),
    (-134.46, 115.02),
    (-126.55, 48.96),
    (-31.7, -73.55),
    (60.33, -254.79),
]:
    assert p in connected and len(neighbors[p]) >= 2, ("Broken approach", p)

# Check the same property coordinates used by the map, overview and room views.
properties = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {buildings} from './buildings.js'; console.log(JSON.stringify(buildings))",
        ]
    )
)
land = geo.union_all([geo.Polygon(p[0], p[1:]).buffer(0) for p in site["land"]])
streets = geo.STRtree(
    [
        geo.LineString(path).buffer(width / 2 + 1.6)
        for width, layer, path in site["roads"]
        if layer >= 0
    ]
)
plots = []
for building in properties:
    x, z = building["x"], building["z"]
    # Include the stoop and a margin around each podium.
    plot = geo.box(x - 20, z - 17, x + 20, z + 18)
    assert land.contains(plot), ("Off land", building["name"])
    assert not len(streets.query(plot, predicate="intersects")), (
        "Property over street or curb",
        building["name"],
    )
    assert all(plot.disjoint(other) for other in plots), ("Overlapping plot", building["name"])
    plots.append(plot)

index = geo.STRtree(roads)
for x, _, z, *_other in json.loads(Path("public/groves.json").read_text()):
    assert not len(index.query(geo.Point(x, z), predicate="intersects")), (
        "Tree in road",
        x,
        z,
    )
for base, _, rings in site["buildings"]:
    if base > 0:
        continue
    g = geo.Polygon(rings[0], rings[1:])
    assert not len(index.query(g, predicate="intersects")), (
        "Building over road",
        g.bounds,
    )
print(
    f"Verified {len(heights)} road elevations, {len(connected)} reachable nodes and clear surface lanes."
)
