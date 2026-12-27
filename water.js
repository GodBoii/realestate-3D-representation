import * as T from "three";
export function water(base, sky, daylight, solar) {
  const env = sky.clone();
  env.mapping = T.UVMapping;
  const uniforms = {
    solar,
    sky: { value: env },
    daylight: { value: daylight },
    phase: { value: 0 },
    alpha: { value: 1 },
    light: { value: 1 },
  };
  const ocean = new T.Mesh(
    new T.PlaneGeometry(11000, 11000),
    new T.ShaderMaterial({
      transparent: true,
      uniforms,
      vertexShader: `
 varying vec3 world;
 void main(){
 world=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
      fragmentShader: `
 uniform sampler2D sky,daylight;
 uniform vec3 solar;
 uniform float phase,alpha,light;
 varying vec3 world;
 float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
 vec2 p=world.xz;
 float wave=noise(p*vec2(.29,1.45)+phase*.35)-.5;
 float footprint=length(fwidth(p));
 float detail=(noise(p*vec2(.95,3.6)-phase*.55)-.5)*(1.-smoothstep(.12,1.,footprint));
 wave*=1.-smoothstep(.55,3.,footprint);
 float swell=noise(p*vec2(.023,.087)+phase*.088)-.5;
 float band=noise(p*.008);
 vec3 normal=normalize(vec3(wave*.17+swell*.12,1.,wave*.23+detail*.14));
 vec3 r=reflect(normalize(world-cameraPosition),normal);
 vec2 uv=vec2(fract(atan(r.z,r.x)*.15915+.5),.5+asin(abs(r.y))*.31831);
 vec3 col=texture2D(sky,uv).rgb*vec3(1.,.69,.55);
 col/=(.86+col*.72);
 // Widen the lobe as ripples become smaller than a pixel, preserving energy.
 float sharpness=mix(490.,86.,smoothstep(.18,2.6,footprint));
 float glint=pow(max(0.,dot(r,solar)),sharpness)*sharpness/490.;
 float ripple=clamp(.42+wave*.55+detail*.34+swell*.6,0.,1.);
 float grazing=pow(1.-abs(normalize(world-cameraPosition).y),4.);
 vec3 dusk=mix(vec3(.014,.047,.054),vec3(.16,.152,.147),ripple);
 col=mix(dusk,col*.81+vec3(.05,.038,.03),grazing*.86)+vec3(1.,.43,.13)*glint*2.;
 vec3 daySea=mix(vec3(.006,.041,.048),vec3(.04,.145,.15),band*.4+ripple*.6);
 col=mix(col,daySea+grazing*texture2D(daylight,uv).rgb*.68+vec3(.25)*glint,max(0.,light-1.));
 float air=1.-exp(-length(world-cameraPosition)*.00057);
 vec3 haze=mix(vec3(.162,.099,.082),vec3(.42,.53,.65),max(0.,light-1.));
 col=mix(col*min(1.42,light),haze,air);
 col=mix(vec3(.008,.016,.033)+vec3(.017,.026,.04)*ripple,col,smoothstep(.18,1.,light));
 gl_FragColor=vec4(col,alpha*(1.-smoothstep(3200.,5250.,length(world-cameraPosition))));
 #include <colorspace_fragment>
 }`,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -7.5;
  base.add(ocean);
  return uniforms;
}
