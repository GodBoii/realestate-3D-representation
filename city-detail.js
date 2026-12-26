import * as T from "three";

// Secondary geometry follows the measured edge direction of each nearby footprint.
export function buildingDetails(features) {
  const parts = [];
  function add(x, y, z, w, h, d, angle, color) {
    parts.push([x, y - 7, z, w, h, d, angle, color]);
  }
  // The proposed entrance connects the east podium face to the local access road.
  add(0, 0.01, 0, 50, 0.12, 39, 0, 0xa59c89);
  add(29, 0.03, 2, 9, 0.13, 34, 0, 0x646365);
  add(33, 0.05, 18, 13, 0.13, 5, -0.58, 0x646365);
  add(24, 2, 0, 5, 3.9, 10, 0, 0x30424b);
  add(26, 4.2, 0, 10, 0.4, 12, 0, 0xa98964);
  for (const sign of [-1, 1]) {
    add(30, 2, sign * 5, 0.36, 4, 0.36, 0, 0x75563d);
    add(-23, 0.28, sign * 10, 1.6, 0.55, 14, 0, 0x485a31);
    for (let i = -5; i <= 5; i++) {
      add(i * 4, 0.38, sign * 18, 0.18, 0.76, 0.18, 0, 0x515252);
      add(i * 4, 0.81, sign * 18, 0.2, 0.12, 0.2, 0, 0xfbddae);
    }
  }
  for (const [base, height, [ring]] of features) {
    if (base > 0 || height < 8 || Math.hypot(...ring[0]) > 285) continue;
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
