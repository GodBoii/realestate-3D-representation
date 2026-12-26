import { apartment } from "./apartment.js";
import { entrance } from "./entrance.js";
import { floorEye, localPoint, podium } from "./location.js";
import { spanCenter } from "./bandra.js";
import { furnishings } from "./finish.js";
import * as T from "three";
const clamp = T.MathUtils.clamp;
const points = [
  [3.63, 1.42, 1.94, 1.23],
  [5.06, 1.39, 5.42, -2.33],
  [3.68, 1.45, -0.25, 2.28],
  [2.42, 1.55, 6.22, 0.92],
];
export function interior(renderer, home, sky, exterior, textures) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(74, 1, 0.03, 180);
  const doorway = entrance(textures);
  const outside = new T.PerspectiveCamera(60, 1, 0.14, 7200);
  let residence = 24,
    entry = 1;
  const canvas = renderer.domElement;
  const loader = new T.TextureLoader();
  const lounge = loader.load("/view0.webp", draw);
  lounge.colorSpace = T.SRGBColorSpace;
  furnishings(home, textures);
  const suite = home.clone();
  suite.position.set(0, 0, 0);
  suite.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });

  const curtains = new T.Group();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fabric = new T.MeshStandardMaterial({
    ...textures.linen,
    color: 0xfff0d7,
    roughness: 0.96,
    side: T.DoubleSide,
  });
  const cloth = new T.PlaneGeometry(11, 2.32, 432, 12);
  const { position, uv: curtainUV } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    const phase = x * 22 + 0.22 * Math.sin(x * 3 + y);
    position.setZ(
      i,
      0.09 * Math.sin(phase) +
        0.019 * Math.cos(phase * 2) +
        0.014 * y * Math.cos(x * 3),
    );
    position.setY(i, y + 0.006 * Math.sin(phase) * (0.5 - y * 0.42));
    curtainUV.setXY(i, x * 1.2, y * 1.2);
  }
  cloth.computeVertexNormals();
  for (const side of [-1, 1]) {
    const panel = new T.Mesh(cloth, fabric);
    panel.position.set(side * 10.54, 1.18, 5.71);
    panel.scale.x = 0.084;
    curtains.add(panel);
  }
  suite.add(curtains);
  let curtainFrame,
    closed = false,
    closure = 0;
  function curtain() {
    closed = !closed;
    cancelAnimationFrame(curtainFrame);
    const start = performance.now(),
      from = closure,
      to = Number(closed);
    function pull(now) {
      const t = reduce.matches
        ? 1
        : Math.min(1, (now - start) / Math.max(1, 1150 * Math.abs(to - from)));
      closure = from + (to - from) * t * t * (3 - 2 * t);
      for (const panel of curtains.children) {
        panel.scale.x = 0.084 + 0.916 * closure;
        panel.position.x =
          Math.sign(panel.position.x) * (11 - 5.5 * panel.scale.x);
      }
      illuminate();
      renderer.shadowMap.needsUpdate = true;
      draw();
      if (t < 1) curtainFrame = requestAnimationFrame(pull);
    }
    pull(start);
  }
  const { ceiling, lamps } = apartment(suite, textures);
  function illuminate() {
    for (const { lamp, power } of lamps)
      lamp.intensity =
        power * (1 + nightlight * 1.85 - daylight * 0.58 + closure * 0.4);
    sun.intensity =
      (2.35 + daylight * 1.1 - nightlight * 2.35) * (1 - 0.86 * closure);
  }
  let daylight = 0,
    nightlight = 0;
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
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.009;
  sun.shadow.bias = -0.00012;
  suite.add(sun);
  suite.traverse((o) => {
    if (o.isMesh) {
      o.castShadow =
        o !== ceiling && !o.material.transparent && o.material !== fabric;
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
    if (pano || balcony)
      return renderer.render(balcony ? exterior : scene, cam);
    // Local +Z faces west. Match both projections but keep independent depth
    // ranges so the coastline and millimetre-scale fittings stay precise.
    outside.aspect = cam.aspect;
    outside.fov = cam.fov;
    outside.updateProjectionMatrix();
    outside.rotation.set(pitch, yaw - Math.PI / 2, 0, "YXZ");
    outside.position.set(
      -cam.position.z - 5,
      floorEye(residence) - 1.6 + cam.position.y,
      cam.position.x,
    );
    const refresh = renderer.shadowMap.needsUpdate;
    renderer.render(exterior, outside);
    renderer.shadowMap.needsUpdate = refresh;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.clearDepth();
      renderer.render(scene, cam);
      if (entry < 1) doorway(renderer, cam.aspect, residence, entry);
    } finally {
      renderer.autoClear = autoClear;
    }
  }
  function look(index) {
    cancelAnimationFrame(frame);
    const [x, y, z, a] = points[index];
    cam.position.set(x, y, z);
    yaw = Math.PI - a;
    pitch = index === 3 ? -0.09 : -0.14;
    way = index;
    draw();
  }
  let balconyX, balconyZ;
  function viewFloor(floor, direction) {
    way = floor;
    cancelAnimationFrame(frame);
    const oldY = cam.position.y,
      targetY = floorEye(floor);
    if (!direction && !reduce.matches) {
      const begin = performance.now();
      // Track just beyond the rail before passing the slabs, including on reversal.
      const axis = Math.abs(balconyX) > 11 ? "x" : "z";
      const rest = axis === "x" ? balconyX : balconyZ;
      const outside = Math.sign(rest) * (axis === "x" ? 14.1 : 10.85);
      const initial = cam.position[axis];
      const duration = 790 + Math.min(840, Math.abs(targetY - oldY) * 10);
      const smooth = (t) => T.MathUtils.smoothstep(t, 0, 1);
      function ride(now) {
        const t = Math.min(1, (now - begin) / duration);
        cam.position[axis] =
          t < 0.5
            ? T.MathUtils.lerp(initial, outside, smooth(t / 0.22))
            : T.MathUtils.lerp(outside, rest, smooth((t - 0.78) / 0.22));
        cam.position.y = T.MathUtils.lerp(
          oldY,
          targetY,
          smooth((t - 0.22) / 0.56),
        );
        draw();
        if (t < 1) frame = requestAnimationFrame(ride);
      }
      ride(begin);
      return;
    }
    if (!direction) cam.position.set(balconyX, targetY, balconyZ);
    cam.position.y = targetY;
    if (direction) {
      const [x, z, heading] = {
        coast: [-12.82, -5.7, canvas.clientWidth < 600 ? 355 : 332],
        link: [-8, -9, 0],
        sea: [-12.85, 0, 270],
        city: [12.86, 3.5, 90],
        south: [-8, 9, 180],
      }[direction];
      cam.position.x = balconyX = x;
      cam.position.z = balconyZ = z;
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
  function start(index, isPano, floor, level = residence) {
    const arriving = !active && !isPano && !floor && !reduce.matches;
    residence = level;
    entry = arriving ? 0 : 1;
    halt();
    active = true;
    renderer.shadowMap.needsUpdate = true;
    pano = isPano;
    balcony = !!floor;
    suite.visible = !pano && !balcony;
    sphere.visible = pano;
    cam.near = balcony ? 0.14 : 0.03;
    cam.far = balcony ? 7200 : 180;
    scene.backgroundRotation.y = balcony ? -0.18 : -1.32;
    scene.background = null;
    cam.fov = pano ? 73 : balcony ? 61 : canvas.clientWidth < 600 ? 78 : 66;
    tv.visible = false;
    channel = 0;
    if (balcony) {
      viewFloor(floor, "coast");
    } else if (!pano) {
      look(index);
      if (arriving) {
        const begin = performance.now();
        function open(now) {
          entry = reduce.matches ? 1 : clamp((now - begin) / 1750, 0, 1);
          draw();
          if (entry < 1) frame = requestAnimationFrame(open);
        }
        frame = requestAnimationFrame(open);
      }
    } else {
      pitch = -0.04;
      yaw = 0;
      cam.position.set(0, 0, 0);
      draw();
    }
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!active) return;
    if (!balcony) cancelAnimationFrame(frame);
    if (entry < 1) {
      entry = 1;
      draw();
    }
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
  // Integrate small impulses so rapid taps can reverse a step without a jump.
  let travel = 0,
    turning = 0,
    lastTick,
    walkFrame;
  function halt() {
    cancelAnimationFrame(walkFrame);
    travel = turning = 0;
    walkFrame = undefined;
  }
  function tick(now) {
    if (!active || document.querySelector("dialog[open]")) return halt();
    const dt = clamp((now - lastTick) / 1000, 0, 0.075);
    lastTick = now;
    const blend = reduce.matches ? 1 : 1 - Math.exp(-dt * 15);
    const step = travel * blend;
    yaw += turning * blend;
    travel -= step;
    turning *= 1 - blend;
    if (step) move(-step * Math.sin(yaw), -step * Math.cos(yaw));
    draw();
    if (Math.abs(travel) + Math.abs(turning) > 0.0005)
      walkFrame = requestAnimationFrame(tick);
    else halt();
  }
  function stride(distance, rotation = 0) {
    if (entry < 1) {
      entry = 1;
      cancelAnimationFrame(frame);
    }
    travel = clamp(travel + distance, -0.52, 0.52);
    turning = clamp(turning + rotation, -0.29, 0.29);
    if (walkFrame !== undefined) return;
    lastTick = performance.now();
    if (reduce.matches) tick(lastTick);
    else walkFrame = requestAnimationFrame(tick);
  }
  const keys = (e) => {
    if (
      !active ||
      e.target.tagName === "SELECT" ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      document.querySelector("dialog[open]")
    )
      return;
    const key = e.key.toLowerCase();
    if (key === "a" || key === "d")
      return stride(0, key === "a" ? 0.073 : -0.073);
    if (key !== "w" && key !== "s") return;
    if (pano || balcony) return zoom(key === "w" ? -3 : 3);
    stride((key === "w" ? 1 : -1) * (e.repeat ? 0.059 : 0.18));
  };
  function move(dx, dz) {
    // Slide along a wall when a diagonal step is partially blocked.
    if (dx && dz) {
      move(dx, 0);
      move(0, dz);
      return;
    }
    const x = cam.position.x + dx,
      z = cam.position.z + dz;
    if (Math.abs(x) > 11 || z > 7.65 || z < -7.5) return;
    const obstacles = [
      [0, 4.9, 5.2, 1.4],
      [0, 2.13, 4, 1.2],
      [0, -0.93, 5.9, 1.25],
      [-2.6, -2.1, 1, 1.5],
      [-2.75, -4, 1.26, 1.26],
      [2.75, -4, 1.26, 1.26],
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
      (closure > 0 &&
        Math.abs(x) > 11 * (1 - closure) - 0.1 &&
        crossing(5.71, cam.position.z, z)) ||
      (crossing(4.3, Math.abs(cam.position.x), Math.abs(x)) &&
        (z > -2.1 || z < -3.9)) ||
      (crossing(-1.9, cam.position.z, z) && Math.abs(x) > 5.5) ||
      (crossing(-8.7, cam.position.x, x) && z < -2)
    )
      return;
    cam.position.set(x, cam.position.y, z);
  }
  window.addEventListener("keydown", keys);
  return {
    light(day, night) {
      daylight = day;
      nightlight = night;
      illuminate();
      sun.color.set(0xffce99).lerp(new T.Color(0xfffff3), day);
      sun.position.set(5 - 10 * day, 3.5 + day * 4, 14);
      bounce.intensity = 1.27 + day * 0.76 - night * 0.98;
      scene.environmentIntensity = 0.75 + day * 0.38 - night * 0.52;
      renderer.shadowMap.needsUpdate = true;
      draw();
    },
    start,
    viewFloor,
    draw,
    control,
    curtain,
    step: stride,
    stop() {
      halt();
      active = false;
      drag = null;
      cancelAnimationFrame(frame);
    },
  };
}
