// Film look: haze from depth, sun rays, soft glow, fine ink lines, color, impact frame.
import * as THREE from 'three';
import { U } from '../toon.js';
const LEVELS = 5,
  VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
export function createCinema(renderer, scene, camera, { glass = null } = {}) {
  const depthTexture = new THREE.DepthTexture(2, 2),
    main = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4, depthTexture }),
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
    uRushAt: { value: new THREE.Vector2(0.5, 0.5) },
    uBars: { value: 1 },
    uFade: { value: 0 },
    uFocus: { value: 0 },
    uWave: { value: -1 },
    uWaveAt: { value: new THREE.Vector3() },
    uFrom: { value: 0 },
    uTo: { value: 0 },
    uHurt: { value: 0 },
  };
  const bright = mat(
    { t: { value: main.texture }, p: px() },
    'varying vec2 v; uniform sampler2D t; uniform vec2 p; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); vec3 c=min(texture2D(t,v+o*p).rgb,vec3(12.)); s+=max(c-.95,0.)/(1.+dot(c,vec3(.12))); } gl_FragColor=vec4(s*.25,1.); }',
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
      { t: { value: main.texture }, d: { value: depthTexture }, uSunAt, uAspect: { value: 1 } },
      `varying vec2 v; uniform sampler2D t,d; uniform vec3 uSunAt; uniform float uAspect; void main(){ vec2 step=(uSunAt.xy-v)/38.; float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5); vec2 q=v+step*n; float s=0.,w=1.; for(int i=0;i<34;i++){ float sky=step_(q); s+=sky*w; w*=.955; q+=step; } vec2 e=(v-uSunAt.xy)*vec2(uAspect,1.); gl_FragColor=vec4(vec3(s/18.)*uSunAt.z*exp(-dot(e,e)*2.1),1.); }`.replace(
        'void main',
        'float step_(vec2 q){ if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.; vec2 e=(q-uSunAt.xy)*vec2(uAspect,1.); return step(.99999,texture2D(d,q).r)*exp(-dot(e,e)*16.); } void main',
      ),
    );
  const uInvP = { value: camera.projectionMatrixInverse },
    uCam = { value: camera.matrixWorld },
    final = mat(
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
      `varying vec2 v; uniform sampler2D tC,tD,tB,tR; uniform vec2 uPx,uNF,uRushAt; uniform mat4 uInvP,uCam; uniform vec3 uSun; uniform float uTime,uAspect,uInk,uFlash,uRush,uBars,uFade,uMoon,uEclipse,uWave,uFrom,uTo,uHurt; uniform vec3 uWaveAt;
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float zAt(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); } float z(vec2 o){ return zAt(texture2D(tD,v+o*uPx).r); }
    void main(){ float raw=texture2D(tD,v).r, m=zAt(raw); vec3 c=texture2D(tC,v).rgb; float w=1.1; float lap=max(max(z(vec2(-w,0.))+z(vec2(w,0.))-2.*m,z(vec2(0.,w))+z(vec2(0.,-w))-2.*m),0.)/m; c=mix(c,c*vec3(.16,.09,.2),smoothstep(.03,.09,lap)*smoothstep(120.,18.,m)*.8*step(raw,.99999));
      vec4 q=uInvP*vec4(v*2.-1.,1.,1.); vec3 dir=normalize(mat3(uCam)*(q.xyz/q.w)); float s=max(dot(dir,uSun),0.), dist=m/max(dot(dir,-uCam[2].xyz),.2); float gr=max(c.g-max(c.r,c.b),0.)*smoothstep(14.,40.,dist); c+=vec3(.3,-.62,.16)*gr; vec3 air=mix(vec3(.13,.08,.22),vec3(.42,.15,.15),smoothstep(-.1,.35,dot(normalize(dir.xz),normalize(uSun.xz))*.5+.1)); air+=vec3(1.1,.46,.16)*pow(s,9.)*.62; float away=distance(uCam[3].xyz+dir*dist,uWaveAt); float mm=raw>.99999?uMoon:uWave<0.?uTo:mix(uTo,uFrom,smoothstep(uWave-.6,uWave,away)); vec3 airN=mix(vec3(.014,.022,.085),vec3(.045,.075,.23),smoothstep(-.1,.35,dot(normalize(dir.xz),normalize(uSun.xz))*.5+.1))+vec3(.3,.45,.9)*pow(s,9.)*.3; air=mix(air,airN,mm); air*=1.-.7*uEclipse; float haze=(1.-exp(-max(dist-18.,0.)*mix(.0062,.0042,mm)))*mix(.84,.8,mm); if(raw<.99999) c=mix(c,air,haze);
      c+=texture2D(tB,v).rgb*.34; c+=mix(mix(vec3(1.,.55,.26),vec3(.4,.6,1.1),uMoon),vec3(.5,.06,.05),uEclipse)*texture2D(tR,v).r*.42; if(raw<.99999){ float gn=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(gn)*vec3(.6,.82,1.45),mix(.55,.88,smoothstep(14.,60.,dist))*mm*(1.-smoothstep(.5,1.4,max(c.r-c.b,0.)*2.2)*smoothstep(.3,.7,c.r))); if(uWave>=0.){ float w0=.5+uWave*.05, ring=smoothstep(w0,0.,abs(away-uWave)); c+=mix(vec3(1.6,.9,.3),vec3(.6,.95,1.9),uTo)*ring*exp(-uWave*.02); } } if(raw>.99999) c*=1.-.97*uEclipse*smoothstep(.99884,.99892,s); c+=uFlash*vec3(1.,.9,.74);
      c=c*1.06; c=(c*(2.2*c+.06))/(c*(1.95*c+.52)+.13); float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.1); c=mix(c,c*vec3(.86,.88,1.16)+vec3(.006,.002,.018),smoothstep(.4,.0,g));
      vec2 rq=(v-uRushAt)*vec2(uAspect,1.); float rad=length(rq), a=atan(rq.y,rq.x), ln=h(vec2(floor(a*64.),floor(uTime*20.))); c=mix(c,vec3(1.,.95,.86),step(.76,ln)*smoothstep(.42,1.,rad+ln*.16)*uRush*.42);
      if(uInk>0.){ float b=smoothstep(.20,.215,g); float neg=uInk>.5?1.-b:b; float l=step(.55,h(vec2(floor(a*90.),7.)))*smoothstep(.16,.4,rad); neg=mix(neg,uInk>.5?1.:0.,l*.85); c=mix(vec3(.018,.01,.03),vec3(1.,.96,.88),neg); }
      vec2 e=(v-.5)*vec2(uAspect,1.); c*=1.-.3*smoothstep(.5,1.2,length(e)); c=mix(c,vec3(.55,.03,.05),uHurt*smoothstep(.35,1.05,length(e))); c*=.975+.05*h(v*vec2(1700.,1100.)+fract(uTime)*9.); float bar=.5-min(.5,uAspect/2.39*.5); c*=1.-uBars*step(.5-bar,abs(v.y-.5)); c*=1.-uFade; gl_FragColor=vec4(c,1.);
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
    dispose() {
      for (const t of [main, rays, ...chain]) t.dispose();
      depthTexture.dispose();
      for (const m of [bright, down, up, beams, final]) m.dispose();
    },
  };
}
