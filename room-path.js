import * as T from "three";

export const rooms = [
  [3.63, 1.42, 1.94, 1.23],
  [5.06, 1.64, 5.42, -2.33],
  [3.68, 1.45, -0.25, 2.28],
  [2.42, 1.55, 6.22, 0.92],
  [-5.2, 1.64, 5.28, 2.38],
  [5.05, 1.64, -2.32, -2.25],
  [-4.97, 1.46, -2.49, 2.68],
];

// Plan coordinates are in metres, with positive Z towards the terrace.
const furniture = [
  [-6.35, -3.5, 2.32, 1.2],
  [-6.35, -6.25, 2.32, 1.2],
  [0, -4.9, 5.2, 1.4],
  [0, -2.13, 4, 1.2],
  [0, 0.93, 5.9, 1.25],
  [-2.6, 2.1, 1, 1.5],
  [-2.75, 4, 1.26, 1.26],
  [2.75, 4, 1.26, 1.26],
  [0, 2.9, 2.4, 1.6],
  [-7.9, 2.2, 3.3, 3.5],
  [7.9, 2.2, 3.3, 3.5],
  [7.9, -4.6, 3.3, 3.5],
  [0, -7.25, 8.3, 1.2],
  [-5, 7, 3.5, 1.25],
  [5, 7, 3.5, 1.25],
  [0, -1.12, 3.45, 0.66],
  [0, -3.17, 3.45, 0.67],
  [-3.55, 5.29, 0.71, 0.71],
  [3.57, 5.25, 0.71, 0.71],
  [-9, 6.95, 0.75, 0.75],
  [9, 6.95, 0.75, 0.75],
];
export function clearAt(x, z, closure = 0) {
  const ax = Math.abs(x);
  if (ax > 11 || z > 7.65 || z < -7.5) return false;
  if (Math.abs(ax - 4.3) < 0.28 && ((z > -2.25 && z < 6.1) || z < -3.78))
    return false;
  if (Math.abs(z + 1.9) < 0.22 && ax > 5.48) return false;
  if (Math.abs(x + 8.7) < 0.22 && z < -2) return false;
  if (closure && Math.abs(z - 5.71) < 0.13 && ax > 11 * (1 - closure) - 0.1)
    return false;
  return !furniture.some(
    ([a, b, w, d]) =>
      Math.abs(x - a) < w / 2 + 0.13 && Math.abs(z - b) < d / 2 + 0.13,
  );
}

// Connect visible corridor and doorway points. Starting from the current camera
// makes a second room selection interruptible even halfway through a turn.
const junctions = [
  [3.55, -2.95],
  [4.91, -2.95],
  [5.03, 4.9],
  [3.73, 2.04],
  [3.77, 4.72],
  [3.01, 4.98],
  [3.73, 3.06],
  [1.77, 2.03],
  [1.77, 4.94],
  [1.97, 4.98],
  [2.28, 6.18],
  [4.8, 6.18],
  [3.58, -5.95],
  [0, -5.99],
  [0, 4.92],
  [0, 6.3],
  [5.1, 6.18],
  [10.5, 6.28],
  [10.5, -1.3],
  [4.94, -1.3],
  [4.92, -6.79],
  [10.5, -6.79],
  [10.5, -2.5],
  [3.6, -0.45],
].flatMap(([x, z]) =>
  x
    ? [
        [x, z],
        [-x, z],
      ]
    : [[x, z]],
);
export function route(from, index) {
  const [x, y, z] = rooms[index];
  const nodes = [
    from.clone(),
    new T.Vector3(x, y, z),
    ...junctions
      .filter(
        ([x, z]) => clearAt(x, z) && (from.z > 5.71 || index === 3 || z < 5.6),
      )
      .map(([x, z]) => new T.Vector3(x, 1.5, z)),
  ];
  function visible(a, b) {
    const steps = Math.ceil(a.distanceTo(b) / 0.09);
    for (let j = 1; j < steps; j++) {
      const t = j / steps;
      if (!clearAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }
  const cost = nodes.map(() => Infinity),
    parent = [],
    seen = new Set();
  cost[0] = 0;
  while (!seen.has(1)) {
    let i = -1;
    for (let j = 0; j < nodes.length; j++)
      if (!seen.has(j) && cost[j] < (cost[i] ?? Infinity)) i = j;
    if (i === -1) return null;
    seen.add(i);
    for (let j = 1; j < nodes.length; j++) {
      const d = cost[i] + nodes[i].distanceTo(nodes[j]);
      if (!seen.has(j) && d < cost[j] && visible(nodes[i], nodes[j])) {
        cost[j] = d;
        parent[j] = i;
      }
    }
  }
  if (cost[1] < 0.01) return null;
  const path = [];
  for (let i = 1; i !== undefined; i = parent[i]) path.unshift(nodes[i]);
  const curve = new T.CatmullRomCurve3(path, false, "catmullrom", 0.26);
  if (curve.getPoints(150).every((p) => clearAt(p.x, p.z))) return curve;
  const segments = new T.CurvePath();
  for (let i = 1; i < path.length; i++)
    segments.add(new T.LineCurve3(path[i - 1], path[i]));
  return segments;
}
