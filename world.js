import { buildingDetails } from "./city-detail.js";
import { coastalLight } from "./coastal-light.js";
import { forecourts, outsideForecourt } from "./forecourts.js";
import { propertyTour } from "./property-tour.js";
import { floorTooltip } from "./floor-tooltip.js";
import { podium } from "./location.js";
import { buildings } from "./buildings.js";
import { landmarks, contextBuildings, propertyPicker } from "./landmarks.js";
import { landscape, terraces } from "./landscape.js";
import { surroundings, waterfront } from "./neighbourhood.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { atmosphere, radiance, seaBreeze } from "./atmosphere.js";
import { water } from "./water.js";
import { streets } from "./tower-roads.js";
import { surfaces, finishTower } from "./finish.js";
import { interior } from "./tour.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export async function build(root, onSelect, enter) {
  const [
    { scene: tower },
    site,
    { scene: furnished },
    dusk,
    daylight,
    { scene: shrubs },
    groves,
  ] = await Promise.all([
    new GLTFLoader().loadAsync("/aurelia.glb"),
    fetch("/worli.json").then((r) => {
      if (!r.ok) throw Error("Worli geometry unavailable: " + r.status);
      return r.json();
    }),
    new GLTFLoader().loadAsync("/home.glb"),
    new HDRLoader().loadAsync("/sunset.hdr"),
    new HDRLoader().loadAsync("/day.hdr"),
    new GLTFLoader().loadAsync("/shrubs.glb"),
    fetch("/groves.json").then((r) => {
      if (!r.ok) throw Error("Tree placements unavailable: " + r.status);
      return r.json();
    }),
  ]);
  const render = new T.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = render.domElement;
  root.replaceChildren(canvas);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 1.4, 7200);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.maxPolarAngle = Math.PI * 0.56;
  const ambient = new T.HemisphereLight(0xd7e6ff, 0xb49d84, 1.6);
  const sun = new T.DirectionalLight(0xffdda4, 2.5);
  sun.position.set(-70, 120, 60);
  const fill = new T.DirectionalLight(0xbfe0ff, 1.2);
  fill.position.set(60, 35, -30);
  site.buildings = contextBuildings(site.buildings);
  const blocks = surroundings(site.buildings);
  const base = new T.Group();
  base.add(buildingDetails(site.buildings, { mapDriveway: false }));
  const environment = radiance(render, dusk, daylight);
  const { sky } = environment;
  scene.environment = sky;
  scene.environmentIntensity = 0.6;
  for (const texture of [dusk, daylight]) {
    texture.wrapS = T.RepeatWrapping;
  }
  const dome = atmosphere(scene, dusk, daylight);
  const target = new T.WebGLCubeRenderTarget(256, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const probe = new T.CubeCamera(0.35, 7200, target);
  probe.position.y = 38;
  const captured = { value: 0 };
  let reflectionTime = -1,
    captureAfter = 0,
    refreshProbe;

  tower.remove(tower.getObjectByName("Home"));
  const home = furnished.getObjectByName("Home");
  const textures = surfaces(home);
  const facade = finishTower(tower, blocks, dusk, textures, {
    daylight,
    texture: target.texture,
    captured,
  });
  landscape(tower, textures, shrubs);
  terraces(tower, textures);
  tower.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true;
  });
  blocks.castShadow = blocks.receiveShadow = true;
  const ground = waterfront(base, site.land, site.buildings, textures, () => {
    dirty = true;
    if (!active) tour.draw();
  });
  const terrain = ground.material;
  const sea = water(base, dusk, daylight, dome.solar);
  seaBreeze(base, sea.phase, dome);
  const roads = streets(
    base,
    site.roads,
    textures,
    groves.filter(outsideForecourt),
    site.curbs,
  );
  let power = 1;
  scene.add(tower, blocks, base, sun, sun.target, fill, ambient, home);
  const visits = propertyTour(render, scene, sky, textures);
  const tour = interior(render, home, sky, scene, textures);
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFShadowMap;
  render.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    bottom: -17,
    top: 17,
    near: 0.1,
    far: 280,
  });
  function shadowArea(inside, site = null) {
    // Keep the sun direction fixed when centring the shadow frustum on another plot.
    sun.position.sub(sun.target.position);
    sun.target.position.set(site?.x ?? 0, inside ? 0 : 36, site?.z ?? 0);
    sun.position.add(sun.target.position);
    // Keep enough depth for neighbouring casters while resolving small arcade reveals.
    const radius = inside
      ? 17
      : site
        ? Math.min(148, 64 + site.levels * 2.4)
        : 148;
    Object.assign(sun.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      far: inside ? 280 : 620,
    });
    sun.shadow.camera.updateProjectionMatrix();
    render.shadowMap.needsUpdate = true;
  }
  sun.shadow.radius = 2.4;
  sun.shadow.normalBias = 0.065;
  sun.shadow.bias = -0.0001;
  home.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  const fog = new T.FogExp2(0x766d78, 0.00104);
  const floors = tower.children
    .filter((o) => o.name.startsWith("Level"))
    .sort((a, b) => a.position.y - b.position.y);
  const glow = new Set();
  const tooltip = floorTooltip(root, canvas);
  landmarks(base, glow, textures);
  const pickProperty = propertyPicker(base, -podium);
  let overview = false;
  forecourts(base, site, textures, glow);
  floors.forEach((f) => {
    f.userData.y = f.position.y;
    f.traverse((o) => {
      if (!o.isMesh) return;
      if (["lit", "gold"].includes(o.material.name)) glow.add(o.material);
    });
  });
  const marker = new T.Mesh(
    new T.BoxGeometry(27.55, 3.75, 20.55),
    new T.MeshBasicMaterial({
      color: 0xffcb77,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
    }),
  );
  marker.add(
    new T.LineSegments(
      new T.EdgesGeometry(marker.geometry),
      new T.LineBasicMaterial({ color: 0xfff4cf }),
    ),
  );
  scene.add(marker);
  const ray = new T.Raycaster();
  let property,
    selected = 24,
    plan = false,
    active = false,
    dirty = true,
    tween,
    frame,
    pins = [],
    startPoint;
  const small = () => innerWidth <= 740 || innerWidth <= innerHeight;
  const exteriorFrame = coastalLight(render, scene, camera, sun, dome);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const focus = () =>
    overview
      ? new T.Vector3(104, 42, -15)
      : property
        ? new T.Vector3(property.x, property.levels * 2 - 7, property.z)
        : new T.Vector3(0, plan ? 0 : 52, 0);
  function eye() {
    if (overview)
      return new T.Vector3(-0.08, 0.27, 1)
        .setLength(Math.max(570, (small() ? 560 : 830) / camera.aspect))
        .add(focus());
    if (property) {
      const distance =
        Math.max(95, property.levels * 10.1, 87 / camera.aspect) *
        (small() ? 1.22 : 1);
      const bearing = {
        folio: [0.45, 0.48, 1],
        sol: [-0.48, 0.48, 1],
        lotus: [0.21, 0.76, 1],
        indigo: [-1, 0.35, 0.44],
        pearl: [-1, 0.52, -0.36],
        saffron: [-0.46, 0.64, 1],
        canopy: [-1, 0.42, 0.26],
        meridian: [-0.42, 0.38, 1],
        haven: [0.26, 0.39, 1],
      };
      return new T.Vector3(...bearing[property.id])
        .setLength(distance)
        .add(focus());
    }
    const dir = plan ? new T.Vector3(8, 32, 23) : new T.Vector3(207, 38, 32);
    const distance = plan
      ? Math.max(45, (small() ? 46 : 68) / camera.aspect)
      : Math.max(small() ? 318 : 248, 56 / camera.aspect);
    return dir.setLength(distance).add(focus());
  }
  function size() {
    const w = root.clientWidth,
      h = root.clientHeight;
    camera.setViewOffset(
      w,
      h,
      small() ? 0 : -w * (overview ? 0.15 : 0.105),
      small() ? h * (overview ? 0.155 : 0.11) : 0,
      w,
      h,
    );
    if (overview) controls.maxDistance = Math.max(650, 750 / camera.aspect);
    render.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    render.setSize(w, h);
    dirty = true;
  }
  function setCamera() {
    controls.target.copy(focus());
    camera.position.copy(eye());
    controls.update();
    dirty = true;
  }
  new ResizeObserver(() => {
    if (active) {
      size();
      if (!tween) setCamera();
    } else {
      size();
      visits.refresh();
      tour.draw();
    }
  }).observe(root);
  let dolly;
  function captureSurroundings(now) {
    if (plan || home.visible || now < captureAfter || reflectionTime === power)
      return;
    // Capture the neighbourhood without self-reflections or the selection outline.
    const visible = marker.visible;
    tower.visible = marker.visible = false;
    try {
      probe.update(render, scene);
      captured.value = 1;
      reflectionTime = power;
    } finally {
      tower.visible = true;
      marker.visible = visible;
      render.shadowMap.needsUpdate = true;
    }
    dirty = true;
  }
  function light(v) {
    captureAfter = performance.now() + 280;
    clearTimeout(refreshProbe);
    refreshProbe = setTimeout(() => {
      environment.update(day, night);
      dirty = true;
      if (tower.visible && !home.visible)
        captureSurroundings(performance.now() + 1);
      if (!active) {
        visits.refresh();
        tour.draw();
      }
    }, 320);
    const night = Math.max(0, (v - 60) / 40),
      day = Math.max(0, 1 - v / 60);
    if (day === 1 || night === 1 || v === 60) environment.update(day, night);
    dome.day.value = day;
    dome.night.value = night;
    scene.environmentIntensity = 0.65 + day * 0.4 - night * 0.48;

    sea.light.value = 1 + day - night * 0.82;
    power = 1.35 + night - day * 1.32;
    roads.light(0, power);
    facade(day, night);

    sun.intensity = 2.64 + day * 1.6 - night * 2.56;
    ambient.intensity = 0.78 + day * 0.64 - night * 0.57;
    fill.intensity = 0.54 - night * 0.36;
    sun.color.set(0xffc485).lerp(new T.Color(0xfff4dc), day);
    home.traverse((o) => {
      if (o.isMesh && o.material.lightMap)
        o.material.lightMapIntensity = 3.8 + night * 2 - day * 2.6;
    });
    sun.position.set(-270 + day * 394, 44 + day * 184, 30 + day * 142);
    dome.solar.value.copy(sun.position).normalize();
    if (plan) sun.position.set(-52 + day * 85, 78 + day * 46, 64);
    sun.position.add(sun.target.position);
    // Keep the filter width in world units as the shadow camera changes scale.
    const penumbra = plan
      ? 0.05
      : (0.46 - 0.25 * day + 0.09 * night) *
        Math.min(1, sun.shadow.camera.right / 115);
    sun.shadow.radius =
      (penumbra * sun.shadow.mapSize.x) / (2 * sun.shadow.camera.right);
    sun.shadow.normalBias = plan ? 0.012 : 0.058;
    for (const mat of glow)
      mat.emissive
        .copy(mat.color)
        .multiplyScalar(0.73 + night * 1.4 - day * 0.69);
    fog.density = (overview ? 0.00085 : 0.0011) - 0.00018 * day;
    fog.color
      .set(0x705954)
      .lerp(new T.Color(0xaec1d1), day)
      .lerp(new T.Color(0x101b37), night);
    root.style.background = plan
      ? "radial-gradient(ellipse at 60% 42%, #494948, #141b26 63%, #090f19)"
      : "linear-gradient(#" +
        new T.Color(0x26304c)
          .lerp(new T.Color(0x508abd), day)
          .lerp(new T.Color(0x040b18), night)
          .getHexString() +
        ", #" +
        fog.color.getHexString() +
        " 48%)";
    render.shadowMap.needsUpdate = true;
    tour.light(day, night);
    visits.illuminate(day, night);
    dirty = true;
  }
  controls.addEventListener("start", () => {
    dolly = null;
  });
  function select(n, focusLevel = true) {
    if (property && focusLevel && tween && !tween.fromPlan) {
      tween = null;
      controls.enabled = true;
      setCamera();
    }
    if (focusLevel && active && !plan && !tween) {
      const dest = property
        ? new T.Vector3(property.x, 4 * n - 9, property.z)
        : new T.Vector3(0, (n - 1) * 3.6 + 1.8, 0);
      const offset = camera.position.clone().sub(controls.target).setLength(83);
      dolly = {
        time: performance.now(),
        dest,
        from: controls.target.clone(),
        origin: camera.position.clone(),
        end: offset.add(dest),
      };
    }
    selected = n;
    marker.position.y = (selected - 1) * 3.6 + 1.8;
    dirty = true;
  }
  function layout() {
    for (const { pos, btn } of pins) {
      const v = pos.clone().project(camera);
      btn.style.left = (v.x + 1) * 50 + "%";
      btn.style.top = (1 - v.y) * 50 + "%";
      btn.hidden =
        v.z > 1 || Math.abs(v.x) > 0.94 || Math.abs(v.y) > 0.9 || !!tween;
    }
  }
  const ease = (t) => t * t * t * (10 + t * (6 * t - 15));
  function animate(now) {
    if (!active) return;
    frame = requestAnimationFrame(animate);
    if (dolly && !tween) {
      const t = reduce.matches
        ? 1
        : Math.min(1, (now - dolly.time) / (dolly.duration ?? 850));
      controls.target.lerpVectors(dolly.from, dolly.dest, ease(t));
      const start = dolly.origin.clone().sub(dolly.from);
      const end = dolly.end.clone().sub(dolly.dest);
      const a = Math.atan2(start.x, start.z),
        delta = Math.atan2(end.x, end.z) - a;
      const u = ease(t),
        angle = a + Math.atan2(Math.sin(delta), Math.cos(delta)) * u;
      const radius = T.MathUtils.lerp(
        Math.hypot(start.x, start.z),
        Math.hypot(end.x, end.z),
        u,
      );
      camera.position
        .set(
          radius * Math.sin(angle),
          T.MathUtils.lerp(start.y, end.y, u),
          radius * Math.cos(angle),
        )
        .add(controls.target);
      dirty = true;
      if (t === 1) dolly = null;
    }
    if (tween) {
      const t =
        reduce.matches || tween.duration === 1
          ? 1
          : Math.min(1, (now - tween.start) / tween.duration);
      const s = ease(t),
        lift = plan ? s : tween.fromPlan ? 1 - s : 0;
      const y = (selected - 1) * 3.6;
      for (const [i, o] of floors.entries())
        o.position.y = o.userData.y + lift * (i + 1 > selected ? 160 : -155);
      tower.getObjectByName("Podium").position.y = -155 * lift;
      home.position.y = y * (1 - lift);
      // Keep the camera trained on the extracted floor as it separates.
      const tracking =
        plan || tween.fromPlan
          ? (y - 52) * (1 - lift) * ease(Math.min(1, lift * 4))
          : 0;
      if (plan || tween.fromPlan) {
        blocks.visible = base.visible = lift < 0.72;
        const fade = ease(T.MathUtils.clamp((lift - 0.36) / 0.36, 0, 1));
        dome.opacity.value = 1 - fade;

        blocks.material.transparent = true;
        blocks.material.uniforms.fade.value = 1 - fade;
        terrain.transparent = true;
        terrain.opacity = 1 - fade;
        roads.light(fade, power);
        sea.alpha.value = 1 - fade;
      }
      marker.visible = !overview && !property && lift < 0.01 && !plan;
      controls.target.lerpVectors(tween.target, focus(), s);
      controls.target.y += tracking;
      camera.position.lerpVectors(tween.eye, eye(), s);
      camera.position.y += tracking;
      if (plan || tween.fromPlan) {
        const arc = Math.sin(s * Math.PI);
        camera.position.x += arc * 23;
        camera.position.z -= arc * 27;
      }
      if (t === 1) {
        tween = null;
        controls.enabled = true;
        tower.visible = blocks.visible = base.visible = !plan;
        marker.visible = !overview && !property && !plan;
        dome.opacity.value = plan ? 0 : 1;
        home.visible = plan;
        scene.fog = plan ? null : fog;
        controls.minDistance = plan ? 18 : 34;
        if (!overview) controls.maxDistance = plan ? 105 : 470;
      }
      if (!tween) render.shadowMap.needsUpdate = true;
      dirty = true;
    }
    if (!plan && !reduce.matches && now - sea.phase.value * 1000 > 30) {
      sea.phase.value = now / 1000;
      roads.update(sea.phase.value);
      dirty = true;
    }
    // Keep the orbit above the street when zooming out from a low floor.
    controls.maxPolarAngle = plan
      ? Math.PI * 0.48
      : Math.acos(
          -Math.min(
            0.74,
            (controls.target.y + 5.35) / Math.max(1, controls.getDistance()),
          ),
        );
    captureSurroundings(now);
    if (controls.update() || dirty) {
      if (plan || tween?.fromPlan) render.render(scene, camera);
      else exteriorFrame(now, !reduce.matches);
      layout();
      dirty = false;
    }
  }
  function start(mode, n, holder, names, building) {
    overview = mode === "home";
    property = building;
    cancelAnimationFrame(frame);
    tour.stop();
    controls.enabled = true;
    const wasPlan = plan;
    plan = mode === "plan";
    shadowArea(plan, building);
    active = true;
    ground.load();
    size();
    dolly = null;
    select(n, false);
    controls.minDistance = 1;
    if (!overview) controls.maxDistance = 800;
    tower.visible = base.visible = blocks.visible = true;
    marker.visible = !overview && !property && !plan;
    home.visible = plan || wasPlan;
    dome.opacity.value = 1;
    blocks.material.uniforms.fade.value = 1;
    terrain.opacity = 1;
    roads.light(0, power);
    sea.alpha.value = 1;
    scene.fog = fog;
    pins = plan
      ? [
          [0, 1, 2.4],
          [7.9, 1, 2.4],
          [0, 1, -4.7],
          [-5, 1, 7],
        ].map((xyz, i) => {
          const btn = document.createElement("button");
          btn.className = "pin";
          btn.hidden = true;
          btn.textContent = names[i];
          btn.onclick = () => enter(i);
          holder.append(btn);
          return { btn, pos: new T.Vector3(...xyz) };
        })
      : [];
    if (wasPlan && plan) {
      setCamera();
    }
    if (!wasPlan && !plan) {
      if (overview) camera.position.copy(eye()).add(new T.Vector3(-17, 9, -5));
      else if (property)
        camera.position.copy(eye()).add(new T.Vector3(-30, 16, 8));
      else camera.position.set(-63, 93, 250);
      controls.target.copy(focus());
    }
    controls.enabled = false;
    tween = {
      fromPlan: wasPlan,
      start: performance.now(),
      eye: camera.position.clone(),
      target: controls.target.clone(),
      duration: plan && wasPlan ? 1 : plan || wasPlan ? 1900 : 1480,
    };
    animate(performance.now());
  }
  function hit(e) {
    if (!active || plan || tween || dolly) return;
    ray.setFromCamera(
      {
        x: (2 * e.clientX) / innerWidth - 1,
        y: 1 - (2 * e.clientY) / innerHeight,
      },
      camera,
    );
    return pickProperty(
      ray,
      tower,
      overview ? undefined : (property ?? buildings[0]),
    );
  }
  canvas.onpointerdown = (e) => {
    tooltip.hide();
    startPoint = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (e.buttons || e.pointerType === "touch") return;
    const target = hit(e);
    if (!target) return tooltip.hide();
    tooltip.show(
      e.clientX,
      e.clientY,
      target.building.name +
        " · " +
        (target.level ? "Floor " + target.level : "Lobby"),
      overview,
    );
  };
  canvas.onclick = (e) => {
    if (
      !active ||
      !startPoint ||
      Math.hypot(e.clientX - startPoint[0], e.clientY - startPoint[1]) > 5
    )
      return;
    const target = hit(e);
    if (!target) return;
    if (overview) onSelect(target.level, target.building);
    else if (!property && target.level && target.level !== 15)
      onSelect(target.level);
  };
  function balconyWater(now) {
    if (reduce.matches) return;
    if (now - sea.phase.value * 1000 > 35) {
      sea.phase.value = now / 1000;
      roads.update(sea.phase.value);
      tour.draw();
    }
    frame = requestAnimationFrame(balconyWater);
  }
  return {
    start,
    light,
    select,
    tour,
    visit(b, n, root, planView) {
      size();
      controls.enabled = false;
      tween = dolly = null;
      plan = false;
      ground.load();
      shadowArea(false, b);
      home.visible = marker.visible = false;
      tower.visible = blocks.visible = base.visible = true;
      for (const level of floors) level.position.y = level.userData.y;
      tower.getObjectByName("Podium").position.y = 0;
      dome.opacity.value =
        blocks.material.uniforms.fade.value =
        terrain.opacity =
        sea.alpha.value =
          1;
      scene.fog = fog;
      roads.light(0, power);
      visits.start(b, n, root, planView);
    },
    inside(index, floor) {
      size();
      controls.enabled = false;
      ground.load();
      tween = dolly = null;
      plan = false;
      shadowArea(false);
      home.visible = marker.visible = false;
      tower.visible = !!floor;
      blocks.visible = base.visible = true;
      for (const level of floors) level.position.y = level.userData.y;
      tower.getObjectByName("Podium").position.y = 0;
      dome.opacity.value = blocks.material.uniforms.fade.value = 1;
      scene.fog = fog;
      sea.alpha.value = 1;
      terrain.opacity = 1;
      roads.light(0, power);
      tour.start(index, floor, selected);
      if (floor && !reduce.matches) frame = requestAnimationFrame(balconyWater);
    },
    stop() {
      tooltip.hide();
      overview = false;
      visits.stop();
      tour.stop();
      active = false;
      cancelAnimationFrame(frame);
    },
    control(go) {
      dolly = null;
      if (go === "street" && !plan && !tween) {
        if (property) controls.minDistance = 5;
        dolly = {
          time: performance.now(),
          duration: 1650,
          dest: property
            ? new T.Vector3(property.x, -4.65, property.z + 12)
            : new T.Vector3(0, 5.4, 0),
          from: controls.target.clone(),
          origin: camera.position.clone(),
          end: property
            ? new T.Vector3(property.x - 2.8, -5.22, property.z + 25)
            : new T.Vector3(-46, -5.32, 28),
        };
      } else if (go === "reset") {
        if (property) controls.minDistance = 34;
        setCamera();
      } else
        camera.position
          .sub(controls.target)
          .multiplyScalar(go === "zoom" ? 0.8 : 1.25)
          .add(controls.target);
      dirty = true;
    },
  };
}
