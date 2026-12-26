import { writeFileSync } from "node:fs";
const center = [72.8163, 19.01062],
  scale = 2 ** 14;
const X = ((center[0] + 180) / 360) * scale,
  Y =
    ((1 - Math.asinh(Math.tan((center[1] * Math.PI) / 180)) / Math.PI) / 2) *
    scale;
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json())
  .tiles[0];

for (let x = Math.floor(X) - 1; x <= X + 1; x++)
  for (let y = Math.floor(Y) - 2; y <= Y + 1; y++) {
    const response = await fetch(
      url.replace("{z}", 14).replace("{x}", x).replace("{y}", y),
    );
    if (!response.ok) throw Error(response.status);
    const data = new Uint8Array(await response.arrayBuffer());
    writeFileSync("public/" + x + "-" + y + ".pbf", data);
  }
