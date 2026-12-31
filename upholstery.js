import * as T from "three";

// Sew two bowed panels to one perimeter. The little gathers die away
// towards the middle so the face stays soft under raking light.
function cushion(w, h, d, seed) {
  const g = new T.PlaneGeometry(w, h, 36, 22),
    { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i) * 2 - 1,
      v = uv.getY(i) * 2 - 1;
    const fill = Math.max(0, (1 - u * u) * (1 - v * v)) ** 0.48;
    const fold =
      0.014 *
      (Math.sin(24 * u + v * 4 + seed) * v ** 8 +
        Math.cos(18 * v + u * 7) * u ** 10);
    p.setXYZ(
      i,
      u * w * 0.5 * (0.96 + 0.04 * v * v),
      v * h * 0.5 * (0.95 + 0.05 * u * u),
      d * 0.5 * fill + fold * Math.min(1, fill * 7),
    );
    uv.setXY(i, u * w * 0.8, v * h * 0.8);
  }
  g.computeVertexNormals();
  return g;
}
// Both fabrics follow the same mattress and fold field. The duvet turns
// around the foot as well as the sides. Roll each hem back into the fabric.
function throwBlanket(runner) {
  const segments = runner ? 74 : 90;
  const g = new T.PlaneGeometry(1, 1, 128, segments);
  const { position: p, uv } = g.attributes;
  const radius = runner ? 0.143 : 0.119,
    quarter = (Math.PI * radius) / 2;
  function drape(distance) {
    const arc = Math.min(distance / radius, Math.PI / 2);
    return [
      radius * Math.sin(arc),
      radius * (1 - Math.cos(arc)) + Math.max(0, distance - quarter),
    ];
  }
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const s = (u - 0.5) * (runner ? 3.18 : 2.98);
    const row = Math.round((1 - v) * segments);
    const t = Math.max(0, Math.min(1, (row - 1) / (segments - 2)));
    const z = runner ? 0.408 + 0.61 * t : -0.417 + 1.89 * t;
    const [dx, side] = drape(Math.max(0, Math.abs(s) - 0.983));
    const [dz, foot] = drape(Math.max(0, z - 1.043));
    const hem = row === 0 || row === segments;
    const lift =
      0.013 +
      0.007 * Math.cos(s * 13 + z * 11) +
      0.005 * Math.sin(s * 21 - z * 4);
    const ripple = 0.012 * Math.sin(z * 25 + s * 4) + 0.007 * Math.cos(z * 34);
    const edge = Math.min(1, side * 8);
    const corner = Math.min(1, foot * 9) * edge;
    const drop = Math.hypot(side, foot);
    const stitch = Math.sin(t * Math.PI * 8);
    const loft = runner ? 0.023 + 0.021 * Math.pow(stitch * stitch, 0.4) : 0;
    const gather =
      foot *
      (0.047 * Math.sin(27 * s + foot * 6) + 0.031 * Math.sin(13 * s - 3));
    p.setXYZ(
      i,
      Math.sign(s) *
        (Math.min(Math.abs(s), 0.983) +
          dx +
          edge * (ripple + loft) +
          corner * 0.039),
      0.568 + lift + loft * (1 - edge) - drop - (hem ? 0.017 : 0),
      Math.min(z, 1.043) +
        dz +
        gather +
        0.022 * Math.min(1, foot * 9) +
        0.009 * Math.sin(s * 11 + z) +
        corner * 0.047,
    );
    uv.setXY(i, s * 1.7, z * 1.7);
  }
  g.computeVertexNormals();
  return g;
}

export function upholstery({
  scene,
  id,
  part,
  box,
  round,
  mat,
  wood,
  accent,
  linen,
  rug,
  gold,
  dark,
  glow,
  block,
  light,
}) {
  const trim = mat(
    id === "saffron" ? 0xd79658 : id === "meridian" ? 0x947e64 : 0xb9966d,
    "linen",
    0.94,
  );
  const cover = accent.clone();
  cover.side = T.DoubleSide;
  const duvet = linen.clone();
  duvet.side = T.DoubleSide;
  function pillow(m, x, y, z, w, h, d, angle, tilt) {
    const face = cushion(w, h, d, x);
    const edge = [];
    const p = face.attributes.position;
    for (let i = 0; i < 36; i++)
      edge.push(new T.Vector3().fromBufferAttribute(p, i));
    for (let i = 0; i < 22; i++)
      edge.push(new T.Vector3().fromBufferAttribute(p, i * 37 + 36));
    for (let i = 36; i > 0; i--)
      edge.push(new T.Vector3().fromBufferAttribute(p, 22 * 37 + i));
    for (let i = 22; i > 0; i--)
      edge.push(new T.Vector3().fromBufferAttribute(p, i * 37));
    part(
      m,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(edge, true),
        116,
        0.0055,
        5,
        true,
      ).rotateX(tilt),
      x,
      y,
      z,
      angle,
    );
    part(m, face.clone().rotateX(tilt), x, y, z, angle);
    part(m, face.rotateY(Math.PI).rotateX(tilt), x, y, z, angle);
  }
  function carpet(x, z, w, d) {
    box(rug, x, 0.014, z, w, 0.026, d);
    for (const k of [-1, 1]) {
      for (const offset of [0.07, 0.11, 0.22]) {
        box(
          trim,
          x,
          0.028,
          z + k * (d / 2 - offset),
          w - 2 * offset,
          0.002,
          0.012,
        );
        box(
          trim,
          x + k * (w / 2 - offset),
          0.028,
          z,
          0.012,
          0.002,
          d - 2 * offset,
        );
      }
      for (let n = 0; n < 55; n++)
        box(
          trim,
          x + k * (w / 2 + 0.027),
          0.01,
          z + d * (n / 55 - 0.49),
          0.067,
          0.012,
          0.013,
          0,
          0.12 * Math.cos(n),
        );
    }
  }
  function sofa(x, z, w = 3) {
    block(x, z, w, 1);
    box(wood, x, 0.215, z, w, 0.15, 1, 0.035);
    box(accent, x, 0.62, z - 0.43, w, 0.8, 0.21, 0.08);
    for (const k of [-1, 1]) {
      for (const t of [-1, 1])
        round(
          dark,
          x + k * (w * 0.5 - 0.17),
          0.09,
          z + t * 0.36,
          0.045,
          0.18,
          0.032,
        );
      box(accent, x + k * (w / 2 - 0.1), 0.49, z, 0.21, 0.59, 1, 0.085);
      box(
        accent,
        x + k * (w - 0.4) * 0.25,
        0.4,
        z + 0.056,
        (w - 0.43) * 0.5,
        0.25,
        0.88,
        0.095,
      );
      box(
        trim,
        x + k * (w - 0.4) * 0.25,
        0.411,
        z + 0.496,
        (w - 0.62) * 0.5,
        0.007,
        0.006,
      );
      pillow(
        linen,
        x + k * (w - 0.4) * 0.25,
        0.79,
        z - 0.204,
        (w - 0.4) * 0.5,
        0.595,
        0.32,
        0,
        -0.21,
      );
      pillow(
        k < 0 ? trim : accent,
        x + k * (w / 2 - 0.51),
        0.726,
        z + 0.08,
        0.52,
        0.5,
        0.27,
        -k * 0.46,
        -0.32,
      );
    }
    pillow(accent, x - w * 0.17, 0.678, z + 0.16, 0.47, 0.33, 0.19, 0.19, -0.3);
  }
  function bed(x, z) {
    const low = id === "haven" ? 0.15 : 0.27;
    block(x, z, 2.5, 2.38);
    carpet(x, z + 0.4, 4.35, 3.25);
    box(dark, x, 0.05, z, 2.31, 0.1, 2.2, 0.025);
    box(wood, x, low / 2 + 0.042, z, 2.5, low - 0.084, 2.38, 0.025);
    box(gold, x, 0.084, z, 2.49, 0.009, 2.375, 0.004);
    // Diffuse ceiling return above the foot of the bed.
    const bounce = new T.RectAreaLight(0xffe2bd, 1, 3.6, 2.1);
    bounce.position.set(x, 3.19, z + 1.72);
    bounce.rotation.x = -Math.PI / 2;
    bounce.userData.power = 0.14;
    scene.add(bounce);
    const cove = new T.RectAreaLight(0xffc689, 1, 4.08, 0.09);
    cove.position.set(x, 1.435, z - 1.18);
    cove.rotation.x = Math.PI / 4;
    cove.userData.power = 0.8;
    scene.add(cove);
    box(wood, x, 0.71, z - 1.18, 4.2, 1.42, 0.15, 0.03);
    box(glow, x, 1.42, z - 1.18, 4.14, 0.017, 0.075);
    for (let i = -4; i <= 4; i++)
      box(accent, x + i * 0.267, 0.8, z - 1.069, 0.262, 1.05, 0.126, 0.04);
    box(linen, x, low + 0.21, z, 2.15, 0.42, 2.19, 0.11);
    box(linen, x, low + 0.438, z + 0.35, 2.16, 0.23, 1.56, 0.112);
    part(duvet, throwBlanket(false), x, low, z);
    box(linen, x, low + 0.61, z - 0.26, 2.225, 0.123, 0.29, 0.055);
    part(cover, throwBlanket(true), x, low, z);
    for (const k of [-1, 1]) {
      pillow(
        rug,
        x + k * 0.52,
        low + 0.702,
        z - 0.78,
        1,
        0.63,
        0.32,
        k * 0.055,
        -0.42,
      );
      pillow(
        linen,
        x + k * 0.51,
        low + 0.688,
        z - 0.532,
        0.95,
        0.48,
        0.28,
        -k * 0.08,
        -0.47,
      );
      pillow(
        trim,
        x + k * 0.35,
        low + 0.774,
        z - 0.264,
        0.615,
        0.35,
        0.21,
        k * 0.085,
        -0.33,
      );
      const a = x + k * 1.72;
      box(dark, a, 0.265, z - 0.81, 0.65, 0.51, 0.55, 0.015);
      for (const y of [0.2, 0.421]) {
        box(wood, a, y, z - 0.81, 0.7, 0.21, 0.62, 0.018);
        box(gold, a, y, z - 0.485, 0.17, 0.017, 0.032);
      }
      box(wood, a, 0.555, z - 0.81, 0.725, 0.045, 0.645, 0.012);
      round(gold, a, 0.61, z - 0.81, 0.143, 0.06);
      round(dark, a, 0.746, z - 0.81, 0.076, 0.24, 0.102);
      const shade = new T.CylinderGeometry(0.153, 0.212, 0.326, 128, 1, true);
      const p = shade.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const scale =
          1 + 0.023 * Math.cos(shade.attributes.uv.getX(i) * Math.PI * 128);
        p.setXYZ(i, p.getX(i) * scale, p.getY(i), p.getZ(i) * scale);
      }
      shade.computeVertexNormals();
      part(glow, shade, a, 1.013, z - 0.81);
      for (const side of [-1, 1])
        round(
          gold,
          a,
          1.013 + side * 0.162,
          z - 0.81,
          side > 0 ? 0.155 : 0.214,
          0.012,
        );
      // A shaded bedside light replaces the second pendant over the same lamp.
      light(a, z - 0.81, 1.02, true);
    }
  }
  return { sofa, bed };
}
