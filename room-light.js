import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Both walkthroughs share one drawing buffer. Keep the city behind the
// windows on the canvas, outside the room's exposure and depth range.
const passes = new WeakMap();

export function drawRoom(renderer, scene, camera) {
  if (!renderer.extensions.has("EXT_color_buffer_float"))
    return renderer.render(scene, camera);
  if (!passes.has(renderer)) passes.set(renderer, roomPass(renderer));
  passes.get(renderer)(scene, camera);
}

function roomPass(renderer) {
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: 2,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const light = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const size = new T.Vector2();
  const uniforms = {
    size: { value: size },
    colorMap: { value: frame.texture },
    depthMap: { value: frame.depthTexture },
    lightMap: { value: light.texture },
    projection: { value: new T.Vector4() },
  };
  const common = `
    varying vec2 st;
    uniform vec2 size;
    uniform vec4 projection;
    uniform highp sampler2D depthMap;
    uniform sampler2D colorMap, lightMap;
    float distanceAt(vec2 uv){
      return projection.w / (texture2D(depthMap,uv).r * 2. - 1. + projection.z);
    }
    vec3 positionAt(vec2 uv){
      // Reconstruct the actual sampled pixel, including at half-resolution.
      vec2 centre=(clamp(floor(uv*size),vec2(0.),size-1.)+.5)/size;
      return vec3((2.*centre-1.)/projection.xy,-1.) * distanceAt(centre);
    }
  `;
  function screen(fragmentShader, transparent = false) {
    return new FullScreenQuad(
      new T.ShaderMaterial({
        uniforms,
        transparent,
        depthWrite: false,
        depthTest: false,
        vertexShader: `varying vec2 st;
        void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: common + fragmentShader,
      }),
    );
  }
  const gather = screen(`
    // Choose the neighbour on the same surface at a silhouette.
    vec3 tangentAt(vec2 delta, vec3 p){
      vec2 centre=(gl_FragCoord.xy*2.+.5)/size;
      vec3 a = positionAt(centre+delta)-p;
      vec3 b = p-positionAt(centre-delta);
      return abs(a.z)<abs(b.z) ? a : b;
    }
    void main(){
      vec3 p = positionAt((gl_FragCoord.xy*2.+.5)/size);
      if(-p.z>40.){ gl_FragColor=vec4(0.); return; }
      vec3 n = cross(tangentAt(vec2(1.,0.)/size,p),
                               tangentAt(vec2(0.,1.)/size,p));
      n /= max(length(n),1.e-10);
      float angle = 6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      vec2 dir = vec2(cos(angle),sin(angle));
      vec3 glow = vec3(0.);
      vec3 bounce = vec3(0.);
      float shade = 0.;
      // Spiral through the nearest half metre, concentrating taps near seams.
      for(int i=0;i<24;i++){
        float t=(float(i)+.5)/24.;
        vec2 offset=dir*max(vec2(1.5)/size,projection.xy*min(.19,.24/-p.z)*t*t);
        vec2 uv=st+offset;
        vec3 v=positionAt(uv)-p;
        float r=length(v);
        float cosine=(dot(n,v)-.0015)/max(.001,r);
        shade+=max(0.,cosine-.055)*(1.-smoothstep(.04,.62,r));
        // Nearby visible surfaces return diffuse colour to dynamic objects
        // outside the baked atlas. Reject depth breaks and off-screen taps.
        vec2 margin=min(uv,1.-uv);
        float transfer=max(0.,cosine-.06)*smoothstep(.012,.09,r)
          *(1.-smoothstep(.22,.74,r))*smoothstep(0.,.02,min(margin.x,margin.y));
        bounce+=min(textureLod(colorMap,uv,0.).rgb,vec3(1.6))*transfer;
        vec3 c=texture2D(colorMap,st+dir*t*.036*vec2(size.y/size.x,1.)).rgb;
        glow+=min(max(c-.88,0.),vec3(3.))*(1.-t);
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      }
      gl_FragColor=vec4(glow*.0135+bounce*.032,shade/24.);
    }`);
  const resolve = screen(
    `
    void main(){
      vec4 texel=texture2D(colorMap,st);
      if(texel.a<.001) discard;
      float z=distanceAt(st);
      vec3 glow=vec3(0.);
      float shade=0., total=0.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
        vec2 uv=st+vec2(float(x),float(y))*2./size;
        vec4 light=texture2D(lightMap,uv);
        float weight=1./(1.+abs(distanceAt(uv)-z)*100./z);
        shade+=light.a*weight;
        total+=weight;
        glow+=light.rgb*weight;
      }
      vec3 c=max(texel.rgb/texel.a,vec3(0.));
      c*=exp(-4.3*shade/total);
      c+=glow/total*min(vec3(1.),c*3.);
      // Roll bright linen and lamps smoothly towards white.
      c*=1.12;
      vec3 high=max(c-.34,0.);
      c=min(c,vec3(.34))+.66*high/(.66+high);
      gl_FragColor=vec4(c,texel.a);
      #include <colorspace_fragment>
    }`,
    true,
  );

  return (scene, camera) => {
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x, size.y);
    light.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
    const m = camera.projectionMatrix.elements;
    uniforms.projection.value.set(m[0], m[5], m[10], m[14]);
    const output = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(frame);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(light);
      gather.render(renderer);
    } finally {
      renderer.setRenderTarget(output);
    }
    resolve.render(renderer);
  };
}
