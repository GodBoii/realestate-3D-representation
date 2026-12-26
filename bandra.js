import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  Vector3,
} from "three";
export const spanCenter = [72.8171, 19.036];
export const spanRotation = -0.243;
// Bandra channel. Local axes are across the carriageways, along the span and up.
export function bandraSpan() {
  const parts = [];
  const box = (x, y, z, w, l, h, color) => {
    const part = new Object3D();
    part.position.set(x, y, z);
    part.scale.set(w, l, h);
    parts.push([part, color]);
  };
  const beam = (start, end, width, color) => {
    const a = new Vector3(...start);
    const b = new Vector3(...end);
    const part = new Object3D();
    part.position.lerpVectors(a, b, 0.5);
    part.scale.set(width, width, a.distanceTo(b));
    part.quaternion.setFromUnitVectors(
      new Vector3(0, 0, 1),
      b.sub(a).normalize(),
    );
    parts.push([part, color]);
  };
  const concrete = 0xd8d2c5,
    steel = 0xe2e4dd;
  for (const side of [-1, 1]) {
    const x = side * 12;
    box(x, 0, 6.1, 18, 650, 2, 0x505258);
    for (const edge of [-1, 1]) {
      box(x + edge * 8.8, 0, 7.6, 0.48, 650, 1.1, concrete);
      box(x + edge * 8.2, 0, 7.16, 0.18, 650, 0.05, steel);
    }
    for (const lane of [-1, 0, 1])
      for (let y = -320; y < 321; y += 9)
        box(x + lane * 4, y, 7.16, 0.17, 3, 0.05, steel);
    box(x, 0, 1.2, 22, 56, 2.4, 0x98938b);
    for (const end of [-1, 1]) {
      for (const edge of [-1, 1]) {
        beam([x + edge * 10, 24 * end, 2], [x, 0, 100], 2.8, concrete);
        for (let i = 0; i < 18; i++) {
          const height = 68 + i * 3.25;
          beam(
            [x + edge * 1.3, Math.max(0, 100 - height) * 0.245 * end, height],
            [x + edge * 8.6, (39 + 11.8 * i) * end, 7.7],
            0.32,
            steel,
          );
        }
      }
      for (let y = 260; y <= 310; y += 50)
        box(x, y * end, 2.5, 5, 3, 5, concrete);
    }
    box(x, 0, 112, 4, 4, 32, concrete);
    box(x, 0, 128.5, 1, 1, 1, 0xb93622);
  }
  const mesh = new InstancedMesh(
    new BoxGeometry(),
    new MeshLambertMaterial(),
    parts.length,
  );
  parts.forEach(([part, color], index) => {
    part.updateMatrix();
    mesh.setMatrixAt(index, part.matrix);
    mesh.setColorAt(index, new Color(color));
  });
  mesh.frustumCulled = false;
  return mesh;
}
