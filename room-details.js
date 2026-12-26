import * as T from "three";
import { reflection } from "./reflections.js";

// Secondary architectural details share the furniture batches and material palette.
export function details(kit, id, level, X, outdoor, bridge) {
  const {
    box,
    part,
    round,
    mat,
    wood,
    dark,
    stone,
    linen,
    gold,
    glow,
    accent,
    shell,
    shrubs,
    lamps,
    scene,
  } = kit;
  const silk = linen.clone();
  silk.side = T.DoubleSide;
  silk.color.set(0xe6d6be);
  function drape(x, z, w, rotation = 0, h = 3.24) {
    const g = new T.PlaneGeometry(w, h, 96, 12);
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i),
        t = u * w * 32 + 0.45 * Math.sin(v * 4 + u * 3);
      p.setXYZ(
        i,
        p.getX(i) * (1.05 - 0.09 * v),
        p.getY(i) + 0.019 * (1 - v) * Math.cos(t),
        0.084 * Math.cos(t) + 0.018 * Math.sin(2 * t + v),
      );
      uv.setXY(i, u * w * 1.6, v * h);
    }
    g.computeVertexNormals();
    part(silk, g, x, h / 2 + 0.035, z, rotation);
  }
  function wash(x, y, z, power = 0.57) {
    if (lamps.length >= 6) return;
    const point = new T.PointLight(0xffd394, 1, 4.8);
    point.position.set(x, y, z);
    point.userData.power = power;
    lamps.push(point);
    scene.add(point);
  }
  function shelf(x, z, w) {
    box(wood, x, 1.48, z, w, 2.92, 0.16);
    for (let j = 0; j < 4; j++) {
      const y = 0.48 + j * 0.637;
      box(wood, x, y, z + 0.14, w, 0.049, 0.32);
      box(glow, x, y - 0.03, z + 0.26, w - 0.09, 0.008, 0.013);
      for (let i = 0; i < 6; i++) {
        const a = x + (0.11 + i * 0.116) * w - w * 0.44;
        const h = 0.24 + 0.11 * Math.cos(j * 34 + i * 7.3);
        if (i < 3) {
          box(
            [dark, linen, accent][(i + j) % 3],
            a,
            y + 0.03 + h / 2,
            z + 0.176,
            0.098,
            h,
            0.17,
            0,
            0.08 * i,
          );
          box(gold, a, y + h * 0.72, z + 0.269, 0.074, 0.013, 0.018);
        } else if (i === 5) {
          round(
            j % 2 ? stone : dark,
            a,
            y + 0.153,
            z + 0.18,
            0.08,
            0.26,
            0.124,
          );
          round(gold, a, y + 0.32, z + 0.18, 0.048, 0.08);
        }
      }
    }
  }
  function relief(x, z, w) {
    box(gold, x, 1.91, z, w, 0.99, 0.072);
    box(wood, x, 1.91, z + 0.048, w - 0.04, 0.95, 0.03);
    for (let j = 0; j < 43; j++) {
      const f = j / 42,
        h = 0.12 + 0.31 * (1 + Math.sin(10 * f + level) * Math.cos(f * 4));
      box(
        j % 4 ? gold : accent,
        x + (f - 0.5) * w * 0.87,
        1.91,
        z + 0.09,
        w / 70,
        h,
        0.085,
        0.004,
      );
    }
  }
  if (!outdoor) {
    if (id !== "meridian") {
      for (const k of [-1, 1]) {
        drape(k * (X - 0.24), -5.16, 1.26, Math.PI / 2);
        drape(k * (X - 0.24), 5.16, 1.26, Math.PI / 2);
        if (id !== "canopy") drape(k * (X - 1.12), -5.8, 1.6);
      }
    }
    if (level === 1) {
      if (id === "canopy") {
        for (let i = -6; i <= 6; i++) {
          const x = i * 0.49;
          for (let j = 0; j < 5; j++)
            shrubs.shrub(x, 0.28 + j * 0.55, -5.44, 0.84, 0.49, 32);
        }
        for (const k of [-1, 1])
          box(gold, k * 3.36, 1.64, -5.32, 0.08, 3.28, 0.43);
      } else if (id === "pearl") {
        for (let i = -19; i <= 19; i++) {
          const x = i * 0.179,
            y = 2.27 + 0.27 * Math.sin(x * 2) + 0.26 * Math.cos(x * 3.1);
          round(gold, x, (3.3 + y) * 0.5, -4.38, 0.006, 3.3 - y);
          part(
            i % 4 ? linen : glow,
            new T.SphereGeometry(0.078 + Math.sin(i) * 0.017, 16, 10),
            x,
            y,
            -4.38,
          );
        }
        for (const k of [-1, 1]) shelf(k * 3.76, -5.45, 1.58);
      } else if (id === "haven") {
        part(glow, new T.CircleGeometry(0.89, 64), 0, 1.83, -5.61);
        for (let j = -4; j <= 4; j++)
          box(wood, 0, 1.83 + j * 0.188, -5.57, 2.38, 0.026, 0.046);
        for (const k of [-1, 1]) shelf(k * 2.74, -5.45, 1.4);
      } else {
        for (let i = -2; i <= 2; i++) relief(i * 1.66, -5.59, 1.48);
      }
      wash(0, 2.57, -4.72);
    }
    if (bridge) {
      for (let i = -3; i <= 3; i++) {
        box(wood, i * 1.1, 3.24, 0, 0.071, 0.12, 3.6);
        for (const k of [-1, 1])
          box(gold, i * 1.1, 1.6, k * 1.72, 0.05, 3.2, 0.055);
      }
      for (const x of [-8, 8]) shelf(x + 1.6, -5.13, 1.35);
    } else if (id === "meridian" && level !== 1 && level !== 36) {
      for (let j = -24; j <= 24; j++)
        box(wood, 2.85, 1.6, -1.6 + j * 0.171, 0.09, 3.2, 0.115);
      box(dark, 2.77, 1.71, -1.6, 0.14, 1.93, 3.53, 0.044);
      box(gold, 2.69, 0.777, -1.6, 0.018, 0.021, 3.35);
      wash(0, 2.4, 1.3, 0.77);
      wash(0, 2.4, -2.35, 0.77);
    } else if (id === "canopy" && level > 1) {
      for (const k of [-1, 1]) drape(k * 4.58, -1.85, 1.07);
      for (let j = -2; j <= 2; j++) {
        const x = 6 + j * 0.76;
        box(wood, x, 2.51, 5.71, 0.744, 1.17, 0.34, 0.014);
        box(gold, x + 0.26, 2.26, 5.53, 0.014, 0.29, 0.019);
      }
      box(glow, 6, 1.89, 5.53, 3.76, 0.031, 0.054);
      box(dark, 6.73, 1.093, 4.94, 1.17, 0.02, 0.61, 0.008);
      for (const k of [-1, 1])
        part(
          gold,
          new T.TorusGeometry(0.183, 0.005, 5, 36).rotateX(-Math.PI / 2),
          6.73 + k * 0.267,
          1.11,
          4.94,
        );
      wash(6, 1.63, 5.25, 0.48);
    }
    if (["pearl", "saffron"].includes(id) && level > 1) {
      const a = id === "pearl" ? 6.55 : -6.55;
      box(dark, a, 1.77, 0.55, 2.43, 1.57, 0.093);
      reflection(shell, "mirror", 2.34, 1.48, a, 1.77, 0.608);
      for (const k of [-1, 1])
        box(glow, a + k * 1.23, 1.77, 0.592, 0.023, 1.51, 0.04);
      wash(a, 2.48, 1.13);
    }
  } else if (id === "pearl") {
    for (const k of [-1, 1]) {
      const x = 5.65 * k;
      for (const j of [-1, 1]) {
        drape(x + j * 1.58, 3.87, 1.62, Math.PI / 2, 2.74);
        for (let n = 0; n < 2; n++) {
          const g = new T.CylinderGeometry(0.091, 0.091, 0.54, 24).rotateZ(
            Math.PI / 2,
          );
          part(linen, g, x + j * 0.88, 0.76, 3.31 + n * 0.19);
        }
      }
      for (let j = 0; j < 17; j++)
        box(wood, x - 1.6 + j * 0.2, 2.744, 3.15, 0.063, 0.086, 3.11);
    }
    for (const side of [-1, 1]) {
      const a = side * 0.32;
      const rail = new T.CatmullRomCurve3([
        new T.Vector3(a, 0.05, 0.84),
        new T.Vector3(a, 0.75, 0.84),
        new T.Vector3(a, 0.81, 0.55),
        new T.Vector3(a, 0.69, 0.16),
        new T.Vector3(a, 0.219, -0.04),
      ]);
      part(gold, new T.TubeGeometry(rail, 24, 0.026, 9, false), 2.48, 0, -0.3);
    }
  } else if (id === "saffron" && level === 1) {
    for (const k of [-1, 1]) {
      for (let j = -4; j <= 4; j++)
        box(wood, 6 * k, 4.32, j * 1.24, 5.9, 0.14, 0.11, 0, 0, true);
      if (k === 1)
        for (const z of [-3.8, 2.35])
          for (const x of [-8, -4, 0, 4, 8]) {
            for (let i = 0; i < 4; i++)
              box(stone, x, 0.36 + i * 0.048, z, 0.44, 0.022, 0.44);
            box(gold, x, 2.192, z, 0.41, 0.035, 0.41);
          }
    }
  } else {
    for (const k of [-1, 1])
      for (const z of [-3.34, 1.34])
        box(wood, 6.87 * k, 1.66, z, 0.15, 3.32, 0.15);
    for (const z of [-3.34, 1.34]) box(wood, 0, 3.21, z, 14.23, 0.15, 0.15);
  }
}
