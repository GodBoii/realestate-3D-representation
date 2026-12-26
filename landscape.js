import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Replace the schematic planter geometry on the podium with individual palms.
export function landscape(tower, textures) {
  const group = tower.getObjectByName("Podium");
  group.traverse((o) => {
    if (o.isMesh && ["wood", "leaf", "green"].includes(o.material.name))
      o.visible = false;
  });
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
    stone.push(new T.BoxGeometry(2.6, 0.54, 2.35).translate(x, 0.29, z));
    soil.push(new T.BoxGeometry(2.3, 0.1, 2.1).translate(x, 0.56, z));
    wood.push(
      new T.CylinderGeometry(0.1, 0.18, size, 9).translate(
        x,
        0.59 + size / 2,
        z,
      ),
    );
    for (let j = 0; j < 17; j++) {
      const angle = j * 2.4 + x;
      const dx = Math.sin(angle),
        dz = Math.cos(angle),
        slope = 0.32 + j * 0.074;
      const green = new T.Color().setHSL(
        0.21 + 0.025 * Math.cos(j),
        0.48,
        0.16 + (j % 5) * 0.035,
      );
      const pos = (t, s = 0, drop = 0) => [
        x + dx * t - dz * s,
        0.6 + size + slope * t - 0.39 * t * t - drop,
        z + dz * t + dx * s,
      ];
      for (let k = 0; k < 22; k++) {
        const t = k * 0.092;
        const w = 0.38 * Math.sin(((k + 1) * Math.PI) / 24);
        for (const side of [-1, 1]) {
          const tip = pos(t + 0.32, side * w, w * 0.76);
          paint(pos(t), pos(t + 0.115), tip, green);
          paint(tip, pos(t + 0.115), pos(t + 0.4, side * w, w * 0.86), green);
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
  for (const [parts, color] of [
    [stone, 0xc5bca9],
    [soil, 0x39372a],
    [wood, 0x775135],
    [edges, 0x7b7065],
  ]) {
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ color }),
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
