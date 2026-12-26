import { buildingDetails } from "./city-detail.js";
import { landscape } from "./landscape.js";
import { surroundings, waterfront } from "./neighbourhood.js";
import { atmosphere } from "./atmosphere.js";
import { water } from "./water.js";
import { streets } from "./tower-roads.js";
import { surfaces, finishTower } from "./finish.js";
import { interior } from "./tour.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export async function build(root, onSelect, enter) {
  const [{ scene: tower }, site, sky, { scene: furnished }] = await Promise.all(
    [
      new GLTFLoader().loadAsync("/aurelia.glb"),
      fetch("/worli.json").then((r) => {
        if (!r.ok) throw Error("Worli geometry unavailable: " + r.status);
        return r.json();
      }),
      new T.TextureLoader().loadAsync("/sky.webp"),
      new GLTFLoader().loadAsync("/home.glb"),
    ],
  );
  const render = new T.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = render.domElement;
  root.replaceChildren(canvas);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.24, 7200);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.maxPolarAngle = Math.PI * 0.56;
  const ambient = new T.HemisphereLight(0xfff5ec, 0xbac1ef, 1.6);
  const sun = new T.DirectionalLight(0xffdda4, 2.5);
  sun.position.set(-70, 120, 60);
  const fill = new T.DirectionalLight(0xbfe0ff, 1.2);
  fill.position.set(60, 35, -30);
  const blocks = surroundings(site.buildings);
  const base = new T.Group();
  base.add(buildingDetails(site.buildings));
  sky.mapping = T.EquirectangularReflectionMapping;
  sky.colorSpace = T.SRGBColorSpace;
  scene.environment = sky;
  scene.environmentIntensity = 0.6;
  const dome = atmosphere(scene, sky);
  tower.remove(tower.getObjectByName("Home"));
  const home = furnished.getObjectByName("Home");
  const textures = surfaces(home);
  const facade = finishTower(tower, blocks, sky,textures);
  landscape(tower, textures);
  tower.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true;
  });
  blocks.castShadow = true;
  const ground = waterfront(base, site.land, textures, () => {
    dirty = true;
    if (!active) tour.draw();
  });
  const terrain = ground.material;
  const sea = water(base, sky);
  const streetlight = streets(base, site.roads,textures);
  let power = 1;
  scene.add(tower, blocks, base, sun, fill, ambient, home);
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
  function shadowArea(inside) {
    const radius = inside ? 17 : 145;
    Object.assign(sun.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      far: inside ? 280 : 430,
    });
    sun.shadow.camera.updateProjectionMatrix();
    render.shadowMap.needsUpdate = true;
  }
  sun.shadow.radius=2.4; sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.0001;
  home.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  const fog = new T.Fog(0x766d78, 550, 4700);
  const floors = tower.children
    .filter((o) => o.name.startsWith("Level"))
    .sort((a, b) => a.position.y - b.position.y);
  const hits = [],
    glow = new Set();
  floors.forEach((f, i) => {
    f.userData.y = f.position.y;
    f.traverse((o) => {
      if (!o.isMesh) return;
      if (i !== 14 && i < 30) {
        o.userData.floor = i + 1;
        hits.push(o);
      }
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
  let selected = 24,
    plan = false,
    active = false,
    dirty = true,
    tween,
    frame,
    pins = [],
    startPoint;
  const small = () => innerWidth <= 740 || innerWidth <= innerHeight;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const focus = () => new T.Vector3(0, plan ? 0 : 52, 0);
  function eye() {
    const dir = plan ? new T.Vector3(8, 32, 23) : new T.Vector3(-182, 38, 106);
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
      small() ? 0 : -w * 0.105,
      small() ? h * 0.11 : 0,
      w,
      h,
    );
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
      tour.draw();
    }
  }).observe(root);
  let dolly;
  function light(v) {
    const night = Math.max(0, (v - 60) / 40),
      day = Math.max(0, 1 - v / 60);
    dome.day.value = day;
    dome.night.value = night;
    scene.environmentIntensity = 0.65 + day * 0.4 - night * 0.48;

    sea.light.value = 1 + day - night * 0.82;
    power = 1.35 + night - day * 1.32;
    streetlight(0, power);
    facade(day, night);

    sun.intensity = 2.25 + day * 1.6 - night * 2;
    ambient.intensity = 1.05 + day * 0.58 - night * 0.72;
    fill.intensity = .54 - night * .36;
    sun.color.set(0xffc485).lerp(new T.Color(0xfff4dc),day);
    home.traverse(o=>{if(o.isMesh)o.material.lightMapIntensity=3.8+night*2-day*2.6;});
    sun.position.set(-146+day*195,60+day*84,38+day*27);
    for (const mat of glow)
      mat.emissive
        .copy(mat.color)
        .multiplyScalar(0.73 + night * 1.4 - day * 0.69);
    fog.color
      .set(0x684c51)
      .lerp(new T.Color(0x91c7e4), day)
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
    dirty = true;
  }
  controls.addEventListener("start", () => {
    dolly = null;
  });
  function select(n, focusLevel = true) {
    if (focusLevel && active && !plan && !tween) {
      const dest = new T.Vector3(0, (n - 1) * 3.6 + 1.8, 0);
      const offset = camera.position
        .clone()
        .sub(controls.target)
        .setLength(83);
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
  const ease = (t) => t*t*t*(10+t*(6*t-15));
  function animate(now) {
    if (!active) return;
    frame = requestAnimationFrame(animate);
    if (dolly && !tween) {
      const t = reduce.matches ? 1 : Math.min(1, (now - dolly.time) / 850);
      controls.target.lerpVectors(dolly.from, dolly.dest, ease(t));
      camera.position.lerpVectors(dolly.origin, dolly.end, ease(t));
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
        streetlight(fade, power);
        sea.alpha.value = 1 - fade;
      }
      marker.visible = lift < 0.01 && !plan;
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
        tower.visible = blocks.visible = base.visible = marker.visible = !plan;
        dome.opacity.value = plan ? 0 : 1;
        home.visible = plan;
        scene.fog = plan ? null : fog;
        controls.minDistance = plan ? 18 : 34;
        controls.maxDistance = plan ? 105 : 470;
      }
      if (!tween) render.shadowMap.needsUpdate = true;
      dirty = true;
    }
    if (!plan && !reduce.matches && now - sea.phase.value * 1000 > 65) {
      sea.phase.value = now / 1000;
      dirty = true;
    }
    if (controls.update() || dirty) {
      render.render(scene, camera);
      layout();
      dirty = false;
    }
  }
  function start(mode, n, holder, names) {
    cancelAnimationFrame(frame);
    tour.stop();
    controls.enabled = true;
    const wasPlan = plan;
    plan = mode === "plan";
    shadowArea(plan);
    active = true;
    ground.load();
    size();
    dolly = null;
    select(n, false);
    controls.minDistance = 1;
    controls.maxDistance = 800;
    tower.visible = base.visible = blocks.visible = true;
    marker.visible = !plan;
    home.visible = plan || wasPlan;
    dome.opacity.value = 1;
    blocks.material.uniforms.fade.value = 1;
    terrain.opacity = 1;
    streetlight(0, power);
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
      camera.position.set(-212, 88, 178);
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
    if (!active || plan || tween) return;
    ray.setFromCamera(
      {
        x: (2 * e.clientX) / innerWidth - 1,
        y: 1 - (2 * e.clientY) / innerHeight,
      },
      camera,
    );
    return ray.intersectObjects(hits, false)[0]?.object.userData.floor;
  }
  canvas.onpointerdown = (e) => {
    startPoint = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!e.buttons) canvas.style.cursor = hit(e) ? "pointer" : "grab";
  };
  canvas.onclick = (e) => {
    if (
      !active ||
      !startPoint ||
      Math.hypot(e.clientX - startPoint[0], e.clientY - startPoint[1]) > 5
    )
      return;
    const n = hit(e);
    if (n) onSelect(n);
  };
  function balconyWater(now) {
    if (reduce.matches) return;
    if (now - sea.phase.value * 1000 > 75) {
      sea.phase.value = now / 1000;
      tour.draw();
    }
    frame = requestAnimationFrame(balconyWater);
  }
  return {
    start,
    light,
    select,
    tour,
    inside(index, pano, floor) {
      size();
      controls.enabled = false;
      if (floor) {
        ground.load();
        tween = dolly = null;
        plan = false;
        shadowArea(false);
        home.visible = marker.visible = false;
        tower.visible = blocks.visible = base.visible = true;
        for (const level of floors) level.position.y = level.userData.y;
        tower.getObjectByName("Podium").position.y = 0;
        dome.opacity.value = blocks.material.uniforms.fade.value = 1;
        scene.fog = fog;
        sea.alpha.value = 1;
        terrain.opacity = 1;
        streetlight(0, power);
      }
      tour.start(index, pano, floor);
      if (floor && !reduce.matches) frame = requestAnimationFrame(balconyWater);
    },
    stop() {
      tour.stop();
      active = false;
      cancelAnimationFrame(frame);
    },
    control(go) {
      dolly = null;
      if (go === "reset") setCamera();
      else
        camera.position
          .sub(controls.target)
          .multiplyScalar(go === "zoom" ? 0.8 : 1.25)
          .add(controls.target);
      dirty = true;
    },
  };
}
