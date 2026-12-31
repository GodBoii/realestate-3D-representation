import * as T from "three";

// Reuse a tile's offset for all three maps and the planar reflection.
// Derivatives come from the continuous surface so grout never selects a blurry mip.
export function courses(planks) {
  return `
 vec2 course=floorXZ/vec2(${planks ? "2.21,.173" : "1.25,1.25"});
 vec2 aa=max(fwidth(course),vec2(.00001));
 ${planks ? "course.x+=fract(sin(floor(course.y)*92.7)*239.3);" : ""}
 vec2 cell=floor(course);
 float seed=fract(sin(dot(cell,vec2(23.13,4.71)))*657.89);
 vec2 offsetUV=vec2(seed,seed*.27);
 vec2 gap=abs(fract(course)-.5);
 vec2 groove=vec2(${planks ? ".0009,.006" : ".0018,.0018"});
 vec2 line=smoothstep(.5-groove-aa,.5-groove+aa,gap)*min(vec2(1.),groove/aa*2.);
 float joint=max(line.x,line.y);
 // Smooth value noise in metres, independent of scanned tile offsets.
 vec2 patchUV=floorXZ*vec2(${planks ? ".62,2.4" : "1.31,1.31"});
 vec2 lattice=floor(patchUV), blendUV=smoothstep(vec2(0.),vec2(1.),fract(patchUV));
 vec4 corners=fract(sin(dot(lattice,vec2(17.2,51.7))+vec4(0.,17.2,51.7,68.9))*1314.7);
 float polish=mix(mix(corners.x,corners.y,blendUV.x),mix(corners.z,corners.w,blendUV.x),blendUV.y)-.5;
 vec2 bevel=sign(fract(course)-.5)*line*(1.-line)*.84;`;
}

// Keep the grain and joints in architectural units regardless of mesh batching.
export function floorFinish(material, planks) {
  const floor = material.clone();
  floor.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 floorXZ;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfloorXZ=position.xz;",
      );
    shader.fragmentShader =
      "varying vec2 floorXZ;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
 ${courses(planks)}
 #ifdef USE_MAP
 diffuseColor*=textureGrad(map,vMapUv+offsetUV,dFdx(vMapUv),dFdy(vMapUv));
 #endif
 diffuseColor.rgb*= (1.+(seed-.5)*${planks ? ".24" : ".10"})*(1.-.55*joint);
 `,
      );
    for (const [chunk, map, uv] of [
      ["normal_fragment_maps", "normalMap", "vNormalMapUv"],
      ["roughnessmap_fragment", "roughnessMap", "vRoughnessMapUv"],
    ]) {
      const sample = `textureGrad(${map},${uv}+offsetUV,dFdx(${uv}),dFdy(${uv}))`;
      shader.fragmentShader = shader.fragmentShader.replace(
        `#include <${chunk}>`,
        T.ShaderChunk[chunk]
          .replace(
            "mapN.xy *= normalScale;",
            "mapN.xy = mapN.xy * normalScale + bevel;",
          )
          .replaceAll(`texture2D( ${map}, ${uv} )`, sample) +
          (map === "roughnessMap"
            ? "\nroughnessFactor=mix(clamp(roughnessFactor+.13*polish,.065,1.),.84,joint);"
            : ""),
      );
    }
  };
  floor.customProgramCacheKey = () => (planks ? "oak-board" : "stone-slab");
  return floor;
}

// Soft contact under furniture and in the inside corners of the floor.
// Created once per floor, independent of the time-of-day shadow map.
export function contactLayer(scene, barriers, width, bridge) {
  const res = 512,
    pixels = new Uint8Array(res * res);
  for (const [a, b, c, d] of barriers) {
    const pad = 0.65;
    const col = (x) =>
      Math.max(0, Math.min(res, Math.round((x / width + 0.5) * res)));
    const row = (z) =>
      Math.max(0, Math.min(res, Math.round((z / 12 + 0.5) * res)));
    const thin = Math.min(b - a, d - c) < 0.34;
    for (let j = row(c - pad); j < row(d + pad); j++) {
      const z = ((j + 0.5) / res - 0.5) * 12,
        dz = Math.max(0, c - z, z - d);
      for (let i = col(a - pad); i < col(b + pad); i++) {
        const x = ((i + 0.5) / res - 0.5) * width,
          dx = Math.max(0, a - x, x - b);
        const dist = Math.sqrt(dx * dx + dz * dz);
        const v =
          (thin ? 103 : 65) * Math.exp(-dist * 5) + 48 * Math.exp(-dist * 23);
        const index = j * res + i;
        // Compound furniture and wall contacts without summing to black.
        const prior = pixels[index];
        pixels[index] = Math.min(
          175,
          Math.max(prior, v) + 0.22 * Math.min(prior, v),
        );
      }
    }
  }
  const ao = new T.DataTexture(pixels, res, res, T.RedFormat);
  ao.magFilter = ao.minFilter = T.LinearFilter;
  ao.needsUpdate = true;
  const m = new T.ShaderMaterial({
    uniforms: { occlusion: { value: ao } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 coord;void main(){coord=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 coord;uniform sampler2D occlusion;void main(){
 vec2 p=abs(coord-.5);
 ${bridge ? "if(p.x<.16667&&p.y>.15)discard;" : ""}
 float edge=1.-smoothstep(.46,.5,max(p.x,p.y));
 gl_FragColor=vec4(.043,.023,.017,texture2D(occlusion,coord).r+.15*(1.-edge));}`,
  });
  m.addEventListener("dispose", () => ao.dispose());
  const mesh = new T.Mesh(new T.PlaneGeometry(width, 12), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.009;
  mesh.renderOrder = 2;
  scene.add(mesh);
}
export function weave(m) {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
 #include <color_fragment>
 #ifdef USE_MAP
 vec2 thread=vMapUv*680.;
 float fade=1.-smoothstep(.3,1.7,max(fwidth(thread.x),fwidth(thread.y)));
 diffuseColor.rgb*=.98+.105*fade*sin(thread.x)*cos(thread.y);
 #endif`,
    );
  };
}
