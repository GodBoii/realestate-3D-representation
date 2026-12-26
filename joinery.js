import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { planting } from "./planting.js";

const palettes = {
  pearl: [0xe0b887, 0x58a4a8, 0xfff9ed],
  saffron: [0x713724, 0x963c26, 0xe49366],
  canopy: [0xa36e40, 0x74804f, 0xf2e6ce],
  meridian: [0x493128, 0x192d41, 0x8e949a],
  haven: [0xc79160, 0x94735b, 0xf7ebd6],
};

// All furniture dimensions and clearances are in metres.
export function workshop(id, textures) {
  const scene = new T.Scene(),
    shell = new T.Group(),
    barriers = [],
    lamps = [],
    batches = new Map();
  scene.add(shell);
  const [timber, tone, paint] = palettes[id];
  const mat = (color, surface, roughness = 0.66) =>
    new T.MeshStandardMaterial({
      color,
      ...textures[surface],
      roughness,
      normalScale: new T.Vector2(0.32, 0.32),
    });
  const wood = mat(timber, "oak"),
    wall = mat(paint, "plaster"),
    linen = mat(0xfff8e9, "linen"),
    accent = mat(tone, "linen", 0.92),
    rug = mat(0xd9c5ab, "linen", 0.94),
    stone = mat(0xf6ebda, "stone", 0.35),
    dark = mat(0x292527, "stone", 0.18),
    gold = mat(0xd6a269, null, 0.29),
    glow = mat(0xffe1a8),
    porcelain = mat(0xfffff8, null, 0.2);
  gold.metalness = 0.68;
  glow.emissive.set(0xffbd69);
  const shrubs = planting(53);
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;void main(){float a=length(max(abs(v-.5)-.27,0.));gl_FragColor=vec4(.055,.026,.01,.4*(1.-smoothstep(.0,.235,a)));}`,
  });
  function part(m, g, x, y, z, angle = 0, roof = false) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = angle;
    if (roof) {
      shell.add(mesh);
      return mesh;
    }
    if (!batches.has(m)) batches.set(m, []);
    mesh.updateMatrix();
    g.applyMatrix4(mesh.matrix);
    batches.get(m).push(g);
  }
  function box(m, x, y, z, w, h, d, r = 0, angle = 0, roof = false) {
    const g = r
      ? new RoundedBoxGeometry(w, h, d, 2, r)
      : new T.BoxGeometry(w, h, d);
    if (m.map) {
      const { position: p, normal: n, uv } = g.attributes;
      for (let i = 0; i < p.count; i++) {
        const scale = m === accent || m === linen ? 1.2 : 0.43;
        uv.setXY(
          i,
          (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) * scale,
          (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) * scale,
        );
      }
    }
    return part(m, g, x, y, z, angle, roof);
  }
  function round(m, x, y, z, r, h, base = r) {
    part(m, new T.CylinderGeometry(r, base, h, 32), x, y, z);
  }
  function block(x, z, w, d) {
    barriers.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
    part(
      shade,
      new T.PlaneGeometry(w * 1.35 + 0.42, d * 1.35 + 0.42).rotateX(
        -Math.PI / 2,
      ),
      x,
      0.019,
      z,
    );
  }
  function light(x, z, h = 2.15) {
    round(gold, x, (3.3 + h) / 2, z, 0.015, 3.3 - h);
    round(gold, x, h, z, 0.12, 0.22, 0.24);
    round(glow, x, h - 0.115, z, 0.212, 0.024);
    if (lamps.length < 5) {
      const lamp = new T.PointLight(0xffca89, 3.2, 5);
      lamp.position.set(x, h - 0.2, z);
      scene.add(lamp);
      lamps.push(lamp);
    }
  }
  function plant(x, z, s = 1) {
    block(x, z, 0.54 * s, 0.54 * s);
    round(stone, x, 0.29 * s, z, 0.32 * s, 0.58 * s, 0.23 * s);
    round(dark, x, 0.58 * s, z, 0.296 * s, 0.016);
    shrubs.shrub(x, 0.57 * s, z, 1.12 * s, 0.53 * s, 135);
  }
  function screen(x, z, w, h = 3.3) {
    block(x, z, w, 0.09);
    for (let i = 0; i < w; i += 0.115)
      box(wood, x - w / 2 + i, h / 2, z, 0.065, h, 0.085);
    for (const y of [0.12, h - 0.12]) box(wood, x, y, z, w, 0.06, 0.09);
  }
  function sofa(x, z, w = 3) {
    block(x, z, w, 1);
    box(wood, x, 0.23, z, w, 0.34, 1, 0.065);
    box(accent, x, 0.64, z - 0.43, w, 0.72, 0.24, 0.1);
    for (const k of [-1, 1]) {
      box(accent, x + k * w * 0.24, 0.48, z + 0.04, w * 0.47, 0.25, 0.85, 0.11);
      box(linen, x + k * w * 0.23, 0.78, z - 0.23, w * 0.44, 0.53, 0.26, 0.12);
      box(accent, x + k * (w / 2 - 0.12), 0.56, z, 0.23, 0.55, 1, 0.09);
      box(
        accent,
        x + k * (w / 2 - 0.58),
        0.79,
        z,
        0.46,
        0.46,
        0.25,
        0.11,
        k * 0.25,
      );
    }
  }
  function lounge(x, z) {
    box(rug, x, 0.015, z + 0.9, 4, 0.024, 2.65);
    sofa(x, z);
    block(x, z + 1.52, 1.2, 0.85);
    round(wood, x, 0.23, z + 1.52, 0.32, 0.42);
    round(stone, x, 0.46, z + 1.52, 0.66, 0.075);
    box(dark, x - 0.18, 0.53, z + 1.46, 0.37, 0.065, 0.25, 0, 0.3);
    round(gold, x + 0.25, 0.6, z + 1.5, 0.07, 0.22, 0.11);
    plant(x - 2, z);
    light(x + 1.69, z + 0.3, 1.76);
  }
  function bed(x, z) {
    const low = id === "haven" ? 0.13 : 0.27;
    block(x, z, 2.5, 2.38);
    box(rug, x, 0.014, z + 0.54, 3.85, 0.022, 2.92);
    box(wood, x, low / 2, z, 2.5, low, 2.38, 0.055);
    box(wood, x, 0.71, z - 1.18, 4.2, 1.42, 0.15, 0.03);
    box(accent, x, 0.8, z - 1.08, 2.37, 1, 0.11, 0.05);
    box(linen, x, low + 0.21, z, 2.15, 0.42, 2.19, 0.11);
    box(linen, x, low + 0.45, z + 0.36, 2.24, 0.24, 1.59, 0.11);
    box(accent, x, low + 0.58, z + 0.8, 2.28, 0.055, 0.57, 0.025);
    for (const k of [-1, 1]) {
      for (let i = 0; i < 2; i++)
        box(
          i === 1 ? linen : rug,
          x + k * 0.52,
          low + 0.54 + i * 0.115,
          z - 0.76 + 0.14 * i,
          0.96,
          0.22,
          0.51,
          0.105,
          k * 0.06,
        );
      box(wood, x + k * 1.72, 0.32, z - 0.81, 0.7, 0.59, 0.62, 0.035);
      round(gold, x + k * 1.72, 0.78, z - 0.81, 0.08, 0.34, 0.16);
      round(glow, x + k * 1.72, 1.06, z - 0.81, 0.17, 0.34, 0.24);
      light(x + k * 1.72, z - 0.81, 1.72);
    }
  }
  function chair(x, z, angle, office = false) {
    const m = office ? accent : wood;
    box(m, x, 0.47, z, 0.55, 0.13, 0.58, 0.06, angle);
    box(
      m,
      x + Math.sin(angle) * 0.26,
      0.78,
      z + Math.cos(angle) * 0.26,
      0.56,
      office ? 0.7 : 0.49,
      0.12,
      0.06,
      angle,
    );
    if (office) {
      round(gold, x, 0.25, z, 0.045, 0.48);
      round(dark, x, 0.04, z, 0.31, 0.06);
    } else
      for (const a of [-0.19, 0.19])
        for (const b of [-0.19, 0.19])
          round(wood, x + a, 0.22, z + b, 0.027, 0.44);
  }
  function dining(x, z) {
    block(x, z, 2.16, 2.16);
    round(wood, x, 0.38, z, 0.19, 0.75, 0.32);
    round(stone, x, 0.78, z, 0.81, 0.07);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2,
        u = Math.sin(a),
        v = Math.cos(a);
      chair(x + u, z + v, a);
      round(porcelain, x + u * 0.55, 0.83, z + v * 0.55, 0.17, 0.025);
      round(
        gold,
        x + u * 0.42 + 0.18 * v,
        0.9,
        z + v * 0.42 - 0.18 * u,
        0.045,
        0.16,
      );
    }
    round(accent, x, 0.96, z, 0.09, 0.31, 0.14);
    light(x, z, 2);
  }
  function board(x, z, count) {
    block(x, z, 3.65, count * 1.08 + 0.4);
    box(dark, x, 0.78, z, 1.94, 0.12, count * 1.08, 0.055);
    for (const k of [-1, 1]) {
      box(wood, x, 0.36, z + k * count * 0.35, 1.45, 0.72, 0.24);
      for (let i = 0; i < count; i++) {
        const b = z + (i - (count - 1) / 2) * 1.08;
        chair(x + k * 1.39, b, (k * Math.PI) / 2, true);
        box(wood, x + k * 0.64, 0.849, b, 0.46, 0.017, 0.64, 0.008);
        box(linen, x + k * 0.64, 0.863, b, 0.29, 0.014, 0.4);
        round(porcelain, x + k * 0.46, 0.91, b + 0.25, 0.06, 0.14);
      }
    }
    for (let i = 0; i < count; i++)
      box(glow, x, 2.7, z + (i - (count - 1) / 2) * 1.08, 2.9, 0.05, 0.04);
  }
  function counter(x, z, w = 3) {
    block(x, z, w, 0.82);
    box(wood, x, 0.51, z, w, 0.99, 0.8);
    box(stone, x, 1.04, z, w + 0.12, 0.09, 0.9, 0.03);
    for (let a = -w / 2; a < w / 2; a += 0.49)
      box(gold, x + a, 0.58, z + 0.41, 0.018, 0.79, 0.018);
    for (let j = -1; j <= 1; j++)
      round(j ? dark : porcelain, x + j * 0.28, 1.21, z, 0.09, 0.24, 0.12);
    light(x, z);
  }
  function tub(x, z) {
    block(x, z, 2.34, 1.2);
    box(porcelain, x, 0.37, z, 2.34, 0.7, 1.2, 0.29);
    box(mat(0x8bbfc1, null, 0.14), x, 0.722, z, 2.05, 0.012, 0.9, 0.006);
    round(gold, x + 0.88, 0.56, z - 0.63, 0.035, 1.12);
    box(gold, x + 0.88, 1.1, z - 0.48, 0.07, 0.065, 0.39, 0.03);
  }
  function finish() {
    scene.add(shrubs.mesh());
    for (const [material, parts] of batches) {
      const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
      const mesh = new T.Mesh(mergeGeometries(flat), material);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    batches.clear();
  }
  return {
    scene,
    shell,
    lamps,
    barriers,
    wall,
    wood,
    linen,
    accent,
    stone,
    gold,
    glow,
    dark,
    mat,
    part,
    box,
    round,
    block,
    light,
    plant,
    screen,
    sofa,
    lounge,
    bed,
    board,
    counter,
    dining,
    tub,
    finish,
    shrubs,
  };
}
