// Dust, splashes, feathers and the final image (ink lines from depth, color, paper grain).
import * as THREE from 'three';
import { RUNNER } from './palette/runner.js';
export function createDust(scene) {
  const n = 420,
    g = new THREE.BufferGeometry(),
    pos = new Float32Array(n * 3).fill(-999),
    look = new Float32Array(n * 4),
    col = new Float32Array(n * 3),
    p = Array.from({ length: n }, () => ({ life: 0 }));
  let next = 0;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('look', new THREE.BufferAttribute(look, 4));
  g.setAttribute('tint', new THREE.BufferAttribute(col, 3));
  const uScale = { value: 800 };
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale },
      vertexShader:
        'attribute vec4 look; attribute vec3 tint; varying vec3 vC; varying vec3 vL; uniform float uScale; void main(){ vec4 v=viewMatrix*vec4(position,1.); vC=tint; vL=look.yzw; gl_Position=projectionMatrix*v; gl_PointSize=min(look.x*uScale/max(-v.z,.3),300.); }',
      fragmentShader:
        'varying vec3 vC,vL; void main(){ vec2 q=gl_PointCoord-.5; float c=cos(vL.y),s=sin(vL.y); q=mat2(c,-s,s,c)*q; float r=vL.z>.5?max(abs(q.x)*4.5+abs(q.y)*.4,abs(q.y))*2.:length(q)*2.+.14*sin(atan(q.y,q.x)*5.+vL.y*3.); if(r>.92)discard; vec3 k=mix(vC,vC*.78,step(.12,q.y+q.x*.4)); gl_FragColor=vec4(k,vL.x); }',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 5;
  scene.add(m);
  return {
    uScale,
    emit(o) {
      const q = p[next];
      Object.assign(
        q,
        {
          life: 0.6,
          max: o.life ?? 0.6,
          vx: 0,
          vy: 0.6,
          vz: 0,
          size: 0.3,
          grow: 1,
          g: 0,
          feather: 0,
          a: 0.8,
          rot: Math.random() * 6,
        },
        o,
      );
      q.life = q.max;
      const c = new THREE.Color(o.color ?? RUNNER.dust.fallback);
      col.set([c.r, c.g, c.b], next * 3);
      next = (next + 1) % n;
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        const q = p[i];
        if (q.life <= 0) {
          if (pos[i * 3 + 1] > -900) pos[i * 3 + 1] = -999;
          continue;
        }
        q.life -= dt;
        q.vy -= q.g * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        const t = 1 - q.life / q.max;
        q.rot += dt * (q.feather ? 4 : 1.4);
        pos.set([q.x, q.y, q.z], i * 3);
        look.set([q.size * (1 + t * q.grow), q.a * Math.min(1, (1 - t) * 2.2), q.rot, q.feather], i * 4);
      }
      for (const k of ['position', 'look', 'tint']) g.attributes[k].needsUpdate = true;
    },
  };
}
/** Post-processing pass that draws the final image. */
export function createPost(renderer, scene, camera, { glass = null } = {}) {
  const depth = new THREE.DepthTexture(2, 2),
    rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
  const u = {
    tC: { value: rt.texture },
    tD: { value: depth },
    uPx: { value: new THREE.Vector2() },
    uNF: { value: new THREE.Vector2() },
    uRush: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
  };
  const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: `varying vec2 v; uniform sampler2D tC,tD; uniform vec2 uPx,uNF; uniform float uRush,uTime,uAspect;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float z(vec2 o){ float d=texture2D(tD,v+o*uPx).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
      void main(){ vec3 c=texture2D(tC,v).rgb; float m=z(vec2(0.)), w=1.15; float l=z(vec2(-w,0.)),r=z(vec2(w,0.)),u=z(vec2(0.,w)),d=z(vec2(0.,-w)); float lap=max(max(l+r-2.*m,u+d-2.*m),0.)/m; float e=smoothstep(.022,.075,lap)*smoothstep(170.,25.,m); c=mix(c,c*vec3(.2,.13,.24),e*.82);
        vec3 glow=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.785; vec2 o=vec2(cos(a),sin(a)); glow+=max(texture2D(tC,v+o*uPx*9.).rgb-1.,0.)+max(texture2D(tC,v+o*uPx*22.).rgb-1.,0.)*.6; } c+=min(glow,vec3(4.))*.05;
        c=c/(1.+max(c-.82,0.)*.75); c=pow(max(c,0.),vec3(.96)); float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.12); c=mix(c,c*vec3(.93,.9,1.08)+vec3(.012,.004,.03),smoothstep(.35,.0,g));
        vec2 q=(v-.5)*vec2(uAspect,1.); float rad=length(q), a=atan(q.y,q.x); float ln=h(vec2(floor(a*46.),floor(uTime*14.))); c=mix(c,vec3(1.,.96,.88),step(.8,ln)*smoothstep(.55,1.05,rad+ln*.08)*uRush*.5); c*=1.-.22*smoothstep(.55,1.15,rad); c*=.985+.03*h(v*vec2(900.,600.)); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
      }),
    ),
    qs = new THREE.Scene(),
    qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false;
  qs.add(quad);
  return {
    rt,
    u,
    resize(w, h, r) {
      rt.setSize(Math.round(w * r), Math.round(h * r));
      u.uPx.value.set(1 / (w * r), 1 / (h * r));
      u.uAspect.value = w / h;
      glass?.resize(w, h, r);
    },
    render() {
      u.uNF.value.set(camera.near, camera.far);
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      const target = glass?.target ?? null;
      renderer.setRenderTarget(target);
      renderer.render(qs, qc);
      if (target) glass.draw();
    },
  };
}
