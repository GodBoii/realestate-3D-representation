import { Color, RectAreaLight } from "three";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";

let initialized = false;
const morning = new Color(0xd7eeff),
  evening = new Color(0xffd3a2),
  moon = new Color(0x7797e8);

// Approximate the broad sky visible through a window. The directional sun
// remains responsible for the shadows cast by frames and planted screens.
export function windowLight(parent, width, height, z) {
  if (!initialized) {
    RectAreaLightUniformsLib.init();
    initialized = true;
  }
  const window = new RectAreaLight(0xffd3a2, 1, width, height);
  window.position.set(0, height * 0.57, z);
  if (z < 0) window.rotation.y = Math.PI;
  parent.add(window);
  return (day, night, closure = 0) => {
    window.color.copy(evening).lerp(morning, day).lerp(moon, night);
    window.intensity =
      (1.24 + day * 0.83 - night * 1.08) * (1 - 0.91 * closure);
  };
}
