// Transfer the same indexed geometry, UVs and instance transforms that the
// walkthrough uses. Screen effects have no geometry in a path-traced scene.
import * as T from "three";
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { buildings } from "../buildings.js";
import { landmarks, contextBuildings } from "../landmarks.js";
import { forecourts } from "../forecourts.js";
import { fitOut, specials } from "../suites.js";

const dir = "tools/exterior-cache/properties";
mkdirSync(dir, { recursive: true });
const textures = {};
for (const name of [
  "oak",
  "linen",
  "stone",
  "plaster",
  "concrete",
  "ground",
  "cloth",
]) {
  const map = new T.Texture();
  map.name = name;
  textures[name] = { map };
}
const base = new T.Group(),
  glow = new Set();
landmarks(base, glow, textures);
const site = JSON.parse(readFileSync("public/worli.json", "utf8"));
site.buildings = contextBuildings(site.buildings);
const garden = new T.Group();
forecourts(garden, site, textures, glow);

function saveMesh(name, group, fit) {
  const fd = openSync(dir + "/" + name + ".bin", "w");
  let offset = 0;
  function store(values) {
    if (!values) return;
    const data = Float32Array.from(values);
    if (!data.every(Number.isFinite))
      throw Error(name + " has invalid geometry");
    const start = offset;
    offset += data.byteLength;
    const bytes = Buffer.from(data.buffer);
    for (let n = 0; n < bytes.length;)
      n += writeSync(fd, bytes, n, bytes.length - n);
    return [start, data.length];
  }
  const meshes = [];
  group.updateMatrixWorld(true);
  try {
    group.traverseVisible((o) => {
      if (!o.isMesh) return;
      const m = o.material,
        g = o.geometry;
      // Floor/water reflectors and synthetic WebGL contact shadow layers are
      // replaced by Cycles reflections and actual area-light visibility.
      const vertical = o.isReflector && Math.abs(o.rotation.x) < 0.01;
      if (m.isShaderMaterial && m !== fit?.water && !vertical) return;
      const kind =
        m.name === "Glaze"
          ? "glaze"
          : vertical
            ? "mirror"
            : m === fit?.water || m.color?.getHex() === 0x23bfc9
              ? "water"
              : m.transparent
                ? "glass"
                : glow.has(m) || m === fit?.glow
                  ? "lamp"
                  : m.vertexColors
                    ? "foliage"
                    : m.map?.name ||
                      (m.metalness > 0.6
                        ? "brass"
                        : m.metalness > 0.4
                          ? "facade"
                          : "ceramic");
      const attrs = g.attributes;
      if (!attrs.position.count) return;
      const transforms = [];
      const mat = new T.Matrix4();
      for (let j = 0; j < (o.isInstancedMesh ? o.count : 1); j++) {
        if (o.isInstancedMesh) {
          o.getMatrixAt(j, mat);
          mat.premultiply(o.matrixWorld);
        } else mat.copy(o.matrixWorld);
        transforms.push(...mat.elements);
      }
      meshes.push({
        kind,
        color: m.color?.toArray() ?? [0.05, 0.42, 0.48],
        rough: m.roughness,
        metal: m.metalness,
        glow: glow.has(m) && m.color.r < 0.7 ? 0.55 : 1,
        floor: ["oak-board", "stone-slab"].includes(m.customProgramCacheKey()),
        transforms: store(transforms),
        tints: store(o.instanceColor?.array),
        xyz: store(attrs.position.array),
        normal: store(attrs.normal.array),
        uv: store(attrs.uv?.array),
        rgb: store(attrs.color?.array),
        index: store(g.index?.array),
      });
    });
  } finally {
    closeSync(fd);
  }
  const lamps = fit?.lamps.map((o) => ({
    xyz: o.position.toArray(),
    color: o.color.toArray(),
    power: o.userData.power ?? 1,
  }));
  writeFileSync(
    dir + "/" + name + ".json",
    JSON.stringify({ meshes, lamps, rooms: fit?.rooms, outdoor: fit?.outdoor }),
  );
  console.log(
    name,
    meshes.length,
    "batches",
    Math.round(offset / 1048576),
    "MiB",
  );
}
saveMesh("forecourts", garden);
const plots = [];
for (const b of buildings.slice(1)) {
  const levels = [
    1,
    {
      indigo: 10,
      lotus: 3,
      sol: 8,
      folio: 2,
      pearl: 14,
      saffron: 4,
      canopy: 12,
      meridian: 34,
      haven: 12,
    }[b.id],
    ...Object.keys(specials[b.id])
      .map(Number)
      .filter((n) => n !== 1),
  ];
  const floors = [];
  saveMesh(b.id, base.getObjectByName(b.id));
  for (const level of levels) {
    const fit = fitOut(b, level, textures);
    floors.push({
      level,
      turn: fit.turn,
      origin: fit.origin.toArray(),
      label: specials[b.id][level] ?? fit.rooms[0].name,
    });
    saveMesh(b.id + level, fit.scene, fit);
  }
  plots.push({ ...b, floors });
}
writeFileSync(dir + "/plots.json", JSON.stringify(plots));
