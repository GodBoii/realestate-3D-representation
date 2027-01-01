import { windowLight } from "./window-light.js";
import { floorFinish } from "./finishes.js";
import { linen as woven } from "./textiles.js";
import { reflection, poolWaves } from "./reflections.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { planting } from "./planting.js";
import { floorEye } from "./location.js";

const stops = {
  lobby: { height: -6.66, view: [0, 1.6, 7.55, Math.PI] },
  garden: { height: floorEye(15) - 1.6, view: [-1.2, 1.53, -5.9, -0.24] },
  pool: { height: floorEye(31) - 1.6, view: [7.58, 1.45, -1.39, 0.82] },
};

export function poolWater(sky, edgeZ = 1.15) {
  return new T.ShaderMaterial({
    uniforms: {
      sky: { value: sky },
      edgeZ: { value: edgeZ },
      time: { value: 0 },
      day: { value: 0 },
      night: { value: 0 },
    },
    vertexShader: `
      varying vec3 point;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader: `
      varying vec3 point;
      uniform sampler2D sky;
      uniform float time, day, night, edgeZ;
      ${poolWaves}
      void main(){
        vec2 p=point.xz;
        vec3 wave=ripple(p,time);
        vec2 slope=wave.xy;
        float waves=wave.z;
        vec3 eye=normalize(cameraPosition-point);
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        vec3 r=reflect(-eye,n);
        vec2 uv=vec2(atan(r.z,r.x)*.159155+.5,.5+asin(abs(r.y))*.31831);
        vec3 reflection=texture2D(sky,uv).rgb*(1.15+day-night);
        float sparkle=pow(max(0.,dot(r,normalize(vec3(-.61,.24,sign(edgeZ)*.76)))),220.);
        reflection*=mix(vec3(.54,.81,.9),vec3(1.),day);
        reflection+=vec3(1.4,1.02,.62)*sparkle*(1.-night);
        float edge=pow(1.-max(dot(n,eye),0.),3.);
        vec2 grid=fract((p+slope*.6)*8.);
        float line=smoothstep(.94,1.,max(grid.x,grid.y));
        vec3 base=vec3(.014,.36,.42)*(.7+.06*waves+.16*line+.44*day-.31*night);
        base+=vec3(.12,.29,.27)*pow(max(0.,cos(waves*.68)),12.);
        float lane=length(vec2(mod(p.x+1.5,3.)-1.5,p.y-edgeZ));
        base+=vec3(.17,.79,1.)*exp(-lane*1.6)*night;
        gl_FragColor=vec4(mix(base,reflection,.07+.54*edge),1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function sharedFloor(id, textures, sky) {
  const group = new T.Group(),
    batches = new Map(),
    barriers = [],
    lights = [];
  const plants = planting(716);
  const surface = (name, color, roughness = 0.72) =>
    new T.MeshStandardMaterial({
      ...textures[name],
      color,
      roughness,
      normalScale: new T.Vector2(0.35, 0.35),
    });
  const stone = surface("stone", 0xffeed6, 0.34),
    oak = surface("oak", 0xe1b183),
    linen = woven(textures, 0xfff5e5),
    rust = woven(textures, 0xc87544),
    slate = surface("concrete", 0x494641);
  const brass = new T.MeshStandardMaterial({
    color: 0xc08e50,
    metalness: 0.74,
    roughness: 0.28,
  });
  const floor = floorFinish(stone, false);
  const glow = new T.MeshBasicMaterial({ color: 0xffdfa1 });
  const glass = new T.MeshPhysicalMaterial({
    color: 0xa7cfdd,
    transparent: true,
    opacity: 0.15,
    roughness: 0.08,
    depthWrite: false,
  });
  function add(material, g, x, y, z, rx = 0) {
    g.rotateX(rx).translate(x, y, z);
    const { position: p, normal: n, uv } = g.attributes;
    const scale =
      material === linen || material === rust
        ? 1.8
        : material === floor
          ? 0.43
          : material === stone
            ? 0.29
            : 0.55;
    if (!material.transparent)
      for (let i = 0; i < p.count; i++) {
        uv.setXY(
          i,
          scale * (Math.abs(n.getX(i)) > 0.6 ? p.getZ(i) : p.getX(i)),
          scale * (Math.abs(n.getY(i)) > 0.6 ? p.getZ(i) : p.getY(i)),
        );
      }
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(g.index ? g.toNonIndexed() : g);
  }
  function box(m, x, y, z, w, h, d, r = 0, rx = 0) {
    add(
      m,
      r ? new RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d),
      x,
      y,
      z,
      rx,
    );
  }
  function lamp(x, y, z, power) {
    const light = new T.PointLight(0xffce91, power, 7);
    light.position.set(x, y, z);
    lights.push({ lamp: light, power });
    group.add(light);
  }
  function planter(x, z, r, h) {
    barriers.push([x, z, r * 2, r * 2]);
    add(stone, new T.CylinderGeometry(r, r * 0.78, 0.58, 40), x, 0.29, z);
    add(brass, new T.CylinderGeometry(r + 0.005, r, 0.03, 40), x, 0.56, z);
    add(
      slate,
      new T.CylinderGeometry(r * 0.96, r * 0.96, 0.02, 40),
      x,
      0.59,
      z,
    );
    if (h > 2) plants.tree(x, 0.59, z, h, r * 1.41);
    else plants.shrub(x, 0.59, z, h, r * 1.65, 94);
    plants.shrub(x, 0.6, z, 0.8, r * 1.9, 86);
  }
  function couch(x, z) {
    barriers.push([x, z, 3.4, 1.12]);
    box(oak, x, 0.19, z, 3.35, 0.28, 1.1, 0.06);
    box(linen, x, 0.69, z - 0.44, 3.4, 0.74, 0.27, 0.11);
    for (const i of [-1, 0, 1]) {
      box(linen, x + i * 1.12, 0.45, z + 0.08, 1.12, 0.3, 1, 0.115);
      box(
        i ? rust : linen,
        x + i * 1.06,
        0.82,
        z - 0.22,
        0.75,
        0.62,
        0.25,
        0.12,
        -0.21,
      );
    }
    add(brass, new T.CylinderGeometry(0.34, 0.45, 0.4, 40), x, 0.2, z + 1.55);
    add(
      stone,
      new T.CylinderGeometry(0.69, 0.69, 0.065, 48),
      x,
      0.43,
      z + 1.55,
    );
    barriers.push([x, z + 1.55, 1.38, 1.38]);
  }
  box(floor, 0, -0.13, 0, 26, 0.26, 19);
  let water;
  if (id !== "pool")
    reflection(group, "floor", 25.95, 18.96, 0, 0.005, 0, { surface: floor });
  if (id === "lobby") {
    const opal = new T.MeshStandardMaterial({
      color: 0xfff4de,
      roughness: 0.26,
      emissive: 0xffc882,
      emissiveIntensity: 1.65,
    });
    box(oak, 0, 2.85, -8.7, 26, 5.7, 0.32);
    box(slate, 0, 5.75, 0, 26, 0.2, 19);
    box(stone, 0, 2.8, -8.35, 9, 5.6, 0.32);
    box(slate, 0, 2.8, -8.14, 7.7, 4.65, 0.2);
    const sign = document.createElement("canvas");
    sign.width = 1024;
    sign.height = 160;
    const ctx = sign.getContext("2d");
    ctx.font = "104px Georgia";
    ctx.fillStyle = "#ffe2a3";
    ctx.textAlign = "center";
    ctx.fillText("A U R E L I A", 512, 116);
    const map = new T.CanvasTexture(sign);
    map.colorSpace = T.SRGBColorSpace;
    add(
      new T.MeshBasicMaterial({ map, transparent: true }),
      new T.PlaneGeometry(5, 0.78),
      0,
      2.9,
      -8.02,
    );
    box(oak, 0, 0.55, -4.35, 6.5, 1.1, 1.36, 0.12);
    box(stone, 0, 1.09, -4.35, 6.7, 0.13, 1.55, 0.045);
    box(glow, 0, 0.12, -3.66, 6.31, 0.035, 0.02);
    // Guest ledger, leather desk mat and a spun brass service bell.
    box(slate, 0.45, 1.162, -4.06, 1.1, 0.012, 0.54, 0.005);
    for (const side of [-1, 1]) {
      box(oak, 0.45 + side * 0.137, 1.174, -4.06, 0.27, 0.012, 0.36, 0.005);
      box(linen, 0.45 + side * 0.135, 1.191, -4.06, 0.259, 0.024, 0.345, 0.009);
    }
    add(
      slate,
      new T.CylinderGeometry(0.082, 0.09, 0.021, 32),
      -0.32,
      1.167,
      -4,
    );
    add(
      brass,
      new T.SphereGeometry(0.073, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      -0.32,
      1.177,
      -4,
    );
    add(
      brass,
      new T.CylinderGeometry(0.018, 0.009, 0.022, 24),
      -0.32,
      1.257,
      -4,
    );
    barriers.push([0, -4.35, 6.7, 1.55]);
    for (let i = -25; i <= 25; i++)
      box(brass, i * 0.12, 0.57, -3.665, 0.025, 0.86, 0.026);
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4,
        r = 2.25 * Math.sqrt(i / 42),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        y = 3.15 + r * 0.68 + 0.23 * Math.sin(i);
      box(brass, x, (5.65 + y) / 2, z, 0.013, 5.65 - y, 0.013);
      const radius = 0.093 + 0.037 * Math.cos(i * 1.7);
      add(
        brass,
        new T.CylinderGeometry(0.026, 0.044, 0.083, 20),
        x,
        y + radius + 0.022,
        z,
      );
      add(opal, new T.SphereGeometry(radius, 24, 16), x, y, z);
    }
    for (const side of [-1, 1]) {
      box(stone, side * 12.8, 2.85, 0, 0.4, 5.7, 19);
      box(glass, side * 7.25, 2.85, 5, 11.5, 5.7, 0.04);
      barriers.push([side * 7.25, 5, 11.5, 0.1]);
      for (let i = 0; i < 8; i++)
        box(brass, side * (1.5 + i * 1.5), 2.85, 5, 0.078, 5.7, 0.1);
      for (const z of [-5, 3.6]) {
        box(stone, side * 5.6, 2.85, z, 0.84, 5.7, 0.84, 0.09);
        box(glow, side * 5.6, 2.85, z + 0.425, 0.033, 5.38, 0.025);
        barriers.push([side * 5.6, z, 0.9, 0.9]);
      }
      couch(8.1 * side, -1);
      planter(4.4 * side, -5.65, 0.75, 2.85);
      planter(3.2 * side, 4.2, 0.59, 2.15);
      lamp(2 * side, 3, -5.8, 15);
      lamp(5 * side, 3.4, 2, 12);
    }
    lamp(0, 3.2, 0.2, 19);
  } else {
    for (const side of [-1, 1]) {
      box(glass, 0, 0.58, side * 9.4, 26, 1.16, 0.03);
      box(brass, 0, 1.16, side * 9.4, 26, 0.036, 0.05);
      box(glass, side * 12.9, 0.58, 0, 0.03, 1.16, 18.8);
      box(brass, side * 12.9, 1.16, 0, 0.05, 0.036, 18.8);
      for (let j = -8; j <= 8; j++)
        box(brass, j * 1.5, 0.58, side * 9.4, 0.033, 1.16, 0.038);
    }
    if (id === "garden") {
      box(oak, 0, 3.24, 0, 26, 0.22, 19);
      for (let i = -24; i <= 24; i++)
        box(oak, i * 0.52, 3.08, 0, 0.085, 0.12, 19);
      for (const side of [-1, 1]) {
        box(oak, side * 5.45, 0.31, 0, 6.5, 0.62, 14, 0.13);
        box(slate, side * 5.45, 0.63, 0, 6.27, 0.02, 13.76);
        box(glow, side * 2.19, 0.145, 0, 0.02, 0.035, 13.8);
        barriers.push([side * 5.45, 0, 6.5, 14]);
        for (const z of [-4.1, -1.7, 2.17, 5.65])
          plants.tree(side * 3.24, 0.64, z, 2.31, 1.24);
        for (let j = -12; j <= 12; j++) {
          const z = j * 0.53;
          plants.shrub(
            side * (3.12 + 0.23 * Math.cos(j)),
            0.64,
            z,
            1.04 + 0.39 * Math.sin(j * 4),
            0.98,
            60,
          );
          plants.shrub(side * 5.6, 0.64, z, 2.65, 1.76, 56);
          plants.shrub(side * 7.65, 0.64, z, 1.6, 1.25, 49);
        }
        for (const z of [-5, 0, 5]) {
          add(
            stone,
            new T.CylinderGeometry(0.28, 0.31, 3.18, 32),
            side * 3.75,
            1.59,
            z,
          );
          box(glow, side * 1.9, 3, z, 0.05, 0.045, 4.7);
          add(
            brass,
            new T.CylinderGeometry(0.05, 0.07, 0.76, 20),
            side * 2.02,
            0.38,
            z,
          );
          add(
            glow,
            new T.CylinderGeometry(0.074, 0.074, 0.24, 20),
            side * 2.02,
            0.84,
            z,
          );
        }
        couch(10.63 * side, -2.7);
        lamp(side * 1.55, 1.46, 1.4, 3.3);
      }
      for (let i = -10; i <= 10; i++)
        box(oak, 0, 0.024, i * 0.68, 3.62, 0.045, 0.66, 0.012);
    } else {
      // Flush timber pool surround, curved grab rails and a recessed light line.
      for (let i = 0; i < 61; i++) {
        box(oak, 0, 0.023, 1.54 - i * 0.18, 25.6, 0.041, 0.173);
      }
      for (const x of [4.46, 5.04]) {
        const rail = new T.CatmullRomCurve3([
          new T.Vector3(x, 0.055, 0.48),
          new T.Vector3(x, 0.82, 0.52),
          new T.Vector3(x, 0.92, 0.84),
          new T.Vector3(x, 0.82, 1.39),
          new T.Vector3(x, 0.08, 1.48),
        ]);
        add(brass, new T.TubeGeometry(rail, 36, 0.034, 12), 0, 0, 0);
        add(
          brass,
          new T.CylinderGeometry(0.087, 0.087, 0.044, 24),
          x,
          0.069,
          0.48,
        );
      }
      barriers.push([4.75, 0.79, 0.71, 0.79]);
      box(glow, 0, 0.087, 0.964, 13.92, 0.023, 0.014);
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j++) {
          const z = 1.7 + j * 0.94;
          plants.shrub(
            side * 12.09,
            0.43,
            z,
            1.35 + 0.44 * Math.sin(j),
            0.78,
            58,
          );
        }
        box(stone, side * 12.09, 0.229, 4, 1.02, 0.46, 6.37, 0.08);
        barriers.push([side * 12.09, 4, 1.02, 6.37]);
      }
      water = poolWater(sky);
      water.uniforms.time = reflection(group, "water", 14, 6.5, 0, 0.134, 4.4);
      const surface = new T.Mesh(new T.PlaneGeometry(14, 6.5), water);
      surface.rotation.x = -Math.PI / 2;
      surface.position.set(0, 0.13, 4.4);
      group.add(surface);
      barriers.push([0, 4.4, 14.36, 6.86]);
      for (const side of [-1, 1]) {
        box(stone, side * 7.09, 0.08, 4.4, 0.18, 0.16, 6.86);
        box(stone, 0, 0.08, 4.4 + side * 3.34, 14, 0.16, 0.18);
        planter(side * 10.6, 6, 0.8, 2.2);
        planter(side * 10.6, -5.4, 0.8, 2.2);
        lamp(side * 6, 1.2, 1, 2);
      }
      for (let i = -4; i <= 4; i++) {
        const x = i * 1.57;
        box(oak, x, 0.19, -4.86, 1.04, 0.22, 2.2, 0.05);
        box(linen, x, 0.39, -4.5, 0.99, 0.19, 1.48, 0.065);
        box(linen, x, 0.64, -5.53, 0.99, 0.19, 0.9, 0.07, 0.68);
        box(rust, x, 0.89, -5.7, 0.81, 0.17, 0.32, 0.07, 0.68);
        barriers.push([x, -4.86, 1.04, 2.2]);
      }
      for (let i = -20; i <= 20; i++)
        box(oak, i * 0.5, 3.35, -5.4, 0.1, 0.16, 5.5);
      for (const side of [-1, 1])
        for (const z of [-7.75, -3]) {
          box(oak, side * 9.8, 1.68, z, 0.22, 3.36, 0.22);
          box(brass, 0, 3.19, z, 20.3, 0.18, 0.19);
          barriers.push([side * 9.8, z, 0.25, 0.25]);
        }
    }
  }
  group.add(plants.mesh());
  for (const [material, parts] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.castShadow =
      !material.transparent &&
      material !== glow &&
      !material.emissive?.getHex();
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return {
    ...stops[id],
    fill:
      id === "pool"
        ? null
        : windowLight(
            group,
            22,
            id === "lobby" ? 4.9 : 3,
            id === "lobby" ? 5.1 : 9.3,
          ),
    group,
    lights,
    water,
    canWalk(x, z) {
      return (
        Math.abs(x) < 12.3 &&
        z < 9.1 &&
        z > -8 &&
        !barriers.some(
          ([a, b, w, d]) =>
            Math.abs(x - a) < w / 2 + 0.2 && Math.abs(z - b) < d / 2 + 0.2,
        )
      );
    },
  };
}
