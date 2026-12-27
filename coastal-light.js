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
    solar: { value: new T.Vector3() },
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
      float radius=clamp(1.5*size.y/distanceToEye,3.,24.);
      vec2 axis=vec2(cos(seed*3.14),sin(seed*3.14));
      float occlusion=0.;
      for(int i=0;i<4;i++){
        vec2 delta=axis*(.3+.22*float(i))*radius/size;
        vec3 a=unproject(st+delta,textureLod(depthMap,st+delta,0.).r)-p;
        vec3 b=unproject(st-delta,textureLod(depthMap,st-delta,0.).r)-p;
        float bend=dot(normalize(a),normalize(b));
        float toward=dot(a+b,normalize(eye-p));
        occlusion+=smoothstep(-.96,.45,bend)*smoothstep(.01,.3,toward)
          *(1.-smoothstep(1.5,5.,max(length(a),length(b))));
        axis=mat2(.707,.707,-.707,.707)*axis;
      }
      return 1.-.128*occlusion*(1.-smoothstep(240.,380.,distanceToEye));
    }
    vec3 scatter(vec3 ray,float lengthM,float seed){
      float reach=min(340.,lengthM);
      vec3 start=(shadowMatrix*vec4(eye,1.)).xyz;
      vec3 stepUV=(shadowMatrix*vec4(ray*reach/12.,0.)).xyz;
      vec3 q=start+stepUV*seed;
      float lit=0.;
      for(int i=0;i<12;i++){
        if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.))))
          lit+=textureLod(sunMap,q,0.);
        q+=stepUV;
      }
      float forward=pow(max(0.,dot(ray,solar)),6.);
      return mix(vec3(1.,.46,.18),vec3(.82,.91,1.),day)
        *(.016+.145*forward)*lit/12.*(1.-exp(-reach*.008))*(1.-night)*(1.-day*.58);
    }
    vec3 expose(vec3 rgb){
      float y=dot(rgb,vec3(.2126,.7152,.0722));
      vec3 tint=mix(vec3(1.12,.97,.84),vec3(1.02,1.,.98),day);
      tint=mix(tint,vec3(1.06,1.,.95),night);
      rgb*=mix(vec3(.82,.97,1.09),tint,smoothstep(.01,.32,y));
      rgb=mix(vec3(y),rgb,1.09);
      rgb=max(rgb*1.085-.004,vec3(0.));
      vec3 high=max(rgb-.59,0.);
      return min(rgb,vec3(.59))+high/(1.+high*2.2);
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
        if(pixels>.65){
          vec2 stepUV=speed*min(1.,12./pixels)/size/6.;
          float weight=1.;
          for(int i=-3;i<=3;i++){
            if(i==0)continue;
            vec2 uv=st+stepUV*float(i);
            float w=1.-smoothstep(.025,.12,abs(textureLod(depthMap,uv,0.).r-depth)/max(.0001,1.-depth));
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
    uniforms.solar.value
      .copy(sun.position)
      .sub(sun.target.position)
      .normalize();
    const dt = now - last;
    uniforms.shutter.value =
      motion && dt > 0 && dt < 120 ? Math.min(0.5, 12 / dt) : 0;
    quad.render(renderer);
    uniforms.previousVP.value.copy(vp);
    last = now;
  };
}
