import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  Shape,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { localPoint } from "./location.js";

// Centre and orientation of the three mapped bays in tile 11506-7314.
export const gatewayCenter = [72.834567, 18.921964];
export function gateway() {
  const group = new Group();
  const [east, south] = localPoint(gatewayCenter);
  group.position.set(east, 0, south);
  group.rotation.y = 0.67;
  const stone = new MeshLambertMaterial({ color: 0xbd9867 });
  const edge = new MeshLambertMaterial({ color: 0xecd1a1 });
  const inset = new MeshLambertMaterial({ color: 0x68482f });
  const dome = new MeshLambertMaterial({ color: 0x93704c });
  const batches = new Map();
  function place(geometry, material, x, y, z) {
    if (!batches.has(material)) batches.set(material, []);
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    batches.get(material).push(part.translate(x, y, z));
  }
  function band(x, y, z, w, h, d, material = edge) {
    place(new BoxGeometry(w, h, d), material, x, y, z);
  }
  function bay(x, w, h, d, r, spring) {
    const section = new Shape();
    section.moveTo(-w / 2, 0);
    section.lineTo(-r, 0);
    section.lineTo(-r, spring);
    section.quadraticCurveTo(-r, spring + r * 0.66, 0, spring + r * 1.18);
    section.quadraticCurveTo(r, spring + r * 0.66, r, spring);
    section.lineTo(r, 0);
    section.lineTo(w / 2, 0);
    section.lineTo(w / 2, h);
    section.lineTo(-w / 2, h);
    section.closePath();
    place(
      new ExtrudeGeometry(section, { depth: d, bevelEnabled: false }),
      stone,
      x,
      0,
      -d / 2,
    );
    band(x, h - 1.6, 0, w + 0.35, 0.32, d + 0.35, inset);
    band(x, h - 1.2, 0, w + 0.85, 0.45, d + 0.85);
    band(x, h, 0, w + 0.45, 0.26, d + 0.45);
    for (let k = -4; k <= 4; k++) {
      for (const side of [-1, 1]) {
        band(
          x + (k * w) / 10,
          h - 0.58,
          (side * d) / 2,
          w * 0.059,
          0.5,
          0.12,
          inset,
        );
      }
    }
  }
  const paving = new MeshLambertMaterial({ color: 0x948674 });
  band(0, 0.15, 0, 45, 0.3, 20, paving);
  band(0, 0.38, 0, 44, 0.18, 19.2, stone);
  for (let i = -5; i <= 5; i++) band(i * 4, 0.48, 0, 0.035, 0.04, 19, paving);
  band(0, 0.49, 0, 15, 0.05, 18, paving);
  band(0, 22.16, 0, 18, 0.1, 17, paving);
  for (const side of [-1, 1]) {
    band(0, 22.48, side * 9, 18, 0.8, 0.4, stone);
    band(side * 9.4, 22.48, 0, 0.4, 0.8, 18, stone);
    band(0, 19, side * 9.54, 14, 0.85, 0.22, inset);
    for (let i = -6; i <= 6; i++)
      band(i, 19, side * 9.7, 0.59, 0.36, 0.1, edge);
    for (let i = -10; i <= 10; i++) {
      band(i * 0.8, 22.96, side * 9, 0.44, 0.35, 0.45);
      band(side * 9.4, 22.96, i * 0.8, 0.45, 0.35, 0.44);
    }
    for (const face of [-1, 1]) {
      band(side * 7.36, 5.1, face * 9.54, 0.37, 9.3, 0.42);
      band(side * 5.65, 16.35, face * 9.54, 2.5, 2.6, 0.17, dome);
      band(side * 5.65, 16.35, face * 9.69, 2.15, 2.25, 0.17, stone);
      const medallion = new CylinderGeometry(0.86, 0.86, 0.23, 12);
      medallion.rotateX(Math.PI / 2);
      place(medallion, edge, side * 5.65, 16.35, face * 9.8);
    }
  }
  bay(0, 20, 22, 19, 7.15, 8.2);
  for (const side of [-1, 1]) {
    bay(side * 16, 12, 17, 14, 3.2, 6.5);
    place(new CylinderGeometry(4.6, 5, 2, 16), stone, side * 16, 18, 0);
    place(
      new SphereGeometry(4.65, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      dome,
      side * 16,
      19,
      0,
    );
    for (const face of [-1, 1]) {
      for (const [x, z, h, r] of [
        [9, 9, 24, 1.46],
        [21, 6.5, 18, 1],
      ]) {
        const column = (y, top, bottom, height, mat) =>
          place(
            new CylinderGeometry(top, bottom, height, 8),
            mat,
            x * side,
            y,
            z * face,
          );
        column(h / 2, r * 0.92, r, h, stone);
        for (const y of [1, 7.7, h - 3.3, h - 0.6])
          column(y, r * 1.22, r * 1.22, 0.52, edge);
        column(h + 0.6, 0.1, r * 1.12, 1.35, dome);
        column(h + 1.53, 0.07, 0.18, 0.82, edge);
      }
      for (let k = 0; k < 3; k++)
        band(side * (11.6 + k * 1.25), 13.5, face * 7, 0.74, 2.5, 0.21, inset);
    }
  }
  for (const [material, parts] of batches)
    group.add(new Mesh(mergeGeometries(parts), material));
  return group;
}
