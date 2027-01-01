import * as T from "three";

// A grazing-angle fibre lobe keeps dark linen from reading as leather.
// Filter the crossing yarns out before they become smaller than a pixel.
export function linen(textures, color, options = {}) {
  const material = new T.MeshPhysicalMaterial({
    ...textures.linen,
    color,
    roughness: 0.94,
    normalScale: new T.Vector2(0.48, 0.48),
    sheen: 0.43,
    sheenColor: new T.Color(color).lerp(new T.Color(0xfff6e6), 0.29),
    sheenRoughness: 0.76,
    ...options,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #include <map_fragment>
      #ifdef USE_MAP
        vec2 yarn=vMapUv*vec2(147.,183.);
        vec2 visible=1.-smoothstep(vec2(.15),vec2(.55),fwidth(yarn));
        vec2 rib=cos(6.2831853*yarn)*visible;
        diffuseColor.rgb*=1.+.075*(rib.x+rib.y)+.042*rib.x*rib.y;
      #endif`,
    );
  };
  return material;
}

// Trace the actual perimeter of a pinched pillow or a box seat with welting.
export function welt(w, h, depth, seat = false) {
  const points = [];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const round = (t) =>
      Math.sign(t) * Math.pow(Math.abs(t), seat ? 0.14 : 0.23);
    const u = round(Math.cos(a)),
      v = round(Math.sin(a));
    if (seat) points.push(new T.Vector3(u * w * 0.49, depth, v * h * 0.49));
    else
      points.push(
        new T.Vector3(
          u * w * 0.501 * (1 - 0.056 * v * v),
          v * h * 0.501 * (1 - 0.062 * u * u),
          0.014 * Math.sin(u * 19 + v * 5) * Math.pow(Math.abs(v), 5),
        ),
      );
  }
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(points, true),
    100,
    0.005,
    5,
    true,
  );
}

// A folded, softly quilted duvet with a turned-over top edge and side falls.
export function bedding() {
  const g = new T.PlaneGeometry(1, 1, 104, 64);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const s = (u - 0.5) * 4.24,
      t = 1.385 - (1 - v) * 3.38;
    const side = Math.max(0, Math.abs(s) - 1.48),
      foot = Math.max(0, -t - 1.27);
    const bend = Math.min(Math.PI / 2, side / 0.19);
    const turn = Math.min(Math.PI / 2, foot / 0.205);
    const sideDrop = 0.19 * (1 - Math.cos(bend)) + Math.max(0, side - 0.298);
    const footDrop = 0.205 * (1 - Math.cos(turn)) + Math.max(0, foot - 0.322);
    const fold =
      0.014 * Math.sin(t * 9 + 3 * s) +
      0.009 * Math.cos(18 * s + 3 * t) +
      0.005 * Math.sin(t * 37 + s * 14);
    const seam =
      0.012 * Math.pow(Math.cos(s * 6.2), 16) +
      0.009 * Math.pow(Math.cos(t * 6.2), 14);
    const edge = 0.071 * Math.exp(-Math.pow((v - 0.93) * 21, 2));
    const y =
      0.917 +
      fold +
      edge -
      seam -
      Math.pow(sideDrop ** 4 + footDrop ** 4, 0.25);
    p.setXYZ(
      i,
      Math.sign(s) *
        (Math.min(Math.abs(s), 1.48) + (0.19 + fold) * Math.sin(bend)),
      y,
      0.36 -
        Math.max(t, -1.27) +
        (0.205 + fold) * Math.sin(turn) +
        0.025 * Math.cos(4 * s + v) +
        foot * 0.035 * Math.sin(23 * s),
    );
    uv.setXY(i, s * 1.8, t * 1.8);
  }
  g.computeVertexNormals();
  return g;
}
