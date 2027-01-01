import * as T from "three";

export function apartment(suite, textures) {
  // Soft contact shading under furniture added after the apartment bake.
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const ctx = shade.getContext("2d");
  const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  falloff.addColorStop(0, "rgba(33,16,6,0.78)");
  falloff.addColorStop(0.58, "rgba(33,16,6,0.42)");
  falloff.addColorStop(1, "rgba(33,16,6,0)");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shade),
    transparent: true,
    depthWrite: false,
  });
  for (const [x, z, y, w, d] of [
    [0, 2.9, 0.065, 3.45, 2.47],
    [-0.45, 0.97, 0.065, 7.6, 2.25],
    [-2.6, 2.1, 0.065, 1.85, 2.6],
    [7.9, 2.2, 0.043, 5.5, 5.25],
    [-7.9, 2.2, 0.043, 5.5, 5.25],
    [7.9, -4.6, 0.043, 5.5, 5.25],
    [0, -4.9, 0.015, 7.6, 2.47],
  ]) {
    const patch = new T.Mesh(new T.PlaneGeometry(w, d), shadow);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, y, z);
    suite.add(patch);
  }
  const ceiling = new T.Mesh(
    new T.BoxGeometry(22.9, 0.13, 13.95),
    new T.MeshStandardMaterial({
      normalMap: textures.plaster.normalMap,
      color: 0xfff3e2,
      roughness: 0.9,
    }),
  );
  ceiling.geometry.attributes.uv.array.forEach(
    (v, i, uv) => (uv[i] = v * (i % 2 ? 6 : 10)),
  );
  ceiling.material.normalScale.setScalar(0.1);
  ceiling.position.set(0, 2.46, -1);
  suite.add(ceiling);
  const walnut = new T.MeshStandardMaterial({
    ...textures.oak,
    roughness: 0.51,
  });
  const trim = new T.MeshStandardMaterial({ color: 0x6b432a });
  const led = new T.MeshBasicMaterial({ color: 0xffdf97 });
  function beam(x, y, z, w, h, d, mat) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    suite.add(mesh);
  }
  for (const center of [-7.9, 0, 7.9]) {
    const width = center === 0 ? 7.86 : 6.25;
    for (const side of [-1, 1]) {
      const x = center + side * width * 0.5;
      beam(x, 2.367, 2, 0.09, 0.054, 7.88, trim);
      beam(x - side * 0.053, 2.373, 2, 0.021, 0.021, 7.84, led);
    }
    beam(center, 2.366, 5.8, width, 0.058, 0.11, trim);
    beam(center, 2.37, 5.73, width, 0.021, 0.025, led);
  }
  for (const side of [-1, 1]) {
    beam(side * 4.17, 1.2, 2, 0.06, 2.4, 7.96, walnut);
    for (let j = 0; j < 18; j++)
      beam(side * 4.09, 1.2, -1.84 + j * 0.14, 0.09, 2.4, 0.064, trim);
    beam(side * 7.9, 1.2, -1.73, 4.5, 2.39, 0.07, walnut);
  }
  for (const x of [-11, -4.3, 4.3, 11]) {
    beam(x, 2.33, 0, 0.2, 0.16, 12, trim);
    beam(x, 2.24, 0, 0.045, 0.02, 12, led);
  }
  for (const z of [-7.6, 5.85]) {
    beam(0, 2.33, z, 22.7, 0.15, 0.23, trim);
    beam(0, 2.24, z, 22.7, 0.02, 0.047, led);
  }
  for (let n = -21; n <= 21; n++)
    beam(n * 0.5, 1.19, -7.73, 0.23, 2.36, 0.14, trim);
  for (let j = -6; j <= 6; j++) beam(0, 0.008, j, 22, 0.005, 0.005, trim);
  for (let j = -11; j <= 11; j++) beam(j, 0.008, -1, 0.005, 0.005, 14, trim);
  const rail = new T.MeshPhysicalMaterial({
    color: 0x8ab6bb,
    roughness: 0.09,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });
  const metal = new T.MeshStandardMaterial({
    color: 0x65482e,
    metalness: 0.72,
    roughness: 0.27,
  });
  beam(0, 0.55, 7.91, 22.6, 1.1, 0.022, rail);
  beam(0, 1.1, 7.91, 22.6, 0.038, 0.05, metal);
  for (let x = -11.2; x <= 11.21; x += 1.6)
    beam(x, 0.55, 7.91, 0.023, 1.1, 0.04, metal);
  for (const side of [-1, 1]) {
    beam(side * 11.29, 0.55, 6.94, 0.022, 1.1, 1.94, rail);
    beam(side * 11.29, 1.1, 6.94, 0.05, 0.038, 1.94, metal);
    beam(side * 11.32, 1.2, -7.2, 0.18, 2.4, 1.5, walnut);
  }
  // Tie each upholstered dining back to the seat with paired walnut stiles.
  for (const x of [-1.28, 0, 1.28]) {
    for (const [seat, back] of [
      [-1.13, -0.88],
      [-3.1, -3.37],
    ]) {
      for (const offset of [-0.27, 0.27]) {
        beam(x + offset, 0.68, back, 0.046, 0.44, 0.046, walnut);
        beam(x + offset, 0.48, (seat + back) / 2, 0.046, 0.046, 0.32, walnut);
      }
    }
  }
  // Walnut wainscot and bronze inlays along the bedroom return walls.
  for (const side of [-1, 1]) {
    beam(side * 8.42, 0.46, -1.66, 5.52, 0.92, 0.08, walnut);
    beam(side * 8.42, 0.93, -1.61, 5.52, 0.025, 0.025, metal);
    for (let i = 0; i < 8; i++)
      beam(side * (5.7 + i * 0.77), 1.65, -1.625, 0.017, 1.45, 0.02, metal);
  }
  // Recessed ceiling washes and individual pendant pools.
  const lamps = [];
  for (const [x, z, h, power] of [
    [-7.9, 1.6, 2.14, 2.5],
    [-6.3, -5.17, 1.94, 2.3],
    [-6.35, -3.22, 1.98, 1.72],
    [7.9, 1.6, 2.14, 2.5],
    [5.7, 1.15, 1.46, 0.83],
    [10.1, 1.15, 1.46, 0.83],
    [0, -2.13, 1.52, 1.45],
    [-3.42, 1.88, 3.15, 0.77],
    [0, 2.83, 1.65, 1.35],
    [0, -3.9, 2.1, 3.1],
    [7.9, -4.6, 2.1, 2.5],
  ]) {
    const lamp = new T.PointLight(0xffd3a0, power, 5);
    lamp.position.set(x, h, z);
    lamps.push({ lamp, power });
    suite.add(lamp);
    if (h > 2) {
      beam(x, 2.375, z, 3.9, 0.035, 0.15, metal);
      beam(x, 2.35, z, 3.84, 0.018, 0.064, led);
    }
  }
  return { ceiling, lamps };
}
