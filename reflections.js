import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { courses } from "./finishes.js";

// Water shading and the reflected camera must bend at the same crests.
export const poolWaves = `
  vec3 ripple(vec2 p,float t){
    vec3 wave=vec3(0.);
    for(int i=0;i<7;i++){
      float k=float(i);
      vec2 dir=vec2(cos(k*2.4),sin(k*2.4));
      float a=dot(p,dir)*(5.+k*k)+t*(.9+k*.31)+sin(p.x*2.+k+t);
      float visibility=1.-smoothstep(.8,3.14,fwidth(a));
      wave+=visibility*vec3(dir*cos(a)*.012,sin(a));
    }
    return wave;
  }`;

// Only reflect the local model. Open sky pixels remain transparent, revealing
// the environment lighting or pool shader underneath the reflection.
export function reflection(
  group,
  kind,
  width,
  depth,
  x,
  y,
  z,
  { oval = false, surface, planks } = {},
) {
  const mirror = kind === "mirror",
    water = kind === "water";
  const geometry = oval
    ? new T.CircleGeometry(1, 96).scale(width / 2, depth / 2, 1)
    : new T.PlaneGeometry(width, depth);
  const plane = new Reflector(geometry, {
    textureWidth: mirror ? 896 : water ? 640 : 512,
    textureHeight: mirror ? 640 : water ? 384 : 320,
    multisample: 0,
    clipBias: 0.00015,
    shader: {
      uniforms: { ...Reflector.ReflectorShader.uniforms, phase: { value: 0 } },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 reflected;
        varying vec3 point;
        void main(){
          reflected=textureMatrix*vec4(position,1.);
          point=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
      fragmentShader: `
        #ifdef WATER
          ${poolWaves}
        #endif
        #ifdef INLAID
          uniform sampler2D finishMap, grainMap;
        #endif
        uniform sampler2D tDiffuse;
        uniform float phase;
        varying vec4 reflected;
        varying vec3 point;
        void main(){
          vec2 p=reflected.xy/reflected.w;
          vec3 view=normalize(cameraPosition-point);
          float grazing=pow(max(0.,1.-abs(view.y)),3.);
          float wear=.4;
          float coverage=1.;
          #ifdef INLAID
            vec2 floorXZ=point.xz;
            ${courses(planks)}
            vec2 base=floorXZ*.43;
            vec2 dx=dFdx(base),dy=dFdy(base);
            wear=textureGrad(finishMap,base+offsetUV,dx,dy).g;
            vec2 tilt=textureGrad(grainMap,base+offsetUV,dx,dy).rg*2.-1.;
            wear=clamp(wear+.24*polish,0.,1.);
            // Rotate surface perturbations with the eye during an orbit.
            vec2 slopeXZ=tilt*.32+bevel;
            p+=(mat3(viewMatrix)*vec3(slopeXZ.x,0.,slopeXZ.y)).xy*.0125;
            coverage=(1.-joint)*mix(1.18,.52,wear);
          #endif
          #ifdef WATER
            vec2 slope=ripple(point.xz,phase).xy;
            vec3 n=normalize(vec3(slope.x,1.,slope.y));
            grazing=pow(1.-clamp(dot(n,view),0.,1.),3.);
            p+=(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xy*.21;
          #endif
          vec2 margin=min(p,1.-p);
          float valid=smoothstep(.0,.012,min(margin.x,margin.y));
          vec4 light=texture2D(tDiffuse,p);
          #ifdef POLISHED
            // Rough stone spreads reflected light farther with distance.
            float spread=mix(.5,3.1,smoothstep(.5,10.,length(cameraPosition-point)))*(.53+wear*1.35);
            vec2 d=spread/vec2(textureSize(tDiffuse,0));
            vec2 u=vec2(d.x,0.),v=vec2(0.,d.y);
            vec4 axial=texture2D(tDiffuse,p+u)+texture2D(tDiffuse,p-u)+texture2D(tDiffuse,p+v)+texture2D(tDiffuse,p-v);
            vec4 diagonal=texture2D(tDiffuse,p+d)+texture2D(tDiffuse,p-d)+texture2D(tDiffuse,p+u-v)+texture2D(tDiffuse,p-u+v);
            light=(4.*light+2.*axial+diagonal)/16.;
          #endif
          float strength=.9;
          #ifdef POLISHED
            strength=coverage*(.095+.31*grazing);
          #endif
          #ifdef WATER
            strength=.16+.48*grazing;
          #endif
          gl_FragColor=vec4(light.rgb/max(light.a,.001),strength*light.a*valid);
          #include <colorspace_fragment>
        }`,
    },
  });
  plane.material.defines = water ? { WATER: 1 } : mirror ? {} : { POLISHED: 1 };
  if (surface?.roughnessMap && surface.normalMap) {
    plane.material.defines.INLAID = 1;
    plane.material.uniforms.finishMap = { value: surface.roughnessMap };
    plane.material.uniforms.grainMap = { value: surface.normalMap };
  }
  plane.material.transparent = true;
  plane.material.depthWrite = false;
  plane.position.set(x, y, z);
  if (!mirror) plane.rotation.x = -Math.PI / 2;
  const capture = plane.onBeforeRender;
  const target = plane.getRenderTarget();
  const maxWidth = target.width,
    maxHeight = target.height;
  const centre = new T.Vector3();
  const lastView = new T.Matrix4(),
    lastProjection = new T.Matrix4();
  plane.onBeforeRender = function (renderer, scene, camera, ...rest) {
    // The reflector uses screen-projected UVs. Cap each dimension at the
    // drawing buffer size and halve distant vanity captures with hysteresis.
    const buffer = renderer.domElement;
    let scale = 1;
    if (mirror) {
      centre
        .setFromMatrixPosition(this.matrixWorld)
        .applyMatrix4(camera.matrixWorldInverse);
      const coverage = Math.abs(
        (camera.projectionMatrix.elements[5] * depth) / (2 * centre.z),
      );
      if (coverage < (target.height < maxHeight ? 0.25 : 0.18)) scale = 0.5;
    }
    const previousWidth = target.width,
      previousHeight = target.height;
    target.setSize(
      Math.min(buffer.width, maxWidth * scale),
      Math.min(buffer.height, maxHeight * scale),
    );
    // Walkthroughs render into an HDR target. Layer 1, not the presence of
    // a target, distinguishes the main camera from reflection cameras.
    // Ripples change sample coordinates, but the reflected deck is static.
    if (
      water &&
      previousWidth === target.width &&
      previousHeight === target.height &&
      lastView.equals(camera.matrixWorld) &&
      lastProjection.equals(camera.projectionMatrix) &&
      !plane.forceUpdate
    )
      return;
    lastView.copy(camera.matrixWorld);
    lastProjection.copy(camera.projectionMatrix);
    // Exclude the other reflection surfaces from this camera's pass.
    this.getReflectionCamera(camera).layers.set(0);
    capture.call(this, renderer, scene, camera, ...rest);
  };
  plane.layers.set(1);
  group.add(plane);
  plane.material.uniforms.phase.refresh = () => {
    plane.forceUpdate = true;
  };
  return plane.material.uniforms.phase;
}
