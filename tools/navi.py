"""Build the eastern zoom-14 archive from Google Open Buildings tile 3be7."""

import csv
import gzip
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import shapely
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from refine import refine

directory = Path("tools/exterior-cache/east")


def extract():
    with (
        gzip.open("tools/east.gz") as source,
        gzip.open("tools/navi.gz", "wt", compresslevel=2) as out,
    ):
        for line in source:
            lat, lon, _area, score, rest = line.split(b",", 4)
            if not (
                18.88 < float(lat) < 19.28
                and 72.97 < float(lon) < 73.17
                and float(score) > 0.65
            ):
                continue
            wkt = next(csv.reader([rest.decode()]))[0]
            print(
                '{"type":"Feature","geometry":'
                + shapely.to_geojson(shapely.from_wkt(wkt))
                + "}",
                file=out,
            )


def process(path):
    x, y = map(int, path.stem.split("-"))
    refine(x, y, directory)
    return zxy_to_tileid(14, x, y), path


def pack():
    with ProcessPoolExecutor(max_workers=5) as pool:
        tiles = sorted(pool.map(process, directory.glob("*.pbf")))
    with open("public/navi.pmtiles", "wb") as out:
        writer = Writer(out)
        for key, path in tiles:
            if data := path.read_bytes():
                writer.write_tile(key, gzip.compress(data, mtime=0))
        writer.finalize(
            {
                "tile_type": TileType.MVT,
                "tile_compression": Compression.GZIP,
                "min_lon_e7": 729711914,
                "max_lon_e7": 731645507,
                "min_lat_e7": 188800000,
                "max_lat_e7": 192800000,
                "center_lon_e7": 730010000,
                "center_lat_e7": 190750000,
                "center_zoom": 14,
            },
            {
                "name": "Navi Mumbai",
                "attribution": "Google Open Buildings v3 (CC BY 4.0), OpenStreetMap contributors (ODbL) via OpenFreeMap",
            },
        )


if __name__ == "__main__":
    extract()
    subprocess.run(["node", "tools/city.mjs", "--east"], check=True)
    pack()
