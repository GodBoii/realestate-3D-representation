import { floorEye, localPoint, podium } from "./location.js";
import { spanCenter } from "./bandra.js";
import { furnishings } from "./finish.js";
import * as T from "three";
const clamp = T.MathUtils.clamp;
const points = [
  [3.08, 1.45, 3.47, 1.91],
  [5.2, 1.55, 4.92, -2.26],
  [3.55, 1.47, -2, 2.14],
  [0, 1.53, 6.32, 0],
];
export function interior(renderer, home, sky, exterior, textures) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(74, 1, 0.03, 180);
  const canvas = renderer.domElement;
  const loader = new T.TextureLoader();
  const lounge = loader.load("/view0.webp", draw);
  lounge.colorSpace = T.SRGBColorSpace;
  const suite = home.clone();
  suite.position.set(0, 0, 0);
  suite.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  furnishings(suite, textures);
  const curtains = new T.Group();
  const fabric = new T.MeshStandardMaterial({ color: 0xf7e4c9, roughness: 1 });
  const fold = new T.CylinderGeometry(0.13, 0.13, 2.33, 12);
  for (let i = 0; i < 110; i++) {
    const pleat = new T.Mesh(fold, fabric);
    pleat.position.set((i - 54.5) * 0.201, 1.165, 5.66 + 0.085 * (i % 2));
    curtains.add(pleat);
  }
  suite.add(curtains);
  let curtainFrame;
  function curtain() {
    const closed = curtains.scale.x === 1;
    cancelAnimationFrame(curtainFrame);
    const start = performance.now();
    curtains.visible = true;
    function pull(now) {
      const t = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : Math.min(1, (now - start) / 1100);
      const n = closed ? 1 - t : t;
      curtains.scale.x = n;
      curtains.position.x = -11 * (1 - n);
      curtains.visible = n > 0;
      renderer.shadowMap.needsUpdate = true;
      draw();
      if (t < 1) curtainFrame = requestAnimationFrame(pull);
    }
    pull(start);
  }
  curtains.visible = false;
  curtains.scale.x = 0;
  const ceiling = new T.Mesh(
    new T.BoxGeometry(22.9, 0.13, 13.95),
    new T.MeshStandardMaterial({ color: 0xf5e2c5 }),
  );
  ceiling.position.set(0, 2.46, -1);
  suite.add(ceiling);
  const walnut = new T.MeshStandardMaterial({
    ...textures.oak,
    roughness: 0.51,
  });
  const trim = new T.MeshStandardMaterial({ color: 0x6b432a });
  const led = new T.MeshBasicMaterial({ color: 0xffdf97 });
  function beam(x, y, z, w, h, d, mat) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    suite.add(mesh);
  }
  for (const side of [-1, 1]) {
    beam(side * 4.17, 1.2, 2, 0.06, 2.4, 7.96, walnut);
    for (let j = 0; j < 18; j++)
      beam(side * 4.09, 1.2, -1.84 + j * 0.14, 0.09, 2.4, 0.064, trim);
    beam(side * 7.9, 1.2, -1.73, 4.5, 2.39, 0.07, walnut);
  }
  for (const x of [-11, -4.3, 4.3, 11]) {
    beam(x, 2.33, 0, 0.2, 0.16, 12, trim);
    beam(x, 2.24, 0, 0.045, 0.02, 12, led);
  }
  for (const z of [-7.6, 5.85]) {
    beam(0, 2.33, z, 22.7, 0.15, 0.23, trim);
    beam(0, 2.24, z, 22.7, 0.02, 0.047, led);
  }
  for (let n = -21; n <= 21; n++)
    beam(n * 0.5, 1.19, -7.73, 0.23, 2.36, 0.14, trim);
  for (let j = -6; j <= 6; j++) beam(0, 0.008, j, 22, 0.005, 0.012, trim);
  for (let j = -11; j <= 11; j++) beam(j, 0.008, -1, 0.012, 0.005, 14, trim);
  for (const x of [-7.85, 7.85]) {
    const art = loader.load("/t1.webp", draw);
    art.colorSpace = T.SRGBColorSpace;
    beam(
      x,
      1.7,
      -1.67,
      1.65,
      0.92,
      0.035,
      new T.MeshBasicMaterial({ map: art }),
    );
  }
  for (const x of [-3, -1.5, 0, 1.5, 3]) {
    beam(x, 2, 4.1, 0.018, 0.76, 0.018, trim);
    const orb = new T.Mesh(new T.SphereGeometry(0.11, 20, 16), led);
    orb.position.set(x, 1.66, 4.1);
    suite.add(orb);
  }
  for (const x of [-7, 0, 7]) {
    const l = new T.PointLight(0xffc584, 1.1, 9);
    l.position.set(x, 1.89, 1);
    suite.add(l);
  }
  const bounce = new T.HemisphereLight(0xffeddc, 0xb08d7c, 0.65);
  scene.add(suite, bounce);
  const sun = new T.DirectionalLight(0xffce99, 3.1);
  sun.position.set(5, 3.5, 14);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 7,
    bottom: -7,
    far: 45,
  });
  sun.shadow.mapSize.set(2048, 1024);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00012;
  suite.add(sun);
  suite.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o !== ceiling;
      o.receiveShadow = true;
    }
  });
  scene.environment = sky;
  scene.environmentIntensity = 0.75;
  scene.backgroundRotation.y = -1.32;
  const sphere = new T.Mesh(
    new T.SphereGeometry(40, 128, 80).scale(-1, 1, 1),
    new T.MeshBasicMaterial({ map: lounge }),
  );
  sphere.rotation.y = -Math.PI / 2;
  scene.add(sphere);
  let active = false,
    pano = false,
    balcony = false,
    yaw = 0,
    pitch = 0,
    drag,
    frame,
    way = 0;
  const aim = (u, v) =>
    new T.Vector3(
      Math.sin((u - 0.5) * 2 * Math.PI) * Math.sin(v * Math.PI),
      Math.cos(v * Math.PI),
      -Math.cos((u - 0.5) * 2 * Math.PI) * Math.sin(v * Math.PI),
    ).multiplyScalar(39);
  const screen = new T.BufferGeometry(),
    uv = [],
    verts = [],
    indices = [];
  for (let j = 0; j <= 10; j++)
    for (let i = 0; i <= 12; i++) {
      const x = i / 12,
        y = j / 10;
      verts.push(
        ...aim(
          (1447 + 172 * x) / 1774,
          ((364 - 31 * x) * (1 - y) + (471 + 18 * x) * y) / 887,
        ).toArray(),
      );
      uv.push(x, 1 - y);
      const k = j * 13 + i;
      if (i < 12 && j < 10)
        indices.push(k, k + 1, k + 13, k + 13, k + 1, k + 14);
    }
  screen.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  screen.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  screen.setIndex(indices);
  const tv = new T.Mesh(
    screen,
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
  );
  const channels = ["t1", "r03", "r13", "t2"].map((id) => {
    const texture = loader.load("/" + id + ".webp", draw);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  });
  let channel = 0;
  scene.add(tv);
  tv.visible = false;
  function draw() {
    if (!active) return;
    cam.aspect = canvas.clientWidth / canvas.clientHeight;
    cam.updateProjectionMatrix();
    cam.rotation.set(pitch, yaw, 0, "YXZ");
    if (balcony) {
      const compass = document.querySelector("#bearing");
      if (compass) {
        const label =
          String(
            ((Math.round((-yaw * 180) / Math.PI) % 360) + 360) % 360,
          ).padStart(3, "0") + "°";
        if (compass.textContent !== label) compass.textContent = label;
      }
    }
    renderer.render(balcony ? exterior : scene, cam);
  }
  function look(index) {
    cancelAnimationFrame(frame);
    const [x, y, z, a] = points[index];
    cam.position.set(x, y, z);
    yaw = Math.PI - a;
    pitch = -0.18;
    way = index;
    draw();
  }
  function viewFloor(floor, direction) {
    way = floor;
    cam.position.y = floorEye(floor);
    if (direction) {
      const [x, z, heading] = {
        coast: [-12.82, -5.7, canvas.clientWidth < 600 ? 355 : 332],
        link: [-8, -9, 0],
        sea: [-12.85, 0, 270],
        city: [12.86, 3.5, 90],
        south: [-8, 9, 180],
      }[direction];
      cam.position.x = x;
      cam.position.z = z;
      yaw = (-heading * Math.PI) / 180;
      pitch = -0.09 - Math.atan2(cam.position.y + podium, 520);
      cam.fov = 60;
      if (direction === "link") {
        const [east, south] = localPoint(spanCenter);
        yaw = Math.atan2(x - east, z - south);
        pitch = Math.atan2(
          64 - podium - cam.position.y,
          Math.hypot(east - x, south - z),
        );
        cam.fov = 26;
      }
    }
    draw();
  }
  function start(index, isPano, floor) {
    active = true;
    renderer.shadowMap.needsUpdate = true;
    pano = isPano;
    balcony = !!floor;
    suite.visible = !pano && !balcony;
    sphere.visible = pano;
    cam.near = balcony ? 0.14 : 0.03;
    cam.far = balcony ? 7200 : 180;
    scene.backgroundRotation.y = balcony ? -0.18 : -1.32;
    scene.background = pano ? null : sky;
    cam.fov = pano ? 73 : 67;
    tv.visible = false;
    channel = 0;
    if (balcony) {
      viewFloor(floor, "coast");
    } else if (!pano) look(index);
    else {
      pitch = -0.04;
      yaw = 0;
      cam.position.set(0, 0, 0);
      draw();
    }
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!active) return;
    cancelAnimationFrame(frame);
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, yaw, pitch];
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || !drag) return;
    yaw = drag[2] + (e.clientX - drag[0]) * 0.005;
    pitch = clamp(drag[3] + (e.clientY - drag[1]) * 0.004, -1.1, 1.1);
    draw();
  });
  canvas.addEventListener("lostpointercapture", () => (drag = null));
  canvas.addEventListener("wheel", (e) => {
    if (active) zoom(e.deltaY > 0 ? 6 : -6);
  });
  function zoom(step) {
    cam.fov = clamp(cam.fov + step, balcony ? 9 : 35, 95);
    draw();
  }
  function control(action) {
    if (action === "reset" && balcony) {
      document.querySelector("#outlook").value = "coast";
      return viewFloor(way, "coast");
    }
    if (action === "reset") return start(way, pano, balcony ? way : null);
    if (action === "zoom" || action === "out")
      return zoom(action === "zoom" ? -8 : 8);
    if (action === "tv" || action === "channel") {
      if (action === "tv") tv.visible = !tv.visible;
      else {
        channel = (channel + 1) % channels.length;
        tv.visible = true;
      }
      tv.material.map = channels[channel];
      tv.material.needsUpdate = true;
      cancelAnimationFrame(frame);
      const old = yaw,
        from = pitch,
        begin = performance.now();
      const delta = Math.atan2(Math.sin(-2.29 - yaw), Math.cos(-2.29 - yaw));
      const turn = (now) => {
        const t = matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : Math.min(1, (now - begin) / 700);
        yaw = old + delta * t * t * (3 - 2 * t);
        pitch = from * (1 - t) + 0.095 * t;
        draw();
        if (t < 1) frame = requestAnimationFrame(turn);
      };
      turn(begin);
    }
  }
  const keys = (e) => {
    if (
      !active ||
      e.target.tagName === "SELECT" ||
      document.querySelector("dialog[open]")
    )
      return;
    const key = e.key.toLowerCase();
    if (key === "a" || key === "d") yaw += key === "a" ? 0.1 : -0.1;
    if (key === "w" || key === "s") {
      if (pano || balcony) return zoom(key === "w" ? -3 : 3);
      const dir = key === "w" ? -0.19 : 0.19;
      move(Math.sin(yaw) * dir, Math.cos(yaw) * dir);
    }
    draw();
  };
  function move(dx, dz) {
    const x = cam.position.x + dx,
      z = cam.position.z + dz;
    if (Math.abs(x) > 11 || z > 7.65 || z < -7.5) return;
    const obstacles = [
      [0, 4.9, 5.2, 1.4],
      [0, 2.13, 4, 1.2],
      [0, -0.93, 5.9, 1.25],
      [0, -2.9, 2.4, 1.6],
      [-7.9, -2.2, 3.3, 3.5],
      [7.9, -2.2, 3.3, 3.5],
      [7.9, 4.6, 3.3, 3.5],
      [0, 7.25, 8.3, 1.2],
      [-5, -7, 3.5, 1.25],
      [5, -7, 3.5, 1.25],
    ];
    if (
      obstacles.some(
        ([cx, cy, w, d]) =>
          Math.abs(x - cx) < w / 2 + 0.13 && Math.abs(z + cy) < d / 2 + 0.13,
      )
    )
      return;
    const crossing = (coord, a, b) => (a - coord) * (b - coord) <= 0 && a !== b;
    if (
      (crossing(4.3, Math.abs(cam.position.x), Math.abs(x)) &&
        (z > -2.1 || z < -3.9)) ||
      (crossing(-1.9, cam.position.z, z) && Math.abs(x) > 5.5) ||
      (crossing(-8.7, cam.position.x, x) && z < -2)
    )
      return;
    cam.position.set(x, 1.54, z);
  }
  window.addEventListener("keydown", keys);
  return {
    light(day, night) {
      sun.intensity = 3.1 + day * 0.7 - night * 3.1;
      sun.color.set(0xffce99).lerp(new T.Color(0xfffff3), day);
      sun.position.set(5 - 10 * day, 3.5 + day * 4, 14);
      bounce.intensity = 0.65 + day * 0.65 - night * 0.29;
      scene.environmentIntensity = 0.75 + day * 0.38 - night * 0.52;
      scene.backgroundIntensity = 1 + day * 0.65 - night * 0.94;
      suite.children.forEach((o) => {
        if (o.isPointLight) o.intensity = 1.1 + night * 3.7 - day * 0.85;
      });
      renderer.shadowMap.needsUpdate = true;
      draw();
    },
    start,
    viewFloor,
    draw,
    control,
    curtain,
    step(dir) {
      move(-dir * Math.sin(yaw), -dir * Math.cos(yaw));
      draw();
    },
    stop() {
      active = false;
      drag = null;
      cancelAnimationFrame(frame);
    },
  };
}
