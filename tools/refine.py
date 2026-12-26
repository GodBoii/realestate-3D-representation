"""Run after node tools/city.mjs. Derived OpenFreeMap geometry under ODbL."""

import math
from pathlib import Path

import mapbox_vector_tile as mvt
import requests
import shapely as geo
from shapely.affinity import scale, translate
from shapely.geometry import shape

root = Path("public")
destinations = [
    (72.8163, 19.01062),
    (72.816, 19.035),
    (72.829, 18.998),
    (72.8238, 18.943),
    (72.866, 19.066),
    (72.8347, 18.922),
]


def tile(lon, lat):
    return (lon + 180) / 360 * 16384, (
        1 - math.asinh(math.tan(math.radians(lat))) / math.pi
    ) * 8192


sx, sy = tile(*destinations[0])
extent = 8192
unit = extent / 2313
session = requests.Session()
url = session.get("https://tiles.openfreemap.org/planet", timeout=30).json()["tiles"][0]


def refine(x, y, directory=root / "city"):
    path = directory / f"{x}-{y}.pbf"
    if not path.exists():
        return
    doc = mvt.decode(path.read_bytes())
    if "shadow" in doc:
        return
    local = root / path.name
    if local.exists():
        raw = local.read_bytes()
    else:
        response = session.get(url.format(z=14, x=x, y=y), timeout=30)
        response.raise_for_status()
        raw = response.content
    osm = mvt.decode(raw)
    site = geo.Point((sx - x) * extent, (y + 1 - sy) * extent).buffer(26 * unit)
    layers = {
        "mass": [],
        "shadow": [],
        "deck": [],
        "roof": [],
        "stripe": [],
        "pier": [],
    }

    def emit(layer, g, **props):
        layers[layer].append({"geometry": g, "properties": props})

    exclusion = []
    for key in ["water", "transportation"]:
        layer = osm.get(key, {})
        for f in layer.get("features", []):
            props = f["properties"]
            width = {
                "motorway": 6,
                "primary": 5,
                "trunk": 5,
                "secondary": 4,
                "tertiary": 3,
                "minor": 2,
            }.get(props.get("class"))
            if key == "transportation" and (
                not width or props.get("brunnel") == "tunnel"
            ):
                continue
            ratio = extent / layer["extent"]
            g = scale(shape(f["geometry"]), ratio, ratio, origin=(0, 0))
            for part in geo.get_parts(g):
                exclusion.append(
                    part.buffer(width * unit if key == "transportation" else 0)
                )
    blocked = geo.STRtree(exclusion)
    mapped = []

    def add(g, h, base=0, source=False):
        if g.area < 15 * unit**2 or g.intersects(site):
            return
        if len(blocked.query(g.centroid, predicate="intersects")):
            return
        if (
            len(blocked.query(g, predicate="intersects"))
            and not source
            and any(
                g.intersection(exclusion[i]).area > g.area * 0.12
                for i in blocked.query(g)
            )
        ):
            return
        h = max(base + 1, h)
        emit("mass", g, h=h, b=base, mapped=source)
        if h >= 9:
            emit("shadow", translate(g, -h * 0.35 * unit, h * 0.21 * unit), h=h)
        if h >= 18 and g.area > 200 * unit**2:
            core = scale(g, 0.36, 0.36, origin="centroid")
            if g.contains(core):
                emit("roof", core, b=h, h=h + 3)

    def polygons(g):
        for part in geo.get_parts(geo.make_valid(g)):
            if part.geom_type == "Polygon":
                yield part

    buildings = osm.get("building", {})
    for f in buildings.get("features", []):
        p = f["properties"]
        h = p.get("render_height", 5)
        if p.get("hide_3d") or h <= 5:
            continue
        ratio = extent / buildings["extent"]
        for g in polygons(scale(shape(f["geometry"]), ratio, ratio, origin=(0, 0))):
            mapped.append(g)
            add(g, h, p.get("render_min_height", 0), True)
    tree = geo.STRtree(mapped)
    for f in doc.get("mass", {}).get("features", []):
        for g in polygons(shape(f["geometry"])):
            if any(
                g.intersection(mapped[i]).area > 0.15 * g.area for i in tree.query(g)
            ):
                continue
            add(g, f["properties"]["h"])
    roads = osm.get("transportation", {})
    for f in roads.get("features", []):
        p = f["properties"]
        if p.get("brunnel") != "bridge" or p.get("class") not in (
            "motorway",
            "trunk",
            "primary",
            "secondary",
        ):
            continue
        ratio = extent / roads["extent"]
        line = scale(shape(f["geometry"]), ratio, ratio, origin=(0, 0))
        deck = line.buffer(
            (5 if p["class"] == "motorway" else 3.6) * unit, cap_style="flat"
        )
        emit("deck", deck, b=5, h=6)
        emit("stripe", deck.boundary.buffer(0.22 * unit), b=6, h=6.65)
        for edge in geo.get_parts(line):
            if edge.geom_type != "LineString":
                continue
            for j in range(16, int(edge.length / unit), 38):
                emit(
                    "pier",
                    edge.interpolate(j * unit).buffer(1.6 * unit, quad_segs=2),
                    b=0,
                    h=5,
                )
            for j in range(0, int(edge.length / unit) - 3, 9):
                segment = geo.LineString(
                    [edge.interpolate(j * unit), edge.interpolate((j + 3) * unit)]
                )
                emit(
                    "stripe", segment.buffer(0.13 * unit, cap_style="flat"), b=6, h=6.08
                )
        emit("shadow", translate(deck, -3 * unit, 2 * unit), h=9)
    if not any(layers.values()):
        return
    data = mvt.encode(
        [{"name": k, "features": v} for k, v in layers.items() if v],
        default_options={"extents": extent},
    )
    path.write_bytes(data)
    print(path.name, len(mapped), len(layers["mass"]), len(layers["deck"]), flush=True)


if __name__ == "__main__":
    for x, y in sorted(
        {
            (int(a) + i, int(b) + j)
            for a, b in (tile(*pt) for pt in destinations)
            for i in range(-1, 2)
            for j in range(-1, 2)
        }
    ):
        refine(x, y)
