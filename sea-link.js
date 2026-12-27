import { MercatorCoordinate } from "maplibre-gl";
import {
  Raycaster,
  Camera,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
  Scene,
  Vector3,
  WebGLRenderer,
  Group,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bandraSpan, spanRotation, spanCenter } from "./bandra.js";
import { siteCenter, podium } from "./location.js";
import { buildingDetails } from "./city-detail.js";

import {
  landmarks as properties,
  offSite,
  propertyPicker,
} from "./landmarks.js";
import { buildings } from "./buildings.js";
import { gateway, gatewayCenter } from "./gateway.js";
import { harbour } from "./harbour.js";
import { vegetation, mapStreets } from "./map-streets.js";

export function landmarks(map) {
  const origin = MercatorCoordinate.fromLngLat(siteCenter);
  const unit = origin.meterInMercatorCoordinateUnits();
  const local = new Matrix4()
    .makeTranslation(origin.x, origin.y, 0)
    .scale(new Vector3(unit, -unit, unit))
    .multiply(new Matrix4().makeRotationX(Math.PI / 2));
  const scene = new Scene(),
    camera = new Camera(),
    district = new Group();
  const bridge = MercatorCoordinate.fromLngLat(spanCenter);
  const span = bandraSpan();
  span.rotation.set(-Math.PI / 2, 0, spanRotation);
  span.position.set(
    (bridge.x - origin.x) / unit,
    0,
    (bridge.y - origin.y) / unit,
  );
  const sun = new DirectionalLight(0xffefda, 2.1);
  sun.position.set(2, 3, -1);
  scene.add(span, district, sun, new HemisphereLight(0xfffaff, 0x8f9dac, 1.95));
  district.position.y = podium;
  properties(district, new Set());
  const pickProperty = propertyPicker(district, 0);
  const inverse = new Matrix4(),
    ray = new Raycaster();
  let aurelia;
  let renderer,
    removed = false;
  const streets = mapStreets(map);
  scene.add(streets.group);
  const arch = gateway();
  scene.add(arch);
  const sail = harbour(streets.group);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let refreshTimer,
    frameTimer,
    elapsed = 0,
    lastTime;
  const repaint = () => map.triggerRepaint();
  function refresh() {
    clearTimeout(refreshTimer);
    if (map.isMoving() || map.getZoom() < 14.8 || map.getPitch() < 3) return;
    refreshTimer = setTimeout(() => {
      if (removed || map.isMoving()) return;
      streets.refresh();
      repaint();
    }, 100);
  }
  const tiles = (event) => {
    if (event.sourceId === "osm" && (event.tile || event.isSourceLoaded))
      refresh();
  };
  const inFrame = (bounds, [lon, lat]) =>
    bounds.getNorth() >= lat - 0.003 &&
    bounds.getSouth() <= lat + 0.003 &&
    bounds.getEast() >= lon - 0.003 &&
    bounds.getWest() <= lon + 0.003;
  return {
    id: "worli-landmarks",
    type: "custom",
    renderingMode: "3d",
    onAdd() {
      map.once("load", refresh);
      map.on("moveend", refresh);
      document.addEventListener("visibilitychange", repaint);
      fetch("/groves.json")
        .then((r) => {
          if (!r.ok) throw Error("Canopy data unavailable");
          return r.json();
        })
        .then((points) => {
          if (removed) return;
          const woods = new Group();
          woods.position.y = -podium;
          vegetation(
            woods,
            repaint,
            points.length,
          )(points.map(([x, , z, size, yaw]) => [x, z, size, yaw]));
          district.add(woods);
          repaint();
        })
        .catch((err) => console.warn("Worli groves unavailable", err));
      map.on("sourcedata", tiles);
      motion.addEventListener("change", repaint);
      refresh();
      new GLTFLoader()
        .loadAsync("/aurelia.glb")
        .then(({ scene: tower }) => {
          if (removed) return;
          tower.remove(tower.getObjectByName("Home"));
          tower.traverse((o) => {
            if (o.isMesh && o.material.name === "lit")
              o.material.emissive.set(0x92522a);
          });
          district.add(tower);
          aurelia = tower;
          // Keep the compact extrusion as a pick target and as the loading fallback.
          map.setPaintProperty("concept", "fill-extrusion-opacity", 0);
          map.triggerRepaint();
        })
        .catch((err) => console.warn("Showing simplified tower", err));
      fetch("/worli.json")
        .then((r) => {
          if (!r.ok) throw Error("Worli geometry unavailable");
          return r.json();
        })
        .then(({ buildings }) => {
          if (removed) return;
          district.add(buildingDetails(buildings.filter(offSite)));
          map.triggerRepaint();
        })
        .catch((err) => console.warn("Building details unavailable", err));
    },
    render(gl, { defaultProjectionData }) {
      if (map.getPitch() < 3 || map.getZoom() < 14) return;
      const bounds = map.getBounds();
      arch.visible = inFrame(bounds, gatewayCenter);
      span.visible = inFrame(bounds, spanCenter);
      district.visible = inFrame(bounds, siteCenter);
      streets.group.visible = map.getZoom() >= 14.8;
      if (
        !arch.visible &&
        !span.visible &&
        !district.visible &&
        !streets.group.visible
      )
        return;
      clearTimeout(frameTimer);
      if (streets.group.visible) {
        const now = performance.now();
        if (!motion.matches && lastTime)
          elapsed += Math.min(0.15, (now - lastTime) / 1000);
        lastTime = now;
        sail(elapsed);
        const moving =
          streets.update(elapsed) ||
          span.visible ||
          district.visible ||
          inFrame(bounds, [72.817, 18.943]) ||
          inFrame(bounds, [72.838, 18.921]);
        if (
          moving &&
          !motion.matches &&
          !document.hidden &&
          map.getContainer().closest('[data-mode="map"]') &&
          !map.isMoving()
        ) {
          frameTimer = setTimeout(repaint, 32);
        }
      }
      if (!renderer) {
        renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl });
        renderer.autoClear = false;
      }
      camera.projectionMatrix
        .fromArray(defaultProjectionData.mainMatrix)
        .multiply(local);
      renderer.resetState();
      renderer.render(scene, camera);
    },
    pick(point) {
      if (map.getPitch() < 3 || map.getZoom() < 14 || !district.visible) return;
      // The custom projection includes the view transform and local metre scale.
      inverse.copy(camera.projectionMatrix).invert();
      const canvas = map.getCanvas();
      const x = (2 * point.x) / canvas.clientWidth - 1;
      const y = 1 - (2 * point.y) / canvas.clientHeight;
      const { origin, direction } = ray.ray;
      origin.set(x, y, -1).applyMatrix4(inverse);
      direction.set(x, y, 1).applyMatrix4(inverse).sub(origin).normalize();
      const other = pickProperty(ray);
      const hit = aurelia && ray.intersectObject(aurelia)[0];
      if (!hit || (other && other.distance < hit.distance)) return other;
      return {
        building: buildings[0],
        level: Math.min(
          30,
          Math.max(0, Math.floor((hit.point.y - podium) / 3.6) + 1),
        ),
      };
    },
    onRemove() {
      removed = true;
      clearTimeout(frameTimer);
      clearTimeout(refreshTimer);
      document.removeEventListener("visibilitychange", repaint);
      map.off("load", refresh);
      map.off("moveend", refresh);
      map.off("sourcedata", tiles);
      motion.removeEventListener("change", repaint);
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
          if (o.isInstancedMesh) o.dispose();
        }
      });
      renderer?.dispose();
    },
  };
}
