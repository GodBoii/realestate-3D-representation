import * as T from "three";

// The entry is a foreground pass so the doorway can frame any room camera.
export function entrance(textures) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.03, 6);
  const hinge = new T.Group();
  hinge.position.x = -0.68;
  scene.add(hinge, new T.HemisphereLight(0xfff1df, 0xe9b886, 1.2));
  const key = new T.PointLight(0xffedd2, 5, 5);
  key.position.set(0.6, 2.35, 1);
  scene.add(key);
  const brass = new T.MeshStandardMaterial({
    color: 0xe4b97a,
    roughness: 0.3,
    metalness: 0.42,
  });
  const wood = new T.MeshStandardMaterial({
    ...textures.oak,
    color: 0x965c41,
    roughness: 0.55,
  });
  const wall = new T.MeshStandardMaterial({
    ...textures.plaster,
    color: 0xffebd1,
  });
  const reveal = new T.MeshStandardMaterial({ color: 0x281d18 });
  function box(parent, x, y, z, w, h, d, material) {
    const part = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    part.position.set(x, y, z);
    parent.add(part);
  }
  for (const side of [-1, 1]) {
    box(scene, side * 2.78, 1.25, 0, 4, 4, 0.16, wall);
    box(scene, side * 0.73, 1.25, 0, 0.1, 2.5, 0.24, reveal);
    box(scene, side * 0.75, 1.25, 0.125, 0.012, 2.5, 0.015, brass);
  }
  box(scene, 0, 3, 0, 2, 1, 0.2, reveal);
  box(hinge, 0.68, 1.25, 0, 1.36, 2.5, 0.09, wood);
  for (let i = 0; i < 10; i++)
    box(hinge, 0.02 + i * 0.023, 1.25, 0.053, 0.016, 2.5, 0.018, wood);
  box(hinge, 1.17, 1.19, 0.059, 0.08, 0.63, 0.025, reveal);
  for (const y of [0.96, 1.42])
    box(hinge, 1.17, y, 0.1, 0.028, 0.03, 0.1, brass);
  box(hinge, 1.17, 1.19, 0.155, 0.034, 0.58, 0.036, brass);
  const plate = document.createElement("canvas");
  plate.width = 512;
  plate.height = 192;
  const ctx = plate.getContext("2d");
  const map = new T.CanvasTexture(plate);
  map.colorSpace = T.SRGBColorSpace;
  const number = new T.Mesh(
    new T.PlaneGeometry(0.45, 0.169),
    new T.MeshBasicMaterial({ map, transparent: true }),
  );
  number.position.set(0.68, 1.68, 0.048);
  hinge.add(number);
  return (renderer, aspect, floor, t) => {
    if (plate.dataset.level !== String(floor)) {
      plate.dataset.level = String(floor);
      ctx.clearRect(0, 0, 512, 192);
      ctx.fillStyle = "#ffe3ad";
      ctx.shadowColor = "#241308";
      ctx.shadowOffsetY = 5;
      ctx.shadowBlur = 6;
      ctx.font = "144px Georgia";
      ctx.textAlign = "center";
      ctx.fillText(floor + "01", 256, 144);
      map.needsUpdate = true;
    }
    hinge.rotation.y = 1.6 * T.MathUtils.smootherstep(t, 0.09, 0.83);
    camera.aspect = aspect;
    camera.position.set(
      0,
      1.48,
      1.45 - 1.44 * T.MathUtils.smootherstep(t, 0.28, 1),
    );
    camera.updateProjectionMatrix();
    renderer.clearDepth();
    renderer.render(scene, camera);
  };
}
