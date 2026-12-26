import * as T from "three";
export function streets(base, roads, textures, groves) {
  const lanes = [],
    laneUV = [],
    moving = [],
    lights = [],
    colors = [],
    trees = [...groves];
  let seed = 7182;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const items = [],
    mat = new T.MeshStandardMaterial({ roughness: 0.85, transparent: true });
  function box(x, y, z, w, h, d, angle, color) {
    items.push([x, y, z, w, h, d, angle, color]);
  }
  const paint = 0xe8dcc2;
  for (const [width, layer, path] of roads) {
    let travelled = 0,
      pier = 15,
      lamp = 10,
      sapling = 5 + random() * 7,
      car = 6 + random() * 30;
    const half = width / 2;
    const lengthTotal = path
      .slice(1)
      .reduce(
        (sum, [x, z], j) => sum + Math.hypot(x - path[j][0], z - path[j][1]),
        0,
      );
    const animate =
      width >= 6 &&
      lengthTotal > 82 &&
      path.some(([x, z]) => Math.hypot(x, z) < 790);
    const route = [];
    const roadY = layer ? -1 + 5 * (layer - 1) : -6.87 + width * 0.006;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, v] = path[i];
      const length = Math.hypot(u - x, v - z);
      if (length < 0.1) continue;
      const dx = (u - x) / length,
        dz = (v - z) / length;
      const angle = Math.atan2(dx, dz);
      const point = (s, t, h = 0) => [
        x + s * dx - t * dz,
        roadY + h,
        z + s * dz + t * dx,
      ];
      const near = Math.hypot(x, z) < 650;
      const a = point(-0.15, -half),
        b = point(-0.15, half),
        c = point(length + 0.15, -half),
        d = point(length + 0.15, half);
      lanes.push(...a, ...b, ...c, ...b, ...d, ...c);
      for (const [s, t] of [
        [0, -half],
        [0, half],
        [length, -half],
        [0, half],
        [length, half],
        [length, -half],
      ])
        laneUV.push(t, travelled + s, half);
      if (animate)
        route.push({
          x,
          z,
          dx,
          dz,
          angle,
          start: travelled,
          end: travelled + length,
        });
      if (!layer && width >= 4.8)
        for (; sapling < travelled + length; sapling += 8 + random() * 12) {
          const side = random() < 0.54 ? -1 : 1;
          const [tx, ty, tz] = point(
            sapling - travelled,
            side * (half + 1.7 + random() * 1.7),
          );
          if (Math.abs(tx) < 26 && Math.abs(tz) < 20) continue;
          trees.push([
            tx,
            ty - 0.22,
            tz,
            6.2 + random() * 6.8,
            random() * Math.PI,
          ]);
          if (width > 7 && random() > 0.38)
            trees.push([
              tx + dx * 4,
              ty - 0.22,
              tz + dz * 4,
              4 + random() * 5,
              random() * Math.PI,
            ]);
        }
      if (layer) {
        box(
          ...point(length / 2, 0, -0.65),
          width,
          1.2,
          length + 0.4,
          angle,
          0x888580,
        );
        for (; pier < travelled + length; pier += 38) {
          const pos = point(pier - travelled, 0);
          if (Math.abs(pos[2] + 2825) < 260) continue;
          box(
            pos[0],
            (roadY - 9) / 2,
            pos[2],
            2.5,
            roadY + 7,
            2.2,
            angle,
            0xaba698,
          );
          box(
            ...point(pier - travelled, 0, -1.6),
            width * 0.8,
            0.9,
            2.6,
            angle,
            0x9b9586,
          );
        }
      }
      if (layer || near) {
        for (const side of [-1, 1]) {
          box(
            ...point(length / 2, half * side, layer ? 0.32 : 0.07),
            0.33,
            layer ? 0.75 : 0.18,
            length + 0.3,
            angle,
            0xb6ae9d,
          );
          if (width >= 7)
            box(
              ...point(length / 2, (half - 0.55) * side, 0.025),
              0.14,
              0.03,
              length,
              angle,
              paint,
            );
        }
        if (width >= 6)
          for (let j = (9 - (travelled % 9)) % 9; j < length; j += 9) {
            const len = Math.min(3, length - j);
            box(...point(j + len / 2, 0, 0.03), 0.14, 0.035, len, angle, paint);
          }
      }
      if (width >= 6) {
        for (; lamp < travelled + length; lamp += 30) {
          const loc = lamp - travelled;
          const side = half - 0.12;
          if (near || layer) {
            box(...point(loc, side, 3.5), 0.11, 7, 0.11, angle, 0x555556);
            box(
              ...point(loc, side - 0.72, 7),
              1.55,
              0.09,
              0.28,
              angle,
              0x737475,
            );
          }
          lights.push(...point(loc, side - 1.32, 6.89));
          colors.push(1, 0.69, 0.32);
        }
        for (; car < travelled + length; car += 16 + random() * 41) {
          const side = random() > 0.5 ? 1 : -1,
            loc = car - travelled;
          if (animate) {
            moving.push({
              route,
              lengthTotal,
              side,
              offset: car,
              width,
              roadY,
              speed: side * (width > 8 ? 10 : 6.5),
              paint: [0xe2e2db, 0x333944, 0xa9b4c2, 0x6a2e20, 0xc8c6be][
                Math.floor(random() * 5)
              ],
            });
            continue;
          }
          if (near) {
            const color = [0xb7b9b5, 0x363f4c, 0xd5d5cd, 0x90382c, 0x303033][
              Math.floor(random() * 5)
            ];
            box(
              ...point(loc, side * width * 0.23, 0.62),
              1.72,
              0.82,
              4.1,
              angle,
              color,
            );
            box(
              ...point(loc, side * width * 0.23, 1.18),
              1.53,
              0.5,
              2.43,
              angle,
              0x35404a,
            );
            box(
              ...point(loc, side * width * 0.23, 1.45),
              1.5,
              0.065,
              2.18,
              angle,
              color,
            );
            for (const axle of [-1, 1])
              box(
                ...point(loc + axle * 1.26, side * width * 0.23, 0.26),
                1.76,
                0.5,
                0.54,
                angle,
                0x1d1b1a,
              );
          }
          for (const lampSide of [-0.62, 0.62]) {
            lights.push(
              ...point(loc + 2.1, side * width * 0.23 + lampSide, 0.64),
            );
            colors.push(...(side > 0 ? [1, 0.19, 0.055] : [1, 0.78, 0.44]));
          }
        }
      }
      travelled += length;
    }
  }
  const detail = new T.InstancedMesh(new T.BoxGeometry(), mat, items.length);
  const transform = new T.Object3D();
  items.forEach(([x, y, z, w, h, d, angle, color], i) => {
    transform.position.set(x, y, z);
    transform.rotation.y = angle;
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    detail.setMatrixAt(i, transform.matrix);
    detail.setColorAt(i, new T.Color(color));
  });
  base.add(detail);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(lanes, 3));
  geo.computeVertexNormals();
  geo.setAttribute("lane", new T.Float32BufferAttribute(laneUV, 3));
  const uv = [];
  for (let i = 0; i < lanes.length; i += 3)
    uv.push(lanes[i] / 6, lanes[i + 2] / 6);
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const asphalt = new T.MeshStandardMaterial({
    ...textures.asphalt,
    normalScale: new T.Vector2(0.32, 0.32),
    roughness: 0.92,
    color: 0x999a9f,
    side: T.DoubleSide,
    transparent: true,
  });
  const lampPower = { value: 0 };
  asphalt.onBeforeCompile = (shader) => {
    shader.uniforms.lampPower = lampPower;
    shader.vertexShader =
      "attribute vec3 lane; varying vec3 roadCoord;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n roadCoord=lane;",
      );
    shader.fragmentShader =
      "uniform float lampPower;varying vec3 roadCoord;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
      float lateral=roadCoord.x, span=roadCoord.z;
      float gutter=span-abs(lateral);
      float wear=abs(abs(lateral)-span*.46);
      float tracks=exp(-pow(abs(wear-.68)*3.1,2.));
      float aggregateTone=texture2D(map,vMapUv*.18).r;
      float pools=exp(-pow(abs(mod(roadCoord.y+5.,30.)-15.)*.16,2.)-pow(abs(lateral-span+2.)*.24,2.));
      diffuseColor.rgb*=clamp(.57+aggregateTone*1.18+.25*tracks,.52,1.22)*(.5+.5*smoothstep(0.,.55,gutter));
      totalEmissiveRadiance+=vec3(.093,.052,.018)*pools*lampPower*step(3.,span);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor-.12*tracks,.42,.98);",
        );
  };
  const road = new T.Mesh(geo, asphalt);
  road.receiveShadow = true;
  base.add(road);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(lights, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const bulbs = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexColors: true,
    uniforms: { power: { value: 1 } },
    vertexShader: `
 varying vec3 tint;
 void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.);
 tint=color*min(1.,630./-mv.z);
 gl_PointSize=clamp(2950./-mv.z,1.5,16.);
 gl_Position=projectionMatrix*mv;
 }`,
    fragmentShader: `
 varying vec3 tint; uniform float power;
 void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(tint*power,exp(-r*r*100.)+.22*exp(-r*r*12.));
 }`,
  });
  base.add(new T.Points(g, bulbs));
  const leaves = streetTrees(base, trees);
  const cars = traffic(base, moving);
  detail.castShadow = detail.receiveShadow = true;
  return {
    update: cars.update,
    light(fade, brightness) {
      mat.opacity = asphalt.opacity = 1 - fade;
      for (const m of leaves) m.opacity = 1 - fade;
      bulbs.uniforms.power.value = lampPower.value = (1 - fade) * brightness;
      cars.light(fade, brightness);
    },
  };
}

function streetTrees(base, trees) {
  const transform = new T.Object3D();
  return [0, 1, 2].map((index) => {
    const map = new T.TextureLoader().load("/canopy-" + index + ".png");
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const mat = new T.MeshLambertMaterial({
      map,
      alphaTest: 0.27,
      side: T.DoubleSide,
      transparent: true,
    });
    mat.forceSinglePass = true;
    const mesh = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      mat,
      trees.length,
    );
    trees.forEach(([x, y, z, size, rotation], i) => {
      transform.position.set(x, y + size * (index === 2 ? 0.62 : 0.393), z);
      transform.rotation.set(
        index === 2 ? -Math.PI / 2 : 0,
        rotation + (index * Math.PI) / 2,
        0,
        "YXZ",
      );
      transform.scale.set(
        size * (0.94 + 0.12 * Math.sin(x)),
        size * (index === 2 ? 0.85 : 1),
        1,
      );
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(
        i,
        new T.Color(1.31 + 0.29 * Math.sin(x), 1.54 + 0.27 * Math.cos(z), 1.19),
      );
    });
    mesh.castShadow = mesh.receiveShadow = true;
    base.add(mesh);
    return mat;
  });
}

function traffic(base, cars) {
  const mat = new T.MeshStandardMaterial({
    roughness: 0.37,
    metalness: 0.32,
    transparent: true,
  });
  const lights = new T.MeshBasicMaterial({ transparent: true });
  const parts = new T.InstancedMesh(new T.BoxGeometry(), mat, cars.length * 4);
  const lamps = new T.InstancedMesh(
    new T.BoxGeometry(),
    lights,
    cars.length * 4,
  );
  const temp = new T.Object3D(),
    tint = new T.Color();
  for (const mesh of [parts, lamps]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    base.add(mesh);
  }
  parts.receiveShadow = true;
  cars.forEach(({ paint }, i) => {
    [paint, 0x24323b, paint, 0x191715].forEach((c, j) =>
      parts.setColorAt(i * 4 + j, tint.set(c)),
    );
    [0xffefd5, 0xffefd5, 0xff2f11, 0xff2f11].forEach((c, j) =>
      lamps.setColorAt(i * 4 + j, tint.set(c)),
    );
  });
  function update(time) {
    cars.forEach(
      ({ route, lengthTotal, side, offset, width, roadY, speed }, i) => {
        const distance = T.MathUtils.euclideanModulo(
          offset + time * speed,
          lengthTotal,
        );
        const seg = route.find((r) => r.end >= distance) ?? route.at(-1);
        const along = distance - seg.start;
        const { dx, dz } = seg;
        const x = seg.x + along * dx - side * width * 0.23 * dz,
          z = seg.z + along * dz + side * width * 0.23 * dx;
        const size = T.MathUtils.smoothstep(
          Math.min(distance, lengthTotal - distance),
          0,
          5,
        );
        temp.rotation.y = seg.angle;
        function part(mesh, j, lateral, up, forward, w, h, d) {
          temp.position.set(
            x + size * (lateral * dz + forward * dx),
            roadY + up * size,
            z + size * (forward * dz - lateral * dx),
          );
          temp.scale.set(w * size, h * size, d * size);
          temp.updateMatrix();
          mesh.setMatrixAt(i * 4 + j, temp.matrix);
        }
        part(parts, 0, 0, 0.61, 0, 1.76, 0.78, 4.18);
        part(parts, 1, 0, 1.18, -side * 0.18, 1.56, 0.48, 2.46);
        part(parts, 2, 0, 1.44, -side * 0.22, 1.49, 0.08, 2.18);
        part(parts, 3, 0, 0.18, 0, 1.66, 0.34, 3.21);
        for (let j = 0; j < 4; j++)
          part(
            lamps,
            j,
            j % 2 ? 0.58 : -0.58,
            0.71,
            side * (j < 2 ? 2.11 : -2.11),
            0.41,
            0.15,
            0.085,
          );
      },
    );
    parts.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {
    update,
    light(fade, power) {
      lights.color.setScalar(0.45 + power * 1.7);
      lights.opacity = mat.opacity = 1 - fade;
    },
  };
}
