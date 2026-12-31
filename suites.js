import { retail } from "./retail.js";
import { podium } from "./location.js";
import { details } from "./room-details.js";
import { floorFinish, contactLayer } from "./finishes.js";
import { reflection } from "./reflections.js";
import { poolWater } from "./shared-floor.js";
import * as T from "three";
import { workshop } from "./joinery.js";

export const specials = {
  indigo: { 1: "Art lobby", 16: "Sunset bar" },
  sol: { 1: "Palm lounge", 12: "Roof garden" },
  lotus: { 1: "Pottery market", 6: "Garden café" },
  folio: { 1: "Bookshop", 5: "Reading café" },
  pearl: { 1: "Reception", 21: "Infinity pool" },
  saffron: { 1: "Courtyard restaurant", 7: "Sunset bar" },
  canopy: { 1: "Garden lobby", 18: "Roof garden" },
  meridian: { 1: "Exchange lobby", 36: "Directors’ club" },
  haven: { 1: "Tea house", 18: "Skybridge", 19: "Sky spa" },
};
export const featured = {
  folio: 2,
  sol: 1,
  lotus: 3,
  indigo: 10,
  pearl: 21,
  saffron: 1,
  canopy: 12,
  meridian: 34,
  haven: 18,
};

export function fitOut(b, level, textures, sky) {
  const { id } = b,
    kit = workshop(id, textures);
  const {
    scene,
    shell,
    barriers,
    box,
    round,
    part,
    block,
    wall,
    wood,
    accent,
    stone,
    linen,
    gold,
    dark,
    glow,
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
    shrubs,
  } = kit;
  const rooms = [],
    open = specials[id][level];
  const pool = id === "pearl" && level === 21,
    court = id === "saffron" && level === 1;
  const bridge = id === "haven" && [18, 19].includes(level);
  const outdoor =
    pool || court || open === "Roof garden" || open === "Sunset bar";
  const width = bridge ? 24 : id === "haven" ? 10 : id === "meridian" ? 20 : 18;
  const X = width / 2,
    Z = 6;
  const room = (name, x, z, tx = x, tz = z - 4) =>
    rooms.push({ name, x, z, yaw: Math.atan2(x - tx, z - tz) });
  function partition(x, z, w, d) {
    block(x, z, w, d);
    box(wall, x, 1.65, z, w, 3.3, d);
    box(wood, x, 0.09, z, w + 0.04, 0.18, d + 0.04);
    box(gold, x, 3.06, z, w + 0.02, 0.035, d + 0.02);
  }
  function glass(x, z, w, angle = 0, h = 3.3) {
    const m = kit.mat(0x9ccbd8, null, 0.09);
    m.transparent = true;
    m.opacity = 0.105;
    m.depthWrite = false;
    box(m, x, h / 2, z, w, h, 0.018, 0, angle);
    const edge = id === "meridian" ? gold : dark;
    for (const y of [0.06, h - 0.055])
      box(edge, x, y, z, w, 0.065, 0.08, 0, angle);
    const n = Math.ceil(w / 1.9);
    for (let i = 0; i <= n; i++) {
      const u = -w / 2 + (w * i) / n;
      box(
        edge,
        x + Math.cos(angle) * u,
        h / 2,
        z - Math.sin(angle) * u,
        0.055,
        h,
        0.11,
        0,
        angle,
      );
    }
  }
  const planks = id === "haven" || id === "canopy";
  const surface = floorFinish(planks ? wood : stone, planks);
  function slab(x, z, w, d, roof = true) {
    box(dark, x, -0.16, z, w, 0.29, d);
    box(surface, x, -0.04, z, w, 0.08, d);
    if (roof) {
      box(wall, x, 3.38, z, w, 0.16, d, 0, 0, true);
      for (const k of [-1, 1])
        box(
          glow,
          x,
          3.28,
          z + k * (d / 2 - 0.32),
          w - 0.5,
          0.04,
          0.05,
          0,
          0,
          true,
        );
    }
  }
  function arch(x, z) {
    block(x, z, 0.38, 0.38);
    box(wall, x, 1.2, z, 0.38, 2.4, 0.38);
    box(stone, x, 0.15, z, 0.51, 0.3, 0.51);
    box(stone, x, 2.31, z, 0.49, 0.13, 0.49);
  }
  if (!bridge) {
    slab(0, 0, width, 12, !outdoor && id !== "canopy");
    if (id === "canopy" && !outdoor)
      box(wall, 0, 3.38, 2, width, 0.16, 8, 0, 0, true);
    glass(0, -Z, width, 0, outdoor || id === "canopy" ? 1.08 : 3.3);
    if (!outdoor) partition(0, Z, width, 0.15);
    else glass(0, Z, width, 0, 1.08);
    for (const k of [-1, 1])
      glass(k * X, 0, 12, Math.PI / 2, outdoor ? 1.08 : 3.3);
  }
  let water;
  if (!pool)
    reflection(
      shell,
      "floor",
      bridge ? 23.93 : width - 0.04,
      bridge ? 3.53 : 11.96,
      0,
      0.003,
      0,
      { surface, planks },
    );
  if (pool) {
    water = poolWater(sky, -0.05);
    water.uniforms.time = reflection(
      shell,
      "water",
      10.84,
      4.99,
      0,
      0.221,
      -2.48,
      { oval: true },
    );
    for (const [r, h, m] of [
      [1, 0.2, stone],
      [0.96, 0.216, water],
    ]) {
      const oval = new T.CylinderGeometry(1, 1, h, 96);
      oval.scale(5.65 * r, 1, 2.6 * r);
      part(m, oval, 0, h / 2, -2.48);
    }
    for (let i = -5; i <= 5; i++)
      block(i, -2.48, 1.12, 5.25 * Math.sqrt(1 - (i / 5.75) ** 2));
    for (const k of [-1, 1]) {
      const x = k * 5.65;
      for (const a of [-1, 1])
        for (const c of [-1, 1])
          box(wood, x + a * 1.65, 1.42, 3.15 + c * 1.41, 0.1, 2.84, 0.1);
      box(linen, x, 2.86, 3.15, 3.7, 0.16, 3.16, 0.065, 0, true);
      for (const a of [-1, 1])
        box(linen, x + a * 1.59, 1.42, 3.93, 0.19, 2.8, 1.28, 0.075);
      box(wood, x, 0.24, 3.65, 3, 0.44, 1.64, 0.06);
      box(linen, x, 0.54, 3.65, 3, 0.22, 1.7, 0.1);
      block(x, 3.65, 3, 1.7);
      for (const a of [-1, 1])
        box(accent, x + a * 0.63, 0.85, 4.17, 1.12, 0.51, 0.3, 0.13);
      plant(k * 7.55, -2.7, 1.9);
      round(wood, k * 7.55, 2, -2.7, 0.13, 4, 0.25);
      shrubs.palm(k * 7.55, 4, -2.7);
    }
    room("Infinity pool", -2.85, 4.8, 1.2, -2);
    room("Cabana", 3.6, 1.12, 5.6, 3.6);
    room("Sun deck", -6.63, 0.12, -2, -2);
  } else if (court) {
    for (const z of [-3.8, 2.35]) {
      for (let x = -8; x <= 8; x += 4) {
        arch(x, z);
        if (x < 8) {
          part(
            wall,
            new T.TorusGeometry(2, 0.19, 10, 40, Math.PI),
            x + 2,
            2.3,
            z,
          );
          light(x + 2, z, 2.57);
        }
      }
    }
    for (const k of [-1, 1]) {
      box(wall, k * 6, 4.49, 0, 5.9, 0.22, 11.8, 0, 0, true);
      for (const z of [-0.85, 4.23]) dining(k * 6, z);
      plant(k * 8.4, -4.9, 1.45);
    }
    for (let i = -11; i <= 11; i++)
      for (let j = -7; j <= 7; j++)
        box(
          accent,
          i * 0.75,
          0.004,
          j * 0.75,
          0.24,
          0.006,
          0.24,
          0,
          Math.PI / 4,
        );
    round(stone, 0, 0.26, -0.7, 1.28, 0.5);

    block(0, -0.7, 2.65, 2.65);
    shrubs.tree(0, 0.48, -0.7, 3.95, 2.46);
    shrubs.shrub(0, 0.51, -0.7, 0.69, 1.15, 68);
    room("Courtyard", 2.4, 5.3, -0.4, -1);
    room("Dining arcade", -3, 1.4, -6, -1);
    room("Lantern terrace", 3, -3, 6, 0);
  } else if (bridge) {
    for (const k of [-1, 1]) {
      slab(k * 8, 0, 8, 12);
      glass(k * 8, -6, 8);
      glass(k * 12, 0, 12, Math.PI / 2);
      partition(k * 8, 6, 8, 0.16);
      for (const a of [-1, 1]) {
        glass(k * 4, a * 3.9, 4.2, Math.PI / 2);
        block(k * 4, a * 3.9, 0.1, 4.2);
      }
      screen(k * 8, -5.4, 5.5);
    }
    slab(0, 0, 8, 3.6);
    for (const k of [-1, 1]) {
      glass(0, k * 1.8, 8);
      block(0, k * 3.9, 8, 4.2);
      box(glow, 0, 0.1, k * 1.71, 8, 0.04, 0.06);
    }
    if (level === 18) bed(-8, -3.84);
    else tub(-8, -3.4);
    lounge(8, -3.35);
    dining(8, 3.2);
    plant(-11, 4, 1.42);
    screen(-6, 2.3, 3);
    room(level === 18 ? "Corner suite" : "Onsen bath", -6.1, 0.7, -8, -3.6);
    room("Glass bridge", -3.7, 0, 8, 0);
    room("Tea lounge", 9.75, 0.9, 8, -3);
    room("Private dining", 5.3, 1.4, 8, 3);
  } else if (id === "lotus" || id === "folio") {
    retail(kit, id, level, open, room);
  } else if (open) {
    const w = X * 0.58;
    if (outdoor && id === "canopy") {
      for (const k of [-1, 1]) shrubs.tree(5 * k, 0.7, -5.1, 2.85, 1.47);
    }
    if (outdoor) {
      for (let i = -7; i <= 7; i += 2) plant(i, -5.1, 1.25);
      for (let i = -7; i <= 7; i += 0.35)
        box(wood, i, 3.36, -1, 0.13, 0.18, 5, 0, 0, true);
    } else screen(0, -5.72, width - 0.6);
    if (id === "sol" && level === 1) {
      for (const side of [-1, 1]) {
        const x = side * 3.32;
        block(x, -4.64, 0.85, 0.85);
        round(stone, x, 0.36, -4.64, 0.44, 0.72, 0.32);
        round(wood, x, 1.42, -4.64, 0.085, 2, 0.14);
        shrubs.palm(x, 2.38, -4.64);
      }
    }
    counter(0, -3.54, Math.min(4, X * 0.74));
    if (id === "haven") dining(-2.64, 2.4);
    else lounge(-w, -2.8);
    if (id === "meridian" && level === 36) board(5, -1.2, 4);
    else dining(w, 1.2);
    for (const k of [-1, 1]) plant(k * (X - 0.8), 4.95, 1.4);
    room(open, 0, 4.4);
    room(
      id === "haven" ? "Tatami dining" : "Lounge",
      id === "haven" ? -2 : -w + 1,
      id === "haven" ? 4.9 : 2.45,
      -w,
      -2,
    );
    room(level === 36 ? "Meeting room" : "Dining", w - 1, 4.55, w, 1);
  } else if (id === "meridian") {
    glass(-3, 1.6, 8.8, Math.PI / 2);
    block(-3, 1.6, 0.18, 8.8);
    partition(3, -1.6, 0.18, 8.8);
    board(0, -0.7, 6);
    board(6.36, -2, 3);
    lounge(-6.5, -4.55);
    counter(-6.5, 2.4, 4);
    screen(-6.5, 2, 4.2);
    counter(6.7, 4.82);
    plant(9, -5);
    plant(-9, 5);
    room("Boardroom", 1.49, 5.2, 0, -2);
    room("Partners’ lounge", -5, 0.32, -6.6, -4.2);
    room("Studio", 5.12, 1.6, 6.4, -2);
    room("Coffee bar", -6.5, 5.12, -6.5, 2.4);
  } else if (id === "canopy") {
    for (const k of [-1, 1]) {
      partition(k * 3.2, 2, 0.16, 4.6);
      glass(k * 6.5, -2, 5);
      block(k * 6.5, -2, 5, 0.08);
      for (let j = 0; j < 4; j++) {
        const x = k * (2.7 + j * 1.68);
        plant(x, -5.44, 1.05 + j * 0.09);
      }
    }
    sofa(0, -4.99, 3.36);
    round(wood, 0, 0.215, -3.46, 0.355, 0.42, 0.42);
    round(stone, 0, 0.458, -3.46, 0.58, 0.068);
    round(dark, 0, 0.508, -3.46, 0.29, 0.032);
    for (const k of [-1, 1]) {
      round(linen, k * 0.13, 0.588, -3.46, 0.076, 0.13);
      round(dark, k * 0.13, 0.654, -3.46, 0.063, 0.004);
    }
    block(0, -3.46, 1.15, 1.15);
    bed(-6, 0.06);
    lounge(0.2, 0.03);
    dining(6, 1.14);
    counter(6, 4.94, 4);
    room("Private terrace", -3.9, -2.55, 0, -5);
    room("Living room", 1.57, 4.5, 0, 0);
    room("Garden bedroom", -4.6, 3.7, -6, 0);
    room("Kitchen & dining", 4.33, -0.89, 6.1, 3.55);
  } else if (id === "haven") {
    screen(-2.6, -5.5, 4);
    bed(-2.32, -3.99);
    partition(0, -3.12, 0.15, 5.76);
    tub(2.6, -4);
    screen(2.6, -2.63, 3);
    sofa(-2.4, 2.8);
    dining(2.67, 3.23);
    plant(4.12, -0.4);
    room("Tatami suite", -1.25, 0.38, -2.32, -4);
    room("Soaking room", 0.68, -2.95, 2.6, -4);
    room("Tea table", 0.54, 1.3, 2.7, 3.3);
  } else {
    const split = id === "pearl" ? 2 : -2,
      k = id === "pearl" ? 1 : -1;
    partition(split, -1.5, 0.18, 9);
    partition(k * 6.6, 0.42, 4.8, 0.18);
    screen(k * 5.54, -5.6, 5.7);
    bed(k * 5.54, -4.13);
    tub(k * 6.55, 1.83);
    lounge(-k * 4.7, -4.25);
    if (id === "indigo") {
      for (let j = 0; j < 7; j++) {
        const x = 7.1 + 0.43 * Math.cos(j * 2.4),
          z = -3.4 + 0.43 * Math.sin(j * 2.4),
          y = 2.1 + 0.14 * j;
        round(gold, x, (3.3 + y) / 2, z, 0.01, 3.3 - y);
        round(glow, x, y, z, 0.13, 0.22, 0.09);
      }
      light(7, -3.4, 2, true);
    }
    dining(-k * 5.66, 2.81);
    counter(-k * 0.42, -4.85, 3.3);
    if (id === "saffron") {
      for (let i = 0; i < 3; i++) arch(-0.4 + i * 4, 0.3);
      for (let i = 0; i < 2; i++)
        part(
          wall,
          new T.TorusGeometry(2, 0.17, 10, 36, Math.PI),
          1.6 + i * 4,
          2.27,
          0.3,
        );
    } else for (const j of [-8, -7.5, -7]) plant(j, 5);
    room(
      id === "pearl" ? "Ocean salon" : "Guest salon",
      -k * 2.83,
      0.74,
      -k * 4.7,
      -4.2,
    );
    room("King suite", k * 3.56, -0.08, k * 5.54, -4);
    room("Bath", k * 4.98, 4.7, k * 6.5, 1.8);
    room("Breakfast room", -k * 2.63, 4.3, -k * 5.66, 2.81);
  }
  if (id !== "lotus" && id !== "folio")
    details(kit, id, level, X, outdoor, bridge);
  kit.finish();
  // The outside camera and the Cycles floor must face the same skyline.
  const turn = id === "pearl" ? Math.PI / 2 : id === "meridian" ? -2.35 : 0;
  const origin = new T.Vector3(
    b.x + (id === "haven" && !bridge ? -12 : 0),
    4 * (level - 1) - podium + (pool ? 4.38 : 0.58),
    b.z,
  );
  contactLayer(scene, barriers, width, bridge);
  const clear = (x, z, padding = 0.19) =>
    Math.abs(x) < X - 0.23 &&
    Math.abs(z) < Z - 0.23 &&
    !barriers.some(
      ([a, b, c, d]) =>
        x > a - padding &&
        x < b + padding &&
        z > c - padding &&
        z < d + padding,
    );
  return { ...kit, turn, origin, rooms, width, clear, outdoor, bridge, water };
}
