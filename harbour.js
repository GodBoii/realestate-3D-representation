import {
  BoxGeometry,
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Shape,
  ExtrudeGeometry,
  MathUtils,
} from "three";
import { localPoint } from "./location.js";

// Illustrative runs in open water. Heading is measured from the stern to the bow.
const runs = [
  [[72.8137, 19.0106], [72.8146, 19.0134], 0.4, 3.2],
  [[72.808, 19.022], [72.8096, 19.004], 0.62, 6],
  [[72.812, 19.031], [72.815, 19.043], 0.47, 5],
  [[72.822, 19.043], [72.8201, 19.029], 0.52, 6],
  [[72.817, 18.934], [72.819, 18.949], 0.64, 7],
  [[72.814, 18.951], [72.81, 18.927], 0.31, 5],
  [[72.836, 18.921], [72.849, 18.917], 0.18, 5],
  [[72.846, 18.915], [72.838, 18.922], 0.77, 6],
];

function wakeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  for (let i = 0; i < 5600; i++) {
    const d = i / 5600;
    const side = i % 2 ? 1 : -1;
    const offset = i % 3 ? 3 + 48 * d : 0;
    const spread = (4 + 15 * d) * Math.sin(i * 23.7);
    ctx.fillStyle = "rgba(230,255,252," + 0.32 * (1 - d) ** 2 + ")";
    ctx.fillRect(64 + side * offset + spread, d * 254, 1.7, 3);
  }
  return new CanvasTexture(canvas);
}
function launch() {
  const boat = new Group();
  const profile = new Shape();
  profile.moveTo(-2.5, 7);
  profile.lineTo(2.5, 7);
  profile.lineTo(2.5, -3);
  profile.quadraticCurveTo(2, -7, 0, -9);
  profile.quadraticCurveTo(-2, -7, -2.5, -3);
  profile.closePath();
  const hull = new ExtrudeGeometry(profile, {
    depth: 1.3,
    bevelSize: 0.2,
    bevelThickness: 0.25,
  });
  hull.rotateX(-Math.PI / 2);
  boat.add(new Mesh(hull, new MeshLambertMaterial({ color: 0x205977 })));
  function box(y, z, w, h, l, color) {
    const mesh = new Mesh(
      new BoxGeometry(w, h, l),
      new MeshLambertMaterial({ color }),
    );
    mesh.position.set(0, y, z);
    boat.add(mesh);
  }
  box(1.6, 0, 4.95, 0.32, 13.9, 0xf2e8d0);
  box(2.2, 0, 4, 1.1, 8, 0xede9df);
  box(3, 0, 3.9, 1.05, 7.9, 0x263c49);
  box(3.61, 0, 4.6, 0.23, 8.6, 0xfff9e9);
  box(3.91, -2, 2.9, 0.38, 1.3, 0xde5826);
  box(4.8, 2, 0.15, 2.5, 0.15, 0xe3e2db);
  const foam = new Mesh(
    new PlaneGeometry(36, 76),
    new MeshBasicMaterial({
      map: wakeTexture(),
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  foam.rotation.x = Math.PI / 2;
  foam.position.set(0, 0.13, -43);
  boat.add(foam);
  return boat;
}

export function harbour(scene) {
  const prototype = launch();
  const boats = runs.map(([start, end, phase, speed], i) => {
    const boat = prototype.clone();
    scene.add(boat);
    const [x, z] = localPoint(start),
      [u, v] = localPoint(end);
    const distance = Math.hypot(u - x, v - z);
    boat.rotation.y = Math.atan2(u - x, v - z);
    return (time) => {
      const t = (phase + (time * speed) / distance) % 1;
      boat.position.set(x + (u - x) * t, 0.16, z + (v - z) * t);
      boat.scale.setScalar(
        (i % 2 ? 1.22 : 0.85) *
          MathUtils.smoothstep(Math.min(t, 1 - t) * distance, 0, 30),
      );
      boat.rotation.z = 0.035 * Math.sin(time * 1.6 + i);
    };
  });
  return (time) => boats.forEach((move) => move(time));
}
