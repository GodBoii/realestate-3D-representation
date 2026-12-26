import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const loader = new T.TextureLoader();
export function sample(file, srgb = false) {
  const t = loader.load("/" + file);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function surfaces(home) {
  const ao = sample("ao.png");
  ao.flipY = false;
  ao.channel = 1;
  const lightMap = sample("interior-light.png");
  lightMap.flipY=false;
  lightMap.channel=1;
  const textures = {};
  for (const name of ["oak", "cloth", "stone", "ground", "plaster", "asphalt", "concrete", "linen"]) {
    textures[name] = {
      map: sample(name + "Diffuse.jpg", true),
      normalMap: sample(name + "nor_gl.jpg"),
      roughnessMap: sample(name + "Rough.jpg"),
    };
  }
  home.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material,
      g = o.geometry;
    const kind = ({wood:"oak", linen:"linen",fabric:"linen",rug:"cloth",plaster:"plaster",floor:"stone",stone:"stone",cream:"stone"})[m.name];
    const scale = ({stone:.29,cloth:1.45,oak:.42,plaster:.38,linen:1.35})[kind] ?? 1;
    g.setAttribute("uv1", g.attributes.uv.clone());
    project(g, scale);
    Object.assign(m, textures[kind], {
      aoMap: ao, lightMap, lightMapIntensity: 3.5,
      aoMapIntensity: 0.94,
      side: T.FrontSide,
    });
    m.normalScale.setScalar(kind === "cloth" ? 0.4 : 0.24);
    if(kind) m.roughness=kind==="stone" ? .43 : kind==="plaster" ? .98 : .83;
    else if(m.name==="gold" || m.name==="bronze") {m.metalness=.86;m.roughness=.27;}
    if(kind==="linen") m.color.set(0xfff5e4).multiplyScalar(1.45);
    if (kind === "oak") m.color.set(0xf3cda2);
    if (kind === "cloth") ivory(m);
  });
  return textures;
}
function ivory(m) {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
 float textile=dot(sampledDiffuseColor.rgb,vec3(.84,.1,.06));
 diffuseColor.rgb=diffuse*vec3(1.,.90,.78)*clamp(.43+textile*2.,.1,1.);`,
    );
  };
}
function project(g, scale) {
  const { position: p, normal: n } = g.attributes,
    uv = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (Math.abs(n.getY(i)) > 0.6) uv.push(x * scale, z * scale);
    else uv.push((Math.abs(n.getX(i)) > 0.6 ? z : x) * scale, y * scale);
  }
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
}
const vertexShader = `
varying vec3 P,N;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;
 N=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const fragmentShader = `
varying vec3 P,N;
uniform sampler2D rooms,bed,kitchen,sky,masonry;
uniform float night,day,fade;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec3 n=normalize(N),look=normalize(P-cameraPosition),r=reflect(look,n);
 vec2 sphere=vec2(atan(r.z,r.x)*.159155+.5,asin(clamp(r.y,-1.,1.))*.31831+.5);
 vec3 reflection=texture2D(sky,sphere).rgb*(1.-.8*night);
 float u=abs(n.z)>.65?P.x:P.z;
 #ifdef CITY
 float level=(P.y+7.)/3.;
 float seed=floor(dot(P.xz,n.xz)*.66+.02);
 float kind=hash(vec2(seed,43.));
 float w=1.68+kind*1.55;
 float along=dot(P.xz,vec2(-n.z,n.x));
 vec2 grid=vec2(along/w,level);
 vec2 f=fract(grid);
 float q=hash(floor(grid)+seed);
 vec3 base=mix(vec3(.22,.20,.17),vec3(.63,.56,.45),hash(vec2(seed,2.)));
 if(kind>.73)base=vec3(.22,.29,.34);
 float daylight=.52+day*.56-night*.47;
 vec3 face=gl_FrontFacing?n:-n;
 float side=.52+.48*max(0.,dot(face,normalize(vec3(-.96+day*1.6,.38,.31))));
 vec3 weather=texture2D(masonry,vec2(along,P.y)*.093).rgb;
 vec3 plaster=base*side*daylight*(.67+weather*1.4)*(.56+.44*smoothstep(.0,.24,1.-f.y));
 float bay=hash(vec2(floor(grid.x),seed));
 float inset=kind>.73?.046:.14+.075*bay;
 float win=step(inset,f.x)*step(f.x,1.-inset)*step(kind>.73?.06:.27,f.y)*step(f.y,.9);
 if(bay<.19 && kind<.73) win=0.;
 vec3 lit=mix(vec3(1.,.5,.18),vec3(.88,.87,.76),bay*bay)*step(.76+.23*day,q)*(.39+night)*(.27+f.y*.6);
 vec3 glass=mix(reflection,vec3(.15,.28,.39),day*.75)*(.13+.20*q);
 glass+=lit+vec3(.009,.013,.018);
 if(abs(f.x-.5)<.016||abs(f.y-.731)<.016)glass*=.28;
 if(f.x<.17+q*.26)glass=mix(glass,base*daylight,.36);
 glass*=.52+.48*smoothstep(.09,.24,1.-f.y);
 vec3 col=mix(plaster,glass,win);
 if(abs(n.y)>.6)col=(vec3(.14,.13,.11)+texture2D(masonry,P.xz*.12).rgb*.68)*daylight;
 col*=mix(.38,1.,smoothstep(-7.,17.,P.y));
 float distanceToEye=length(P-cameraPosition);
 float distant=smoothstep(170.,870.,distanceToEye);
 col=mix(col,base*side*daylight*.63,distant*.71);
 vec3 haze=mix(vec3(.39,.245,.215),vec3(.53,.66,.75),day);
 haze=mix(haze,vec3(.018,.028,.054),night);
 col=mix(col,haze,1.-exp(-max(0.,distanceToEye-55.)*.00148));
 #else
 vec2 grid=vec2(u/4.05,(P.y-.46)/3.6);
 float q=hash(floor(grid)+floor(dot(P,n))*7.);
 vec2 uv=fract(grid);
 uv.x=clamp(uv.x*.7+.15+dot(look,vec3(n.z,0.,-n.x))*.19,.01,.99);
 uv.y=clamp(uv.y*1.12+look.y*.21,.02,.98);
 float kind=hash(floor(grid)+vec2(8.,5.));
 if(kind<.5)uv.x=1.-uv.x;
 vec3 inside=mix(texture2D(rooms,uv).rgb,texture2D(bed,uv).rgb,step(.44,kind));
 inside=mix(inside,texture2D(kitchen,uv).rgb,step(.72,kind));
 float curtain=step(uv.x,.37*kind)*(.6+.18*cos(uv.x*115.));
 inside=mix(inside,vec3(.62,.42,.23),curtain);
 reflection=mix(reflection,vec3(.19,.32,.46)*(.42+max(0.,r.y)),day*.88);
 float bright=smoothstep(.32,.92,q)*(1.-day*.68);
 vec3 col=inside*(.035+bright*(1.06+.8*night-day)) + reflection*(.19+day*.48+.65*pow(1.-abs(dot(n,look)),3.));
 col*=.46+.54*smoothstep(.0,.16,fract(grid.y))*smoothstep(.12,.31,1.-fract(grid.y));
 col*=vec3(.79,.9,.97);
 if(fract(grid.x*3.)<.04||fract(grid.y)>.81)col=vec3(.027,.017,.012);
 #endif
 #ifdef CITY
 gl_FragColor=vec4(col,fade);
 #else
 gl_FragColor=vec4(col,1.);
 #endif
 #include <colorspace_fragment>
}`;
export function finishTower(tower, blocks, sky,textures) {
  const uniforms = {
    fade: { value: 1 }, masonry:{value:textures.concrete.map},
    bed: { value: sample("r11.webp", true) },
    kitchen: { value: sample("r21.webp", true) },
    rooms: { value: sample("r01.webp", true) },
    sky: { value: sky.clone() },
    day: { value: 0 },
    night: { value: 0 },
  };
  uniforms.sky.value.mapping = T.UVMapping;
  const facade = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
  });
  blocks.material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    defines: { CITY: 1 },
    side: T.DoubleSide,
  });
  const rail = new T.MeshPhysicalMaterial({
    color: 0xa8bccc,
    metalness: 0.38,
    roughness: 0.1,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  rail.side=T.DoubleSide;
  const metal = new T.MeshStandardMaterial({
    color: 0x936543,
    metalness: 0.65,
    roughness: 0.26,
  });
  const lamp = new T.MeshBasicMaterial({ color: 0xffcc82 });
  tower.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    o.receiveShadow=true;
    if(m.name==="concrete"||m.name==="stone"){
      project(o.geometry,.31);
      Object.assign(m,textures[m.name]);
      m.normalScale.setScalar(.28);
      m.color.set(m.name==="stone"?0xe9d9c6:0xffebce);
    }
    if(m.name==="steel"||m.name==="bronze"){
      m.metalness=.79;m.roughness=.29;
    }
    if(o.parent.name==="Podium" && m.name==="glass")o.material=facade;
  });
  tower.children
    .filter((o) => o.name.startsWith("Level"))
    .forEach((floor, i) => {
      floor.traverse((o) => {
        if (!o.isMesh) return;
        if (["lit", "glass", "dim", "cream"].includes(o.material.name))
          o.material = facade;

      });
      const glass = [],
        ribs = [],
        lights = [];
      function box(list, x, y, z, w, h, d) {
        list.push(new T.BoxGeometry(w, h, d).translate(x, y, z));
      }
      for (const sign of [-1, 1]) {
        box(glass, 0, 0.95, 9.8 * sign, 20, 0.95, 0.035);
        box(glass, 13.28 * sign, 0.95, 0, 0.035, 0.95, 13);
        box(lights, 0, 0.15, 9.99 * sign, 20, 0.034, 0.04);
        box(lights, 13.48 * sign, 0.15, 0, 0.04, 0.034, 13);
        for (let j = -5; j <= 5; j++)
          box(ribs, sign * 13.3, 0.93, j * 1.29, 0.055, 0.98, 0.045);
        if (i !== 14 && i !== 30) {
          for (let j = -3; j <= 3; j++)
            box(ribs, sign * 11.66, 1.98, j * 1.35, 0.2, 3.18, 0.1);
          for (let j = -3; j <= 3; j++)
            box(ribs, j * 0.42, 1.8, 10.26 * sign, 0.23, 3.6, 0.42);
        }
      }
      // Tangent glass panels close the four rounded balcony returns.
      for(const sx of [-1,1])for(const sz of [-1,1]){
        for(let k=0;k<6;k++){
          const a=(k+.5)*Math.PI/12;
          const x=sx*(9.99+3.29*Math.sin(a)), z=sz*(6.5+3.32*Math.cos(a));
          for(const [list,y,h,d] of [[glass,.95,.94,.026],[ribs,1.42,.064,.084],[ribs,.52,.08,.065]]){
            list.push(new T.BoxGeometry(.87,h,d).rotateY(sx*sz*a).translate(x,y,z));
          }
        }
      }
      if (i === 30) {
        for (let j = -10; j <= 10; j++)
          box(lights, j, 3.59, 0, 0.09, 0.11, 19.4);
        for (const a of [-1, 1]) {
          box(lights, 0, 3.63, 9.74 * a, 22, 0.15, 0.14);
          box(lights, 11 * a, 3.63, 0, 0.14, 0.15, 19.55);
          for (let j = -4; j <= 4; j++)
            box(ribs, j * 0.6, 1.9, 8.4 * a, 0.15, 3.5, 0.23);
        }
      }
      for (const [list, material] of [
        [glass, rail],
        [ribs, metal],
        [lights, lamp],
      ])
        floor.add(new T.Mesh(mergeGeometries(list), material));
    });
  return (day, night) => {
    uniforms.day.value = day;
    uniforms.night.value = night;
    lamp.color.set(0xffce90).multiplyScalar(1 - day * 0.8);
  };
}
export function furnishings(suite, textures) {
  const walnut = new T.MeshStandardMaterial({
    ...textures.oak,
    roughness: 0.5,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xb57c3a,
    metalness: 0.82,
    roughness: 0.28,
  });
  const fabric = new T.MeshStandardMaterial({
    ...textures.cloth,
    color: 0xffedcb,
    roughness: 0.88,
  });
  ivory(fabric);
  const glow = new T.MeshBasicMaterial({ color: 0xffeaba });
  function add(g, x, y, z, m) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    suite.add(mesh);
    return mesh;
  }
  function soft(x, y, z, w, h, d, m) {
    return add(
      new RoundedBoxGeometry(w, h, d, 3, Math.min(0.135, h * 0.46)),
      x,
      y,
      z,
      m,
    );
  }
  function cyl(x, y, z, r, h, m) {
    return add(new T.CylinderGeometry(r, r, h, 32), x, y, z, m);
  }
  for (let i = 0; i < 5; i++) {
    const x = -2.55 + i * 1.05;
    soft(x, 0.62, 0.98, 1.055, 0.25, 1.32, fabric);
    const cushion = soft(
      x,
      1.02,
      0.79,
      0.65,
      0.64,
      0.23,
      new T.MeshStandardMaterial({
        color: [0x9b5128, 0xf1dabc, 0xc29963, 0x693828, 0xe7d6b8][i],
        normalMap: textures.cloth.normalMap,
      }),
    );
    cushion.rotation.set(-0.31, 0.12 * Math.cos(i), 0.1 * Math.sin(i * 2));
    soft(x, 0.95, 0.44, 1.05, 0.58, 0.42, fabric).rotation.x = 0.1;
  }
  for (const [x, z] of [
    [7.9, 2.2],
    [-7.9, 2.2],
    [7.9, -4.6],
  ]) {
    soft(x, 0.71, z, 3.25, 0.31, 3.37, fabric);
    const throwMat = new T.MeshStandardMaterial({
      color: 0xa47d54,
      normalMap: textures.cloth.normalMap,
      roughness: 0.93,
    });
    soft(x, 0.875, z + 0.93, 3.32, 0.076, 1.1, throwMat);
    for (const a of [-1, 1])
      soft(x + 1.632 * a, 0.64, z + 0.93, 0.065, 0.47, 1.08, throwMat);
    soft(x, 1.69, z - 1.58, 1.41, 0.72, 0.028, brass);
    soft(
      x,
      1.69,
      z - 1.55,
      1.36,
      0.68,
      0.028,
      new T.MeshStandardMaterial({ map: sample("sky.webp", true) }),
    );
    soft(x, 1.14, z - 1.68, 3.78, 0.68, 0.31, walnut);
    for (const side of [-1, 1]) {
      soft(
        x + side * 0.75,
        0.99,
        z - 0.99,
        1.39,
        0.38,
        0.8,
        fabric,
      ).rotation.x = -0.35;
      cyl(x + side * 2.2, 1.65, z - 1, 0.02, 1.44, brass);
      cyl(x + side * 2.2, 1.09, z - 1, 0.256, 0.09, brass);
    }
  }
  const accent = new T.MeshStandardMaterial({
    color: 0x613824,
    roughness: 0.26,
  });
  const edge = new T.MeshStandardMaterial({ color: 0xeee1c8 });
  for (let j = 0; j < 3; j++) {
    const y = 0.55 + j * 0.052;
    soft(0.7, y, 2.94, 0.44, 0.057, 0.31, j % 2 ? accent : edge).rotation.y =
      0.19 * j;
  }
  cyl(-0.18, 0.536, 2.83, 0.33, 0.032, brass);
  const vase = add(new T.SphereGeometry(1, 32, 20), -0.18, 0.69, 2.83, accent);
  vase.scale.set(0.163, 0.18, 0.163);
  cyl(-0.18, 0.84, 2.83, 0.075, 0.105, accent);
  const bouquet = new T.Group();
  for (let j = 0; j < 22; j++) {
    const a = j * 2.4,
      r = 0.29 * Math.sqrt(j / 22),
      end = new T.Vector3(Math.cos(a) * r, 0.43 - r * 0.6, Math.sin(a) * r);
    const stem = new T.Mesh(
      new T.CylinderGeometry(0.005, 0.006, end.length(), 6),
      new T.MeshStandardMaterial({ color: 0x45502b }),
    );
    stem.position.copy(end).multiplyScalar(0.5);
    stem.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.clone().normalize(),
    );
    bouquet.add(stem);
    const flower = new T.Mesh(
      new T.DodecahedronGeometry(0.049, 1),
      new T.MeshStandardMaterial({
        color: [0xffe1a6, 0xc45124, 0x7a2717, 0x716725][j % 4],
      }),
    );
    flower.position.copy(end);
    bouquet.add(flower);
  }
  bouquet.position.set(-0.18, 0.86, 2.83);
  suite.add(bouquet);
  for (const x of [-0.67, -0.85]) {
    cyl(x, 0.615, 2.82, 0.073, 0.18, brass);
    cyl(x, 0.706, 2.82, 0.065, 0.013, glow);
  }
  for (let j = 0; j < 26; j++) {
    const a = j * 2.4,
      r = 0.25 + (0.73 * j) / 26,
      y = 1.79 + 0.18 * Math.sin(j * 4);
    const x = Math.cos(a) * r,
      z = 2.85 + Math.sin(a) * r;
    cyl(x, (2.4 + y) / 2, z, 0.009, 2.4 - y, brass);
    cyl(x, y, z, 0.034, 0.245, glow);
    cyl(x, y + 0.11, z, 0.048, 0.088, brass);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++)
      soft(4.075 * side, 1.21, 1.08 + i * 0.63, 0.072, 2.33, 0.612, walnut);
  }
  soft(
    -4.01,
    1.32,
    3,
    0.075,
    1.12,
    2.08,
    new T.MeshPhysicalMaterial({
      color: 0x111017,
      roughness: 0.08,
      metalness: 0.55,
    }),
  );
  for (let i = -4; i <= 4; i++)
    soft(i * 0.88, 1.87, -7.42, 0.86, 0.9, 0.45, walnut);
  for (let i = -1; i <= 1; i++) {
    soft(1.28 * i, 1.04, -0.88, 0.84, 0.68, 0.17, fabric);
    soft(1.28 * i, 1.04, -3.37, 0.84, 0.68, 0.17, fabric);
  }
  for (const [x, z] of [
    [-3.55, 5.29],
    [3.57, 5.25],
    [-9, 6.95],
    [9, 6.95],
  ]) {
    cyl(x, 0.32, z, 0.36, 0.64, walnut);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const leaf = add(
        new T.SphereGeometry(1, 9, 7),
        x + 0.21 * Math.sin(a),
        1.01 + 0.25 * Math.sin(i * 7),
        z + 0.21 * Math.cos(a),
        new T.MeshStandardMaterial({ color: i % 2 ? 0x34522b : 0x526a2c }),
      );
      leaf.scale.set(0.15, 0.69, 0.037);
      leaf.rotation.order = "YXZ";
      leaf.rotation.set(0.3 + i * 0.049, a, 0);
    }
  }
}
