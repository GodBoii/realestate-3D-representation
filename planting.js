import * as T from "three";

// Close-up plants share one indexed mesh per floor. Each leaf folds along
// its midrib, so the glossy highlight travels across the blade as you move.
export function planting(seed) {
  const positions = [],
    colors = [],
    indices = [];
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const green = new T.Color();
  const vertex = (x, y, z, tint) => {
    positions.push(x, y, z);
    colors.push(green.r * tint, green.g * tint, green.b * tint);
  };
  function strip(start, n) {
    for (let i = 0; i < n - 1; i++) {
      const a = start + i;
      indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  function stem(x, y, z, dx, dy, dz, r, wood = false) {
    green.set(wood ? 0x785135 : 0x607431);
    const start = positions.length / 3;
    for (const t of [0, 1]) {
      for (let i = 0; i <= 5; i++) {
        const angle = (i * 2 * Math.PI) / 5,
          rad = r * (1 - 0.56 * t);
        vertex(
          x + dx * t + rad * Math.cos(angle),
          y + t * dy,
          z + dz * t + rad * Math.sin(angle),
          0.68 + t * 0.42,
        );
      }
    }
    strip(start, 6);
  }
  function leaf(x, y, z, angle, length, rise, width, hue, steps = 7) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const curl = (0.2 + rand() * 0.52) * length,
      twist = rand() - 0.5;
    green.setHSL(hue, 0.39 + rand() * 0.31, 0.13 + rand() * 0.17);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const w =
        width * Math.pow(Math.sin(t * Math.PI), 0.73) * (0.75 + 0.51 * t);
      const h = y + rise * t + curl * 4 * t * (1 - t);
      const tip = 0.46 + 0.74 * t;
      for (const k of [-1, -0.05, 0, 0.05, 1]) {
        const side = w * k;
        vertex(
          x + length * dx * t - dz * side,
          h +
            side * twist * t -
            Math.abs(side) * (0.3 + 0.12 * Math.sin(16 * t)),
          z + length * dz * t + dx * side,
          tip * (k === 0 ? 1.8 : 1 - 0.22 * Math.abs(k)),
        );
      }
      if (j) strip(positions.length / 3 - 10, 5);
    }
  }
  function shrub(x, y, z, h, r, count) {
    const n = Math.min(36, Math.ceil(count * 0.46)),
      hue = 0.207 + rand() * 0.088;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rand() * 0.3;
      const f = (i + 0.5) / n;
      const spread = r * (0.18 + 0.83 * Math.sqrt(f));
      const lift = h * (1 - 0.78 * f) * (0.76 + 0.23 * rand());
      const dx = spread * Math.cos(a) * 0.34,
        dz = spread * Math.sin(a) * 0.34;
      stem(x, y, z, dx, lift * 0.64, dz, 0.008 * h);
      leaf(
        x + dx,
        y + lift * 0.64,
        z + dz,
        a,
        spread * 0.66,
        lift * (0.51 - 0.68 * f),
        Math.min(0.15, r * 0.19) * (0.58 + 0.54 * rand()),
        hue + rand() * 0.035,
      );
    }
  }
  function tree(x, y, z, h, r) {
    stem(x, y, z, 0.07, h * 0.75, 0, 0.053 * h, true);
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4,
        dx = Math.cos(a) * r,
        dz = Math.sin(a) * r;
      const base = h * (0.16 + 0.43 * rand()),
        reach = 0.35 + 0.58 * rand(),
        rise = h * (0.94 - base / h) * (0.46 + 0.51 * rand());
      stem(
        x + 0.035,
        y + base,
        z,
        dx * reach,
        rise,
        dz * reach,
        0.015 * h,
        true,
      );
      for (let j = 0; j < 32; j++) {
        const f = 0.26 + 0.74 * rand(),
          angle = a + j * 2.4;
        const size = (0.12 + 0.17 * rand()) * Math.min(r, 1.15);
        leaf(
          x + 0.035 + dx * reach * f,
          y + base + rise * f,
          z + dz * reach * f,
          angle,
          size,
          size * (rand() - 0.48),
          size * 0.29,
          0.205 + rand() * 0.08,
          4,
        );
      }
    }
  }
  function palm(x, y, z) {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        dx = Math.cos(a),
        dz = Math.sin(a),
        reach = 1.3 + rand() * 0.95,
        lift = 0.33 - i * 0.073;
      for (let j = 0; j < 16; j++) {
        const point = (t) => [
          x + reach * t * dx,
          y + lift * t + 0.61 * Math.sin(t * Math.PI),
          z + reach * t * dz,
        ];
        const p = point(j / 16),
          q = point((j + 1) / 16);
        stem(...p, q[0] - p[0], q[1] - p[1], q[2] - p[2], 0.022);
        for (const side of [-1, 1])
          leaf(
            ...p,
            a + side * 0.96,
            0.13 + 0.45 * Math.sin(j * 0.2),
            -0.15 - rand() * 0.27,
            0.047,
            0.201 + rand() * 0.056,
            4,
          );
      }
    }
  }
  function mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const result = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.52,
        side: T.DoubleSide,
      }),
    );
    result.castShadow = result.receiveShadow = true;
    return result;
  }
  return { shrub, tree, palm, mesh };
}
