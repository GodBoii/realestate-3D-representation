import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Only the exterior camera uses this pass. Probes, mirrors and the transparent
// cutaway need ungraded radiance, and UI is composited separately by the page.
export function coastalLight(renderer, scene, camera, sun, dome) {
  const size = new T.Vector2();
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: 2,
  });
  const uniforms = {
    frameMap: { value: target.texture },
    depthMap: { value: target.depthTexture },
    sunMap: { value: null },
    shadowMatrix: { value: sun.shadow.matrix },
    inverseVP: { value: new T.Matrix4() },
    previousVP: { value: new T.Matrix4() },
    size: { value: size },
    eye: { value: camera.position },
    solar: dome.solar,
    shutter: { value: 0 },
    day: dome.day,
    night: dome.night,
  };
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    varying vec2 st;
    uniform sampler2D frameMap,depthMap;
    uniform highp sampler2DShadow sunMap;
    uniform mat4 inverseVP,previousVP,shadowMatrix;
    uniform vec2 size;
    uniform vec3 eye,solar;
    uniform float shutter,day,night;
    vec3 unproject(vec2 uv,float depth){
      vec4 h=inverseVP*vec4(uv*2.-1.,depth*2.-1.,1.);
      return h.xyz/h.w;
    }
    // Compare opposite depth samples. A sloping flat wall cancels itself.
    float contact(vec3 p,float distanceToEye,float seed){
      if(distanceToEye>380.)return 1.;
      float radius=clamp(1.8*size.y/distanceToEye,3.,30.);
      vec2 axis=vec2(cos(seed*3.14),sin(seed*3.14));
      float occlusion=0.;
      for(int i=0;i<4;i++){
        float ring=(float(i)+.75)/4.;
        vec2 delta=axis*max(1.5,ring*ring*radius)/size;
        if(any(lessThan(min(st,1.-st),abs(delta))))continue;
        vec3 a=unproject(st+delta,textureLod(depthMap,st+delta,0.).r)-p;
        vec3 b=unproject(st-delta,textureLod(depthMap,st-delta,0.).r)-p;
        float bend=dot(a,b)/max(.000001,length(a)*length(b));
        float toward=dot(a+b,normalize(eye-p));
        occlusion+=smoothstep(-.95,.28,bend)*smoothstep(.008,.19,toward)
          *(1.-smoothstep(.85,4.,max(length(a),length(b))));
        axis=mat2(.707,.707,-.707,.707)*axis;
      }
      return 1.-.128*occlusion*(1.-smoothstep(240.,380.,distanceToEye));
    }
    vec3 scatter(vec3 ray,float lengthM,float seed){
      if(night>=1.)return vec3(0.);
      float reach=min(340.,lengthM);
      vec3 start=(shadowMatrix*vec4(eye,1.)).xyz;
      vec3 stepUV=(shadowMatrix*vec4(ray*reach/12.,0.)).xyz;
      vec3 q=start+stepUV*seed;
      float lit=0.,transmission=1.;
      float altitude=eye.y+ray.y*reach*seed/12.;
      for(int i=0;i<12;i++){
        // Salt haze collects in the lowest street canyons, especially at dusk.
        float marine=1.-smoothstep(-7.,31.,altitude);
        float density=mix(.0072,.0016,smoothstep(0.,165.,altitude))
          +marine*mix(.0052,.0018,day);
        float extinction=1.-exp(-density*reach/12.);
        if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.))))
        {
          vec3 border=min(q,1.-q);
          float edge=smoothstep(0.,.055,min(min(border.x,border.y),border.z));
          lit+=edge*transmission*extinction*textureLod(sunMap,q,0.);
        }
        transmission*=1.-extinction;
        altitude+=ray.y*reach/12.;
        q+=stepUV;
      }
      // Henyey-Greenstein phase, normalized to the forward peak.
      float g=mix(.59,.44,day);
      float forward=pow((1.-g)*(1.-g)/(1.+g*g-2.*g*dot(ray,solar)),1.5);
      return mix(vec3(1.,.46,.18),vec3(.82,.91,1.),day)
        *(.013+.108*forward)*lit*(1.-night)*(1.-day*.52);
    }
    vec3 expose(vec3 rgb){
      float y=dot(rgb,vec3(.2126,.7152,.0722));
      vec3 tint=mix(vec3(1.13,.98,.85),vec3(1.015,1.,.99),day);
      tint=mix(tint,vec3(1.08,1.,.93),night);
      rgb*=mix(vec3(.76,.98,1.14),tint,smoothstep(.014,.34,y));
      // Protect nearly neutral plaster and reduce chroma in deep blue-hour shadows.
      float chroma=max(rgb.r,max(rgb.g,rgb.b))-min(rgb.r,min(rgb.g,rgb.b));
      float richness=smoothstep(.006,.095,chroma)*(1.-smoothstep(.48,1.8,y));
      rgb=mix(vec3(y),rgb,.97+.16*richness-.10*night*(1.-smoothstep(.0,.13,y)));
      rgb=max(rgb*(1.115+.05*night)-mix(.008,.0025,night),vec3(0.));
      // Compress by peak channel so bright brass and lamps retain their hue.
      float peak=max(max(rgb.r,rgb.g),rgb.b);
      float high=max(peak-.62,0.);
      rgb*=1.-high*high/((.38+high)*max(peak,.001));
      return mix(rgb,vec3(1.),.52*smoothstep(1.,5.,peak));
    }
    void main(){
      float depth=texture2D(depthMap,st).r;
      vec3 p=unproject(st,depth);
      float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      vec3 rgb=texture2D(frameMap,st).rgb;
      if(shutter>0.){
        vec4 old=previousVP*vec4(p,1.);
        vec2 speed=(st-.5-.5*old.xy/max(.01,old.w))*size*shutter;
        float pixels=length(speed);
        if(old.w>0. && pixels>.65 && pixels<.12*size.y){
          // Keep sample spacing below two pixels on fast pans.
          int taps=int(clamp(ceil(pixels*.28),1.,5.));
          vec2 stepUV=speed*min(1.,16./pixels)/size/(2.*float(taps));
          float weight=1.;
          for(int i=-taps;i<=taps;i++){
            if(i==0)continue;
            vec2 uv=st+stepUV*float(i);
            if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) continue;
            float w=(1.-abs(float(i))*.45/float(taps))*(1.-smoothstep(.025,.12,abs(textureLod(depthMap,uv,0.).r-depth)/max(.0001,1.-depth)));
            rgb+=textureLod(frameMap,uv,0.).rgb*w;
            weight+=w;
          }
          rgb/=weight;
        }
      }
      float dist=distance(p,eye);
      rgb*=contact(p,dist,seed);
      rgb+=scatter(normalize(p-eye),dist,seed);
      gl_FragColor=vec4(expose(rgb),1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  let last = -Infinity;
  const vp = new T.Matrix4();
  return function draw(now, motion) {
    renderer.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) last = -Infinity;
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    uniforms.inverseVP.value.copy(vp).invert();
    uniforms.sunMap.value = sun.shadow.map.depthTexture;
    const dt = now - last;
    uniforms.shutter.value =
      motion && dt > 0 && dt < 120 ? Math.min(0.5, 1000 / (48 * dt)) : 0;
    quad.render(renderer);
    uniforms.previousVP.value.copy(vp);
    last = now;
  };
}
