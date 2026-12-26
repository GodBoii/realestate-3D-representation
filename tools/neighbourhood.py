"""Build tower geometry from the same zoom-14 tiles as the Location view."""

import json
import math
from pathlib import Path

import mapbox_vector_tile as mvt
import shapely as geo
from road_network import clear_carriageways, connect
from shapely.affinity import affine_transform
from shapely.geometry import shape

root = Path("public")
lon, lat = 72.8163, 19.01062
x0 = (lon + 180) / 360 * 16384
y0 = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) * 8192
scale = 40075016.686 * math.cos(math.radians(lat)) / 16384
origin = geo.Point(0, 0)
water, roads, buildings = [], [], []
footprint = geo.box(-23, -18, 23, 18)
widths = {
    "motorway": 10,
    "trunk": 10,
    "primary": 9,
    "secondary": 7,
    "tertiary": 6,
    "minor": 4.8,
    "service": 3.5,
    "path": 2,
}


def parts(doc, key):
    layer = doc.get(key, {})
    for feature in layer.get("features", []):
        step = scale / layer["extent"]
        g = affine_transform(
            shape(feature["geometry"]),
            [step, 0, 0, step, (x - x0) * scale, (y - y0) * scale],
        )
        if not g.is_valid:
            g = geo.make_valid(g)
        for part in geo.get_parts(g.intersection(bounds)):
            if not part.is_empty:
                yield feature["properties"], part


def coords(line):
    return [[round(a, 2), round(b, 2)] for a, b in line.coords]


def polygon(g):
    return [coords(g.exterior), *(coords(r) for r in g.interiors)]


for tile in sorted(root.glob("115*.pbf")):
    x, y = map(int, tile.stem.split("-"))
    bounds = geo.box(
        (x - x0) * scale, (y - y0) * scale, (x + 1 - x0) * scale, (y + 1 - y0) * scale
    )
    osm = mvt.decode(tile.read_bytes(), default_options={"y_coord_down": True})
    for _, g in parts(osm, "water"):
        if g.geom_type == "Polygon":
            water.append(g)
    for p, g in parts(osm, "transportation"):
        c = p.get("class")
        if (
            c not in widths
            or g.geom_type != "LineString"
            or (p.get("brunnel") == "tunnel" and c != "motorway")
        ):
            continue
        bridge = p.get("brunnel") == "bridge"
        if g.distance(origin) > (
            5500 if bridge or c == "motorway" else 2400 if widths[c] >= 7 else 1150
        ):
            continue
        roads.append(
            [
                widths[c],
                max(1, p.get("layer", 1))
                if bridge
                else -1
                if p.get("brunnel") == "tunnel"
                else 0,
                coords(g.simplify(0.15)),
            ]
        )
    doc = mvt.decode(
        (root / "city" / tile.name).read_bytes(), default_options={"y_coord_down": True}
    )
    for key in ("mass", "roof"):
        for p, g in parts(doc, key):
            if g.geom_type != "Polygon" or g.area < 2 or g.intersects(footprint):
                continue
            d = g.distance(origin)
            # Reject extreme render-height outliers in this Mumbai extract.
            if p["h"] > 400:
                continue
            if d > 1150 and (key == "roof" or p["h"] < d / 125):
                continue
            buildings.append([p.get("b", 0), p["h"], polygon(g.simplify(0.25))])
area = geo.box(
    (11504 - x0) * scale, (7308 - y0) * scale, (11507 - x0) * scale, (7312 - y0) * scale
)
land = [
    polygon(g)
    for g in geo.get_parts(area.difference(geo.union_all(water)).simplify(0.25))
    if g.area > 10
]
curbs = connect(roads)
buildings = list(clear_carriageways(buildings, roads))
print(x0, y0, scale, area.bounds, len(land), len(buildings), len(roads))

(root / "worli.json").write_text(
    json.dumps(
        {"land": land, "buildings": buildings, "roads": roads, "curbs": curbs},
        separators=(",", ":"),
    )
)
