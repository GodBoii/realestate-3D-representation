import { createReadStream, mkdirSync, writeFileSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
import geojsonvt from "geojson-vt";
import pbf from "vt-pbf";
const east = process.argv.includes("--east");
const directory = east ? "tools/exterior-cache/east" : "public/city";
const features = [],
  nearby = [];
for (const file of east ? ["navi"] : ["city", "south"])
  for await (const line of createInterface({
    input: createReadStream("tools/" + file + ".gz").pipe(createGunzip()),
  })) {
    const f = JSON.parse(line),
      ring = f.geometry.coordinates[0],
      [x, y] = ring[0];
    if (!east && (x < 72.76 || x > 72.99 || y < 18.88 || y > 19.28)) continue;
    const points = ring.map(([lon, lat]) => [
      Math.round((lon - 72.8163) * 105260),
      Math.round((19.01062 - lat) * 111320),
    ]);
    let a = 0;
    for (let i = 1; i < points.length; i++)
      a += points[i][0] * points[i - 1][1] - points[i][1] * points[i - 1][0];
    const size = Math.abs(a) / 2;
    const h =
      3 *
      Math.round(
        Math.min(
          // Broad roofs often cover stations, malls or warehouses.
          east && size > 3500 ? 8 : 39,
          1 +
            Math.sqrt(size) *
              (0.08 + 0.38 * Math.abs(Math.sin(x * 104753 + y * 94713))),
        ),
      );
    f.properties = { h };
    features.push(f);
    const dist = Math.hypot(...points[0]);
    if (dist < 1600 && dist > 38 && size > 40) nearby.push([h, points]);
  }
if (!east) writeFileSync("public/context.json", JSON.stringify(nearby));
const index = new geojsonvt(
  { type: "FeatureCollection", features },
  { maxZoom: 14, tolerance: 0.5, extent: 8192 },
);
mkdirSync(directory, { recursive: true });
for (let x = east ? 11513 : 11502; x <= (east ? 11521 : 11514); x++)
  for (let y = 7296; y <= 7317; y++) {
    const tile = index.getTile(14, x, y);
    writeFileSync(
      directory + "/" + x + "-" + y + ".pbf",
      tile
        ? pbf.fromGeojsonVt({ mass: tile }, { version: 2, extent: 8192 })
        : new Uint8Array(),
    );
  }
console.log(features.length, nearby.length);
