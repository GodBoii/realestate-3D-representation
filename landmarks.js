import { district } from "./district.js";
import { crown, leafMaterial } from "./street-planting.js";
import * as T from "three";
import { buildings } from "./buildings.js";
import { podium } from "./location.js";

const sites = buildings.slice(1);

// Replace the coarse context blocks on each plot before generating facades and shadows.
export function offSite([, , [ring]]) {
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1]);
  return !sites.some(
    ({ x, z }) =>
      Math.min(...xs) < x + 21 &&
      Math.max(...xs) > x - 21 &&
      Math.min(...zs) < z + 19 &&
      Math.max(...zs) > z - 18,
  );
}

// Rooftop rooms can sit outside the plot even when their supporting
// building straddles it. Follow coincident storeys upwards, including
// stepped roofs, without removing neighbouring ground-level buildings.
export function contextBuildings(features) {
  const removed = new Set(features.filter((feature) => !offSite(feature)));
  const supports = new Map();
  function record([, top, [ring]]) {
    if (!supports.has(top)) supports.set(top, []);
    supports.get(top).push(ring);
  }
  for (const feature of removed) record(feature);
  const upper = features
    .filter(([base]) => base > 0)
    .sort((a, b) => a[0] - b[0]);
  for (const feature of upper) {
    const [base, , [ring]] = feature;
    if (removed.has(feature) || !supports.has(base)) continue;
    const vertices = ring.slice(1);
    const x = vertices.reduce((s, p) => s + p[0], 0) / vertices.length;
    const z = vertices.reduce((s, p) => s + p[1], 0) / vertices.length;
    const supportedByRemoved = supports.get(base).some((poly) => {
      let inside = false;
      for (let i = 1; i < poly.length; i++) {
        const [a, b] = poly[i - 1],
          [u, v] = poly[i];
        if (v > z !== b > z && x < a + ((u - a) * (z - b)) / (v - b))
          inside = !inside;
      }
      return inside;
    });
    if (supportedByRemoved) {
      removed.add(feature);
      record(feature);
    }
  }
  return features.filter((feature) => !removed.has(feature));
}

export function landmarks(base, glow, textures) {
  const box = new T.BoxGeometry(),
    oval = new T.CylinderGeometry(0.5, 0.5, 1, 48),
    leaf = crown(98, true),
    tree = crown(651, true),
    rail = new T.CylinderGeometry(0.5, 0.5, 1, 56, 1, true);
  const arch = new T.TorusGeometry(1.55, 0.23, 6, 16, Math.PI);
  const finish = (color, metalness = 0, roughness = 0.72) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const stone = finish(0xffecd2),
    clay = finish(0xc66441),
    bronze = finish(0xc69158, 0.63, 0.28),
    oak = finish(0x9b6036),
    glass = finish(0x385467, 0.52, 0.14),
    blue = finish(0x235079, 0.66, 0.12),
    water = finish(0x23bfc9, 0.25, 0.09),
    hedge = leafMaterial(),
    light = finish(0xffb659),
    curtain = finish(0xbb8054);
  for (const [m, kind] of [
    [stone, "concrete"],
    [oak, "oak"],
    [clay, "plaster"],
  ]) {
    if (!textures) continue;
    Object.assign(m, textures[kind]);
    m.normalScale.setScalar(0.29);
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
 vec3 metric=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec2 surfaceSize=vec2(abs(normal.x)>.5?metric.z:metric.x,abs(normal.y)>.5?metric.z:metric.y);
 vMapUv*=max(vec2(.4),surfaceSize*.39);
 vNormalMapUv=vRoughnessMapUv=vMapUv;`,
      );
    };
  }
  const railing = new T.MeshStandardMaterial({
    color: 0x8baab3,
    roughness: 0.13,
    metalness: 0.46,
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
    side: T.DoubleSide,
  });
  // Recessed curtain bays have shadowed reveals and pleats under the glazing.
  curtain.metalness = 0.22;
  curtain.roughness = 0.24;
  curtain.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 bayUv;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n bayUv=uv;",
      );
    shader.fragmentShader =
      "varying vec2 bayUv;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 vec2 edge=min(bayUv,1.-bayUv);
 float pleat=1.+.18*sin(bayUv.x*94.)*(1.-smoothstep(.008,.06,fwidth(bayUv.x)));
 float reveal=.34+.66*smoothstep(0.,.17,min(edge.x,edge.y));
 float blind=1.-.56*smoothstep(.72,.76,bayUv.y);
 totalEmissiveRadiance*=reveal*pleat*blind*(.53+.52*bayUv.y);
 diffuseColor.rgb*=pleat*reveal;`,
      );
  };
  glow.add(light);
  glow.add(curtain);
  for (const { x, z, id, levels } of sites) {
    const batches = new Map(),
      transform = new T.Object3D();
    function part(mat, a, y, b, w, h, d, geo = box, angle = 0) {
      if (!batches.has(geo)) batches.set(geo, new Map());
      const group = batches.get(geo);
      if (!group.has(mat)) group.set(mat, []);
      transform.position.set(a, y, b);
      transform.scale.set(w, h, d);
      transform.rotation.y = angle;
      transform.updateMatrix();
      group.get(mat).push(transform.matrix.clone());
    }
    function garden(a, y, b, length) {
      part(stone, a, y, b, length, 0.65, 1.2);
      for (let j = 0; j < length; j++) {
        const h = 1.2 + Math.sin(j * 42 + y) * 0.6;
        part(hedge, a - length / 2 + j + 0.5, y + 0.45, b, 1.7, h, 1.5, leaf);
        if (j % 7 === 1) {
          part(oak, a - length / 2 + j, y + 1, b, 0.18, 2, 0.18);
          part(hedge, a - length / 2 + j, y + 1.86, b, 2.85, 2.44, 2.72, tree);
        }
      }
    }
    // Recessed glazing with independent warm bays on all four elevations.
    function wing(a, y, b, w, d, mat = glass) {
      part(mat, a, y + 2, b, w, 4, d);
      for (const side of [-1, 1]) {
        for (let j = -w / 2; j < w / 2; j += 2) {
          part(bronze, a + j, y + 2, b + (side * d) / 2, 0.1, 4, 0.23);
          if (Math.sin(j * 53 + y * 22 + side) > 0.48)
            part(
              curtain,
              a + j + 1,
              y + 2,
              b + (side * d) / 2,
              1.83,
              3.35,
              0.05,
            );
        }
        for (let j = -d / 2; j < d / 2; j += 2) {
          part(bronze, a + (side * w) / 2, y + 2, b + j, 0.23, 4, 0.1);
          if (Math.cos(j * 41 + y * 18 + side) > 0.52)
            part(
              curtain,
              a + (side * w) / 2,
              y + 2,
              b + j + 1,
              0.05,
              3.35,
              1.84,
            );
        }
      }
    }
    const roof = levels * 4;
    part(stone, 0, 0.22, 0, 39, 0.6, 32);
    if (id !== "saffron") {
      part(glass, 0, 2, 0, 32, 4, 22);
      part(bronze, 0, 3.7, 13, 13, 0.36, 5);
      part(light, 0, 3.49, 15.25, 12.6, 0.065, 0.12);
      part(glass, 0, 2, 12.46, 9, 3, 0.58);
      for (const side of [-1, 1]) {
        part(
          id === "meridian" ? blue : oak,
          side * 1.05,
          1.97,
          12.87,
          2.06,
          2.89,
          0.19,
        );
        part(bronze, side * 0.18, 1.87, 13.04, 0.059, 1.07, 0.12);
        for (let j = 0; j < 11; j++)
          part(
            id === "haven" ? oak : bronze,
            side * (2.2 + j * 0.21),
            2,
            12.91,
            0.075,
            2.96,
            0.26,
          );
        if (id === "haven")
          for (let j = 0; j < 11; j++)
            part(oak, side * 3.25, 0.65 + j * 0.27, 13.07, 2.2, 0.04, 0.05);
        if (id === "pearl")
          for (const h of [0.65, 3.36])
            part(stone, side * 3.27, h, 13.08, 2.28, 0.14, 0.34);
        if (id === "canopy") garden(side * 4.35, 0.89, 14.4, 3);
        if (id === "meridian")
          for (const j of [0, 1, 2])
            part(blue, side * (2.54 + j * 0.68), 2, 13.08, 0.6, 2.82, 0.08);
        for (const y of [0.78, 3.14])
          part(bronze, side * 1.05, y, 12.98, 1.77, 0.028, 0.04);
        for (const a of [0.19, 1.92])
          part(bronze, side * a, 1.96, 12.98, 0.026, 2.4, 0.04);
        part(light, side * 2.14, 2, 12.94, 0.038, 2.96, 0.14);
      }
      for (let j = -15; j <= 15; j += 3) part(stone, j, 2, 11.4, 0.42, 4, 0.48);
    }
    function assemble() {
      const group = new T.Group();
      group.name = id;
      group.position.set(x, -podium, z);
      base.add(group);
      for (const [geometry, materials] of batches)
        for (const [material, matrices] of materials) {
          const mesh = new T.InstancedMesh(geometry, material, matrices.length);
          matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
          mesh.castShadow = !material.transparent;
          mesh.receiveShadow = true;
          group.add(mesh);
        }
    }
    if (["indigo", "sol", "lotus", "folio"].includes(id)) {
      district(id, levels, {
        part,
        wing,
        garden,
        box,
        oval,
        rail,
        arch,
        glass,
        stone,
        bronze,
        oak,
        blue,
        clay,
        light,
        railing,
      });
      assemble();
      continue;
    }
    for (let n = 0; n < levels; n++) {
      const y = 4 * n;
      if (id === "pearl") {
        const shift = Math.sin(n * 0.34) * 2;
        part(glass, 0, y + 2, 0, 27, 4, 21, oval);
        part(stone, shift, y + 4, 0, 34, 0.54, 26, oval);
        part(railing, shift, y + 4.78, 0, 33.45, 1.04, 25.45, rail);
        part(bronze, shift, y + 5.32, 0, 33.52, 0.057, 25.52, rail);
        part(bronze, shift, y + 3.71, 0, 33.8, 0.12, 25.9, oval);
        for (let j = 0; j < 40; j++) {
          const t = (j * Math.PI) / 20;
          part(
            j % 5 === 0 ? stone : bronze,
            13.5 * Math.sin(t),
            y + 2,
            10.5 * Math.cos(t),
            0.18,
            4,
            0.38,
            box,
            t,
          );
          if (Math.sin(j * 43 + y) > 0.33)
            part(
              curtain,
              13.5 * Math.sin(t + 0.078),
              y + 2,
              10.5 * Math.cos(t + 0.078),
              1.56,
              3.2,
              0.14,
              box,
              t + 0.078,
            );
        }
      } else if (id === "saffron") {
        wing(0, y, -9, 32, 8);
        for (const side of [-1, 1]) {
          wing(side * 12, y, 4, 8, 18);
          for (let j = -12; j < 12; j += 4) {
            part(clay, side * 17, y + 1.22, j, 0.65, 2.5, 0.8);
            part(clay, side * 17, y + 2.42, j + 2, 1, 1, 1, arch, Math.PI / 2);
          }
          part(clay, side * 12, y + 4, 4, 11, 0.48, 20);
          for (let j = -4; j <= 4; j += 4) {
            part(clay, side * 12 + j, y + 1.22, 14, 0.7, 2.5, 0.65);
            if (j < 4)
              part(clay, side * 12 + j + 2, y + 2.42, 14, 1, 1, 1, arch);
          }
        }
        part(clay, 0, y + 4, -9, 35, 0.52, 10);
      } else if (id === "canopy") {
        const step = Math.floor(n / 3) * 3;
        wing(0, y, -step / 2, 28, 24 - step);
        part(stone, 0, y + 4, -step / 2, 34, 0.55, 29 - step);
        garden(0, y + 4.5, 13.6 - step, 32);
        for (const k of [-1, 1]) {
          part(railing, k * 16.81, y + 4.81, -step / 2, 0.035, 1.1, 28 - step);
          part(bronze, k * 16.81, y + 5.38, -step / 2, 0.08, 0.055, 28 - step);
          for (let j = 0; j < 28 - step; j += 2)
            part(bronze, k * 16.81, y + 4.83, j - 14, 0.07, 1.1, 0.05);
        }
        part(light, 0, y + 3.697, 14 - step, 29, 0.027, 0.05);
        for (const side of [-1, 1])
          part(oak, side * 15, y + 2, -step / 2, 0.45, 4, 6);
      } else if (id === "meridian") {
        const tier = Math.floor(n / 12);
        wing(0, y, 0, 30 - tier * 4, 24 - tier * 2, blue);
        part(bronze, 0, y + 4, 0, 30.4 - tier * 4, 0.18, 24.4 - tier * 2);
        for (const side of [-1, 1]) {
          for (let j = -14 + 2 * tier; j <= 14 - 2 * tier; j += 4)
            part(bronze, j, y + 2, side * (12.4 - tier), 0.29, 4, 0.95);
          for (let j = -10; j <= 10; j += 4)
            part(bronze, side * (15.4 - 2 * tier), y + 2, j, 0.95, 4, 0.32);
        }
      } else {
        for (const side of [-1, 1]) {
          const a = side * 12;
          wing(a, y, 0, 10, 20);
          part(stone, a, y + 4, 0, 12, 0.32, 22);
          for (let j = -9; j <= 9; j += 1.5)
            part(oak, side * 17.5, y + 2, j, 0.84, 4, 0.28);
          part(oak, a + side * 3, y + 2, 10.5, 2, 4, 0.7);
        }
        if (n === 17 || n === 18) {
          wing(0, y, 0, 14, 8);
          part(light, 0, y, 0, 14, 0.17, 9);
          part(stone, 0, y + 4, 0, 14, 0.4, 9);
        }
      }
    }
    if (id === "pearl") {
      part(water, 0, roof + 0.32, 2, 23, 0.2, 12, oval);
      for (let j = -8; j <= 8; j += 4) {
        part(stone, j, roof + 3, -6, 3.7, 0.18, 4);
        for (const k of [-1, 1])
          part(bronze, j + k * 1.6, roof + 1.6, -6, 0.13, 3, 0.13);
      }
    } else if (id === "meridian") {
      part(blue, 0, roof + 3, 0, 18, 6, 16);
      for (let i = 0; i < 3; i++) part(light, 0, roof + 2 * i, 0, 19, 0.22, 17);
    } else if (id === "saffron") {
      for (const side of [-1, 1]) garden(side * 5.6, 1, 10, 4);
      part(stone, 0, 0.82, -0.7, 2.56, 0.5, 2.56, oval);
      part(oak, 0, 2.5, -0.7, 0.31, 3.1, 0.31);
      part(hedge, 0, 4, -0.7, 4.8, 3.72, 4.8, tree);
      for (const x of [-12, 12]) {
        for (const k of [-1, 1])
          for (const j of [-1, 1])
            part(oak, x + 3 * k, roof + 1.94, 3 + 6 * j, 0.16, 3.57, 0.16);
        for (const k of [-1, 1])
          part(oak, x + 3 * k, roof + 3.7, 3, 0.24, 0.19, 12.35);
        for (let i = -14; i <= 14; i++)
          part(oak, x, roof + 3.87, 3 + i * 0.43, 6.62, 0.17, 0.14);
        part(clay, x, roof + 0.82, 3, 1.04, 1.13, 7);
        part(stone, x, roof + 1.44, 3, 1.19, 0.12, 7.26);
      }
      for (const side of [-1, 1]) {
        for (let j = -2; j <= 8; j += 4) {
          part(oak, side * 5, 1.25, j, 1.7, 0.16, 1.7, oval);
          part(bronze, side * 5, 0.9, j, 0.28, 0.75, 0.28);
          for (const d of [-1, 1])
            part(stone, side * 5, 1, j + d * 1.15, 0.7, 0.75, 0.65);
        }
      }
      for (let i = 0; i < 4; i++) garden(0, roof + 0.5, -7 - i, 30);
    } else if (id === "haven") {
      for (const a of [-12, 12]) garden(a, roof + 0.5, 8, 11);
      garden(0, 76.5, 3, 13);
    }
    // Give each silhouette a readable termination at skyline and street scales.
    if (id === "pearl") {
      for (let n = 1; n <= levels; n++) {
        const shift = 2 * Math.sin(n * 0.34 - 0.34);
        for (let j = 0; j < 48; j++) {
          const t = (j * Math.PI) / 24;
          part(
            bronze,
            shift + 16.71 * Math.sin(t),
            4 * n + 0.78,
            12.71 * Math.cos(t),
            0.045,
            1.03,
            0.05,
            box,
            t,
          );
        }
        if (n % 3 === 0)
          part(light, shift, n * 4 - 0.225, 0, 34.04, 0.046, 26.04, rail);
      }
      for (let j = -36; j <= 36; j++)
        part(oak, j * 0.262, roof + 3.17, -6, 0.112, 0.17, 4.25);
    } else if (id === "saffron") {
      for (const side of [-1, 1]) {
        for (let n = 0; n < levels; n++) {
          const y = 4 * n;
          for (let j = -1; j <= 1; j++) {
            const x = side * 12 + j * 4;
            part(stone, x, y + 2.34, 14, 0.86, 0.145, 0.84);
            part(bronze, x, y + 1.68, 14.38, 0.23, 0.78, 0.22);
            part(light, x, y + 1.68, 14.51, 0.14, 0.57, 0.08);
          }
          for (let j = -11; j <= 11; j++) {
            const x = side * 12 + j * 0.425;
            part(clay, x, y + 4.65, 13.73, 0.105, 0.85, 0.18);
            if (j % 2 === 0)
              part(bronze, x, y + 4.62, 13.84, 0.19, 0.19, 0.055);
          }
          part(stone, side * 12, y + 5.08, 13.73, 10, 0.105, 0.3);
        }
      }
    } else if (id === "canopy") {
      for (let n = 3; n <= levels; n += 3) {
        const z = 14.5 - n;
        for (const side of [-1, 1]) {
          const x = side * 10;
          for (const dx of [-3, 3])
            part(oak, x + dx, n * 4 + 1.62, z, 0.16, 2.8, 0.16);
          part(oak, x, n * 4 + 3, z, 6.6, 0.24, 0.21);
          for (let j = -8; j <= 8; j++)
            part(oak, x + j * 0.39, n * 4 + 3.2, z - 1, 0.16, 0.16, 2.7);
        }
      }
    } else if (id === "meridian") {
      for (const side of [-1, 1]) {
        for (let j = -8; j <= 8; j++) {
          const height = 6.5 + 2.2 * Math.cos(j * 0.19);
          part(
            bronze,
            j * 1.16,
            roof + height * 0.5,
            side * 8.65,
            0.16,
            height,
            0.48,
          );
        }
        for (let tier = 0; tier < 3; tier++) {
          const w = 30.55 - tier * 4,
            d = 24.55 - tier * 2;
          part(light, 0, tier * 48 + 47.85, (side * d) / 2, w, 0.08, 0.12);
          part(light, (side * w) / 2, tier * 48 + 47.85, 0, 0.12, 0.08, d);
        }
      }
    } else {
      for (const side of [-1, 1]) {
        for (let j = -13; j <= 13; j++) {
          const a = j * 0.49;
          part(oak, a, 72, side * 4.23, 0.095, 7.7, 0.31, box, 0.32);
        }
        for (let j = 0; j < 3; j++)
          part(bronze, 0, 68.18 + j * 3.83, side * 4.47, 14, 0.155, 0.18);
        for (let n = 1; n < levels; n++) {
          const x = side * 12;
          part(oak, x, n * 4 + 0.62, 10.78, 10, 0.07, 0.11);
          for (let j = -4; j <= 4; j++)
            part(oak, x + j * 1.23, n * 4 + 0.39, 10.78, 0.057, 0.52, 0.09);
        }
      }
    }
    assemble();
  }
}

// The map origin is street level. The orbit scene starts at Aurelia's podium.
export function propertyPicker(base, streetY) {
  base.updateWorldMatrix(true, true);
  const targets = sites.map((building) => {
    const model = base.getObjectByName(building.id);
    return { building, model, bounds: new T.Box3().setFromObject(model) };
  });
  return (ray, aurelia, only) => {
    let nearest;
    for (const { building, model, bounds } of targets) {
      if (only && only !== building) continue;
      if (!ray.ray.intersectsBox(bounds)) continue;
      const hit = ray.intersectObject(model)[0];
      if (!hit || (nearest && hit.distance >= nearest.distance)) continue;
      const level = Math.floor((hit.point.y - streetY) / 4) + 1;
      nearest = {
        building,
        distance: hit.distance,
        level: T.MathUtils.clamp(level, 1, building.levels),
      };
    }
    if (!aurelia || (only && only !== buildings[0])) return nearest;
    const hit = ray.intersectObject(aurelia)[0];
    if (!hit || (nearest && nearest.distance < hit.distance)) return nearest;
    const level = Math.floor((hit.point.y - streetY - podium) / 3.6) + 1;
    return {
      building: buildings[0],
      level: T.MathUtils.clamp(level, 0, buildings[0].levels + 1),
    };
  };
}
