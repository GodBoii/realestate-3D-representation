import { crown, leafMaterial } from "./street-planting.js";
import * as T from "three";
import { buildings } from "./buildings.js";
import { foliage } from "./landscape.js";
import { podium } from "./location.js";

// Remove old tree cards from the new plots and the approach to each door.
export function outsideForecourt([x, , z]) {
  return buildings.every((b, i) =>
    i === 0
      ? Math.abs(x + 37) > 13 || Math.abs(z - 15) > 22
      : Math.abs(x - b.x) > 22 ||
        (Math.abs(z - b.z) > 21 &&
          (Math.abs(x - b.x) > 9 || z > b.z + 31 || z < b.z)),
  );
}
// Build in street coordinates so the plots stay visible from the interior cameras.
export function forecourts(base, site, textures, glow) {
  const batches = new Map(),
    unit = new T.BoxGeometry(),
    trunk = new T.CylinderGeometry(0.32, 0.5, 1, 10),
    trees = [crown(702), crown(930), crown(454)];
  const stone = new T.MeshStandardMaterial({
      ...textures.concrete,
      color: 0xe5d8c4,
    }),
    coal = new T.MeshStandardMaterial({ color: 0x423c35 }),
    lawn = new T.MeshStandardMaterial({ ...textures.ground, color: 0x688443 }),
    timber = new T.MeshStandardMaterial({ ...textures.oak, color: 0xad774b }),
    leaves = leafMaterial(),
    lamp = new T.MeshStandardMaterial({ color: 0xffce87 });
  glow.add(lamp);
  const transform = new T.Object3D(),
    plants = foliage(147);
  const paint = new T.Color();
  function piece(material, x, y, z, w, h, d, geo = unit, value = 1) {
    if (!batches.has(material)) batches.set(material, new Map());
    const byGeometry = batches.get(material);
    if (!byGeometry.has(geo)) byGeometry.set(geo, []);
    transform.position.set(x, y - podium, z);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    byGeometry.get(geo).push([transform.matrix.clone(), value]);
  }
  for (const [index, b] of buildings.entries()) {
    const original = index === 0;
    const cx = original ? -37 : b.x,
      cz = original ? 15 : b.z;
    const streets = [];
    for (const [width, , points] of site.roads)
      for (let i = 1; i < points.length; i++) {
        const [a, c] = points[i - 1],
          [u, v] = points[i],
          dx = u - a,
          dz = v - c;
        if (
          Math.abs(cx - a) > 65 + Math.abs(dx) ||
          Math.abs(cz - c) > 65 + Math.abs(dz)
        )
          continue;
        streets.push([a, c, dx, dz, width / 2 + 1.25]);
      }
    function free(x, z, margin = 0) {
      return streets.every(([a, c, dx, dz, r]) => {
        const t = T.MathUtils.clamp(
          ((x - a) * dx + (z - c) * dz) / (dx * dx + dz * dz || 1),
          0,
          1,
        );
        return (
          (x - a - dx * t) ** 2 + (z - c - dz * t) ** 2 > (r + margin) ** 2
        );
      });
    }
    const occupied = site.buildings
      .map(([, , [ring]]) => {
        const xs = ring.map((p) => p[0]),
          zs = ring.map((p) => p[1]);
        return [
          Math.min(...xs),
          Math.max(...xs),
          Math.min(...zs),
          Math.max(...zs),
        ];
      })
      .filter(
        ([a, b, c, d]) =>
          a < cx + 36 && b > cx - 36 && c < cz + 36 && d > cz - 36,
      );
    const style = [0.91, 1, 0.78, 0.89, 0.68, 0.95, 0.82, 0.93, 1, 0.75][index];
    const xRange = original ? 6 : 15;
    for (let i = -xRange; i <= xRange; i++)
      for (let j = -14; j <= 14; j++) {
        const x = cx + 2 * i,
          z = cz + 2 * j;
        if (
          !free(x, z) ||
          occupied.some(
            ([a, b, c, d]) => x > a - 1 && x < b + 1 && z > c - 1 && z < d + 1,
          )
        )
          continue;
        const paved = original
          ? Math.abs(j) < 5 || Math.abs(i) < 3
          : (Math.abs(i) <= 10 && Math.abs(j) <= 9) ||
            Math.abs(i) < 3 ||
            Math.abs(j) < 2;
        const top = paved ? 0.132 : 0.16;
        piece(
          paved ? stone : lawn,
          x,
          top / 2,
          z,
          1.984,
          top,
          1.984,
          unit,
          (paved ? style : 0.87) + Math.sin(i * 19 + j * 17) * 0.072,
        );
        if (
          !paved &&
          !original &&
          i % 3 === 0 &&
          j % 3 === 0 &&
          free(x, z, 2)
        ) {
          const h = 3.6 + Math.sin(x + z) * 0.83;
          piece(timber, x, h / 2, z, 0.4, h, 0.4, trunk);
          piece(
            leaves,
            x,
            h * 0.94,
            z,
            5.35 + 0.86 * Math.cos(z),
            h * 1.46,
            5.65 + 0.7 * Math.sin(x),
            trees[Math.abs(i / 3 + j / 3) % 3],
            0.91 + 0.21 * Math.sin(z),
          );
          plants.shrub(x, 0.14, z, 1.03, 1.5, 65);
        }
      }
    if (!original) {
      for (let i = -12; i <= 12; i++)
        for (let j = -10; j <= 10; j++) {
          if (Math.abs(i) < 9 && Math.abs(j) < 6 && b.id !== "saffron")
            continue;
          piece(
            stone,
            cx + i * 1.55,
            0.53,
            cz + j * 1.52,
            1.529,
            0.05,
            1.502,
            unit,
            style + 0.07 * Math.sin(5 * i + 9 * j),
          );
        }
      for (const side of [-1, 1]) {
        if (side === 1)
          for (let n = 0; n < 3; n++)
            piece(
              stone,
              cx,
              0.19 + n * 0.13,
              cz + 16.99 - n * 0.4,
              12,
              0.16,
              0.4,
            );
        for (const a of [-1, 1])
          piece(coal, cx + side * 18.75, 0.64, cz + a * 7.8, 0.43, 0.26, 15.6);
      }
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = original ? cx + side * 8 : cx + side * (8.5 + i * 4),
          z = original ? cz + (i - 1) * 12 : cz + 14.68;
        const y = original ? 0.15 : 0.55;
        if (!free(x, z, 1) || (original && side === -1 && i === 2)) continue;
        piece(stone, x, y + 0.29, z, 3.85, 0.58, 1.74);
        piece(coal, x, y + 0.6, z, 3.63, 0.07, 1.56);
        for (let j = -1; j <= 1; j++)
          plants.shrub(x + j, y + 0.65, z, 1.16, 0.78, 105);
        piece(timber, x, y + 1.84, z, 0.24, 3.58, 0.24, trunk);
        piece(leaves, x, y + 3.45, z, 3.8, 3.13, 3.5, trees[i]);
        piece(coal, x, y + 0.21, z + 1.23, 2.64, 0.42, 0.48);
        for (let l = 0; l < 4; l++)
          piece(timber, x, y + 0.465, z + 1.02 + l * 0.14, 3, 0.09, 0.125);
        piece(coal, x + 1.69, y + 0.53, z + 1.33, 0.19, 1.06, 0.19);
        piece(lamp, x + 1.69, y + 1.12, z + 1.33, 0.17, 0.18, 0.17);
      }
  }
  const planting = plants.mesh();
  planting.position.y = -podium;
  base.add(planting);
  for (const [material, groups] of batches)
    for (const [geometry, items] of groups) {
      const mesh = new T.InstancedMesh(geometry, material, items.length);
      items.forEach(([matrix, v], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, paint.setScalar(v));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      base.add(mesh);
    }
}
