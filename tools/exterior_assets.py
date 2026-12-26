"""Retrieve the CC0 source assets used for the exterior renders."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

root = Path("tools/exterior-cache")
root.mkdir(exist_ok=True)


def fetch(job):
    name, record = job
    path = root / name
    path.parent.mkdir(exist_ok=True, parents=True)
    if path.exists() and path.stat().st_size == record["size"]:
        return
    res = requests.get(record["url"], timeout=100)
    res.raise_for_status()
    if len(res.content) != record["size"]:
        raise ValueError(name)
    path.write_bytes(res.content)
    print(name, flush=True)


jobs = []
for asset, alias in [
    ("island_tree_02", "tree"),
    ("shrub_02", "shrub"),
    ("qwantani_sunset_puresky", "sunset"),
    ("kloofendal_48d_partly_cloudy_puresky", "day"),
]:
    d = requests.get(
        "https://api.polyhaven.com/files/" + asset,
        headers={"User-Agent": "AureliaArchitecturalStudy/1.0"},
        timeout=15,
    ).json()
    if "blend" in d:
        model = d["blend"]["1k"]["blend"]
        jobs.append((alias + ".blend", model))
        jobs.extend(model["include"].items())
    else:
        jobs.append((alias + ".hdr", d["hdri"]["2k"]["hdr"]))
with ThreadPoolExecutor(5) as pool:
    list(pool.map(fetch, jobs))
