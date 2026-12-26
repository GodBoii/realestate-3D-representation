import * as T from "three";
// A camera-centred skydome keeps the horizon fixed while the orbit radius changes.
export function atmosphere(scene, sky) {
  const map = sky.clone();
  map.mapping = T.UVMapping;
  const uniforms = {
    map: { value: map },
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
  uniform sampler2D map;
  uniform float day,night,opacity;
  varying vec3 direction;
  void main(){
   vec3 p=normalize(direction);
   vec2 uv=vec2(fract(atan(p.z,p.x)*.15915494+.49),asin(p.y)*.3183099+.5);
   // Sample only cloud cover. The original panorama contains an unrelated skyline.
   uv.y=.63+.32*max(p.y,0.);
   vec3 clouds=texture2D(map,uv).rgb;
   float haze=exp(-max(p.y,0.)*6.);
   vec3 rgb=mix(vec3(.095,.136,.25),vec3(.89,.37,.185),haze);
   float sun=max(0.,dot(p,normalize(vec3(-1.,.078,-.15))));
   rgb+=vec3(1.,.48,.096)*(pow(sun,18.)*.46+pow(sun,125.)*.65)+vec3(2.,1.5,.72)*smoothstep(.9996,.99986,sun);
   rgb+=clouds*.43;
   rgb=mix(vec3(.12,.082,.085),rgb,smoothstep(-.031,.0,p.y));
   float elevation=smoothstep(-.02,.49,p.y);
   vec3 noon=mix(vec3(.67,.78,.93),vec3(.046,.27,.67),elevation);
   vec3 dark=mix(vec3(.017,.028,.064),vec3(.001,.003,.014),elevation);
   float sea=1.-smoothstep(-.09,.002,p.y);
   noon=mix(noon,vec3(.06,.25,.37),sea);
   dark=mix(dark,vec3(.002,.007,.016),sea);
   rgb=mix(rgb,noon+clouds*.15,day);
   rgb=mix(rgb,dark+rgb*.011,night);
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
