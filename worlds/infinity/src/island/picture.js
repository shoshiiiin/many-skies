// Cinematic image of the open world: distant haze, rays, glow, fine ink lines, color. Leaner than the image of chapter 1.
import * as THREE from 'three';
import { U } from '../toon.js';
import { AIR_GLSL } from './sky.js';
const LEVELS = 5,
  VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
export function createPicture(renderer, scene, camera, { samples = 4, glass = null } = {}) {
  const depthTexture = new THREE.DepthTexture(2, 2),
    main = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples, depthTexture }),
    half = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }),
    chain = Array.from({ length: LEVELS }, half),
    rays = half();
  const qs = new THREE.Scene(),
    qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  qs.add(quad);
  const px = () => ({ value: new THREE.Vector2() }),
    mat = (uniforms, fragmentShader, extra = {}) =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERT,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        ...extra,
      });
  const look = {
    uInk: { value: 0 },
    uFlash: { value: 0 },
    uRush: { value: 0 },
    uFade: { value: 1 },
    uWave: { value: -1 },
    uWaveAt: { value: new THREE.Vector3() },
    uFrom: { value: 0 },
    uTo: { value: 0 },
    uHurt: { value: 0 },
    uGloom: { value: 0 },
  };
  const bright = mat(
    { t: { value: main.texture }, p: px() },
    'varying vec2 v; uniform sampler2D t; uniform vec2 p; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); vec3 c=min(texture2D(t,v+o*p).rgb,vec3(12.)); s+=max(c-1.05,0.)/(1.+dot(c,vec3(.12))); } gl_FragColor=vec4(s*.25,1.); }',
  );
  const down = mat(
    { t: { value: null }, p: px() },
    'varying vec2 v; uniform sampler2D t; uniform vec2 p; void main(){ vec3 s=texture2D(t,v).rgb*4.; s+=texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb; gl_FragColor=vec4(s/8.,1.); }',
  );
  const up = mat(
    { t: { value: null }, p: px() },
    'varying vec2 v; uniform sampler2D t; uniform vec2 p; void main(){ vec3 s=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.7854; vec2 o=vec2(cos(a),sin(a))*p*(mod(float(i),2.)<.5?1.6:1.2); s+=texture2D(t,v+o).rgb; } gl_FragColor=vec4(s*.125*.86,1.); }',
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
  );
  const uSunAt = { value: new THREE.Vector3() },
    beams = mat(
      { d: { value: depthTexture }, uSunAt, uAspect: { value: 1 } },
      'varying vec2 v; uniform sampler2D d; uniform vec3 uSunAt; uniform float uAspect; float sky(vec2 q){ if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.; vec2 e=(q-uSunAt.xy)*vec2(uAspect,1.); return step(.999999,texture2D(d,q).r)*exp(-dot(e,e)*16.); } void main(){ if(uSunAt.z<=0.){ gl_FragColor=vec4(0.); return; } vec2 stride=(uSunAt.xy-v)/26.; float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5); vec2 q=v+stride*n; float s=0.,w=1.; for(int i=0;i<24;i++){ s+=sky(q)*w; w*=.94; q+=stride; } vec2 e=(v-uSunAt.xy)*vec2(uAspect,1.); gl_FragColor=vec4(vec3(s/14.)*uSunAt.z*exp(-dot(e,e)*2.1),1.); }',
    );
  const uInvP = { value: camera.projectionMatrixInverse },
    uCam = { value: camera.matrixWorld };
  const final = mat(
    {
      ...U,
      ...look,
      tC: { value: main.texture },
      tD: { value: depthTexture },
      tB: { value: chain[0].texture },
      tR: { value: rays.texture },
      uPx: px(),
      uNF: px(),
      uInvP,
      uCam,
      uAspect: { value: 1 },
    },
    `varying vec2 v; uniform sampler2D tC,tD,tB,tR; uniform vec2 uPx,uNF; uniform mat4 uInvP,uCam; uniform vec3 uSun,uWaveAt; uniform float uTime,uAspect,uInk,uFlash,uRush,uFade,uMoon,uWave,uFrom,uTo,uHurt,uGloom; ${AIR_GLSL}
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float zAt(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); } float z(vec2 o){ return zAt(texture2D(tD,v+o*uPx).r); }
    void main(){ float raw=texture2D(tD,v).r, m=zAt(raw); vec3 c=texture2D(tC,v).rgb; bool ground=raw<.999999; vec4 q=uInvP*vec4(v*2.-1.,1.,1.); vec3 dir=normalize(mat3(uCam)*(q.xyz/q.w)); float dist=m/max(dot(dir,-uCam[2].xyz),.2); vec3 at=uCam[3].xyz+dir*dist; float mm=uMoon;
      if(ground){ float w=1.1, lap=max(max(z(vec2(-w,0.))+z(vec2(w,0.))-2.*m,z(vec2(0.,w))+z(vec2(0.,-w))-2.*m),0.)/m; c=mix(c,c*vec3(.2,.13,.26),smoothstep(.03,.09,lap)*smoothstep(150.,20.,m)*.75);
        float away=distance(at,uWaveAt); mm=uWave<0.?uTo:mix(uTo,uFrom,smoothstep(uWave-.6,uWave,away));
        float low=exp(-max(at.y,0.)*.011), haze=1.-exp(-max(dist-60.,0.)*mix(.0002,.00072,low)*mix(1.,1.25,mm)); vec3 fog=airAt(normalize(vec3(dir.x,max(dir.y,0.)*.6+.02,dir.z)),mm);
        float gn=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(gn)*vec3(.62,.85,1.5),mix(.42,.8,smoothstep(14.,120.,dist))*mm*(1.-smoothstep(.5,1.4,max(c.r-c.b,0.)*2.2)*smoothstep(.3,.7,c.r))); c=mix(c,fog,haze*.93);
        if(uWave>=0.){ float w0=.5+uWave*.05; c+=mix(vec3(1.6,.9,.3),vec3(.6,.95,1.9),uTo)*smoothstep(w0,0.,abs(away-uWave))*exp(-uWave*.012); } }
      c+=texture2D(tB,v).rgb*.3; c+=mix(vec3(1.,.72,.42),vec3(.4,.6,1.1),uMoon)*texture2D(tR,v).r*.34; c=mix(c,c*vec3(.72,.55,.95),uGloom); c+=uFlash*vec3(1.,.95,.82);
      c=c*1.02; c=(c*(2.2*c+.06))/(c*(1.95*c+.52)+.13); float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.16); c=mix(c,c*vec3(.9,.92,1.14)+vec3(.004,.003,.016),smoothstep(.4,.0,g));
      vec2 rq=(v-.5)*vec2(uAspect,1.); float rad=length(rq), a=atan(rq.y,rq.x), ln=h(vec2(floor(a*64.),floor(uTime*20.))); c=mix(c,vec3(1.,.97,.9),step(.78,ln)*smoothstep(.46,1.05,rad+ln*.14)*uRush*.4);
      if(uInk>0.){ float b=1.-smoothstep(.2,.215,g), l=step(.55,h(vec2(floor(a*90.),7.)))*smoothstep(.16,.4,rad); c=mix(vec3(.018,.01,.03),vec3(1.,.96,.88),mix(b,1.,l*.85)); }
      c*=1.-.22*smoothstep(.55,1.25,rad); c=mix(c,vec3(.55,.03,.05),uHurt*smoothstep(.35,1.05,rad)); c*=1.-uFade; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  );
  const pass = (material, target) => {
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.render(qs, qc);
    },
    p3 = new THREE.Vector3(),
    fwd = new THREE.Vector3();
  return {
    look,
    sunAt: uSunAt.value,
    resize(w, h, r) {
      const W = Math.round(w * r),
        H = Math.round(h * r);
      main.setSize(W, H);
      chain.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
      rays.setSize(W >> 2, H >> 2);
      glass?.resize(w, h, r);
      final.uniforms.uPx.value.set(1 / W, 1 / H);
      final.uniforms.uAspect.value = beams.uniforms.uAspect.value = w / h;
    },
    render() {
      renderer.info.reset();
      final.uniforms.uNF.value.set(camera.near, camera.far);
      renderer.setRenderTarget(main);
      renderer.render(scene, camera);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      bright.uniforms.p.value.set(1 / main.width, 1 / main.height);
      pass(bright, chain[0]);
      for (let i = 1; i < LEVELS; i++) {
        down.uniforms.t.value = chain[i - 1].texture;
        down.uniforms.p.value.set(1 / chain[i - 1].width, 1 / chain[i - 1].height);
        pass(down, chain[i]);
      }
      for (let i = LEVELS - 1; i > 0; i--) {
        up.uniforms.t.value = chain[i].texture;
        up.uniforms.p.value.set(1 / chain[i].width, 1 / chain[i].height);
        pass(up, chain[i - 1]);
      }
      camera.getWorldDirection(fwd);
      const facing = fwd.dot(U.uSun.value);
      p3.copy(U.uSun.value).multiplyScalar(500).add(camera.position).project(camera);
      uSunAt.value.set(p3.x / 2 + 0.5, p3.y / 2 + 0.5, facing > 0.15 ? Math.min(1, (facing - 0.15) * 3) : 0);
      pass(beams, rays);
      const target = glass?.target ?? null;
      pass(final, target);
      if (target) glass.draw();
      renderer.autoClear = auto;
    },
  };
}
