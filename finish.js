import { linen, welt } from "./textiles.js";
import { detailing } from "./detailing.js";
import { houseplants } from "./landscape.js";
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
  lightMap.flipY = false;
  lightMap.channel = 1;
  const skyBounce = sample("sky-bounce.png");
  skyBounce.flipY = false;
  const textures = {
    indirect: {
      skyBounce: { value: skyBounce },
      skyPower: { value: 0 },
      fixturePower: { value: 1 },
    },
  };
  for (const name of [
    "oak",
    "cloth",
    "stone",
    "ground",
    "plaster",
    "asphalt",
    "concrete",
    "linen",
  ]) {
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
    const kind = {
      wood: "oak",
      linen: "linen",
      fabric: "linen",
      rug: "cloth",
      plaster: "plaster",
      floor: "stone",
      stone: "stone",
      cream: "stone",
    }[m.name];
    const scale =
      { stone: 0.29, cloth: 1.45, oak: 0.42, plaster: 0.38, linen: 1.35 }[
        kind
      ] ?? 1;
    g.setAttribute("uv1", g.attributes.uv.clone());
    project(g, scale);
    Object.assign(m, textures[kind], {
      aoMap: ao,
      lightMap,
      lightMapIntensity: 3.5,
      aoMapIntensity: 0.94,
      side: T.FrontSide,
    });
    m.normalScale.setScalar(kind === "cloth" ? 0.4 : 0.24);
    if (kind)
      m.roughness = kind === "stone" ? 0.43 : kind === "plaster" ? 0.98 : 0.83;
    else if (m.name === "gold" || m.name === "bronze") {
      m.metalness = 0.86;
      m.roughness = 0.27;
    }
    if (kind === "linen") m.color.set(0xfff5e4).multiplyScalar(1.45);
    if (kind === "plaster") m.color.multiplyScalar(1.64);
    if (kind === "oak") m.color.set(0xf3cda2);
    const rug = kind === "cloth";
    m.customProgramCacheKey = () => (rug ? "woven-rug" : "apartment-bounce");
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, textures.indirect);
      shader.fragmentShader =
        `
        uniform sampler2D skyBounce;
        uniform float skyPower,fixturePower;
      ` +
        shader.fragmentShader.replace(
          "#include <lights_fragment_maps>",
          T.ShaderChunk.lights_fragment_maps.replace(
            "irradiance += lightMapIrradiance;",
            `irradiance += lightMapIrradiance * fixturePower
                     + texture2D(skyBounce,vLightMapUv).rgb * skyPower;`,
          ),
        );
      if (rug) weaveRug(shader);
    };
  });
  return textures;
}
function weaveRug(shader) {
  shader.vertexShader =
    "varying vec3 rugPoint;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nrugPoint = position;",
    );
  shader.fragmentShader = "varying vec3 rugPoint;\n" + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `#include <map_fragment>
 if(rugPoint.y<.062){
   vec2 p=rugPoint.xz;
   bool lounge=abs(p.x)<3.7;
   vec2 local=lounge?p-vec2(0.,2.55):p-vec2(sign(p.x)*7.9,p.y<0.?-4.6:2.2);
   vec2 rim=(lounge?vec2(3.625,2.52):vec2(2.4,2.15))-abs(local);
   float border=min(rim.x,rim.y);
   float ink=1.-smoothstep(.012,.019,abs(border-.105));
   ink+=1.-smoothstep(.002,.009,abs(border-.15));
   vec2 thread=p*vec2(410.,580.)+sin(p.yx*12.)*.8;
   vec2 rib=cos(thread)*(1.-smoothstep(vec2(.9),vec2(3.1),fwidth(thread)));
   float nap=dot(sampledDiffuseColor.rgb,vec3(.7,.22,.08));
   float stitch=cos(37.*p.y+1.3*sin(2.*p.x));
   vec3 wool=mix(vec3(.59,.43,.29),vec3(.16,.095,.052),ink);
   diffuseColor.rgb=wool*(.47+nap*1.25)*(.96+.07*rib.x+.1*rib.y+.042*stitch);
 }`,
  );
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
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 P,N;
#ifdef CITY
attribute vec2 profile;
varying vec2 building;
#endif
void main(){
 vec4 worldPosition=modelMatrix*vec4(position,1.);
 vec4 mvPosition=viewMatrix*worldPosition;
 vec3 transformedNormal=normalMatrix*normal;
 #include <shadowmap_vertex>
 P=worldPosition.xyz;
 N=mat3(modelMatrix)*normal;
 #ifdef CITY
 building=profile;
 #endif
 gl_Position=projectionMatrix*mvPosition;
}`;
const fragmentShader = `
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 P,N;
#ifdef CITY
varying vec2 building;
uniform sampler2D relief,roughnessMap,daySky;
#else
uniform samplerCube contextMap;
uniform float captured;
#endif
uniform sampler2D bays,sky,masonry;
uniform float night,day,fade;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
#ifndef CITY
// Intersect a view ray with a recessed 4.05 m bay. The city atlas contains
// exterior elevations, so only the surrounding blocks sample it.
vec3 roomBehindGlass(vec2 opening,vec2 ray,float kind,float occupancy){
 vec2 edge=mix(vec2(0.),vec2(1.),step(vec2(0.),ray.xy));
 vec2 travel=abs(edge-opening)/max(abs(ray.xy),vec2(.0001));
 float depth=min(1.,min(travel.x,travel.y));
 vec2 hit=opening+ray.xy*depth;
 vec3 plaster=mix(vec3(.64,.47,.31),vec3(.59,.59,.55),kind);
 vec3 surface=plaster;
 if(depth<1.){
   if(travel.x<travel.y)surface*=.56;
   else surface=ray.y>0.?vec3(.84,.76,.65):vec3(.24,.13,.065);
 }else{
   vec2 art=abs(hit-vec2(.5,.55));
   if(art.x<.22 && art.y<.16)surface*=vec3(.28,.37,.4);
 }
 float wash=.31+.69*exp(-6.*pow(abs(hit.y-.72),2.));
 surface*=wash*(.54+.46*depth);
 // A second plane places the curtains just behind the glazing.
 vec2 cloth=opening+ray.xy*.045;
 float fold=.65+.23*cos(103.*cloth.x)+.08*cos(206.*cloth.x);
 if(depth>.045 && min(cloth.x,1.-cloth.x)<.04+.34*kind)
   surface=plaster*fold;
 float pendant=1.-smoothstep(.018,.065,length(opening+ray.xy*.42-vec2(.5,.76)));
 return surface+vec3(1.,.76,.43)*pendant*step(.42,depth)*occupancy;
}
#endif
void main(){
 vec3 n=normalize(N),look=normalize(P-cameraPosition),r=reflect(look,n);
 float shadow=getShadowMask();
 vec2 sphere=vec2(fract(atan(r.z,r.x)*.159155+.5),asin(clamp(r.y,-1.,1.))*.31831+.5);
 vec3 reflection=texture2D(sky,sphere).rgb*(1.-.87*night);
 reflection/=(.94+.7*reflection);
 float u=abs(n.z)>.65?P.x:P.z;
 #ifdef CITY
 reflection=mix(reflection,texture2D(daySky,sphere).rgb,day);
 float seed=building.x;
 float style=seed>.83?2.:seed>.55?3.:seed>.29?1.:0.;
 float tall=step(97.,building.y);
 if(tall>.5)style=fract(seed*7.)>.55?2.:3.;
 float along=dot(P.xz,vec2(-n.z,n.x));
 vec2 grid=vec2(along/(2.62+.95*fract(seed*29.)),(P.y+7.)/3.);
 grid.x+=floor(seed*67.);
 vec2 tile=vec2(mod(style,2.),floor(style*.5));
 vec2 st=(tile*8.+clamp(mod(grid,8.),.04,7.96))/16.;
 vec3 finish=textureGrad(bays,st,dFdx(grid)/16.,dFdy(grid)/16.).rgb;
 float q=hash(floor(grid)+seed);
 vec3 face=gl_FrontFacing?n:-n;
 vec2 surfaceUV=(abs(n.y)>.6?P.xz:vec2(along,P.y))*.24;
 vec3 tangent=abs(n.y)>.6?vec3(1.,0.,0.):vec3(-n.z,0.,n.x);
 vec3 up=abs(n.y)>.6?vec3(0.,0.,1.):vec3(0.,1.,0.);
 vec2 slope=texture2D(relief,surfaceUV).xy*2.-1.;
 float rough=texture2D(roughnessMap,surfaceUV).g;
 vec3 micro=normalize(face+.32*(tangent*slope.x+up*slope.y));
 vec3 sunDir=normalize(directionalLights[0].direction*mat3(viewMatrix));
 float direct=shadow*max(0.,dot(micro,sunDir));
 float sheen=pow(max(0.,dot(micro,normalize(sunDir-look))),mix(80.,6.,rough))*(1.-rough);
 vec3 weather=texture2D(masonry,surfaceUV).rgb;
 vec3 tint=mix(vec3(.89,.84,.78),vec3(.66,.8,.84),fract(seed*11.));
 vec3 skyLight=mix(vec3(.34,.38,.52),vec3(.58,.68,.8),day)*(1.-.91*night);
 vec3 sunLight=mix(vec3(1.27,.68,.36),vec3(1.52,1.39,1.24),day)*(1.-.98*night);
 vec3 col=finish*tint*(.74+weather*.91)*(skyLight+sunLight*direct);
 if(tall>.5){
   float stripe=step(.82,fract((along+seed*60.)/16.));
   vec3 glazing=reflection*vec3(.27,.34,.41)*(.51+.49*clamp(look.y+.42,0.,1.));
   col=mix(col,glazing,.17+.44*stripe);
   col*=mix(vec3(.75,.91,.96),vec3(1.21,1.,.84),fract(seed*19.));
 }
 vec2 f=fract(grid);
 float windowMask=(1.-smoothstep(.06,.21,finish.r))*step(.22,f.y)*step(f.y,.85)*step(.16,f.x)*step(f.x,.84);
 col+=windowMask*(reflection*.105+step(.81+.18*day,q)*mix(vec3(.94,.49,.18),vec3(.86,.82,.71),q*q*q*q*q*q)*(.32+night*.88)*(.29+f.y*.53));
 if(abs(n.y)>.6){
   vec3 roof=texture2D(masonry,P.xz*.083).rgb;
   col=(roof*.57+vec3(.036))*(skyLight+sunLight*direct);
 }else{
   col*=.69+.31*smoothstep(.0,.67,building.y-P.y);
 }
 col+=.26*sheen*sunLight*direct;
 col*=mix(.37,1.,smoothstep(-7.,13.,P.y));
 float distanceToEye=length(P-cameraPosition);
 vec3 haze=mix(vec3(.162,.099,.082),vec3(.42,.53,.65),day);
 haze=mix(haze,vec3(.018,.026,.052),night);
 float density=mix(.00104,.00078,day)*(1.-.34*night);
 col=mix(col,haze,1.-exp(-max(0.,distanceToEye-85.)*density));
 #else
 vec2 grid=vec2(u/4.05,(P.y-.46)/3.6);
 float q=hash(floor(grid)+floor(dot(P,n))*7.);
 float kind=hash(floor(grid)+vec2(8.,5.));
 vec2 slope=vec2(abs(n.z)>.65?look.x:look.z,look.y)/max(.06,abs(dot(n,look)));
 vec2 opening=vec2(fract(grid.x),min(1.,fract(grid.y)/.81));
 vec3 inside=roomBehindGlass(opening,slope*vec2(1.05,1.46),kind,q);
 vec2 pane=fract(grid*vec2(3.,1.));
 float ripple=.0025*sin(u*4.65+P.y*.27)+.005*(pane.x-.5);
 vec3 ray=normalize(r+vec3(n.z*ripple,.006*(pane.y-.5),-n.x*ripple));
 // Project onto a surrounding cylinder to shift the reflected horizon by storey.
 float t=185./max(length(ray.xz),.1);
 vec3 probeRay=P-vec3(0.,38.,0.)+ray*t;
 reflection=mix(reflection,textureLod(contextMap,probeRay,1.25).rgb,captured);
 float fresnel=.09+.73*pow(1.-abs(dot(n,look)),4.);
 float bright=smoothstep(.56,.91,q)*(1.-day*.76);
 float recess=smoothstep(.04,.24,1.-pane.y)*smoothstep(.0,.11,pane.y);
 float transmittance=(1.-fresnel)*(.42+.58*recess);
 vec3 col=inside*(.046+.09*day+bright*(.79+.36*night-.68*day))*transmittance;
 col+=reflection*vec3(.74,.92,1.)*(.19+fresnel+.14*day)*(.42+.58*recess);
 col+=vec3(.025,.017,.011)*shadow*(1.-night);
 col*=.78+.22*shadow;
 if(P.y>=0. && (fract(grid.x*3.)<.04||fract(grid.y)>.81))col=vec3(.027,.017,.012);

 #endif
 #ifdef CITY
 gl_FragColor=vec4(col,fade);
 #else
 if(P.y<0.){
    float opacity=.2+fresnel*.82+day*.12;
    gl_FragColor=vec4(reflection*vec3(.69,.86,.95)+vec3(.012,.021,.023),opacity);
 }else gl_FragColor=vec4(col,1.);
 #endif
 #include <colorspace_fragment>
}`;
export function finishTower(tower, blocks, sky, textures, probe) {
  const uniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.lights),
    contextMap: { value: probe.texture },
    captured: probe.captured,
    bays: { value: sample("bays.jpg", true) },
    fade: { value: 1 },
    masonry: { value: textures.concrete.map },
    relief: { value: textures.concrete.normalMap },
    roughnessMap: { value: textures.concrete.roughnessMap },
    daySky: { value: probe.daylight },
    sky: { value: sky.clone() },
    day: { value: 0 },
    night: { value: 0 },
  };
  uniforms.sky.value.mapping = T.UVMapping;
  const facade = new T.ShaderMaterial({
    lights: true,
    uniforms,
    vertexShader,
    fragmentShader,
  });
  const lobbyGlass = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    lights: true,
    transparent: true,
    depthWrite: false,
  });
  blocks.material = new T.ShaderMaterial({
    lights: true,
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
  rail.side = T.DoubleSide;
  const metal = new T.MeshStandardMaterial({
    color: 0x936543,
    metalness: 0.65,
    roughness: 0.26,
  });
  const lamp = new T.MeshBasicMaterial({ color: 0xffcc82 });
  tower.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    o.receiveShadow = true;
    if (m.name === "concrete" || m.name === "stone") {
      project(o.geometry, 0.31);
      Object.assign(m, textures[m.name]);
      m.normalScale.setScalar(0.28);
      m.color.set(m.name === "stone" ? 0xe9d9c6 : 0xffebce);
    }
    if (m.name === "steel" || m.name === "bronze") {
      if (m.name === "bronze") m.color.set(0x916747);
      m.metalness = 0.79;
      m.roughness = 0.29;
    }
    if (o.parent.name === "Podium" && m.name === "glass")
      o.material = lobbyGlass;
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
      // Sweep one continuous section around each corner, tangent to both straight runs.
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          for (const [list, y, h, d] of [
            [glass, 0.95, 0.94, 0.026],
            [ribs, 1.455, 0.07, 0.09],
            [ribs, 0.52, 0.08, 0.065],
          ]) {
            const bend = new T.BoxGeometry(1, h, d, 26);
            const p = bend.attributes.position;
            for (let j = 0; j < p.count; j++) {
              const a = ((p.getX(j) + 0.5) * Math.PI) / 2;
              const offset = p.getZ(j) * sx * sz;
              p.setXYZ(
                j,
                sx * (10 + (3.29 + offset) * Math.sin(a)),
                y + p.getY(j),
                sz * (6.5 + (3.32 + offset) * Math.cos(a)),
              );
            }
            bend.computeVertexNormals();
            list.push(bend);
          }
          for (let k = 1; k < 4; k++) {
            const a = (k * Math.PI) / 8;
            box(
              ribs,
              sx * (10 + 3.29 * Math.sin(a)),
              0.985,
              sz * (6.5 + 3.32 * Math.cos(a)),
              0.042,
              0.9,
              0.042,
            );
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
// Follow the rounded seat edge with a continuous warp direction so the
// woven bands carry over the lip without a texture projection seam.
function sofaThrow(textures) {
  const cloth = new T.PlaneGeometry(1, 1, 96, 72);
  const { position, uv } = cloth.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const s = v * 1.26;
    const angle = T.MathUtils.clamp((s - 0.51) / 0.148, 0, Math.PI / 2);
    const drop = Math.max(0, s - 0.51 - (0.148 * Math.PI) / 2);
    const fold = u * 31 + 1.7 * v + 1.2 * Math.sin(u * 9 - v * 4);
    const radius =
      0.16 +
      (0.013 + 0.025 * v) * (0.5 + 0.5 * Math.sin(fold)) +
      0.005 * Math.cos(fold * 2.4);
    position.setXYZ(
      i,
      (u - 0.5) * (0.74 + 0.12 * v) + 0.105 * v + 0.02 * Math.sin(v * 8),
      0.62 + radius * Math.cos(angle) - drop * (0.96 + 0.04 * Math.sin(u * 8)),
      1.005 + Math.min(s, 0.51) + radius * Math.sin(angle) + drop * 0.085,
    );
    uv.setXY(i, u * 1.4, v * 2.1);
    const stripe = Math.abs(v - 0.89);
    const shade = stripe < 0.025 || Math.abs(stripe - 0.055) < 0.009 ? 0.24 : 1;
    colors.push(shade, shade, shade);
  }
  cloth.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  return new T.Mesh(
    cloth,
    linen(textures, 0xb56b40, { side: T.DoubleSide, vertexColors: true }),
  );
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
  const fabric = linen(textures, 0xffefda);
  const piping = new T.MeshStandardMaterial({
    color: 0xc3996a,
    roughness: 0.84,
  });
  fabric.color.set(0xe8cfae);
  const glow = new T.MeshBasicMaterial({ color: 0xffeaba });
  function add(g, x, y, z, m) {
    if (m.map === textures.oak.map || m.map === textures.linen.map)
      project(g, m === fabric ? 1.6 : 0.65);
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
  // Compress the edge seam and crown each fabric face.
  function pillow(x, y, z, w, h, d, mat) {
    const g = new T.BoxGeometry(w, h, d, 22, 18, 8);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = (2 * pos.getX(i)) / w,
        v = (2 * pos.getY(i)) / h,
        t = (2 * pos.getZ(i)) / d;
      const loft = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), 0.42);
      const pinch =
        0.057 * Math.sin(u * 19 + v * 5) * Math.pow(Math.abs(v), 5) +
        0.035 * Math.cos(v * 18 - u * 4) * Math.pow(Math.abs(u), 4);
      pos.setXYZ(
        i,
        u * w * 0.5 * (1 - 0.056 * v * v - 0.08 * t * t),
        v * h * 0.5 * (1 - 0.062 * u * u - 0.09 * t * t),
        t * d * (0.12 + 0.62 * loft + pinch) - 0.036 * v * v,
      );
    }
    g.computeVertexNormals();
    const result = add(g, x, y, z, mat);
    result.add(new T.Mesh(welt(w, h, d), piping));
    return result;
  }
  function cyl(x, y, z, r, h, m) {
    return add(new T.CylinderGeometry(r, r, h, 48), x, y, z, m);
  }
  for (let i = 0; i < 5; i++) {
    const x = -2.55 + i * 1.05;
    const seat = new RoundedBoxGeometry(1.047, 0.25, 1.32, 8, 0.104);
    const p = seat.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j) / 0.524,
        v = p.getZ(j) / 0.66;
      const top = T.MathUtils.smoothstep(p.getY(j), 0, 0.1);
      const crease =
        Math.sin(31 * u + i + v * 6) * 0.004 * Math.pow(Math.abs(v), 4);
      p.setY(
        j,
        p.getY(j) +
          top *
            (0.042 * (1 - u * u) * (1 - v * v) +
              crease -
              0.048 * Math.exp(-8 * u * u - 12 * (v + 0.2) ** 2)),
      );
    }
    seat.computeVertexNormals();
    add(seat, x, 0.62, 0.98, fabric);
    add(welt(1.055, 1.32, 0.062, true), x, 0.62, 0.98, piping);
    const cushion = pillow(
      x + [0.1, -0.16, 0.19, -0.06, 0.11][i],
      1.013 + 0.035 * Math.sin(i * 3.8),
      0.885 + 0.07 * Math.sin(i * 2),
      i % 2 ? 0.76 : 0.66,
      i % 2 ? 0.54 : 0.68,
      0.28,
      linen(textures, [0x814a35, 0xe8c9a1, 0x976443, 0x56382c, 0x826557][i]),
    );
    cushion.rotation.set(-0.31, 0.23 * Math.cos(i), 0.19 * Math.sin(i * 2));
    soft(x, 0.95, 0.44, 1.05, 0.64, 0.45, fabric).rotation.x = -0.13;
  }
  const throwOverSeat = sofaThrow(textures);
  throwOverSeat.position.x = 0.58;
  suite.add(throwOverSeat);
  for (const [x, z] of [
    [7.9, 2.2],
    [-7.9, 2.2],
    [7.9, -4.6],
  ]) {
    soft(x, 0.71, z, 3.25, 0.31, 3.37, fabric);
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
      pillow(
        x + side * 0.75,
        0.99,
        z - 0.99,
        1.39,
        0.74,
        0.34,
        fabric,
      ).rotation.x = -1.03;
      cyl(x + side * 2.2, 1.65, z - 1, 0.02, 1.44, brass);
      cyl(x + side * 2.2, 1.09, z - 1, 0.256, 0.09, brass);
    }
  }
  const accent = new T.MeshStandardMaterial({
    color: 0x613824,
    roughness: 0.26,
  });
  const edge = new T.MeshStandardMaterial({ color: 0xeee1c8 });
  // A continuous oak veneer across the rolled racetrack tabletop.
  const top = new T.LatheGeometry(
    [
      [0, 0.455],
      [0.805, 0.455],
      [0.82, 0.462],
      [0.826, 0.476],
      [0.826, 0.505],
      [0.82, 0.518],
      [0.808, 0.524],
      [0, 0.524],
    ].map(([r, y]) => new T.Vector2(r, y)),
    128,
  );
  const verts = top.attributes.position;
  for (let j = 0; j < verts.count; j++) {
    const x = verts.getX(j);
    verts.setX(j, x + Math.sign(x) * 0.4);
  }
  add(
    top,
    0,
    0,
    2.9,
    new T.MeshStandardMaterial({
      ...textures.oak,
      color: 0xe1b088,
      roughness: 0.32,
      normalScale: new T.Vector2(0.25, 0.25),
    }),
  );
  for (let j = 0; j < 3; j++) {
    const y = 0.546 + j * 0.044;
    const cover = j % 2 ? accent : walnut;
    const angle = [0.11, -0.06, 0.24][j];
    soft(0.7, y, 2.94, 0.419, 0.036, 0.296, edge).rotation.y = angle;
    for (const side of [-1, 1])
      soft(0.7, y + side * 0.02, 2.94, 0.438, 0.004, 0.31, cover).rotation.y =
        angle;
    soft(
      0.7 - 0.215 * Math.cos(angle),
      y,
      2.94 + 0.215 * Math.sin(angle),
      0.01,
      0.044,
      0.31,
      cover,
    ).rotation.y = angle;
  }
  cyl(-0.18, 0.536, 2.83, 0.33, 0.032, brass);
  const vase = add(new T.SphereGeometry(1, 32, 20), -0.18, 0.69, 2.83, accent);
  vase.scale.set(0.163, 0.18, 0.163);
  cyl(-0.18, 0.84, 2.83, 0.075, 0.105, accent);
  const bouquet = new T.Group();
  const stems = [],
    petals = [[], [], [], []];
  const stemMaterial = new T.MeshStandardMaterial({ color: 0x45502b });
  for (let j = 0; j < 22; j++) {
    const a = j * 2.4,
      r = 0.29 * Math.sqrt(j / 22),
      end = new T.Vector3(Math.cos(a) * r, 0.43 - r * 0.6, Math.sin(a) * r);
    const stem = new T.Mesh(
      new T.CylinderGeometry(0.005, 0.006, end.length(), 6),
      stemMaterial,
    );
    stem.position.copy(end).multiplyScalar(0.5);
    stem.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.clone().normalize(),
    );
    stem.updateMatrix();
    stems.push(stem.geometry.applyMatrix4(stem.matrix));
    const flower = new T.SphereGeometry(0.024, 9, 7);
    petals[j % 4].push(flower.clone().translate(...end));
    for (let k = 0; k < 7; k++) {
      const angle = k * 2.4 + j;
      const petal = new T.Object3D();
      petal.scale.set(0.76, 0.44, 1.26);
      petal.rotation.set(-0.55 - 0.28 * Math.cos(k), angle, 0, "YXZ");
      petal.position
        .copy(end)
        .addScaledVector(
          new T.Vector3(Math.sin(angle), 0.38, Math.cos(angle)),
          0.028,
        );
      petal.updateMatrix();
      petals[j % 4].push(flower.clone().applyMatrix4(petal.matrix));
    }
  }
  bouquet.add(new T.Mesh(mergeGeometries(stems), stemMaterial));
  petals.forEach((parts, i) =>
    bouquet.add(
      new T.Mesh(
        mergeGeometries(parts),
        new T.MeshStandardMaterial({
          color: [0xffe1a6, 0xc45124, 0x7a2717, 0x716725][i],
        }),
      ),
    ),
  );
  bouquet.position.set(-0.18, 0.86, 2.83);
  suite.add(bouquet);
  for (const x of [-0.67, -0.85]) {
    cyl(x, 0.615, 2.82, 0.073, 0.18, brass);
    cyl(x, 0.706, 2.82, 0.065, 0.013, glow);
  }
  const opal = new T.MeshStandardMaterial({
    color: 0xfff7ed,
    emissive: 0xffdcad,
    emissiveIntensity: 0.93,
    roughness: 0.19,
  });
  const cluster = [];
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4,
      r = 0.12 + (0.83 * j) / 9,
      y = 1.78 + 0.21 * Math.sin(j * 4);
    const x = Math.cos(a) * r,
      z = 2.85 + Math.sin(a) * r;
    const radius = 0.141 + 0.044 * Math.cos(3 * j);
    cyl(x, (2.4 + y) / 2, z, 0.004, 2.4 - y, brass);
    cluster.push(new T.SphereGeometry(radius, 40, 24).translate(x, y, z));
    cyl(x, y + radius, z, 0.036, 0.079, brass);
    cyl(x, 2.381, z, 0.042, 0.024, brass);
  }
  suite.add(new T.Mesh(mergeGeometries(cluster), opal));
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
  }
  for (const side of [-1, 1]) {
    const x = side * 5;
    soft(x, 0.68, 7, 3.46, 0.16, 1.21, fabric);
    soft(x, 0.84, 6.48, 3.44, 0.54, 0.2, walnut);
    for (const offset of [-1.12, 0, 1.12]) {
      pillow(x + offset, 0.99, 6.66, 1.1, 0.56, 0.24, fabric).rotation.x =
        -0.18;
    }
    const bolster = pillow(
      x + side * 1.25,
      1.02,
      6.94,
      0.54,
      0.52,
      0.21,
      accent,
    );
    bolster.rotation.set(-0.16, side * 0.42, side * 0.14);
  }
  const bolsterLinen = linen(textures, 0xbca287);
  for (const [x, z] of [
    [7.9, 2.2],
    [-7.9, 2.2],
    [7.9, -4.6],
  ]) {
    for (const side of [-1, 1]) {
      const sham = pillow(
        x + side * 0.69,
        1.08,
        z - 0.59,
        1.28,
        0.48,
        0.26,
        fabric,
      );
      sham.rotation.set(-0.41, side * 0.06, side * 0.035);
    }
    const bolster = pillow(x, 1.066, z - 0.31, 1.07, 0.35, 0.23, bolsterLinen);
    bolster.rotation.set(-0.27, -0.07, 0.025);
  }
  detailing(suite, textures);
  houseplants(suite);
  // Inset hob, basin and tap on the island, place settings at the dining table.
  const enamel = new T.MeshStandardMaterial({
    color: 0x252326,
    metalness: 0.41,
    roughness: 0.18,
  });
  const china = new T.MeshStandardMaterial({
    color: 0xfff3d9,
    roughness: 0.21,
  });
  soft(1.36, 1.33, -4.92, 1.16, 0.035, 0.77, enamel);
  soft(-1.24, 1.34, -4.93, 1.03, 0.048, 0.65, brass);
  soft(-1.24, 1.37, -4.93, 0.94, 0.025, 0.56, enamel);
  cyl(-1.24, 1.54, -5.32, 0.024, 0.43, brass);
  soft(-1.24, 1.74, -5.18, 0.042, 0.043, 0.31, brass);
  for (let j = -1; j <= 1; j++)
    for (const side of [-1, 1]) {
      const x = j * 1.28,
        z = -2.13 + side * 0.31;
      cyl(x, 0.857, z, 0.176, 0.027, china);
      cyl(x, 0.877, z, 0.121, 0.018, china);
      soft(x + 0.227, 0.85, z, 0.023, 0.014, 0.24, brass);
      cyl(x - 0.24, 0.932, z - side * 0.14, 0.052, 0.17, brass);
    }
}
