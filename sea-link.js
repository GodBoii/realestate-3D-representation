import { MercatorCoordinate } from "maplibre-gl";
import {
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
  let renderer,
    removed = false;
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
          district.add(buildingDetails(buildings));
          map.triggerRepaint();
        })
        .catch((err) => console.warn("Building details unavailable", err));
    },
    render(gl, { defaultProjectionData }) {
      if (map.getPitch() < 3 || map.getZoom() < 14) return;
      const bounds = map.getBounds();
      span.visible = inFrame(bounds, spanCenter);
      district.visible = inFrame(bounds, siteCenter);
      if (!span.visible && !district.visible) return;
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
    onRemove() {
      removed = true;
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o.isInstancedMesh) o.dispose();
        }
      });
      renderer?.dispose();
    },
  };
}
