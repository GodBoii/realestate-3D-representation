import { bedding, linen } from "./textiles.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Follow the mattress edge with a continuous woven cover and rounded overhang.
function cover() {
  const g = new T.PlaneGeometry(1, 1, 140, 90);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i),
      s = (u - 0.5) * 4.36;
    const drop = Math.max(0, Math.abs(s) - 1.53);
    const a = Math.min(Math.PI / 2, drop / 0.14);
    const fold =
      0.018 * Math.sin(17 * s + v * 3) +
      0.011 * Math.sin(32 * s - v * 4) +
      0.005 * Math.sin(69 * s + v * 8);
    // Raised quilt channels continue around the bend onto the side falls.
    const channel = Math.sin(
      (v + 0.009 * Math.sin(s * 6 + v * 3)) * Math.PI * 9,
    );
    const quilting = Math.sin(s * 12 + 0.37 * Math.cos(v * 9));
    const loft =
      0.029 * Math.pow(channel * channel * quilting * quilting, 0.22);
    const x =
      Math.sign(s) *
      (Math.min(1.53, Math.abs(s)) + (0.208 + loft + fold) * Math.sin(a));
    const y =
      0.98 -
      0.14 * (1 - Math.cos(a)) -
      Math.max(0, drop - 0.22) +
      (fold * 0.54 + loft) * Math.cos(a) +
      0.012 * Math.cos(v * 11 + s * 2);
    p.setXYZ(
      i,
      x,
      y,
      1.52 - v * 1.04 + 0.034 * Math.sin(5 * s + v) + 0.064 * s,
    );
    uv.setXY(i, u * 5.3, v * 1.4);
  }
  g.computeVertexNormals();
  return g;
}

export function detailing(group, textures) {
  const batches = new Map();
  const material = (color, texture, roughness = 0.6) =>
    new T.MeshStandardMaterial({
      color,
      ...textures[texture],
      roughness,
      normalScale: new T.Vector2(0.32, 0.32),
    });
  const oak = material(0xbb9068, "oak"),
    ash = material(0x67503e, "oak"),
    bronze = material(0xe4ad68, null, 0.3),
    slate = material(0x252325, "stone", 0.23),
    marble = material(0xfff9eb, "stone", 0.32),
    silk = material(0xf4dfc6, "linen"),
    leather = material(0x9b6543, "linen");
  bronze.metalness = 0.78;
  const strip = new T.MeshBasicMaterial({ color: 0xffdb9e });
  const shade = material(0xffebc7, "linen");
  shade.emissive.set(0xffc27e).multiplyScalar(0.82);
  const pleated = new T.CylinderGeometry(0.154, 0.218, 0.285, 144, 1, true);
  const rim = pleated.attributes.position;
  for (let i = 0; i < rim.count; i++) {
    const fold = (i % 145) % 2 === 0 ? 1 : 0.953;
    rim.setXYZ(i, rim.getX(i) * fold, rim.getY(i), rim.getZ(i) * fold);
  }
  pleated.computeVertexNormals();
  function add(m, g, x, y, z) {
    g.translate(x, y, z);
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(g.index ? g.toNonIndexed() : g);
  }
  function panel(m, x, y, z, w, h, d, r = 0) {
    const g = r
      ? new RoundedBoxGeometry(w, h, d, 2, r)
      : new T.BoxGeometry(w, h, d);
    const { position: p, normal: n, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const scale = m === marble ? 0.32 : m === silk ? 1.5 : 0.65;
      uv.setXY(
        i,
        (Math.abs(n.getX(i)) > 0.6 ? p.getZ(i) + z : p.getX(i) + x) * scale,
        (Math.abs(n.getY(i)) > 0.6 ? p.getZ(i) + z : p.getY(i) + y) * scale,
      );
    }
    add(m, g, x, y, z);
  }
  function disc(m, x, y, z, r, h) {
    add(m, new T.CylinderGeometry(r, r, h, 40), x, y, z);
  }
  const duvet = linen(textures, 0xfff9ec, { side: T.DoubleSide });
  function bedroom(x, z, tint) {
    add(duvet, bedding(), x, 0, z);
    const weave = linen(textures, tint);
    weave.side = T.DoubleSide;
    add(weave, cover(), x, 0, z);
    for (let i = -5; i <= 5; i++) {
      panel(silk, x + i * 0.34, 1.15, z - 1.47, 0.331, 0.78, 0.15, 0.055);
    }
    for (const side of [-1, 1]) {
      const end = x + side * 2.2;
      add(shade, pleated.clone(), end, 1.26, z - 1);
      disc(bronze, end, 1.408, z - 1, 0.157, 0.018);
      disc(bronze, end, 1.119, z - 1, 0.22, 0.01);
      disc(strip, end, 1.112, z - 1, 0.212, 0.006);
      panel(oak, end, 0.31, z - 0.566, 0.78, 0.54, 0.04, 0.015);
      panel(bronze, end, 0.45, z - 0.539, 0.22, 0.014, 0.027);
      for (let j = 0; j < 3; j++) {
        panel(
          j === 1 ? slate : silk,
          end,
          0.64 + 0.047 * j,
          z - 0.79,
          0.32,
          0.045,
          0.22,
          0.006,
        );
      }
      for (let j = 0; j < 10; j++)
        panel(
          ash,
          x + side * (1.95 + j * 0.09),
          1.18,
          z - 1.65,
          0.05,
          2.35,
          0.11,
        );
    }
    panel(bronze, x, 1.566, z - 1.48, 3.79, 0.022, 0.095);
    panel(strip, x, 1.586, z - 1.51, 3.75, 0.012, 0.036);
  }
  bedroom(7.9, 2.2, 0x945632);
  bedroom(-7.9, 2.2, 0x749190);
  bedroom(7.9, -4.6, 0x9e7160);

  // Travertine vanities, inset basins and backlit mirrors.
  const mirror = material(0xb3c1bf, null, 0.07);
  mirror.metalness = 0.92;
  const porcelain = material(0xfff9f0, null, 0.16);
  const bowl = new T.LatheGeometry(
    [
      [0.0, 0],
      [0.156, 0],
      [0.191, 0.007],
      [0.222, 0.037],
      [0.249, 0.086],
      [0.262, 0.139],
      [0.258, 0.144],
      [0.249, 0.144],
      [0.244, 0.14],
      [0.231, 0.091],
      [0.208, 0.057],
      [0.169, 0.032],
      [0.032, 0.021],
      [0.0, 0.021],
    ].map(([r, y]) => new T.Vector2(r, y)),
    64,
  );
  const towel = linen(textures, 0xfff6e3);
  for (const z of [-3.5, -6.25]) {
    panel(ash, -6.35, 0.45, z, 2.35, 0.81, 1.21, 0.045);
    panel(marble, -6.35, 0.875, z, 2.4, 0.077, 1.26, 0.026);
    panel(bronze, -6.35, 0.62, z + 0.615, 2.25, 0.018, 0.015);
    panel(bronze, -6.35, 0.34, z + 0.615, 2.25, 0.018, 0.015);
    panel(oak, -6.35, 1.59, z - 0.6, 2.38, 1.48, 0.085);
    panel(strip, -6.35, 1.65, z - 0.55, 1.89, 0.94, 0.035, 0.017);
    panel(mirror, -6.35, 1.65, z - 0.524, 1.83, 0.88, 0.032, 0.015);
    panel(ash, -6.35, 0.928, z - 0.187, 0.43, 0.023, 0.21, 0.011);
    for (const side of [-1, 1]) {
      disc(
        side === 1 ? slate : bronze,
        -6.35 + side * 0.076,
        1.017,
        z - 0.19,
        0.052,
        0.164,
      );
      disc(bronze, -6.35 + side * 0.076, 1.122, z - 0.19, 0.02, 0.051);
      panel(bronze, -6.35 + side * 0.076, 1.152, z - 0.165, 0.02, 0.014, 0.076);
      panel(
        towel,
        -6.35 + side * 0.982,
        0.963,
        z + 0.166,
        0.24,
        0.09,
        0.42,
        0.041,
      );
      panel(
        towel,
        -6.35 + side * 0.982,
        1.041,
        z + 0.166,
        0.226,
        0.07,
        0.41,
        0.03,
      );
    }
    for (const x of [-6.91, -5.79]) {
      add(porcelain, bowl.clone(), x, 0.914, z + 0.12);
      disc(bronze, x, 0.937, z + 0.12, 0.032, 0.008);
      disc(bronze, x, 0.923, z - 0.205, 0.041, 0.021);
      disc(slate, x, 1.163, z - 0.007, 0.016, 0.021);
      panel(bronze, x + 0.06, 1.209, z - 0.203, 0.14, 0.015, 0.032, 0.006);
      disc(bronze, x, 1.054, z - 0.205, 0.026, 0.282);
      panel(bronze, x, 1.193, z - 0.106, 0.044, 0.045, 0.242, 0.011);
    }
  }
  // Stitched wall panels, artwork and a brass picture light at the bedside.
  for (const side of [-1, 1]) {
    panel(ash, side * 11.21, 1.18, 2.32, 0.06, 2.34, 6.41);
    for (let j = 0; j < 9; j++) {
      panel(oak, side * 11.16, 1.18, -0.47 + j * 0.7, 0.042, 2.32, 0.685);
    }
    panel(bronze, side * 11.119, 1.36, 2.48, 0.041, 1.18, 2.33);
    panel(silk, side * 11.09, 1.36, 2.48, 0.035, 1.13, 2.28);
    for (let j = 0; j < 41; j++) {
      const h =
        0.28 + 0.42 * Math.sin(j * 0.112) ** 2 + 0.19 * Math.cos(j * 0.4);
      panel(
        j % 4 ? ash : bronze,
        side * 11.06,
        0.91 + h / 2,
        1.48 + j * 0.05,
        0.019,
        h,
        0.032,
      );
    }
    panel(bronze, side * 11.016, 2.08, 2.48, 0.19, 0.042, 1.86);
    panel(strip, side * 10.94, 2.055, 2.48, 0.028, 0.013, 1.81);
  }
  // Lounge millwork, ribbed occasional tables and contrast piping.
  panel(ash, -3.87, 0.33, 3, 0.43, 0.35, 3.68, 0.04);
  panel(marble, -3.87, 0.52, 3, 0.47, 0.045, 3.71);
  panel(strip, -3.655, 0.18, 3, 0.019, 0.017, 3.5);
  for (const x of [-2.75, 2.75]) {
    disc(marble, x, 0.846, 4, 0.65, 0.05);
    for (let i = 0; i < 44; i++) {
      const a = (i * Math.PI) / 22;
      disc(
        oak,
        x + 0.615 * Math.cos(a),
        0.45,
        4 + 0.615 * Math.sin(a),
        0.028,
        0.74,
      );
    }
    disc(bronze, x, 0.895, 4, 0.21, 0.034);
    disc(shade, x, 1.016, 4, 0.091, 0.226);
    disc(bronze, x, 1.14, 4, 0.105, 0.018);
  }
  for (let i = 0; i < 5; i++) {
    const x = -2.55 + i * 1.05;
    panel(leather, x, 0.566, 1.635, 0.96, 0.012, 0.015, 0.005);
    panel(ash, x, 0.19, 1.587, 1.04, 0.09, 0.03);
  }
  for (const side of [-1, 1]) {
    panel(ash, side * 3.57, 1.19, 5.56, 0.09, 2.38, 0.11);
    for (let i = 0; i < 12; i++) {
      const g = new T.CylinderGeometry(0.059, 0.056, 2.31, 14);
      g.scale(1, 0.999, 1.48);
      add(silk, g, side * (3.65 + i * 0.094), 1.18, 5.57 + 0.025 * Math.sin(i));
    }
    // Brass reading lanterns on the terrace.
    for (const x of [2.85, 7.32]) {
      disc(ash, side * x, 0.04, 7.36, 0.17, 0.08);
      disc(shade, side * x, 0.235, 7.36, 0.116, 0.33);
      disc(bronze, side * x, 0.43, 7.36, 0.16, 0.065);
    }
  }

  // Kitchen island, appliance fronts and suspended dining lamps.
  for (let i = -30; i <= 30; i++)
    panel(oak, i * 0.08, 0.64, -4.218, 0.054, 1.08, 0.055);
  panel(marble, 0, 1.266, -4.9, 5.25, 0.145, 1.49, 0.025);
  for (const side of [-1, 1])
    panel(marble, side * 2.578, 0.625, -4.9, 0.085, 1.23, 1.46);
  panel(strip, 0, 1.182, -4.176, 4.98, 0.019, 0.021);
  panel(ash, 0, 0.082, -4.188, 5.06, 0.1, 0.032);
  for (let i = -4; i <= 4; i++) {
    panel(
      i === 4 || i === -4 ? slate : oak,
      i * 0.88,
      1.87,
      -7.175,
      0.862,
      0.89,
      0.058,
      0.008,
    );
    panel(bronze, i * 0.88, 1.48, -7.13, 0.29, 0.016, 0.028);
  }
  panel(strip, 0, 1.416, -7.15, 7.85, 0.022, 0.047);
  for (const x of [-1.28, 0, 1.28]) {
    disc(bronze, x, 2.12, -2.13, 0.008, 0.54);
    add(ash, new T.CylinderGeometry(0.072, 0.256, 0.191, 44), x, 1.79, -2.13);
    disc(strip, x, 1.692, -2.13, 0.234, 0.014);
    disc(bronze, x, 1.89, -2.13, 0.075, 0.052);
    for (const z of [-0.77, -3.48]) {
      panel(oak, x, 1.035, z, 0.782, 0.617, 0.052, 0.025);
      panel(bronze, x, 0.79, z + (z < -2 ? -0.03 : 0.03), 0.41, 0.018, 0.015);
    }
  }
  for (const [m, parts] of batches)
    group.add(new T.Mesh(mergeGeometries(parts), m));
}
