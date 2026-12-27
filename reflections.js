import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// Only reflect the local model. Open sky pixels remain transparent, revealing
// the environment lighting or pool shader underneath the reflection.
export function reflection(group, kind, width, depth, x, y, z, oval = false) {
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
        uniform sampler2D tDiffuse;
        uniform float phase;
        varying vec4 reflected;
        varying vec3 point;
        void main(){
          vec2 p=reflected.xy/reflected.w;
          vec3 view=normalize(cameraPosition-point);
          float grazing=pow(1.-abs(view.y),3.);
          #ifdef WATER
            p+=.003*vec2(sin(21.*point.z+phase+sin(13.*point.x)),cos(31.*point.x+phase*1.3+sin(8.*point.z)));
          #endif
          vec2 margin=min(p,1.-p);
          float valid=smoothstep(.0,.012,min(margin.x,margin.y));
          vec4 light=texture2D(tDiffuse,p);
          #ifdef POLISHED
            // Rough stone spreads reflected light farther with distance.
            float spread=mix(.7,2.8,smoothstep(.5,10.,length(cameraPosition-point)));
            vec2 d=spread/vec2(textureSize(tDiffuse,0));
            light=light*.32+.17*(texture2D(tDiffuse,p+d)+texture2D(tDiffuse,p-d)+texture2D(tDiffuse,p+vec2(d.x,-d.y))+texture2D(tDiffuse,p+vec2(-d.x,d.y)));
          #endif
          float strength=.9;
          #ifdef POLISHED
            strength=.085+.28*grazing;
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
  plane.material.transparent = true;
  plane.material.depthWrite = false;
  plane.position.set(x, y, z);
  if (!mirror) plane.rotation.x = -Math.PI / 2;
  const capture = plane.onBeforeRender;
  const lastView = new T.Matrix4(),
    lastProjection = new T.Matrix4();
  plane.onBeforeRender = function (renderer, scene, camera, ...rest) {
    if (renderer.getRenderTarget()) return;
    // Ripples change sample coordinates, but the reflected deck is static.
    if (
      water &&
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
