import * as T from "three";
import { buildings as properties } from "./buildings.js";
import { bandraSpan, spanCenter, spanRotation } from "./bandra.js";
import {
  localPoint,
  mercator,
  siteCenter,
  metres,
  satelliteURL,
  podium,
} from "./location.js";

const ring = (points) =>
  points.slice(0, -1).map(([x, z]) => new T.Vector2(x, -z));
function footprint([outer, ...holes]) {
  const shape = new T.Shape(ring(outer));
  shape.holes = holes.map((h) => new T.Path(ring(h)));
  return shape;
}
export function surroundings(features) {
  const vertices = [],
    profile = [];
  for (const [bottom, height, rings] of features) {
    const start = vertices.length / 3;
    const [outer, ...holes] = rings.map(ring);
    const triangles = T.ShapeUtils.triangulateShape(outer, holes);
    const top = [outer, ...holes]
      .flat()
      .map((p) => [p.x, height - podium, -p.y]);
    for (const [a, b, c] of triangles)
      vertices.push(...top[a], ...top[b], ...top[c]);
    for (const points of rings) {
      for (let i = 1; i < points.length; i++) {
        const [x, z] = points[i - 1],
          [u, v] = points[i];
        const a = [x, height - podium, z],
          b = [u, height - podium, v],
          c = [x, bottom - podium, z],
          d = [u, bottom - podium, v];
        vertices.push(...a, ...b, ...c, ...c, ...b, ...d);
      }
    }
    const [x, z] = rings[0][0];
    const seed = T.MathUtils.euclideanModulo(
      Math.sin(x * 1.38 + z * 3.27) * 43758.54,
      1,
    );
    for (let j = start; j < vertices.length / 3; j++)
      profile.push(seed, height - podium);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("profile", new T.Float32BufferAttribute(profile, 2));
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return new T.Mesh(geo);
}

export function waterfront(base, land, buildings, textures, refresh) {
  const [east, south] = localPoint(spanCenter);
  const span = bandraSpan();
  span.rotation.set(-Math.PI / 2, 0, spanRotation, "XYZ");
  span.position.set(east, -podium, south);
  base.add(span);
  const geometry = new T.ShapeGeometry(land.map(footprint));
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -podium - 0.04, 0);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const zoom = 17,
    count = 6,
    tile = metres / 2 ** zoom;
  const [cx, cy] = mercator(siteCenter).map((v) => v * 2 ** zoom);
  const left = Math.floor(cx) - 3,
    north = Math.floor(cy) - 3;
  const photoUV = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    uv.setXY(i, x / 85, z / 85);
    photoUV.push(
      (cx - left + x / tile) / count,
      1 - (cy - north + z / tile) / count,
    );
  }
  geometry.setAttribute("photoUV", new T.Float32BufferAttribute(photoUV, 2));
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = count * 512;
  const context = sheet.getContext("2d");
  const photo = new T.CanvasTexture(sheet);
  photo.colorSpace = T.SRGBColorSpace;
  photo.anisotropy = 4;
  // Ground contact extends beyond the directional shadow camera.
  const mask = document.createElement("canvas");
  mask.width = mask.height = 2048;
  const brush = mask.getContext("2d");
  brush.translate(1024, 1024);
  brush.fillStyle = "white";
  brush.fillRect(-1024, -1024, 2048, 2048);
  const footprints = new Path2D();
  footprints.roundRect(-44, -33, 88, 66, 8);
  // The five 39 ? 32 m plinths also need contact shadows outside the sun camera.
  for (const { x, z } of properties.slice(1))
    footprints.rect(2 * x - 39, 2 * z - 32, 78, 64);
  for (const [bottom, , [ring]] of buildings) {
    if (bottom > 1 || Math.hypot(...ring[0]) > 810) continue;
    footprints.moveTo(2 * ring[0][0], 2 * ring[0][1]);
    for (const [x, z] of ring) footprints.lineTo(2 * x, 2 * z);
    footprints.closePath();
  }
  brush.fillStyle = "#222";
  brush.shadowBlur = 16;
  brush.shadowColor = "#000c";
  brush.fill(footprints);
  brush.shadowBlur = 5;
  brush.fill(footprints);
  const contact = new T.CanvasTexture(mask);
  contact.flipY = false;
  const material = new T.MeshStandardMaterial({
    color: 0xffffff,
    ...textures.ground,
    side: T.DoubleSide,
    transparent: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.contactMask = { value: contact };
    shader.uniforms.aerial = { value: photo };
    shader.vertexShader =
      "attribute vec2 photoUV;varying vec2 groundUV;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngroundUV=photoUV;",
      );
    shader.fragmentShader =
      "uniform sampler2D aerial,contactMask;varying vec2 groundUV;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
  vec4 pic=texture2D(aerial,groundUV);
  vec2 border=min(groundUV,1.-groundUV);
  float coverage=smoothstep(0.,.09,min(border.x,border.y))*pic.a;
  diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.14,.155,.12),pic.rgb*(.61+.57*diffuseColor.rgb),coverage);
  vec2 maskUV=vMapUv*(85./1024.)+.5;
  diffuseColor.rgb*=mix(1.,texture2D(contactMask,maskUV).r,1.-smoothstep(.4,.5,max(abs(maskUV.x-.5),abs(maskUV.y-.5))));`,
      );
  };
  const surface = new T.Mesh(geometry, material);
  surface.receiveShadow = true;
  base.add(surface);
  const jobs = [];
  for (let j = 0; j < count; j++)
    for (let i = 0; i < count; i++) {
      const distance = Math.hypot(left + i + 0.5 - cx, north + j + 0.5 - cy);
      if (distance < 3.25) jobs.push({ i, j, distance, factor: 1 });
    }
  // Add one extra zoom level at street scale around the podium.
  for (let i = 0; i < count * 2; i++)
    for (let j = 0; j < count * 2; j++) {
      const distance = Math.hypot(
        left + (i + 0.5) / 2 - cx,
        north + (j + 0.5) / 2 - cy,
      );
      if (distance < 1.18)
        jobs.push({ i, j, distance: distance + 4, factor: 2 });
    }
  jobs.sort((a, b) => b.distance - a.distance);
  // Coalesce concurrent tile arrivals into one atlas upload per batch.
  let upload;
  function queueUpload() {
    upload ??= setTimeout(() => {
      upload = undefined;
      photo.needsUpdate = true;
      refresh();
    }, 250);
  }
  let warned = false;
  async function load() {
    while (jobs.length) {
      const { i, j, factor } = jobs.pop();
      const url = satelliteURL
        .replace("{z}", zoom + factor - 1)
        .replace("{x}", left * factor + i)
        .replace("{y}", north * factor + j);
      try {
        const image = await new T.ImageLoader().loadAsync(url);
        const size = 512 / factor;
        context.drawImage(image, i * size, j * size, size, size);
        queueUpload();
      } catch {
        if (!warned)
          console.warn(
            "Worli satellite imagery unavailable. Using local ground texture.",
          );
        warned = true;
      }
    }
  }
  let started = false;
  return {
    material,
    load() {
      if (!started) {
        started = true;
        for (let i = 0; i < 4; i++) void load();
      }
    },
  };
}
