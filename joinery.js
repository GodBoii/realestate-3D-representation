import { upholstery } from "./upholstery.js";
import { weave } from "./finishes.js";
import { reflection } from "./reflections.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { planting } from "./planting.js";

const palettes = {
  folio: [0x60362b, 0x216262, 0xffefd4],
  sol: [0xaa6238, 0x356653, 0xf5dfbb],
  lotus: [0xb57244, 0xa4462a, 0xffebc6],
  indigo: [0x5a382a, 0x223f86, 0xffefde],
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
  for (const m of [linen, rug, accent]) weave(m);
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;void main(){float a=length(max(abs(v-.5)-.27,0.));gl_FragColor=vec4(.055,.026,.01,.25*(1.-smoothstep(.0,.235,a)));}`,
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
      0.031,
      z,
    );
  }
  function light(x, z, h = 2.15, bedside = false) {
    if (!bedside) {
      round(gold, x, (3.3 + h) / 2, z, 0.015, 3.3 - h);
      round(gold, x, h, z, 0.12, 0.22, 0.24);
      round(glow, x, h - 0.115, z, 0.212, 0.024);
      round(gold, x, 3.275, z, 0.086, 0.05);
      round(dark, x, h - 0.1, z, 0.245, 0.012);
    }
    if (lamps.length < 6) {
      const lamp = new T.PointLight(0xffca89, 3.2, 5);
      lamp.position.set(x, h - (bedside ? 0 : 0.2), z + (bedside ? 0.28 : 0));
      lamp.userData.power = bedside ? 0.44 : 1;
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
  const { sofa, bed } = upholstery({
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
  });
  function lounge(x, z) {
    box(rug, x, 0.015, z + 0.9, 4, 0.024, 2.65);
    sofa(x, z);
    block(x, z + 1.52, 1.2, 0.85);
    round(wood, x, 0.23, z + 1.52, 0.32, 0.42);
    round(gold, x, 0.422, z + 1.52, 0.646, 0.012);
    round(stone, x, 0.46, z + 1.52, 0.66, 0.064);
    round(stone, x, 0.496, z + 1.52, 0.651, 0.008, 0.66);
    for (const [y, angle, binding] of [
      [0.502, 0.3, dark],
      [0.549, 0.13, accent],
    ]) {
      for (const h of [0, 0.043])
        box(
          binding,
          x - 0.18,
          y + h,
          z + 1.46,
          0.37,
          0.004,
          0.25,
          0.002,
          angle,
        );
      box(
        linen,
        x - 0.18,
        y + 0.021,
        z + 1.46,
        0.363,
        0.039,
        0.24,
        0.002,
        angle,
      );
    }
    // A thrown ceramic vase with a narrow lip and a spray of dried stems.
    const profile = [
      [0, 0],
      [0.07, 0],
      [0.085, 0.013],
      [0.112, 0.095],
      [0.104, 0.138],
      [0.043, 0.194],
      [0.035, 0.235],
      [0.039, 0.243],
      [0.031, 0.243],
      [0.026, 0.231],
      [0.031, 0.188],
    ];
    part(
      stone,
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        40,
      ),
      x + 0.25,
      0.5,
      z + 1.5,
    );
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        reach = 0.08 + 0.019 * i;
      const stem = new T.QuadraticBezierCurve3(
        new T.Vector3(0, 0.21, 0),
        new T.Vector3(0, 0.36, 0),
        new T.Vector3(
          Math.cos(a) * reach,
          0.48 + 0.125 * Math.sin(i * 4),
          Math.sin(a) * reach,
        ),
      );
      part(
        wood,
        new T.TubeGeometry(stem, 10, 0.002, 4),
        x + 0.25,
        0.5,
        z + 1.5,
      );
      for (let j = 0; j < 7; j++) {
        const v = stem.getPoint(1 - j * 0.047);
        const bud = new T.SphereGeometry(0.014, 6, 4)
          .scale(0.6, 1.6, 0.68)
          .rotateZ(Math.sin(a + j * 3));
        part(i % 3 ? rug : gold, bud, x + 0.25 + v.x, 0.5 + v.y, z + 1.5 + v.z);
      }
    }
    plant(x - 2, z);
    light(x + 1.69, z + 0.3, 1.76);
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
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 0.4;
        box(
          dark,
          x + 0.14 * Math.sin(a),
          0.104,
          z + 0.14 * Math.cos(a),
          0.042,
          0.044,
          0.32,
          0.012,
          a,
        );
        round(
          dark,
          x + 0.284 * Math.sin(a),
          0.045,
          z + 0.284 * Math.cos(a),
          0.046,
          0.09,
        );
      }
      for (const k of [-1, 1]) {
        const armX = x + k * 0.29 * Math.cos(angle),
          armZ = z - k * 0.29 * Math.sin(angle);
        box(gold, armX, 0.59, armZ, 0.027, 0.245, 0.027);
        box(dark, armX, 0.715, armZ, 0.068, 0.045, 0.39, 0.018, angle);
      }
      for (let j = 0; j < 5; j++)
        box(
          accent,
          x + 0.19 * Math.sin(angle),
          0.603 + j * 0.107,
          z + 0.19 * Math.cos(angle),
          0.49,
          0.106,
          0.069,
          0.031,
          angle,
        );
    } else {
      box(linen, x, 0.557, z, 0.513, 0.078, 0.5, 0.035, angle);
      for (const a of [-0.19, 0.19])
        for (const b of [-0.19, 0.19])
          round(wood, x + a, 0.22, z + b, 0.027, 0.44);
    }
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
    for (let j = 0; j < 4; j++) {
      const a = (Math.PI * j) / 2;
      for (const k of [-1, 1])
        box(
          gold,
          x + 0.53 * Math.sin(a) + k * 0.205 * Math.cos(a),
          0.825,
          z + 0.53 * Math.cos(a) - k * 0.205 * Math.sin(a),
          0.012,
          0.012,
          0.22,
          0.005,
          a,
        );
      box(
        linen,
        x + 0.55 * Math.sin(a),
        0.856,
        z + 0.55 * Math.cos(a),
        0.086,
        0.021,
        0.205,
        0.009,
        a,
      );
    }
    shrubs.shrub(x, 1.07, z, 0.34, 0.21, 18);
    round(accent, x, 0.96, z, 0.09, 0.31, 0.14);
    light(x, z, 2);
  }
  function board(x, z, count) {
    block(x, z, 3.65, count * 1.08 + 0.4);
    box(dark, x, 0.78, z, 1.94, 0.12, count * 1.08, 0.055);
    reflection(shell, "floor", 1.87, count * 1.08 - 0.09, x, 0.842, z);
    box(gold, x, 0.742, z, 1.95, 0.014, count * 1.08, 0.006);
    for (const a of [-1, 1]) {
      box(gold, x + a * 1.1, 2.76, z, 0.038, 0.065, count * 1.08);
      for (const k of [-1, 1])
        box(
          gold,
          x + a * 1.1,
          2.99,
          z + k * (count - 1) * 0.54,
          0.014,
          0.62,
          0.014,
        );
    }
    for (const k of [-1, 1]) {
      box(wood, x, 0.36, z + k * count * 0.35, 1.45, 0.72, 0.24);
      for (let i = 0; i < count; i++) {
        const b = z + (i - (count - 1) / 2) * 1.08;
        chair(x + k * 1.39, b, (k * Math.PI) / 2, true);
        box(wood, x + k * 0.64, 0.849, b, 0.46, 0.017, 0.64, 0.008);
        box(linen, x + k * 0.64, 0.863, b, 0.29, 0.014, 0.4);
        round(porcelain, x + k * 0.46, 0.913, b + 0.25, 0.06, 0.14);
        round(dark, x + k * 0.46, 0.985, b + 0.25, 0.052, 0.003);
        box(gold, x + k * 0.64, 0.876, b + 0.167, 0.175, 0.012, 0.012, 0.005);
        box(dark, x, 0.85, b, 0.176, 0.018, 0.35, 0.008);
        for (let a = 0; a < 4; a++)
          box(gold, x, 0.863, b + a * 0.038 - 0.06, 0.114, 0.007, 0.012);
      }
    }
    for (let i = 0; i < count; i++)
      box(glow, x, 2.7, z + (i - (count - 1) / 2) * 1.08, 2.9, 0.05, 0.04);
  }
  function counter(x, z, w = 3) {
    block(x, z, w, 0.82);
    box(wood, x, 0.51, z, w, 0.99, 0.8);
    box(stone, x, 1.04, z, w + 0.12, 0.09, 0.9, 0.03);
    box(dark, x, 0.085, z, w + 0.025, 0.17, 0.82);
    box(glow, x, 0.971, z + 0.407, w, 0.015, 0.018);
    for (let j = 0; j < w - 0.05; j += 0.065)
      box(wood, x - w / 2 + j + 0.03, 0.56, z + 0.42, 0.04, 0.78, 0.05);
    for (let a = -w / 2; a < w / 2; a += 0.49)
      box(gold, x + a, 0.58, z + 0.455, 0.018, 0.79, 0.018);
    for (let j = -1; j <= 1; j++)
      round(j ? dark : porcelain, x + j * 0.28, 1.21, z, 0.09, 0.24, 0.12);
    for (let j = 0; j < 6; j++)
      round(
        j % 2 ? gold : porcelain,
        x + w * 0.33,
        1.1 + j * 0.036,
        z,
        0.174,
        0.038,
        0.12,
      );
    shrubs.shrub(x, 1.32, z, 0.42, 0.27, 22);
    light(x, z);
  }
  function tub(x, z) {
    block(x, z, 2.34, 1.2);
    const rim = new T.LatheGeometry(
      [
        [0, 0.04],
        [0.78, 0.04],
        [0.91, 0.12],
        [1, 0.62],
        [1, 0.686],
        [0.978, 0.713],
        [0.927, 0.709],
        [0.9, 0.681],
        [0.84, 0.3],
        [0, 0.25],
      ].map((p) => new T.Vector2(...p)),
      72,
    );
    rim.scale(1.17, 1, 0.6);
    part(porcelain, rim, x, 0, z);
    const bath = new T.CylinderGeometry(1, 1, 0.012, 64);
    bath.scale(1.038, 1, 0.53);
    part(mat(0x6faaa9, null, 0.12), bath, x, 0.591, z);
    for (let i = 0; i < 3; i++) {
      const a = x - 0.59 + i * 0.156;
      round(i === 1 ? porcelain : dark, a, 0.785, z - 0.505, 0.062, 0.202);
      round(gold, a, 0.91, z - 0.505, 0.031, 0.048);
    }
    box(wood, x - 0.445, 0.714, z - 0.49, 0.57, 0.046, 0.24, 0.017);
    for (const u of [-1, 1])
      box(linen, x + 0.52, 0.75, z + u * 0.24, 0.25, 0.085, 0.58, 0.038);

    round(gold, x + 0.88, 0.56, z - 0.63, 0.035, 1.12);
    box(gold, x + 0.88, 1.1, z - 0.48, 0.07, 0.065, 0.39, 0.03);
  }
  function finish() {
    // Register indirect sources after the six local lamp slots are filled.
    for (const source of scene.children)
      if (source.isRectAreaLight) lamps.push(source);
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
