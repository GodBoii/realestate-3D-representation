export const siteCenter = [72.8163, 19.01062];
export const podium = 7;
export const floorEye = (floor) => (floor - 1) * 3.6 + 0.48 + 1.6;
export const satelliteURL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

// East and south in local metres, with the same Web Mercator scale as the vector tiles.
export function mercator([lon, lat]) {
  return [
    (lon + 180) / 360,
    (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2,
  ];
}
export const metres = 40075016.686 * Math.cos((siteCenter[1] * Math.PI) / 180);
export const localPoint = (point) =>
  mercator(point).map((v, i) => (v - mercator(siteCenter)[i]) * metres);
