import { planting } from "./planting.js";
import { leafMaterial } from "./street-planting.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Replace the schematic planter geometry on the podium with individual palms.
export function landscape(tower, textures, shrubs) {
  const group = tower.getObjectByName("Podium");
  group.traverse((o) => {
    if (o.isMesh && ["wood", "leaf", "green"].includes(o.material.name))
      o.visible = false;
  });
  entrance(group, textures);
  lobby(group, textures);
  const planters = [];
  const deck = new T.MeshStandardMaterial({
    color: 0xb2a591,
    ...textures.stone,
    roughness: 0.83,
  });
  const geometry = new T.BoxGeometry(42.5, 0.08, 31.2);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 9);
  const floor = new T.Mesh(geometry, deck);
  const apron = new T.PlaneGeometry(26, 42).rotateX(-Math.PI / 2);
  const paving = new T.MeshStandardMaterial({
    ...textures.concrete,
    roughness: 0.87,
    color: 0xd2c9bc,
  });
  const pavingUV = apron.attributes.uv;
  for (let j = 0; j < pavingUV.count; j++)
    pavingUV.setXY(j, pavingUV.getX(j) * 6.5, pavingUV.getY(j) * 10.5);
  paving.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      vec2 tile=vMapUv*vec2(4.,8.);
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 seams=abs(fract(tile)-.5);
      vec2 lod=fwidth(tile);
      vec2 gap=smoothstep(.493-lod,.493+lod,seams)*min(vec2(1.),vec2(.012)/max(lod,vec2(.001)));
      diffuseColor.rgb*=.83+.17*fract(sin(dot(floor(tile),vec2(12.7,81.53)))*837.4);
      diffuseColor.rgb*=1.-.57*max(gap.x,gap.y);`,
    );
  };
  const path = new T.Mesh(apron, paving);
  path.position.set(-38, -6.93, 17);
  path.receiveShadow = true;
  group.add(path);
  floor.receiveShadow = true;
  group.add(floor);
  const stone = [],
    wood = [],
    soil = [],
    edges = [];
  for (let i = -12; i <= 12; i++)
    edges.push(
      new T.BoxGeometry(0.018, 0.01, 31.2).translate(i * 1.65, 0.044, 0),
    );
  for (let i = -10; i <= 10; i++)
    edges.push(
      new T.BoxGeometry(42.5, 0.01, 0.018).translate(0, 0.045, i * 1.5),
    );

  const leaves = [],
    colors = [];
  const paint = (a, b, c, color) => {
    leaves.push(...a, ...b, ...c);
    colors.push(...color, ...color, ...color);
  };
  function palm(x, z, size) {
    planters.push([x, z]);
    stone.push(new T.BoxGeometry(2.6, 0.54, 2.35).translate(x, 0.29, z));
    soil.push(new T.BoxGeometry(2.3, 0.1, 2.1).translate(x, 0.56, z));
    wood.push(
      new T.CylinderGeometry(0.1, 0.18, size, 9).translate(
        x,
        0.59 + size / 2,
        z,
      ),
    );
    for (let k = 0; k < size * 11; k++) {
      const r = 0.18 - (0.08 * k) / (size * 11);
      wood.push(
        new T.CylinderGeometry(r + 0.012, r, 0.023, 12).translate(
          x,
          0.6 + k / 11,
          z,
        ),
      );
    }
    for (let j = 0; j < 21; j++) {
      const angle = j * 2.4 + x + size;
      const dx = Math.sin(angle),
        dz = Math.cos(angle),
        slope = 0.11 + j * 0.064 + 0.18 * Math.cos(j * 6.9 + x);
      const green = new T.Color().setHSL(
        0.243 + 0.037 * Math.cos(j),
        0.48,
        0.065 + (j % 5) * 0.033,
      );
      const pos = (t, s = 0, drop = 0) => [
        x + dx * t - dz * s,
        0.6 +
          size +
          slope * t -
          (0.38 + 0.047 * Math.sin(x + j)) * t * t -
          drop,
        z + dz * t + dx * s,
      ];
      for (let k = 0; k < 34; k++) {
        const t = k * 0.058;
        const w =
          (0.46 + 0.075 * Math.cos(k * 29 + j)) *
          Math.sin(((k + 1) * Math.PI) / 36);
        const blade = green
          .clone()
          .multiplyScalar(0.69 + 0.39 * Math.sin(2.7 * k + x + j));
        paint(pos(t, -0.014), pos(t, 0.014), pos(t + 0.118), green);
        for (const side of [-1, 1]) {
          const mid = pos(t + 0.14, side * w * 0.59, w * 0.15);
          const edge = pos(t + 0.186, side * w * 0.59, w * 0.19);
          const tip = pos(
            t + 0.36,
            side * w,
            w * (0.95 + 0.33 * Math.sin(k + j)),
          );
          paint(pos(t), pos(t + 0.048), mid, blade);
          paint(mid, pos(t + 0.048), edge, blade);
          paint(mid, edge, tip, blade);
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++)
      palm(i * 5.8, side * 13.6, 3.1 + Math.sin(i * 5 + side) * 0.85);
    for (let i = -1; i <= 1; i++)
      palm(side * 19, i * 7, 3.8 + 0.65 * Math.cos(i + side));
  }
  // Mesh foliage at pedestrian distance preserves parallax along the entry drive.
  const temp = new T.Object3D();
  shrubs.children.forEach((source, index) => {
    const mat = source.material;
    mat.transparent = false;
    mat.alphaTest = 0.42;
    mat.depthWrite = true;
    mat.normalScale.setScalar(0.61);
    const hedge = new T.InstancedMesh(
      source.geometry,
      mat,
      28 + planters.length * 3,
    );
    for (let j = 0; j < 28; j++) {
      const side = j < 14 ? 1 : -1;
      const k = j % 14;
      temp.position.set(
        -23 + 0.27 * Math.sin(j * 3.5),
        -6.46,
        side * (3.55 + 0.91 * k + index * 0.38),
      );
      temp.quaternion
        .setFromAxisAngle(new T.Vector3(0, 1, 0), j * 1.48)
        .multiply(source.quaternion);
      temp.scale
        .copy(source.scale)
        .multiplyScalar(0.77 + 0.18 * Math.cos(j * 14));
      temp.updateMatrix();
      hedge.setMatrixAt(j, temp.matrix);
    }
    planters.forEach(([x, z], i) => {
      for (let j = 0; j < 3; j++) {
        const a = ((j * 2 + index) * Math.PI) / 3 + 0.24 * Math.sin(i);
        temp.position.set(x + 0.73 * Math.cos(a), 0.55, z + 0.59 * Math.sin(a));
        temp.quaternion
          .setFromAxisAngle(new T.Vector3(0, 1, 0), a + i)
          .multiply(source.quaternion);
        temp.scale
          .copy(source.scale)
          .multiplyScalar(0.61 + 0.12 * Math.cos(j + i * 2.8));
        temp.updateMatrix();
        hedge.setMatrixAt(28 + i * 3 + j, temp.matrix);
      }
    });
    hedge.castShadow = hedge.receiveShadow = true;
    group.add(hedge);
  });
  for (const [parts, color] of [
    [stone, 0xc5bca9],
    [soil, 0x39372a],
    [wood, 0x775135],
    [edges, 0x7b7065],
  ]) {
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({
        color,
        ...(parts === stone
          ? textures.concrete
          : parts === wood
            ? textures.oak
            : {}),
      }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const fronds = new T.BufferGeometry();
  fronds.setAttribute("position", new T.Float32BufferAttribute(leaves, 3));
  fronds.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  fronds.computeVertexNormals();
  const crowns = new T.Mesh(
    fronds,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  crowns.castShadow = true;
  group.add(crowns);
}

// Folded leaf blades with a raised midrib and tips that bend under their weight.
export function foliage(seed) {
  const positions = [],
    colors = [];
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function shrub(x, y, z, height, radius, count) {
    for (let j = 0; j < count; j++) {
      const a = j * 2.4 + random() * 0.42,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const spread = radius * Math.sqrt(random());
      const rise = height * (0.65 + 0.45 * random());
      const width = 0.048 + 0.075 * random();
      const green = new T.Color().setHSL(
        0.19 + random() * 0.115,
        0.39 + random() * 0.34,
        0.05 + 0.115 * random(),
      );
      const point = (t, w) => [
        x + dx * t * spread - dz * w,
        y +
          rise * (1.6 * t - 0.72 * t * t) -
          spread * 0.38 * t * t -
          Math.abs(w) * 0.42,
        z + dz * t * spread + dx * w,
      ];
      for (const sign of [-1, 1]) {
        const edge = point(0.64, width * sign);
        positions.push(
          ...point(0, 0),
          ...point(0.57, 0),
          ...edge,
          ...edge,
          ...point(0.57, 0),
          ...point(1, 0),
        );
        for (const k of [0.21, 0.85, 0.68, 0.68, 0.85, 1.24])
          colors.push(green.r * k, green.g * k, green.b * k);
      }
    }
  }
  function mesh() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return new T.Mesh(geometry, leafMaterial());
  }
  return { shrub, mesh };
}

export function terraces(tower, textures, phase) {
  const leaves = leafMaterial();
  const scatter = leaves.onBeforeCompile;
  leaves.onBeforeCompile = (shader) => {
    scatter(shader);
    shader.uniforms.windTime = phase;
    shader.vertexShader =
      "uniform float windTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vec3 anchor=(modelMatrix*vec4(position,1.)).xyz;
       float gust=dot(anchor,vec3(.39,.14,.23))-windTime*1.6;
       float bend=smoothstep(.93,1.75,position.y);
       transformed.xz+=bend*vec2(.044,.017)*(sin(gust)+.36*sin(2.7*gust+position.z));`,
      );
  };
  const hardware = new T.MeshStandardMaterial({
    color: 0x745643,
    metalness: 0.79,
    roughness: 0.32,
  });
  const clips = [];
  for (const side of [-1, 1]) {
    for (let j = -5; j <= 5; j++) {
      clips.push(
        new T.BoxGeometry(0.13, 0.14, 0.085).translate(
          13.3 * side,
          0.56,
          j * 1.29,
        ),
      );
      clips.push(
        new T.BoxGeometry(0.085, 0.105, 0.086).translate(
          13.3 * side,
          1.37,
          j * 1.29,
        ),
      );
    }
    for (const height of [0.51, 3.45]) {
      clips.push(
        new T.BoxGeometry(0.25, 0.065, 12.4).translate(11.65 * side, height, 0),
      );
    }
  }
  const fittings = mergeGeometries(clips);
  const pottery = new T.MeshStandardMaterial({
    ...textures.concrete,
    color: 0xafa393,
    roughness: 0.72,
  });
  const timber = new T.MeshStandardMaterial({
    ...textures.oak,
    roughness: 0.62,
  });
  const linen = new T.MeshStandardMaterial({
    ...textures.linen,
    color: 0xffeed0,
  });
  for (const floor of tower.children.filter((o) =>
    o.name.startsWith("Level"),
  )) {
    const level = Number(floor.name.slice(5));
    const garden = level === 15 || level === 31;
    const plants = foliage(level * 3719),
      pots = [],
      wood = [],
      seats = [];
    for (const side of [-1, 1]) {
      const bed = (x, z, w, d) => {
        pots.push(new T.BoxGeometry(w, 0.46, d).translate(x, 0.71, z));
        pots.push(
          new T.BoxGeometry(w + 0.053, 0.06, d + 0.053).translate(x, 0.932, z),
        );
        wood.push(
          new T.BoxGeometry(w - 0.07, 0.015, d - 0.07).translate(x, 0.966, z),
        );
        const count = Math.ceil(Math.max(w, d) * 2.6);
        for (let j = 0; j < count; j++) {
          const t = (j + 0.5) / count - 0.5;
          plants.shrub(
            x + (w > d ? t * w : 0),
            0.93,
            z + (d > w ? t * d : 0),
            0.61 + 0.18 * Math.sin(j * 5 + level),
            0.43,
            16,
          );
        }
      };
      if (garden) {
        bed(0, side * 8.92, 11, 0.75);
        bed(side * 11.84, 0, 0.78, 7);
        for (let k = -1; k <= 1; k++)
          plants.shrub(side * 11.84, 0.93, k * 2.4, 2.38, 1.52, 70);
      } else {
        bed(side * 12.6, side * (1.8 + (level % 3) * 0.48), 0.58, 1.48);
        bed(side * (level % 2 ? 8.7 : 4.4), side * 9.08, 1.62, 0.56);
      }
      const x = side * (level % 2 ? 4.7 : 7.25),
        z = side * 8.93;
      wood.push(new T.BoxGeometry(1.9, 0.24, 0.67).translate(x, 0.62, z));
      seats.push(
        new T.BoxGeometry(1.93, 0.16, 0.7).translate(x, 0.82, z),
        new T.BoxGeometry(1.93, 0.48, 0.13).translate(x, 1, z - side * 0.31),
      );
      wood.push(
        new T.CylinderGeometry(0.3, 0.24, 0.44, 16).translate(x + 1.48, 0.7, z),
      );
    }
    const greenery = plants.mesh();
    greenery.material = leaves;
    floor.add(greenery);
    if (!garden) {
      const detail = new T.LOD();
      detail.addLevel(new T.Mesh(fittings, hardware), 0);
      detail.addLevel(new T.Group(), 48, 0.12);
      floor.add(detail);
    }
    for (const [parts, mat] of [
      [pots, pottery],
      [wood, timber],
      [seats, linen],
    ]) {
      const mesh = new T.Mesh(mergeGeometries(parts), mat);
      mesh.receiveShadow = true;
      floor.add(mesh);
    }
  }
}

export function houseplants(suite) {
  const plants = planting(1836);
  for (const [x, z] of [
    [-3.55, 5.29],
    [3.57, 5.25],
    [-9, 6.95],
    [9, 6.95],
  ]) {
    plants.shrub(x, 0.56, z, 1.67, 0.78, 47);
    plants.shrub(x, 0.59, z, 0.84, 0.61, 32);
  }
  suite.add(plants.mesh());
}

function entrance(group, textures) {
  const trim = [],
    lights = [],
    steps = [],
    glass = [],
    plants = foliage(712);
  function box(arr, x, y, z, w, h, d) {
    arr.push(new T.BoxGeometry(w, h, d).translate(x, y, z));
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 46; j++) {
      const z = side * (3.24 + 0.29 * j);
      plants.shrub(
        -23 + 0.36 * Math.sin(j * 3),
        -6.4,
        z,
        0.58 + 0.34 * Math.cos(j * 3.6),
        0.6,
        23,
      );
    }
    for (let j = 0; j < 90; j++) {
      plants.shrub(
        j * 0.415 - 18.5,
        -6.74,
        17.4 * side,
        0.98 + 0.54 * Math.sin(j * 5.6),
        0.62,
        17,
      );
    }
    box(trim, -23.65, -5.13, side * 4.72, 0.13, 3.17, 0.13);
    box(lights, -23.73, -5.05, side * 4.72, 0.02, 1.85, 0.036);
    box(trim, -21.66, -5.07, side * 1.67, 2.27, 3.05, 0.12);
    box(glass, -22.61, -5.12, side * 0.81, 0.055, 3.02, 1.59);
    box(trim, -22.65, -5.12, side * 0.029, 0.075, 3.02, 0.05);
    box(trim, -22.76, -5.23, side * 0.19, 0.046, 1.32, 0.046);
    for (const y of [-5.78, -4.68])
      box(trim, -22.7, y, side * 0.19, 0.16, 0.043, 0.043);
    for (let j = -5; j <= 5; j++) {
      box(lights, side * 21.18, -0.525, j * 2.45, 0.14, 0.024, 0.14);
      box(lights, j * 3.18, -0.525, side * 15.82, 0.14, 0.024, 0.14);
    }
  }
  for (let i = 0; i < 3; i++) {
    box(
      steps,
      -23 - i * 0.42,
      -6.74 - i * 0.079,
      0,
      1.8,
      0.085,
      5.96 - i * 0.08,
    );
    box(
      lights,
      -23.91 - i * 0.42,
      -6.767 - i * 0.079,
      0,
      0.014,
      0.013,
      5.76 - i * 0.08,
    );
  }
  // Recessed door runners, tread inserts and slatted canopy soffit.
  for (const dx of [-0.06, 0.06])
    box(trim, -22.61 + dx, -6.687, 0, 0.026, 0.025, 3.32);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      box(
        trim,
        -23.84 - i * 0.42 + j * 0.035,
        -6.695 - i * 0.079,
        0,
        0.012,
        0.006,
        5.76 - i * 0.08,
      );
  for (let i = -24; i <= 24; i++)
    box(trim, -23.37, -3.55, i * 0.18, 1.67, 0.06, 0.055);
  box(trim, -24.26, -3.28, 0, 0.16, 0.58, 9.12);
  box(lights, -24.35, -3.538, 0, 0.018, 0.019, 9.06);
  for (const [parts, mat] of [
    [
      trim,
      new T.MeshStandardMaterial({
        color: 0x503627,
        metalness: 0.72,
        roughness: 0.28,
      }),
    ],
    [lights, new T.MeshBasicMaterial({ color: 0xffdfa0 })],
    [steps, new T.MeshStandardMaterial({ ...textures.stone, color: 0xbdb6a5 })],
    [
      glass,
      new T.MeshPhysicalMaterial({
        color: 0x687980,
        transparent: true,
        opacity: 0.49,
        roughness: 0.12,
        metalness: 0.67,
      }),
    ],
  ]) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.add(plants.mesh());
  const sign = document.createElement("canvas");
  sign.width = 1024;
  sign.height = 128;
  const ctx = sign.getContext("2d");
  ctx.font = "90px Georgia";
  ctx.fillStyle = "#ffe1ac";
  ctx.textAlign = "center";
  ctx.fillText("A U R E L I A", 512, 95);
  const lettering = new T.CanvasTexture(sign);
  lettering.colorSpace = T.SRGBColorSpace;
  const name = new T.Mesh(
    new T.PlaneGeometry(4.2, 0.52),
    new T.MeshBasicMaterial({ map: lettering, transparent: true }),
  );
  name.position.set(-24.349, -3.28, 0);
  name.rotation.y = -Math.PI / 2;
  group.add(name);
}

// Model the reception behind the curtain wall. Local heights start at the plinth.
function lobby(group, textures) {
  const stone = [],
    wood = [],
    bronze = [],
    upholstery = [],
    emit = [],
    plants = foliage(137);
  const floor = -6.66;
  const box = (parts, x, y, z, w, h, d) =>
    parts.push(new T.BoxGeometry(w, h, d).translate(x, y + floor, z));
  const cylinder = (parts, x, y, z, r, h) =>
    parts.push(new T.CylinderGeometry(r, r, h, 24).translate(x, floor + y, z));
  box(stone, 0, 0.02, 0, 40, 0.04, 28);
  box(wood, 0, 6.09, 0, 41, 0.09, 30);
  box(wood, 0, 3, 0, 24, 6, 24);
  for (const side of [-1, 1]) {
    const sign = (x) => x * side;
    for (let k = -10; k <= 10; k++) {
      box(bronze, sign(16.75), 6, k * 1.29, 7.32, 0.11, 0.077);
      box(emit, sign(16.75), 5.92, k * 1.29, 6.68, 0.026, 0.028);
      box(wood, sign(12.12), 3, k * 1.1, 0.18, 5.99, 1.06);
      box(emit, sign(12.24), 3, k * 1.1 - 0.53, 0.036, 5.67, 0.025);
    }
    box(stone, sign(12.42), 3.01, 0, 0.29, 5.35, 6.2);
    for (let j = -2; j <= 2; j++)
      box(bronze, sign(12.58), 3.01, j * 1.23, 0.06, 5.36, 0.018);
    box(wood, sign(15.95), 0.62, 0, 1.25, 1.1, 4.85);
    box(stone, sign(15.95), 1.21, 0, 1.34, 0.1, 5.02);
    box(emit, sign(16.58), 0.15, 0, 0.02, 0.037, 4.83);
    for (let j = 0; j < 32; j++) {
      const a = j * 2.4,
        r = Math.sqrt(j / 32) * 1.84;
      const x = sign(16.2) + Math.cos(a) * r,
        z = Math.sin(a) * r;
      const h = 2.85 + r * 0.84 + 0.17 * Math.cos(j * 31);
      cylinder(bronze, x, (6 + h) / 2, z, 0.012, 6 - h);
      cylinder(emit, x, h, z, 0.047, 0.56);
      cylinder(bronze, x, h + 0.31, z, 0.056, 0.13);
    }
    for (const end of [-1, 1]) {
      const z = 7.65 * end;
      cylinder(bronze, sign(17.58), 0.29, z, 0.63, 0.49);
      cylinder(stone, sign(17.58), 0.55, z, 0.71, 0.066);
      for (const direction of [-1, 1]) {
        box(wood, sign(17.43), 0.21, z + direction * 1.55, 2.61, 0.28, 0.93);
        for (let j = -1; j <= 1; j++)
          box(
            upholstery,
            sign(17.43) + j * 0.86,
            0.5,
            z + direction * 1.55,
            0.84,
            0.33,
            0.99,
          );
        box(
          upholstery,
          sign(17.43),
          0.81,
          z + direction * 1.97,
          2.57,
          0.81,
          0.24,
        );
      }
      for (const k of [4.2, 11.52]) {
        cylinder(stone, sign(18.5), 0.47, end * k, 0.5, 0.92);
        plants.shrub(sign(18.5), floor + 0.89, end * k, 2.58, 0.98, 80);
      }
      cylinder(bronze, sign(16.12), 1.02, z, 0.06, 1.92);
      cylinder(emit, sign(16.12), 2.04, z, 0.37, 0.52);
    }
  }
  const walls = new T.MeshStandardMaterial({
    ...textures.stone,
    roughness: 0.35,
    color: 0xf8debc,
    emissive: 0x49321d,
    emissiveMap: textures.stone.map,
  });
  const oak = new T.MeshStandardMaterial({
    ...textures.oak,
    emissive: 0x8b6037,
    emissiveMap: textures.oak.map,
  });
  for (const [parts, mat] of [
    [stone, walls],
    [wood, oak],
    [
      bronze,
      new T.MeshStandardMaterial({
        color: 0x644d36,
        metalness: 0.69,
        roughness: 0.31,
      }),
    ],
    [
      upholstery,
      new T.MeshStandardMaterial({ ...textures.linen, color: 0xffe6b6 }),
    ],
    [emit, new T.MeshBasicMaterial({ color: 0xffdda1 })],
  ]) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.add(plants.mesh());
}
