import { buildings } from "./buildings.js";
import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Share the angular colour response between the dome and PMREM filtering.
const skyLight = `
vec3 skyLight(vec3 sunset,vec3 noon,float height,float day){
 float haze=exp(-max(0.,height)*8.);
 sunset*=mix(vec3(.65,.72,.94),vec3(1.24,.68,.49),haze);
 return mix(sunset,noon*1.18,day);
}`;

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
        night: { value: 0 },
      },
      vertexShader: `varying vec2 st;
    void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 st;
    uniform sampler2D daylight,dusk;
    uniform float sun,night;
    ${skyLight}
    void main(){
      vec3 light=skyLight(texture2D(dusk,st).rgb,texture2D(daylight,st).rgb,sin((st.y-.5)*3.14159265),sun);
      // Retain cloud contrast without reflecting the orange solar hotspot at night.
      float luminance=dot(light,vec3(.2126,.7152,.0722));
      vec3 moon=vec3(.31,.52,.92)*luminance/(1.+luminance);
      gl_FragColor=vec4(mix(light,moon,night),1.);
    }`,
    }),
  );
  let last = -1,
    lastNight = -1;
  function update(day, night = 0) {
    if (last === day && lastNight === night) return;
    const previous = renderer.getRenderTarget();
    mixLight.material.uniforms.sun.value = day;
    mixLight.material.uniforms.night.value = night;
    renderer.setRenderTarget(target);
    try {
      mixLight.render(renderer);
    } finally {
      renderer.setRenderTarget(previous);
    }
    target.texture.needsPMREMUpdate = true;
    last = day;
    lastNight = night;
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
    solar: { value: new T.Vector3(-270, 44, 30).normalize() },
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
  ${skyLight}
  uniform vec3 solar;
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
   vec3 rgb=skyLight(sunset,noon,p.y,day);
   rgb=rgb/(.94+.72*rgb);
   vec3 dark=mix(vec3(.002,.005,.016),vec3(.026,.036,.068),haze);
   rgb=mix(rgb,dark+sunset*.017,night);
   rgb=mix(rgb*.51,rgb,smoothstep(-.034,.004,p.y));
   vec3 horizon=mix(vec3(.162,.099,.082),vec3(.42,.53,.65),day);
   horizon=mix(horizon,vec3(.018,.026,.052),night);
   rgb=mix(horizon,rgb,smoothstep(-.025,.134,p.y));
   float alignment=clamp(dot(p,solar),0.,1.);
   float disc=smoothstep(.99991,.99997,alignment);
   vec3 glow=mix(vec3(1.,.47,.19),vec3(1.,.91,.76),day);
   rgb+=glow*(.24*pow(alignment,24.)+.44*pow(alignment,550.)+3.*disc)*(1.-night);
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
      solar: dome.solar,
      day: dome.day,
      night: dome.night,
      opacity: dome.opacity,
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform vec3 solar;
      uniform float phase,day,night,opacity;
      varying float strength;
      void main(){
        float seed=mod(dot(position,vec3(31.,42.,16.)),6.283185);
        float t=phase*(.18+.08*sin(seed))+seed;
        // A travelling gust lifts neighbouring particles together.
        float gust=sin(dot(position.xz,vec2(.23,.09))-phase*.72);
        vec3 p=position+vec3(1.8*sin(t)+gust,.34*sin(t*2.4)+.24*gust,1.2*cos(t));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((23.+11.*cos(seed))/max(.01,-eye.z),1.,5.);
        float fade=smoothstep(.8,3.,-eye.z)*(1.-smoothstep(8.,38.,-eye.z));
        vec3 ray=normalize((modelMatrix*vec4(p,1.)).xyz-cameraPosition);
        float glint=pow(max(0.,dot(ray,solar)),8.);
        strength=(.68+1.85*glint*(1.-night))*opacity*fade*(.23+.21*sin(2.*t))*(1.-.56*day-.72*night);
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
