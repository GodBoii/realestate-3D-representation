import { drawRoom } from "./room-light.js";
import { windowLight } from "./window-light.js";
import * as T from "three";
import { entrance } from "./entrance.js";
import { featured, fitOut, specials } from "./suites.js";

// Find a walking route on the same clearance field used for manual movement.
export function route(clear, start, end) {
  const direct = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.07);
    for (let i = 1; i <= n; i++)
      if (
        !clear(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.23)
      )
        return false;
    return true;
  };
  if (direct(start, end)) return [end];
  const queue = [start],
    seen = new Set();
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (Math.hypot(p.x - end.x, p.z - end.z) < 0.55 && direct(p, end)) {
      const points = [end];
      for (let q = p; q; q = q.prev) points.unshift(q);
      const path = [];
      for (let j = 0; j < points.length - 1;) {
        let k = points.length - 1;
        while (k > j + 1 && !direct(points[j], points[k])) k--;
        path.push(points[k]);
        j = k;
      }
      return path;
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = p.x + dx * 0.21,
        z = p.z + dz * 0.21,
        key = Math.round(x * 100) + ":" + Math.round(z * 100);
      if (!seen.has(key) && clear(x, z)) {
        seen.add(key);
        queue.push({ x, z, prev: p });
      }
    }
  }
  return [];
}

export function propertyTour(renderer, city, sky, textures) {
  const door = entrance(textures),
    canvas = renderer.domElement;
  const cam = new T.PerspectiveCamera(71, 1, 0.035, 100),
    outside = new T.PerspectiveCamera(71, 1, 0.12, 7200);
  cam.layers.enable(1);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let building,
    level,
    fit,
    hidden,
    panel,
    plan,
    drag,
    signal,
    frame,
    last,
    opening,
    path = [],
    target,
    yaw,
    pitch,
    scale,
    azimuth,
    elevation,
    dirty,
    lights;
  let day = 0,
    night = 0;
  const keys = new Set();
  function dispose() {
    if (!fit) return;
    const materials = new Set();
    fit.scene.traverse((o) => {
      if (o.isReflector) {
        o.geometry.dispose();
        o.dispose();
        return;
      }
      o.geometry?.dispose();
      if (o.material) materials.add(o.material);
      o.shadow?.dispose();
    });
    materials.forEach((m) => m.dispose());
    fit = null;
  }
  function illuminate(d, n) {
    day = d;
    night = n;
    if (!fit) return;
    const { scene, lamps, outdoor } = fit;
    if (fit.water) {
      fit.water.uniforms.time.refresh();
      fit.water.uniforms.day.value = d;
      fit.water.uniforms.night.value = n;
    }
    lights.fill?.(d, n);
    scene.environmentIntensity = 0.56 + d * 0.46 - n * 0.44;
    lights.sky.color
      .set(0xffefda)
      .lerp(new T.Color(0xddeeff), d)
      .lerp(new T.Color(0x98baff), n);
    lights.sky.intensity = 1.55 + 0.76 * d - 1.21 * n;
    if (!outdoor) {
      // Limit uniform sky fill so daylight reads strongest at the glazing.
      scene.environmentIntensity *= 0.82 - 0.22 * d + 0.18 * n;
      lights.sky.intensity *= 0.72 - 0.24 * d + 0.28 * n;
    }
    lights.sun.shadow.radius =
      ((0.042 - 0.021 * d + 0.01 * n) * lights.sun.shadow.mapSize.x) / 30;
    lights.sun.intensity = (outdoor ? 2.18 : 1.48) + d * 1.18 - n * 1.32;
    lights.sun.position.set(-6 + d * 14, 4 + d * 7, -12);
    lights.sun.color
      .set(0xffbd83)
      .lerp(new T.Color(0xfff6e5), d)
      .lerp(new T.Color(0x9fb6ff), n);
    lamps.forEach(
      (l) => (l.intensity = (4.9 + n * 5 - d * 3.6) * (l.userData.power ?? 1)),
    );
    fit.glow.emissiveIntensity = 1.1 + n * 1.6 - d * 0.87;
    lights.sun.shadow.needsUpdate = true;
    dirty = true;
  }
  function floor(n, animate = true) {
    dispose();
    level = n;
    fit = fitOut(building, n, textures, sky);
    fit.scene.environment = sky;
    const sun = new T.DirectionalLight(),
      ambient = new T.HemisphereLight(0xfff9ef, 0xe8cdbb);
    lights = {
      sun,
      sky: ambient,
      fill: fit.outdoor
        ? null
        : windowLight(fit.shell, fit.width - 0.3, 3.14, -6.08),
    };
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      left: -15,
      right: 15,
      top: 15,
      bottom: -15,
      near: 0.1,
      far: 36,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.011;
    fit.scene.add(sun, ambient);
    illuminate(day, night);
    panel
      .querySelector(".room-list")
      .replaceChildren(...fit.rooms.map((r, i) => new Option(r.name, i)));
    panel.querySelector(".floor-list").value = n;
    const pins = panel.querySelector(".suite-pins");
    pins.replaceChildren(
      ...fit.rooms.map((r, i) => {
        const btn = document.createElement("button");
        btn.textContent = r.name;
        btn.onclick = () => {
          setPlan(false);
          go(i, true);
        };
        return btn;
      }),
    );
    go(0, true);
    setPlan(plan);
    if (!plan && animate && !reduced.matches && !fit.outdoor)
      opening = performance.now();
  }
  function go(i, instant = false) {
    opening = null;
    target = fit.rooms[i];
    panel.querySelector(".room-list").value = i;
    path =
      instant || reduced.matches ? [] : route(fit.clear, cam.position, target);
    if (!path.length) {
      cam.position.set(target.x, 1.57, target.z);
      yaw = target.yaw;
      pitch = -0.125;
    }
    dirty = true;
  }
  function setPlan(on) {
    plan = on;
    opening = null;
    path = [];
    keys.clear();
    drag = null;
    panel.classList.toggle("cutaway", on);
    panel.querySelector(".plan-button").textContent = on
      ? "Walk in 3D"
      : "Floor plan";
    fit.shell.visible = !on;
    azimuth = 0.1;
    elevation = 1.23;
    scale = 1;
    if (!on) go(+panel.querySelector(".room-list").value, true);
    dirty = true;
  }
  function draw(now) {
    if (lights.sun.shadow.needsUpdate) renderer.shadowMap.needsUpdate = true;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    cam.aspect = aspect;
    if (plan) {
      cam.fov = 33;
      const distance = scale * Math.max(33, (fit.width * 2.25) / aspect);
      cam.position.setFromSphericalCoords(
        distance,
        Math.PI / 2 - elevation,
        azimuth,
      );
      cam.lookAt(0, 0, 0);
      cam.far = distance + 60;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      panel.querySelectorAll(".suite-pins button").forEach((el, i) => {
        const r = fit.rooms[i],
          p = new T.Vector3(r.x, 0.8, r.z).project(cam);
        el.style.left = (1 + p.x) * 50 + "%";
        el.style.top = (1 - p.y) * 50 + "%";
      });
      renderer.render(fit.scene, cam);
      return;
    }
    cam.fov = (aspect < 0.85 ? 85 : 70) * scale;
    cam.far = 100;
    cam.updateProjectionMatrix();
    cam.rotation.set(pitch, yaw, 0, "YXZ");
    outside.aspect = aspect;
    outside.fov = cam.fov;
    outside.updateProjectionMatrix();
    const { turn, origin } = fit;
    outside.rotation.set(pitch, yaw + turn, 0, "YXZ");
    outside.position
      .copy(cam.position)
      .applyAxisAngle(new T.Vector3(0, 1, 0), turn);
    outside.position.add(origin);
    renderer.render(city, outside);
    renderer.autoClear = false;
    try {
      renderer.clearDepth();
      renderer.shadowMap.needsUpdate = lights.sun.shadow.needsUpdate;
      if (fit.outdoor) renderer.render(fit.scene, cam);
      else drawRoom(renderer, fit.scene, cam);
      if (opening !== null) {
        const t = Math.min(1, (now - opening) / 1380);
        door(renderer, aspect, level, t);
        if (t >= 1) opening = null;
      }
    } finally {
      renderer.autoClear = true;
    }
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    if (document.querySelector("dialog[open]")) keys.clear();
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    if (!plan && keys.size) {
      yaw += axis("a", "d") * dt * 1.65;
      const step = axis("w", "s") * dt * 2.65;
      const p = cam.position,
        x = p.x - step * Math.sin(yaw),
        z = p.z - step * Math.cos(yaw);
      if (fit.clear(x, p.z)) p.x = x;
      if (fit.clear(p.x, z)) p.z = z;
      dirty = true;
    }
    if (path.length) {
      const p = cam.position,
        q = path[0],
        dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz);
      const a =
        d < 1.6 && path.length === 1 ? target.yaw : Math.atan2(-dx, -dz);
      yaw +=
        Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) * Math.min(1, dt * 6);
      pitch += (-0.13 - pitch) * dt * 5;
      const f = Math.min(1, (dt * 3.3) / Math.max(0.001, d));
      p.x += dx * f;
      p.z += dz * f;
      if (d < 0.02 && (path.length > 1 || Math.cos(target.yaw - yaw) > 0.999))
        path.shift();
      dirty = true;
    }
    if (
      fit.water &&
      !plan &&
      !reduced.matches &&
      now - fit.water.uniforms.time.value * 1000 > 50
    ) {
      fit.water.uniforms.time.value = now / 1000;
      dirty = true;
    }
    if (dirty || opening !== null) {
      draw(now);
      dirty = false;
    }
  }
  function start(b, n, root, showPlan) {
    building = b;
    panel = root;
    plan = showPlan;
    hidden = city.getObjectByName(b.id);
    hidden.visible = false;
    signal = new AbortController();
    const on = (o, name, fn) =>
      o.addEventListener(name, fn, { signal: signal.signal });
    const floors = panel.querySelector(".floor-list");
    for (let l = b.levels; l >= 1; l--) {
      const name = specials[b.id][l];
      floors.add(new Option("L" + l + (name ? " · " + name : ""), l));
    }
    floors.onchange = () => {
      floor(+floors.value);
      floors.blur();
    };
    panel.querySelector(".room-list").onchange = (e) => {
      e.target.blur();
      const i = +e.target.value;
      if (plan) {
        setPlan(false);
        go(i, true);
      } else go(i);
    };
    panel.querySelector(".plan-button").onclick = () => {
      const toggle = () => {
        if (panel !== root) return;
        setPlan(!plan);
        draw(performance.now());
      };
      if (reduced.matches || !document.startViewTransition) toggle();
      else document.startViewTransition(toggle);
    };
    panel.querySelector(".recenter").onclick = () => setPlan(plan);
    function interrupt() {
      path = [];
      opening = null;
      dirty = true;
    }
    function down(e, key) {
      if (plan) return;
      interrupt();
      keys.add(key);
      if (e.pointerId !== undefined)
        e.currentTarget.setPointerCapture(e.pointerId);
    }
    for (const btn of panel.querySelectorAll("[data-step]")) {
      on(btn, "pointerdown", (e) => down(e, btn.dataset.step));
      on(btn, "lostpointercapture", () => keys.delete(btn.dataset.step));
    }
    const code = (e) =>
      ({ arrowup: "w", arrowdown: "s", arrowleft: "a", arrowright: "d" })[
        e.key.toLowerCase()
      ] || e.key.toLowerCase();
    on(window, "keydown", (e) => {
      if (
        !"wasd".split("").includes(code(e)) ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        document.querySelector("dialog[open]") ||
        e.target.matches("select,input")
      )
        return;
      e.preventDefault();
      down(e, code(e));
    });
    on(window, "keyup", (e) => keys.delete(code(e)));
    on(window, "blur", () => keys.clear());
    on(canvas, "pointerdown", (e) => {
      interrupt();
      drag = [e.clientX, e.clientY];
      canvas.setPointerCapture(e.pointerId);
    });
    on(canvas, "pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag[0],
        dy = e.clientY - drag[1];
      drag = [e.clientX, e.clientY];
      if (plan) {
        azimuth -= dx * 0.007;
        elevation = T.MathUtils.clamp(elevation + dy * 0.007, 0.42, 1.56);
      } else {
        yaw -= dx * 0.004;
        pitch = T.MathUtils.clamp(pitch - dy * 0.004, -1.32, 1.32);
      }
      dirty = true;
    });
    on(canvas, "lostpointercapture", () => (drag = null));
    on(canvas, "wheel", (e) => {
      scale = T.MathUtils.clamp(scale + Math.sign(e.deltaY) * 0.07, 0.65, 1.24);
      dirty = true;
    });
    on(window, "resize", () => (dirty = true));
    floor(n ?? featured[b.id]);
    last = performance.now();
    tick(last);
  }
  function stop() {
    if (!fit) return;
    cancelAnimationFrame(frame);
    signal.abort();
    hidden.visible = true;
    keys.clear();
    dispose();
    panel = null;
  }
  return {
    start,
    stop,
    illuminate,
    refresh() {
      dirty = true;
    },
  };
}
