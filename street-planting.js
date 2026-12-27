import * as T from "three";

// A reusable crown with clusters of folded leaf sprays and exposed branches.
// Use local coordinates so it can also grow from a terrace planter.
export function crown(seed, small = false) {
  const vertices = [],
    colors = [],
    indices = [];
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const green = new T.Color(),
    bark = new T.Color(0x705136);
  function point(x, y, z, c, s) {
    vertices.push(x, y, z);
    colors.push(c.r * s, c.g * s, c.b * s);
  }
  const arms = small ? 6 : 15;
  for (let i = 0; i < arms; i++) {
    const a = i * 2.4 + rand() * 0.4,
      h = 0.12 + (0.58 * i) / arms,
      r = (0.19 + 0.22 * rand()) * (1 - 0.57 * h);
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    const start = vertices.length / 3;
    for (let k = 0; k < 3; k++) {
      const f = k / 2;
      for (let j = 0; j < 4; j++) {
        const t = (j * Math.PI) / 2,
          w = 0.017 - 0.012 * f;
        point(
          x * f + w * Math.sin(t),
          -0.31 + (h + 0.31) * f * f,
          z * f + w * Math.cos(t),
          bark,
          0.68 + rand() * 0.35,
        );
      }
      if (k)
        for (let j = 0; j < 4; j++) {
          const u = start + (k - 1) * 4 + j,
            v = start + (k - 1) * 4 + ((j + 1) % 4);
          indices.push(u, v, u + 4, v, v + 4, u + 4);
        }
    }
    for (let j = 0; j < (small ? 5 : 13); j++) {
      const t = j * 2.4 + a,
        l = (0.1 + 0.105 * rand()) * (small ? 1.27 : 1);
      const b = x * (0.63 + 0.49 * rand()),
        c = z * (0.69 + 0.45 * rand()),
        y = h - 0.22 * rand();
      const dx = Math.sin(t) * l,
        dz = Math.cos(t) * l;
      const n = vertices.length / 3;
      green.setHSL(
        0.195 + rand() * 0.105,
        0.3 + rand() * 0.44,
        0.12 + 0.08 * h + 0.084 * rand(),
      );
      point(b, y, c, green, 0.49);
      point(
        b + dx * 0.45 - dz * 0.52,
        y + 0.038,
        c + dz * 0.45 + dx * 0.52,
        green,
        0.84,
      );
      point(b + dx * 0.52, y + 0.101, c + dz * 0.52, green, 1.23);
      point(
        b + dx * 0.45 + dz * 0.52,
        y + 0.033,
        c + dz * 0.45 - dx * 0.52,
        green,
        0.87,
      );
      point(b + dx, y + 0.09 * rand(), c + dz, green, 1.06);
      indices.push(
        n,
        n + 1,
        n + 2,
        n,
        n + 2,
        n + 3,
        n + 1,
        n + 4,
        n + 2,
        n + 2,
        n + 4,
        n + 3,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function leafMaterial() {
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.68,
  });
  // Approximate thin-leaf scattering using the shadowed incoming irradiance.
  // Brown branch vertices have no transmission.
  material.onBeforeCompile = (shader) => {
    const lights = T.ShaderChunk.lights_fragment_begin.replaceAll(
      "RE_Direct( directLight,",
      `{
        float leaf=smoothstep(.0,.045,diffuseColor.g-diffuseColor.r);
        float wrap=pow(max(0.,dot(-directLight.direction,geometryViewDir)),3.);
        float back=max(0.,-dot(directLight.direction,geometryNormal));
        reflectedLight.directDiffuse+=leaf*(.12+.66*wrap)*back*directLight.color*diffuseColor.rgb*vec3(1.35,1.,.42);
      }
      RE_Direct( directLight,`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_begin>",
      lights,
    );
  };
  return material;
}
