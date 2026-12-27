import { buildings } from "./buildings.js";
import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Maintain a single environment for the city, furnished rooms and pools.
// Refresh the expensive specular convolution only when the time control settles.
export function radiance(renderer, dusk, daylight) {
  const target = new T.WebGLRenderTarget(1024, 512, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
  });
  target.texture.mapping = T.EquirectangularReflectionMapping;
  const mixLight = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: {
        dusk: { value: dusk },
        daylight: { value: daylight },
        sun: { value: 0 },
      },
      vertexShader: `varying vec2 st;
    void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 st;
    uniform sampler2D daylight,dusk;
    uniform float sun;
    void main(){
      vec3 light=mix(texture2D(dusk,st).rgb,texture2D(daylight,st).rgb,sun);
      gl_FragColor=vec4(light,1.);
    }`,
    }),
  );
  let last = -1;
  function update(day) {
    if (last === day) return;
    const previous = renderer.getRenderTarget();
    mixLight.material.uniforms.sun.value = day;
    renderer.setRenderTarget(target);
    try {
      mixLight.render(renderer);
    } finally {
      renderer.setRenderTarget(previous);
    }
    target.texture.needsPMREMUpdate = true;
    last = day;
  }
  update(0);
  return { sky: target.texture, update };
}

// A camera-centred skydome keeps the horizon fixed while the orbit radius changes.
export function atmosphere(scene, sky, daylight) {
  const map = sky.clone();
  map.mapping = T.UVMapping;
  const uniforms = {
    map: { value: map },
    daylight: { value: daylight },
    day: { value: 0 },
    night: { value: 0 },
    opacity: { value: 1 },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(6200, 48, 24),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      vertexShader: `
  varying vec3 direction;
  void main(){
    direction=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  }`,
      fragmentShader: `
  uniform sampler2D map,daylight;
  uniform float day,night,opacity;
  varying vec3 direction;
  void main(){
   vec3 p=normalize(direction);
   float heading=atan(p.z,p.x)*.15915494;
   float altitude=asin(clamp(p.y,-1.,1.))*.31831;
   vec2 uv=vec2(fract(heading+.5),.5+max(0.,altitude));
   vec3 sunset=texture2D(map,uv).rgb;
   vec3 noon=texture2D(daylight,uv).rgb;
   float haze=exp(-max(0.,p.y)*8.);
   sunset*=mix(vec3(.65,.72,.94),vec3(1.24,.68,.49),haze);
   vec3 rgb=mix(sunset,noon*1.18,day);
   rgb=rgb/(.94+.72*rgb);
   vec3 dark=mix(vec3(.002,.005,.016),vec3(.026,.036,.068),haze);
   rgb=mix(rgb,dark+sunset*.017,night);
   rgb=mix(rgb*.51,rgb,smoothstep(-.034,.004,p.y));
   vec3 horizon=mix(vec3(.162,.099,.082),vec3(.42,.53,.65),day);
   horizon=mix(horizon,vec3(.018,.026,.052),night);
   rgb=mix(horizon,rgb,smoothstep(-.025,.134,p.y));
   float alignment=max(0.,dot(p,normalize(vec3(-1.,.106,.104))));
   rgb+=vec3(1.,.47,.19)*(.31*pow(alignment,24.)+.23*pow(alignment,550.))*(1.-day)*(1.-night);
   gl_FragColor=vec4(rgb,opacity);
   #include <colorspace_fragment>
  }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  scene.add(dome);
  return uniforms;
}

// Seeded airborne motes at the entrances. World-space movement keeps them
// attached to the planting beds when the camera moves, including film capture.
export function seaBreeze(base, phase, dome) {
  const points = [];
  let seed = 478;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const { x, z, id } of buildings) {
    for (let i = 0; i < 380; i++) {
      const west = id === "aurelia";
      points.push(
        x + (west ? -26 : 0) + (rand() - 0.5) * (west ? 10 : 34),
        -6.8 + rand() * 6,
        z + (west ? 0 : 18) + (rand() - 0.5) * (west ? 42 : 10),
      );
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const material = new T.ShaderMaterial({
    uniforms: {
      phase,
      day: dome.day,
      night: dome.night,
      opacity: dome.opacity,
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float phase,day,night,opacity;
      varying float strength;
      void main(){
        float seed=dot(position,vec3(31.,42.,16.));
        float t=phase*(.18+.08*sin(seed))+seed;
        vec3 p=position+vec3(1.8*sin(t),.34*sin(t*2.4),1.2*cos(t));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(25./max(.01,-eye.z),1.,5.);
        strength=opacity*(1.-smoothstep(6.,32.,-eye.z))*(.22+.23*sin(2.*t))*(1.-.5*day-.75*night);
      }`,
    fragmentShader: `
      varying float strength;
      void main(){
        float a=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.72,.38,a*max(0.,strength));
        #include <colorspace_fragment>
      }`,
  });
  base.add(new T.Points(geometry, material));
}
