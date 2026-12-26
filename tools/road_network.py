"""Connect clipped vector-tile paths and grade bridge approaches in local metres."""

import heapq
import itertools
import json
import math
from collections import defaultdict
from pathlib import Path

import shapely as geo

STREET = -6.79


def connect(roads):
    # The illustrative drop-off lane links both local streets, clear of the columns.
    roads.extend(
        [
            json.loads(
                (Path(__file__).resolve().parents[1] / "driveway.json").read_text()
            ),
            [4.8, 0, [[79.52, -4.11], [85, -12], [90.25, -13.71]]],
            [4.8, 0, [[72.18, -21.05], [85, -12]]],
            [10, 0, [[33.79, -223.17], [36.05, -230.51]]],
        ]
    )
    # Quantization at adjacent tile boundaries can put the same node on either side.
    nodes = {}
    for _, _, path in roads:
        for k in (0, -1):
            x, z = path[k]
            a, b = round(x), round(z)
            candidates = (
                p
                for i in range(a - 1, a + 2)
                for j in range(b - 1, b + 2)
                for p in nodes.get((i, j), [])
            )
            p = min(candidates, key=lambda pt: math.dist(pt, (x, z)), default=None)
            if p and math.dist(p, (x, z)) < 0.83 and math.dist(p, path[-1 - k]) > 1:
                path[k] = p
            else:
                nodes.setdefault((a, b), []).append(path[k])
    for _, _, path in roads:
        path[:] = [path[0]] + [
            b for a, b in itertools.pairwise(path) if math.dist(a, b) > 0.05
        ]
    roads[:] = [r for r in roads if len(r[2]) > 1]
    # Split a through-road at a branch endpoint, including junctions lost in simplification.
    lines = [geo.LineString(p) for _, _, p in roads]
    index = geo.STRtree(lines)
    splits = defaultdict(list)
    for i, (w, layer, path) in enumerate(roads):
        for k in (0, -1):
            end = geo.Point(path[k])
            for j in index.query(end, predicate="dwithin", distance=0.82):
                if i == j or layer != roads[j][1] or lines[j].length < 2:
                    continue
                s = lines[j].project(end)
                if 0.9 < s < lines[j].length - 0.9:
                    splits[j].append((s, path[k]))
    for j, extra in splits.items():
        path = roads[j][2]
        chain = 0.0
        pts = [(chain, path[0])]
        for a, b in itertools.pairwise(path):
            chain += math.dist(a, b)
            pts.append((chain, b))
        for distance, point in extra:
            if all(abs(distance - s) > 0.15 for s, _ in pts):
                pts.append((distance, point))
        path[:] = [p for _, p in sorted(pts)]
    levels = defaultdict(set)
    for _, layer, path in roads:
        for p in path:
            levels[tuple(p)].add(layer)

    def elevation(layer):
        return STREET if layer <= 0 else -1 + 5 * (layer - 1)

    # Propagate the maximum allowable climb through short links and tile seams.
    graph = defaultdict(list)
    for _, layer, path in roads:
        if layer <= 0:
            continue
        for a, b in itertools.pairwise(path):
            rise = 0.075 * math.dist(a, b)
            graph[tuple(a)].append((tuple(b), rise))
            graph[tuple(b)].append((tuple(a), rise))
    heights = {p: elevation(min(levels[p])) for p in graph}
    queue = [(v, p) for p, v in heights.items()]
    heapq.heapify(queue)
    while queue:
        y, p = heapq.heappop(queue)
        if y > heights[p]:
            continue
        for q, rise in graph[p]:
            if y + rise < heights[q]:
                heights[q] = y + rise
                heapq.heappush(queue, (y + rise, q))
    for width, layer, path in roads:
        if not layer:
            continue
        chain = [0.0]
        for a, b in itertools.pairwise(path):
            chain.append(chain[-1] + math.dist(a, b))
        top = elevation(layer)
        points = []
        for a, b, s, t in zip(path, path[1:], chain, chain[1:]):
            if t - s < 0.05:
                continue
            start = heights.get(tuple(a), STREET)
            end = heights.get(tuple(b), STREET)
            count = math.ceil((t - s) / 9) if layer < 0 or min(start, end) < top else 1
            for k in range(count):
                f = k / count
                height = min(
                    top, start + 0.075 * (t - s) * f, end + 0.075 * (t - s) * (1 - f)
                )
                if layer < 0:
                    station = s + (t - s) * f
                    height = STREET - min(
                        6.2, station * 0.089, (chain[-1] - station) * 0.089
                    )
                points.append(
                    [
                        round(a[0] + (b[0] - a[0]) * f, 3),
                        round(a[1] + (b[1] - a[1]) * f, 3),
                        round(height, 4),
                    ]
                )
        points.append([*path[-1], round(heights.get(tuple(path[-1]), STREET), 4)])
        path[:] = points

    # Construct sidewalks around the road union, leaving every junction open.
    surfaces = []
    for width, layer, path in roads:
        if layer or width < 3:
            continue
        g = geo.LineString(path)
        if g.distance(geo.Point(0, 0)) < 850:
            surfaces.append(g.buffer(width / 2, quad_segs=4))
    pavement = geo.union_all(surfaces)
    openings = []
    for width, layer, path in roads:
        if not layer:
            continue
        for x, z, y in (path[0], path[-1]):
            if y == STREET:
                openings.append(geo.Point(x, z).buffer(width * 0.86))
    edges = pavement.boundary.difference(geo.union_all(openings)).simplify(0.12)
    return [
        [[round(x, 2), round(z, 2)] for x, z in line.coords]
        for line in geo.get_parts(edges)
        if line.length > 0.3
    ]


def clear_carriageways(buildings, roads):
    """Trim approximate massing at the edge of mapped surface streets."""
    lanes = [
        geo.LineString(path).buffer(width / 2 + 0.23, quad_segs=3)
        for width, layer, path in roads
        if not layer and width >= 3.5
    ]
    index = geo.STRtree(lanes)
    for bottom, height, rings in buildings:
        footprint = geo.Polygon(rings[0], rings[1:])
        nearby = index.query(footprint, predicate="intersects")
        if not len(nearby):
            yield [bottom, height, rings]
            continue
        trimmed = footprint.buffer(0).difference(
            geo.union_all([lanes[j] for j in nearby])
        )
        for g in geo.get_parts(trimmed):
            if g.area < max(3, 0.1 * footprint.area):
                continue
            g = geo.set_precision(g, 0.01)
            for part in geo.get_parts(g):
                if part.area > 3:
                    yield [
                        bottom,
                        height,
                        [list(r.coords) for r in [part.exterior, *part.interiors]],
                    ]
