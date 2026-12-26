import * as T from "three";
export function streets(base, roads,textures) {
  const lanes = [],
    lights = [],
    colors = [],
    trees = [];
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
      car = 6 + random() * 30;
    const half = width / 2;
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
          if (near && !layer && width > 7) {
            const tree = point(loc, -half - 2.3, 5.3 + random() * 2);
            trees.push(tree);
            box(tree[0], roadY + 3.15, tree[2], 0.32, 6.3, 0.32, 0, 0x604a33);
          }
        }
        for (; car < travelled + length; car += 16 + random() * 41) {
          const side = random() > 0.5 ? 1 : -1,
            loc = car - travelled;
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
  const uv=[];
  for(let i=0;i<lanes.length;i+=3)uv.push(lanes[i]/6,lanes[i+2]/6);
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  const asphalt = new T.MeshStandardMaterial({
    ...textures.asphalt,
    normalScale:new T.Vector2(.32,.32),
    roughness:.92,color:0x999a9f,
    side: T.DoubleSide,
    transparent: true,
  });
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
  // Cut small, overlapping leaf clusters into the canopy silhouettes.
  const leafSheet = document.createElement("canvas");
  leafSheet.width = leafSheet.height = 256;
  const ctx = leafSheet.getContext("2d");
  for (let k = 0; k < 1800; k++) {
    const shade = 0.45 + random() * 0.55;
    ctx.fillStyle =
      "rgb(" +
      Math.round(226 * shade) +
      "," +
      Math.round(255 * shade) +
      "," +
      Math.round(185 * shade) +
      ")";
    ctx.beginPath();
    ctx.ellipse(
      random() * 256,
      random() * 256,
      3 + random() * 5,
      1 + random() * 2,
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const leafMap = new T.CanvasTexture(leafSheet);
  leafMap.wrapS = leafMap.wrapT = T.RepeatWrapping;
  leafMap.colorSpace = T.SRGBColorSpace;
  const leaves = new T.MeshStandardMaterial({
    map: leafMap,
    alphaTest: 0.44,
    side: T.DoubleSide,
    roughness: 1,
    transparent: true,
  });
  const canopy = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    leaves,
    trees.length * 26,
  );
  const tmp = new T.Object3D();
  let i = 0;
  for (const [x, y, z] of trees)
    for (let k = 0; k < 26; k++) {
      tmp.position.set(
        x + random() * 5 - 2.5,
        y + random() * 2,
        z + random() * 5 - 2.5,
      );
      tmp.rotation.set(random(), random(), random());
      tmp.scale.set(0.63 + random(), 0.58 + random(), 0.8 + random());
      tmp.updateMatrix();
      canopy.setMatrixAt(i, tmp.matrix);
      canopy.setColorAt(
        i++,
        new T.Color().setHSL(
          0.235 + random() * 0.04,
          0.54,
          0.065 + random() * 0.135,
        ),
      );
    }
  canopy.castShadow = canopy.receiveShadow = true;
  detail.castShadow = detail.receiveShadow = true;
  base.add(canopy);
  return (fade, brightness) => {
    mat.opacity = asphalt.opacity = leaves.opacity = 1 - fade;
    bulbs.uniforms.power.value = (1 - fade) * brightness;
  };
}
