import * as T from "three";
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
   vec2 uv=vec2(fract(heading+.116),.5+max(0.,altitude));
   vec3 sunset=texture2D(map,uv).rgb;
   vec3 noon=texture2D(daylight,vec2(fract(heading+.448),uv.y)).rgb;
   float haze=exp(-max(0.,p.y)*8.);
   sunset*=mix(vec3(.65,.72,.94),vec3(1.24,.68,.49),haze);
   vec3 rgb=mix(sunset,noon*1.26,day);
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
