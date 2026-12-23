// Terrain of the terraced town. height() is the single source of truth for rendering, walking and climbing.
import * as THREE from 'three';
import { clamp, smooth, lerp, fbm, NOISE_GLSL } from './noise.js';
import { toon, U } from './toon.js';
import { RUNNER } from './palette/runner.js';

export const SIZE = 440,
  HALF = SIZE / 2,
  WATER = -0.9,
  EDGES = [-30, -70, -110],
  STEP = 5,
  STAIRS = [-76, 0, 76],
  STAIR = { half: 5, run: 9 };
export const riverZ = (x) => 34 + 8 * Math.sin(x / 38);
export function terrain(x, z) {
  let h = 0;
  const stair = STAIRS.some((s) => Math.abs(x - s) < STAIR.half);
  for (const e of EDGES) h += z < e ? STEP : stair && z < e + STAIR.run ? STEP * ((e + STAIR.run - z) / STAIR.run) : 0;
  const n = fbm(x * 0.02 + 5, z * 0.02 + 9, 4);
  if (z > 52) h += smooth(54, 100, z) * (n * 9 - 1) + smooth(135, 205, z) * (38 + n * 26);
  if (z < -146) h += smooth(-148, -196, z) * (62 + (n - 0.5) * 50);
  h += smooth(172, 214, Math.abs(x)) * (44 + (n - 0.5) * 50);
  const d = Math.abs(z - riverZ(x));
  return lerp(-3.4, h, smooth(8.5, 13, d));
}
/** 1 = paving, for streets and stairs; otherwise grass or rock. */
export const paved = (x, z) => (z < 15 && z > -147 && Math.abs(x) < 176 ? 1 : 0);
/** 1 on the winding dirt trail, fading to 0 beside it. */
export const trail = (x, z) => {
  const c = 14 * Math.sin(z / 24) + (z - 50) * 0.1;
  return smooth(4.2, 2.2, Math.abs(x - c)) * smooth(46, 52, z) * smooth(140, 120, z);
};

const N = SIZE;
/** Bakes height, grass, paving and trail into a data texture. */
export function landMap() {
  const half = THREE.DataUtils.toHalfFloat,
    data = new Uint16Array((N + 1) * (N + 1) * 4);
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = i - HALF,
        z = j - HALF,
        h = terrain(x, z),
        s = Math.hypot(terrain(x + 1, z) - terrain(x - 1, z), terrain(x, z + 1) - terrain(x, z - 1)) / 2;
      const p = paved(x, z),
        t = trail(x, z),
        g = (1 - p) * (1 - t) * smooth(0.95, 0.55, s) * smooth(-0.5, 0.35, h);
      data.set([half(h), half(g), half(p), half(t)], (j * (N + 1) + i) * 4);
    }
  const t = new THREE.DataTexture(data, N + 1, N + 1, THREE.RGBAFormat, THREE.HalfFloatType);
  t.needsUpdate = true;
  return t;
}
// Blended by hand: the texture unit rounds to 1/256, which would cause visible steps.
export const MAP_GLSL = /* glsl */ `uniform sampler2D uMap; vec4 land(vec2 p){ vec2 q=clamp(p+${HALF}.,0.,${N - 1}.99),f=fract(q); ivec2 a=ivec2(q); const ivec2 e=ivec2(1,0); return mix(mix(texelFetch(uMap,a,0),texelFetch(uMap,a+e,0),f.x),mix(texelFetch(uMap,a+e.yx,0),texelFetch(uMap,a+e.xx,0),f.x),f.y); }`;

export function createLand(scene, map) {
  const step = 2,
    n = SIZE / step,
    pos = [],
    ids = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = i * step - HALF,
        z = j * step - HALF;
      pos.push(x, terrain(x, z), z);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        b = a + 1,
        c = a + n + 1;
      ids.push(a, c, b, b, c, c + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  g.setIndex(ids);
  g.computeVertexNormals();
  const ground = new THREE.Mesh(
    g,
    toon({
      key: 'land',
      brush: 0.1,
      uniforms: { uMap: { value: map } },
      fDecl: MAP_GLSL,
      fColor: `{
    vec4 l=land(vWp.xz); vec3 wn=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz); float n=fb(vWp.xz*.11), n2=vn(vWp.xz*1.7);
    vec3 grass=mix(vec3(.27,.5,.19),vec3(.5,.68,.26),smoothstep(.3,.72,n)); grass*=.92+.16*step(.5,n2);
    vec3 dirt=mix(vec3(.66,.46,.3),vec3(.76,.57,.38),n2);
    vec2 q=vWp.xz/vec2(1.25,.78); float row=floor(q.y); q.x+=h12(vec2(row,3.))*2.; vec2 id=vec2(floor(q.x),row),f=fract(q); vec2 ed=min(f,1.-f)*vec2(1.25,.78); float jd=smoothstep(45.,12.,length(vViewPosition)); float joint=mix(.8,smoothstep(.012,.04,min(ed.x,ed.y)+(n2-.5)*.02),jd);
    vec3 stone=mix(vec3(.7,.64,.57),vec3(.82,.76,.67),h12(id)); stone=mix(vec3(.6,.52,.45),stone,joint); stone=mix(stone,stone*vec3(.88,.92,.8),smoothstep(.55,.75,n)*.6);
    float lay=vWp.y*.115+fb(vWp.xz*.035)*1.6; float bnd=h12(vec2(floor(lay),7.)), bn2=h12(vec2(floor(lay)+1.,7.)); vec3 rock=mix(vec3(.68,.52,.39),vec3(.84,.69,.52),mix(bnd,bn2,smoothstep(.78,.86,fract(lay)))); float crag=fb(vec2((vWp.x+vWp.z)*.22,vWp.y*.05)+3.); rock*=mix(.8,1.04,smoothstep(.36,.42,crag)); rock*=1.-.16*smoothstep(.06,.0,abs(fract(lay)-.82));
    vec3 c=mix(rock,grass,smoothstep(.62,.78,wn.y+(n2-.5)*.12)); c=mix(c,dirt,l.a); c=mix(c,stone,step(.5,l.b)*step(-.4,vWp.y));
    float sand=smoothstep(.5,-.5,vWp.y); c=mix(c,vec3(.72,.58,.42),sand*(1.-step(.5,l.b))); c=mix(c,vec3(.2,.34,.36),smoothstep(-.8,-2.2,vWp.y)); diffuseColor.rgb=c*c; }`,
    }),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 40, 1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        uMap: { value: map },
        uSky: { value: new THREE.Color(RUNNER.water.sky) },
        uRings: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -99, 0)) },
      },
      vertexShader:
        'varying vec3 vW; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec3 uSky,uSun; uniform vec4 uRings[12]; ${NOISE_GLSL}\n${MAP_GLSL}
      void main(){ vec2 p=vW.xz; float inside=step(max(abs(p.x),abs(p.y)),219.); float dep=mix(2.4,${WATER.toFixed(1)}-land(p).r,inside); vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW);
        vec2 fl=vec2(uTime*.9,0.); float a=vn(p*vec2(.35,1.1)-fl), b=vn(p*vec2(.9,2.6)-fl*1.7+4.); float w=a*.6+b*.4;
        vec3 c=mix(vec3(.16,.62,.66),vec3(.02,.27,.5),smoothstep(.2,2.3,dep)); float fr=pow(1.-clamp(V.y,0.,1.),2.6); c=mix(c,vec3(.62,.72,.7),fr*.6);
        c=mix(c,c*1.35+.05,smoothstep(.56,.6,w)*.7); c*=1.-.22*smoothstep(.4,.36,w);
        vec3 H=normalize(V+uSun); float gl=step(.985-.05*w,dot(normalize(vec3((a-.5)*.5,1.,(b-.5)*.5)),H)); c+=vec3(1.,.82,.55)*gl*.75*smoothstep(260.,20.,dist);
        float shore=smoothstep(.75,.1,dep+sin(uTime*1.1+a*9.)*.16); c=mix(c,vec3(1.,.95,.88),step(.5,shore+(b-.5)*.5)*.85);
        for(int i=0;i<12;i++){ float t=uTime-uRings[i].z; if(t>0.&&t<1.5){ float r=length(p-uRings[i].xy), k=abs(r-t*3.2-.25); c=mix(c,vec3(1.,.97,.92),smoothstep(.16,.07,k)*(1.-t/1.5)*uRings[i].w); } }
        float fog=1.-exp(-dist*.0021); c=mix(c,uSky*.93,fog*fog*1.0); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  water.position.set(0, WATER, 34);
  scene.add(water);
  let ring = 0;
  return {
    ground,
    water,
    ripple(x, z, power = 1) {
      water.material.uniforms.uRings.value[ring++ % 12].set(x, z, U.uTime.value, power);
    },
  };
}
export { clamp };
