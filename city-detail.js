import * as T from "three";
import driveway from "./driveway.json";

// Secondary geometry follows the measured edge direction of each nearby footprint.
export function buildingDetails(features, { mapDriveway = true } = {}) {
  const parts = [];
  function add(x, y, z, w, h, d, angle, color) {
    parts.push([x, y - 7, z, w, h, d, angle, color]);
  }
  // The map draws its own streets and needs the same local connection.
  if (mapDriveway) {
    const [width, , path] = driveway;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, v] = path[i];
      add(
        (x + u) / 2,
        0.096,
        (z + v) / 2,
        width,
        0.14,
        Math.hypot(u - x, v - z) + 1.25,
        Math.atan2(u - x, v - z),
        0x504f50,
      );
    }
  }
  // The driveway follows the street network around the podium columns.
  add(0, 0.01, 0, 50, 0.12, 39, 0, 0xa59c89);
  add(23.4, 0.11, 0, 4.9, 0.16, 12, 0, 0xbeb5a6);
  add(26.2, 4.2, 0, 10.6, 0.4, 12, 0, 0xa98964);
  for (const sign of [-1, 1]) {
    add(31.2, 2, sign * 5, 0.36, 4, 0.36, 0, 0x75563d);
    add(-23, 0.28, sign * 10, 1.6, 0.55, 14, 0, 0x485a31);
    for (let i = -5; i <= 5; i++) {
      add(i * 4, 0.38, sign * 18, 0.18, 0.76, 0.18, 0, 0x515252);
      add(i * 4, 0.81, sign * 18, 0.2, 0.12, 0.2, 0, 0xfbddae);
    }
  }
  for (const [base, height, [ring]] of features) {
    const distance = Math.hypot(...ring[0]);
    if (base > 0 || height < 8 || distance > 1050) continue;
    // Place equipment only where the footprint encloses the whole service core.
    const vertices = ring.slice(1);
    const cx = vertices.reduce((s, p) => s + p[0], 0) / vertices.length;
    const cz = vertices.reduce((s, p) => s + p[1], 0) / vertices.length;
    const size = height > 55 ? 4 : 2.8;
    const inside = (x, z) =>
      ring.slice(1).reduce((odd, [u, v], j) => {
        const [a, b] = ring[j];
        return v > z !== b > z && x < ((a - u) * (z - v)) / (b - v) + u
          ? !odd
          : odd;
      }, false);
    if (
      [-size, size].every((x) =>
        [-size, size].every((z) => inside(cx + x, cz + z)),
      )
    ) {
      const h = height > 55 ? 4.5 : 1.8;
      add(cx, height + h / 2, cz, size * 1.3, h, size * 1.55, 0, 0x918c82);
      add(cx, height + h, cz, size * 1.42, 0.21, size * 1.67, 0, 0xb4b3aa);
      add(
        cx + size * 0.36,
        height + h + 0.54,
        cz + 0.39,
        1.4,
        0.97,
        1.39,
        0,
        0x4a4846,
      );
      if (height > 34) {
        add(cx, height + h + 2, cz - size * 0.51, 0.11, 5, 0.11, 0, 0x4c5657);
        for (let j = 0; j < 3; j++)
          add(
            cx,
            height + h + 3 + j * 0.53,
            cz - size * 0.51,
            1 - 0.21 * j,
            0.08,
            0.08,
            0,
            0x44484b,
          );
      }
    }
    if (height > 106) {
      // Crown screens and recessed mechanical floors follow each mapped wall.
      const warm = height % 3 === 0;
      const edge = warm ? 0xb29c86 : 0x848f98;
      for (let i = 1; i < ring.length; i++) {
        const [x, z] = ring[i - 1],
          [u, v] = ring[i];
        const length = Math.hypot(u - x, v - z);
        if (length < 2) continue;
        const yaw = -Math.atan2(v - z, u - x);
        const strip = (y, h, d, color) =>
          add((x + u) / 2, y, (z + v) / 2, length, h, d, yaw, color);
        strip(height + 0.52, 1.04, 1.4, edge);
        strip(height - 3.1, 3.1, 1.2, 0x36434a);
        strip(height - 4.96, 0.78, 1.9, edge);
        for (
          let f = 34 + (height % 21);
          f < height - 11;
          f += 39 + (height % 15)
        ) {
          strip(f, 2.32, 1.23, 0x45545a);
          strip(f + 1.27, 0.33, 1.78, edge);
        }
        if (length < 6) continue;
        const divisions = Math.ceil(length / (warm ? 9 : 14));
        for (let j = 0; j < divisions; j++) {
          const t = j / divisions;
          add(
            x + (u - x) * t,
            height * 0.5,
            z + (v - z) * t,
            0.76,
            height,
            1.26,
            yaw,
            edge,
          );
        }
      }
    }
    if (distance > 285) continue;
    const walls = ring.slice(1).map(([u, v], i) => {
      const [x, z] = ring[i];
      return { x, z, dx: u - x, dz: v - z, len: Math.hypot(u - x, v - z) };
    });
    const cream = height % 4 === 0 ? 0xb7b9af : 0xd6c8b6;
    for (const { x, z, dx, dz, len } of walls) {
      if (len < 4) continue;
      const angle = -Math.atan2(dz, dx);
      function strip(t, y, width, h, depth, color) {
        add(x + dx * t, y, z + dz * t, width, h, depth, angle, color);
      }
      strip(0.5, height + 0.27, len, 0.55, 0.24, 0xaba799);
      strip(0.5, height - 0.18, len, 0.22, 0.57, cream);
      if (len < 7) continue;
      const bays = Math.max(1, Math.round(len / 7));
      for (let f = 3; f < height - 1; f += 3) {
        strip(0.5, f, len, 0.17, 0.48, cream);
        if (height % 5 === 0 || len > 50) continue;
        for (let k = 0; k < bays; k++) {
          const t = (k + 0.5) / bays;
          if ((k + Math.round(x)) % 2 === 0) {
            strip(t, f, (len / bays) * 0.72, 0.21, 2.1, cream);
            strip(t, f + 0.55, (len / bays) * 0.7, 0.83, 1.94, 0x58686b);
            strip(t, f + 0.97, (len / bays) * 0.72, 0.075, 2.05, 0x444441);
          } else if (f % 6 === 0) {
            strip(t, f + 1, 0.86, 0.67, 0.97, 0xbebbad);
          }
        }
      }
      strip(0.5, 2.8, len * 0.85, 0.22, 2.6, 0x6b6458);
    }
  }
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.76 }),
    parts.length,
  );
  const temp = new T.Object3D();
  parts.forEach(([x, y, z, w, h, d, a, color], i) => {
    temp.rotation.y = a;
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    mesh.setMatrixAt(i, temp.matrix);
    mesh.setColorAt(i, new T.Color(color));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
