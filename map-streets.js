import { localPoint } from "./location.js";
import { spanCenter } from "./bandra.js";
import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  TextureLoader,
  DoubleSide,
  SRGBColorSpace,
  MathUtils,
  DynamicDrawUsage,
} from "three";

const paints = [
  0xf2f2ea, 0x344951, 0xbbbdbd, 0xf5efe5, 0x921f19, 0xfdfbf3, 0x272726,
  0x426789,
];
const [bridgeX, bridgeZ] = localPoint(spanCenter);
const widthByClass = new Map([
  ["motorway", 10],
  ["trunk", 10],
  ["primary", 10],
  ["secondary", 7],
  ["tertiary", 4],
  ["minor", 4],
]);

// Distances along a polyline keep the speed independent of vertex density.
function route(points) {
  let length = 0;
  const segments = [];
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      [u, v] = points[i];
    const d = Math.hypot(u - x, v - z);
    if (d < 0.1) continue;
    segments.push({
      x,
      z,
      dx: (u - x) / d,
      dz: (v - z) / d,
      start: length,
      end: length + d,
    });
    length += d;
  }
  return { length, segments };
}

function along(path, s, lateral) {
  const { x, z, dx, dz, start } = path.segments.find((a) => a.end >= s);
  return [
    x + (s - start) * dx - lateral * dz,
    z + (s - start) * dz + lateral * dx,
    Math.atan2(dx, dz),
  ];
}

function streetScene(map) {
  const traffic = [],
    trees = [],
    seen = new Set();
  const features = map.queryRenderedFeatures({ layers: ["asphalt"] });
  // Prefer arterial routes when the viewport contains thousands of streets.
  const priority = (f) => widthByClass.get(f.properties.class) ?? 0;
  features.sort((a, b) => priority(b) - priority(a));
  for (const feature of features) {
    if (traffic.length >= 720 && trees.length >= 2200) break;
    const { class: kind, oneway, brunnel } = feature.properties;
    const width = widthByClass.get(kind);
    if (!width || brunnel === "tunnel") continue;
    const bridge = brunnel === "bridge";
    if (bridge && width < 7) continue;
    const { type, coordinates } = feature.geometry;
    if (type !== "LineString" && type !== "MultiLineString") continue;
    for (const line of type === "LineString" ? [coordinates] : coordinates) {
      const key = line[0] + "-" + line.at(-1) + "-" + line.length;
      if (seen.has(key)) continue;
      seen.add(key);
      const path = route(line.map(localPoint));
      if (path.length < 28) continue;
      const { x, z } = path.segments[0];
      const seed = Math.abs(Math.sin(x * 27 + z * 19));
      if (!bridge) {
        for (
          let d = 7 + seed * 11;
          d < path.length - 6 && trees.length < 2200;
          d += width < 7 ? 32 : 16
        ) {
          const r = Math.sin(d * 15 + x);
          const [u, v] = along(path, d, Math.sign(r) * (width / 2 + 2.4));
          if (Math.hypot(u, v) < 620) continue;
          trees.push([u, v, 7.8 + r * 2.5, d]);
        }
      }
      if (path.length < 52 || (width === 4 && seed < 0.7)) continue;
      const divided = (Number(oneway) !== 0 && !!oneway) || kind === "motorway";
      const count = Math.max(
        1,
        Math.round(path.length / (width === 10 ? 29 : width === 7 ? 38 : 64)),
      );
      for (let i = 0; i < count && traffic.length < 720; i++) {
        const sign = divided
          ? Number(oneway) === -1
            ? -1
            : 1
          : i % 2
            ? 1
            : -1;
        const lane =
          width === 4 ? 0 : divided ? ((i % 2) * 2 - 1) * 1.55 : -sign * 1.65;
        const speed = sign * (kind === "motorway" ? 17 : width + 1);
        traffic.push({
          path,
          lane,
          speed,
          bridge,
          offset: ((i + seed) * path.length) / count,
          paint: paints[(i + Math.floor(seed * 51)) % paints.length],
          bus: width === 10 && (i + Math.floor(seed * 30)) % 13 === 0,
        });
      }
    }
  }
  return { trees, traffic };
}

function instances(group, geometry, material, capacity) {
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
}

export function vegetation(group, refresh, capacity = 2200) {
  const transform = new Object3D();
  const layers = [0, 1, 2].map((i) => {
    const map = new TextureLoader().load("/canopy-" + i + ".png", refresh);
    map.colorSpace = SRGBColorSpace;
    return instances(
      group,
      new PlaneGeometry(),
      new MeshLambertMaterial({ map, side: DoubleSide, alphaTest: 0.34 }),
      capacity,
    );
  });
  const shade = new MeshLambertMaterial({
    map: layers[2].material.map,
    transparent: true,
    opacity: 0.48,
    color: 0x0b181b,
    depthWrite: false,
    side: DoubleSide,
  });
  shade.forceSinglePass = true;
  layers.push(instances(group, new PlaneGeometry(), shade, capacity));
  return (trees) =>
    layers.forEach((mesh, j) => {
      mesh.count = trees.length;
      trees.forEach(([x, z, size, yaw], i) => {
        if (j === 3)
          transform.position.set(x - size * 0.26, 0.08, z + size * 0.16);
        else transform.position.set(x, size * (j === 2 ? 0.64 : 0.43), z);
        transform.rotation.set(
          j >= 2 ? -Math.PI / 2 : 0,
          yaw + (j * Math.PI) / 2,
          0,
          "YXZ",
        );
        transform.scale.set(size, size * (j >= 2 ? 0.88 : 1), 1);
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
        mesh.setColorAt(
          i,
          new Color(1.16 + 0.26 * Math.sin(z), 1.38 + 0.3 * Math.sin(x), 1.04),
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
}

export function mapStreets(map) {
  const group = new Group();
  const plant = vegetation(group, () => map.triggerRepaint());
  const vehicles = instances(
    group,
    new BoxGeometry(),
    new MeshLambertMaterial(),
    720 * 5,
  );
  vehicles.instanceMatrix.setUsage(DynamicDrawUsage);
  const part = new Object3D(),
    tint = new Color();
  let cars = [];
  return {
    group,
    refresh() {
      const { trees, traffic } = streetScene(map);
      plant(trees);
      cars = traffic;
      vehicles.count = 5 * cars.length;
      cars.forEach(({ paint, bus }, i) => {
        [
          0x242527,
          bus ? 0xc83c25 : paint,
          0x273b45,
          bus ? 0xeee7cf : paint,
          0xff4923,
        ].forEach((c, j) => vehicles.setColorAt(i * 5 + j, tint.set(c)));
      });
      if (vehicles.instanceColor) vehicles.instanceColor.needsUpdate = true;
    },
    update(time) {
      cars.forEach(({ path, lane, speed, offset, bridge, bus }, i) => {
        const d = MathUtils.euclideanModulo(offset + time * speed, path.length);
        const [x, z, yaw] = along(path, d, lane);
        const onSpan =
          Math.abs(z - bridgeZ) < 316 &&
          Math.abs(x - bridgeX + 0.25 * (z - bridgeZ)) < 26;
        const y = bridge ? (onSpan ? 7.19 : 6.1) : 0.12;
        const size = MathUtils.smoothstep(Math.min(d, path.length - d), 0, 6);
        part.rotation.y = yaw;
        function box(j, height, w, h, l, back = 0) {
          part.position.set(
            x - back * Math.sin(yaw),
            y + height * size,
            z - back * Math.cos(yaw),
          );
          part.scale.set(w * size, h * size, l * size);
          part.updateMatrix();
          vehicles.setMatrixAt(i * 5 + j, part.matrix);
        }
        const length = bus ? 10 : 4.5,
          width = bus ? 2.5 : 1.88;
        box(0, 0.22, width - 0.1, 0.43, length - 0.6);
        box(1, bus ? 1 : 0.68, width, bus ? 1.55 : 0.83, length);
        box(
          2,
          bus ? 2.27 : 1.35,
          width - 0.18,
          bus ? 1.05 : 0.55,
          bus ? 9.95 : 2.85,
        );
        box(3, bus ? 2.91 : 1.65, width - 0.23, 0.16, bus ? 10 : 2.35);
        box(
          4,
          0.76,
          width - 0.18,
          0.17,
          0.1,
          Math.sign(speed) * length * 0.5 * size,
        );
      });
      vehicles.instanceMatrix.needsUpdate = true;
      return cars.length > 0;
    },
  };
}
