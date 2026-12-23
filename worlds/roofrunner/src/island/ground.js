// Ground and water. The ground is a grid of tiles drawn finer or coarser depending on distance; the height comes from a texture.
import * as THREE from 'three';
import { NOISE_GLSL } from '../noise.js';
import { toon, U } from '../toon.js';
import { SIZE, HALF, CELL, N, ROW, WATER, TINT, PLACE, surface } from './terrain.js';
import { AIR_GLSL } from './sky.js';

const TILE = 128,
  STEPS = [2, 4, 8, 16],
  REACH = [150, 340, 760],
  SKIRT = 7,
  GRID = 16;
/** Has the background worker do the computing and returns the arrays plus a height function. */
export function loadLand(progress) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
    w.onerror = (e) => {
      w.terminate();
      reject(new Error(e.message || 'Gelände konnte nicht gerechnet werden'));
    };
    w.onmessage = ({ data }) => {
      if (data.error) {
        w.terminate();
        reject(new Error(data.error));
      } else if (data.done !== undefined) progress(data.done);
      else {
        w.terminate();
        resolve({ ...data, ground: surface(data.height) });
      }
    };
    w.postMessage(0);
  });
}
export function landTextures({ height, detail, tint }) {
  const h = new THREE.DataTexture(height, ROW, ROW, THREE.RedFormat, THREE.FloatType);
  h.needsUpdate = true;
  const half = new Uint16Array(detail.length);
  for (let i = 0; i < detail.length; i++) half[i] = THREE.DataUtils.toHalfFloat(detail[i]);
  const d = new THREE.DataTexture(half, ROW, ROW, THREE.RGBAFormat, THREE.HalfFloatType);
  d.magFilter = THREE.LinearFilter;
  d.minFilter = THREE.LinearMipmapLinearFilter;
  d.generateMipmaps = true;
  d.anisotropy = 4;
  d.needsUpdate = true;
  const t = new THREE.DataTexture(tint, TINT, TINT);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return { uHeight: { value: h }, uDetail: { value: d }, uTint: { value: t } };
}
/** ground(p) = height on the ground triangles; detail(p) = slope x/z, grass, path; tone(p) = grass colour and mountain shadow. */
export const LAND_GLSL = /* glsl */ `uniform sampler2D uHeight,uDetail,uTint;
float ground(vec2 p){ vec2 q=clamp((p+${HALF}.)/${CELL}.,0.,${N - 1}.99),f=fract(q); ivec2 a=ivec2(q); const ivec2 e=ivec2(1,0); float A=texelFetch(uHeight,a,0).r,B=texelFetch(uHeight,a+e,0).r,C=texelFetch(uHeight,a+e.yx,0).r,D=texelFetch(uHeight,a+e.xx,0).r; return f.x+f.y<1.?A+(B-A)*f.x+(C-A)*f.y:D+(C-D)*(1.-f.x)+(B-D)*(1.-f.y); }
vec4 detail(vec2 p){ return texture2D(uDetail,((p+${HALF}.)/${CELL}.+.5)/${ROW}.); }
vec4 tone(vec2 p){ return texture2D(uTint,(p+${HALF}.)/${SIZE}.); }
vec3 grassTone(vec3 t,vec2 p){ float n=fb(p*.05), m=vn(p*.6); return t*(.82+.32*smoothstep(.34,.7,n))*(.95+.1*step(.5,m)); }`;

function tileGeometry(step) {
  const n = TILE / step,
    pos = [],
    ids = [],
    add = (x, y, z) => {
      pos.push(x, y, z);
      return pos.length / 3 - 1;
    },
    at = (i, j) => j * (n + 1) + i;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) add(i * step, 0, j * step);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = at(i, j),
        b = a + 1,
        c = a + n + 1;
      ids.push(a, c, b, b, c, c + 1);
    }
  // Skirt: hides gaps between fine and coarse tiles
  const edge = [...Array(n).keys()].flatMap((i) => [
    [at(i, 0), at(i + 1, 0)],
    [at(i + 1, n), at(i, n)],
    [at(0, i + 1), at(0, i)],
    [at(n, i), at(n, i + 1)],
  ]);
  for (const [a, b] of edge) {
    const low = (q) => add(pos[q * 3], -SKIRT, pos[q * 3 + 2]),
      c = low(a),
      d = low(b);
    ids.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(),
    count = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  g.setIndex(ids);
  return g;
}
const GROUND = /* glsl */ `{
  vec2 p=vWp.xz; float away=length(vViewPosition), close=smoothstep(170.,40.,away); vec4 d=detail(p), t=tone(p); gN=normalize(vec3(d.x,sqrt(max(1.-d.x*d.x-d.y*d.y,.02)),d.y)); float n2=mix(.5,vn(p*1.7),close), ash=smoothstep(-.02,.05,t.b-t.g);
  vec3 grass=grassTone(t.rgb,p); vec3 dirt=mix(vec3(.6,.44,.29),vec3(.72,.55,.37),n2); dirt=mix(dirt,vec3(.36,.29,.38),ash);
  { // paving in the town
    vec2 q=p/vec2(1.5,.95); float row=floor(q.y); q.x+=h12(vec2(row,3.))*2.; vec2 id=vec2(floor(q.x),row), f=fract(q), ed=min(f,1.-f)*vec2(1.5,.95); float seen=smoothstep(60.,14.,away); vec3 st=mix(vec3(.62,.55,.49),vec3(.76,.69,.6),h12(id)); st=mix(st,st*mix(vec3(.62,.58,.6),vec3(1.),smoothstep(.02,.06,min(ed.x,ed.y)+(n2-.5)*.03)),seen); dirt=mix(dirt,st,smoothstep(72.,66.,distance(p,vec2(${PLACE.hafen.x}.,${PLACE.hafen.z}.))+(n2-.5)*8.)); }
  float lay=vWp.y*.16+fb(p*.03)*1.7, bnd=h12(vec2(floor(lay),7.)), bn2=h12(vec2(floor(lay)+1.,7.)); vec3 rock=mix(vec3(.47,.43,.44),vec3(.72,.62,.53),mix(bnd,bn2,smoothstep(.76,.88,fract(lay)))); float crag=fb(vec2((p.x+p.y)*.2,vWp.y*.05)+3.); rock*=mix(.8,1.05,smoothstep(.36,.43,crag)); rock*=1.-.18*smoothstep(.07,.0,abs(fract(lay)-.82))*close; rock=mix(rock,vec3(.29,.23,.33)*(.7+.6*bnd),ash);
  float snow=smoothstep(128.,140.,vWp.y+fb(p*.05)*26.)*smoothstep(.62,.72,gN.y);
  float g=smoothstep(.66,.75,gN.y+(n2-.5)*.1); vec3 c=mix(rock,grass,g); c=mix(c,dirt,smoothstep(.35,.6,d.a)); c=mix(c,vec3(.93,.95,1.),snow);
  float sand=smoothstep(1.9,.9,vWp.y+(n2-.5)*.7)*step(ash,.5); c=mix(c,mix(vec3(.9,.8,.6),vec3(.96,.88,.7),n2),sand); c=mix(c,vec3(.36,.6,.58),smoothstep(-.9,-2.6,vWp.y));
  c*=mix(vec3(.74,.77,.92),vec3(1.),smoothstep(.25,.75,t.a)); diffuseColor.rgb=c*c; }`;

export function createGround(scene, tex) {
  const material = toon({
      key: 'insel',
      brush: 0.08,
      uniforms: tex,
      vDecl: LAND_VERTEX,
      vMain: 'transformed.y+=ground((instanceMatrix*vec4(position,1.)).xz);',
      fDecl: `${LAND_GLSL} vec3 gN;`,
      fColor: GROUND,
    }),
    base = material.onBeforeCompile;
  material.onBeforeCompile = (s) => {
    base(s);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
    );
  };
  const count = GRID * GRID,
    M = new THREE.Matrix4(),
    box = new THREE.Box3(),
    frustum = new THREE.Frustum(),
    P = new THREE.Matrix4();
  const layers = STEPS.map((step) => {
    const m = new THREE.InstancedMesh(tileGeometry(step), material, count);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.count = 0;
    scene.add(m);
    return m;
  });
  return {
    layers,
    update(camera) {
      P.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(P);
      const c = camera.position,
        n = [0, 0, 0, 0];
      for (let j = 0; j < GRID; j++)
        for (let i = 0; i < GRID; i++) {
          const x = i * TILE - HALF,
            z = j * TILE - HALF;
          box.min.set(x, -20, z);
          box.max.set(x + TILE, 230, z + TILE);
          if (!frustum.intersectsBox(box)) continue;
          const d = Math.hypot(Math.max(0, x - c.x, c.x - x - TILE), Math.max(0, z - c.z, c.z - z - TILE)),
            l = d < REACH[0] ? 0 : d < REACH[1] ? 1 : d < REACH[2] ? 2 : 3;
          layers[l].setMatrixAt(n[l]++, M.makeTranslation(x, 0, z));
        }
      layers.forEach((m, l) => {
        m.count = n[l];
        m.instanceMatrix.needsUpdate = true;
      });
    },
  };
}
// The vertex program of toon() lacks the noise functions, so they are included here along with the ground functions
const LAND_VERTEX = `${NOISE_GLSL}\n${LAND_GLSL}`;

export function createWater(scene, tex) {
  const rings = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -99, 0));
  let next = 0;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { ...U, ...tex, uRings: { value: rings } },
      vertexShader:
        'varying vec3 vW; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 vW; uniform float uTime,uMoon; uniform vec3 uSun; uniform vec4 uRings[12]; ${NOISE_GLSL}\n${LAND_GLSL}\n${AIR_GLSL}
      void main(){ vec2 p=vW.xz; float inside=step(max(abs(p.x),abs(p.y)),${HALF - 3}.), dep=mix(9.,${WATER}-ground(p),inside); vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; float close=smoothstep(420.,60.,dist);
        float a=vn(p*.32+vec2(uTime*.45,uTime*.2)), b=vn(p*.9-vec2(uTime*.6,-uTime*.35)+4.), big=vn(p*.022+uTime*.03), w=mix(.5,a*.6+b*.4,close);
        vec3 day=mix(vec3(.16,.72,.68),vec3(.02,.3,.52),smoothstep(.3,4.5,dep)), night=mix(vec3(.05,.17,.36),vec3(.012,.035,.13),smoothstep(.3,4.5,dep)); vec3 c=mix(day,night,uMoon); c*=.9+.2*smoothstep(.45,.55,big);
        vec3 n=normalize(vec3((a-.5)*.34*close,1.,(b-.5)*.34*close)), R=reflect(-V,n); R.y=abs(R.y); float fr=pow(1.-clamp(dot(V,n),0.,1.),3.6); c=mix(c,air(normalize(R+vec3(0.,.08,0.))),fr*.72);
        c+=mix(vec3(.5,.7,.6),vec3(.2,.3,.55),uMoon)*smoothstep(.6,.63,w)*.3*close; float gl=smoothstep(.9965,.999,dot(R,uSun))+smoothstep(.97,.999,dot(R,uSun))*.16; c+=mix(vec3(2.2,1.7,1.),vec3(1.1,1.5,2.4),uMoon)*gl;
        float shore=smoothstep(1.15,.1,dep+sin(uTime*.9+a*7.+p.x*.05)*.22); c=mix(c,mix(vec3(.95,1.,.98),vec3(.5,.62,.9),uMoon),smoothstep(.45,.55,shore+(b-.5)*.55)*.85);
        for(int i=0;i<12;i++){ float t=uTime-uRings[i].z; if(t>0.&&t<1.5){ float r=length(p-uRings[i].xy),k=abs(r-t*3.4-.25); c=mix(c,vec3(1.,1.,1.),smoothstep(.17,.07,k)*(1.-t/1.5)*uRings[i].w); } }
        gl_FragColor=vec4(c,1.); }`,
    }),
  );
  m.position.y = WATER;
  m.frustumCulled = false;
  scene.add(m);
  return {
    m,
    ripple(x, z, power = 1) {
      rings[next++ % 12].set(x, z, U.uTime.value, power);
    },
  };
}
/** Everything you can stand on: the ground plus registered bodies in a grid. */
export function createSolids(ground) {
  const cell = 16,
    grid = new Map(),
    key = (i, j) => j * 1000 + i,
    ci = (v) => Math.floor((v + HALF) / cell);
  return {
    ground,
    add(b) {
      for (let j = ci(b.z0); j <= ci(b.z1); j++)
        for (let i = ci(b.x0); i <= ci(b.x1); i++) {
          const k = key(i, j),
            l = grid.get(k);
          if (l) l.push(b);
          else grid.set(k, [b]);
        }
    },
    top(x, z, y = 1e9) {
      let h = ground(x, z);
      const list = grid.get(key(ci(x), ci(z)));
      if (list)
        for (const b of list) {
          if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
          const t = b.top(x, z);
          if (b.pass && y < t - 0.9) continue;
          if (t > h) h = t;
        }
      return h;
    },
  };
}
