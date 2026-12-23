// Forest, grass and rocks. Trees come in three levels of detail: full up close, thinner at mid range, a painted billboard far away.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, U } from '../toon.js';
import { makeRandom, NOISE_GLSL } from '../noise.js';
import { crown, leafTexture } from '../nature.js';
import { KIND, HALF, CELL, index, region } from './terrain.js';
import { LAND_GLSL } from './ground.js';

const NEAR = 60,
  NEAR_BAMBOO = 38,
  MID = 330,
  MAX_NEAR = 420,
  MAX_MID = 1500;
const TONES = {
  ahorn: [
    ['#5aa83e', '#74bb43', '#48963f', '#8cc552'],
    ['#e0532c', '#ee8a2e', '#c93b2c', '#f2b23d'],
    ['#f6a3bd', '#fbc6d3', '#ee86a8', '#ffdbe3'],
  ],
  kiefer: [['#2f7a4e', '#3d8b50', '#286a50']],
  bambus: [['#6fb444', '#8cc652', '#57a04a']],
  kahl: [['#6d4c86', '#8a3f78', '#4d4470']],
};
const tones = (t) => {
  const l = TONES[Object.keys(KIND)[t.kind]];
  return l[t.land] ?? l[0];
};

/** Trunk for mid range: three-sided rods without rings or caps. */
function pole(rods) {
  const pos = [],
    normal = [],
    color = [],
    c = new THREE.Color();
  for (const { a, b, wide, tip, tone } of rods) {
    c.set(tone);
    for (let i = 0; i < 3; i++) {
      const q = (n) => [Math.sin((n / 3) * 6.283), Math.cos((n / 3) * 6.283)],
        [x0, z0] = q(i),
        [x1, z1] = q(i + 1),
        foot = (x, z) => [a[0] + x * wide, a[1], a[2] + z * wide],
        top = (x, z) => [b[0] + x * tip, b[1], b[2] + z * tip];
      for (const [v, x, z] of [
        [foot(x0, z0), x0, z0],
        [foot(x1, z1), x1, z1],
        [top(x1, z1), x1, z1],
        [foot(x0, z0), x0, z0],
        [top(x1, z1), x1, z1],
        [top(x0, z0), x0, z0],
      ]) {
        pos.push(...v);
        normal.push(x, 0, z);
        color.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [
    ['position', pos],
    ['normal', normal],
    ['color', color],
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}
function farBark(kind) {
  if (kind === KIND.bambus) {
    const r = makeRandom(6);
    return pole(
      Array.from({ length: 6 }, () => {
        const x = (r() - 0.5) * 3.4,
          z = (r() - 0.5) * 3.4,
          h = 9 + r() * 5,
          bx = (r() - 0.5) * 1.6,
          bz = (r() - 0.5) * 1.6;
        return { a: [x, -0.3, z], b: [x + bx, h - 0.3, z + bz], wide: 0.15, tip: 0.08, tone: '#8ab652' };
      }),
    );
  }
  if (kind === KIND.kiefer) return pole([{ a: [0, -0.4, 0], b: [0.05, 7, 0], wide: 0.36, tip: 0.14, tone: '#5b3d36' }]);
  if (kind === KIND.kahl) return bark(kind);
  return pole([{ a: [0, -0.5, 0], b: [0.1, 4.6, 0], wide: 0.46, tip: 0.2, tone: '#5d3b3a' }]);
}
function bark(kind) {
  const k = new Kit();
  if (kind === KIND.kiefer) {
    k.rod([0, -0.4, 0], [0.05, 7, 0], 0.32, '#5b3d36', 0.12);
    return k.build();
  }
  if (kind === KIND.kahl) {
    k.rod([0, -0.5, 0], [0.3, 3, 0], 0.4, '#2c2230', 0.22);
    for (const [x, y, z] of [
      [1.9, 5.6, 0.4],
      [-1.6, 5.2, -0.8],
      [0.6, 6.6, 0.9],
      [-0.4, 5, 1.7],
    ]) {
      k.rod([0.3, 2.9, 0], [x * 0.6, (y + 3) / 2 + 0.3, z * 0.6], 0.19, '#2c2230', 0.12);
      k.rod([x * 0.6, (y + 3) / 2 + 0.3, z * 0.6], [x, y, z], 0.12, '#2c2230', 0.03);
    }
    return k.build();
  }
  if (kind === KIND.bambus) {
    const r = makeRandom(6);
    for (let i = 0; i < 6; i++) {
      const x = (r() - 0.5) * 3.4,
        z = (r() - 0.5) * 3.4,
        h = 9 + r() * 5,
        bx = (r() - 0.5) * 1.6,
        bz = (r() - 0.5) * 1.6;
      for (let j = 0; j < 4; j++) {
        const p = (t) => [x + bx * t * t, h * t - 0.3, z + bz * t * t];
        k.rod(p(j / 4), p((j + 1) / 4), 0.13 - j * 0.02, j % 2 ? '#7fae4a' : '#92bd58', 0.115 - j * 0.02);
        const q = p((j + 1) / 4);
        k.cyl(0.15 - j * 0.02, 0.15 - j * 0.02, 0.09, '#d9dc9a', at(...q), 0, 6);
      }
    }
    return k.build();
  }
  k.rod([0, -0.5, 0], [0.1, 2.6, 0], 0.4, '#5d3b3a', 0.24);
  for (const [x, y, z] of [
    [1.6, 4.9, 0.5],
    [-1.5, 5, -0.6],
    [0.2, 5.8, 0],
    [-0.3, 4.6, 1.5],
  ])
    k.rod([0.1, 2.4, 0], [x, y, z], 0.17, '#5d3b3a', 0.07);
  return k.build();
}
const SHAPE = {
  [KIND.ahorn]: {
    blobs: [
      [0, 6.2, 0, 2.7],
      [1.9, 5.1, 0.6, 1.9],
      [-1.8, 5.3, -0.7, 2],
      [0.3, 5, -1.9, 1.8],
      [-0.5, 4.8, 1.8, 1.8],
    ],
    card: 1.9,
    cards: 40,
    tall: 9.4,
  },
  [KIND.kiefer]: {
    blobs: [
      [0, 3.4, 0, 2.1],
      [0, 5.2, 0, 1.7],
      [0, 6.9, 0, 1.25],
      [0, 8.3, 0, 0.7],
    ],
    card: 1.35,
    cards: 40,
    tall: 9.6,
  },
  [KIND.bambus]: {
    blobs: [
      [-1, 9, 0.4, 1.7],
      [1.1, 10.6, -0.6, 1.8],
      [0.2, 7, 1, 1.5],
      [0.4, 12.6, 0.8, 1.4],
    ],
    card: 1.5,
    cards: 26,
    tall: 14.4,
  },
  [KIND.kahl]: {
    blobs: [
      [1.6, 5.7, 0.4, 0.9],
      [-1.4, 5.4, -0.7, 0.9],
      [0.4, 6.6, 0.9, 0.8],
    ],
    card: 0.9,
    cards: 14,
    tall: 7.6,
  },
};
const LEAF = {
  vMain:
    'float sw=sin(uTime*1.7+instanceMatrix[3][0]*.4+position.x)*.09+sin(uTime*4.1+position.z*2.+position.y)*.035; transformed.xz+=sw*(uWind+.35)*max(position.y-2.,0.)*.4;',
  fEnd: 'outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.5)*pow(clamp(dot(-normalize((viewMatrix*vec4(uSun,0.)).xyz),normalize(vViewPosition)),0.,1.),3.)*.55;',
};
/** A tree as an image card, drawn once while loading. Red = foliage brightness, green = trunk. */
function paintCards(renderer, shapes) {
  const size = 256,
    target = new THREE.WebGLRenderTarget(size * 4, size, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      samples: 4,
    }),
    scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-8, 8, 16, 0, 0.1, 60);
  cam.position.set(0, 0, 30);
  const mat = (leaf, map) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { map: { value: map } },
      vertexShader:
        'attribute vec3 color; varying vec2 u; varying vec3 c; void main(){ u=uv; c=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: leaf
        ? 'varying vec2 u; varying vec3 c; uniform sampler2D map; void main(){ if(texture2D(map,u).a<.5) discard; gl_FragColor=vec4(c.r*.85,0.,0.,1.); }'
        : 'varying vec3 c; void main(){ gl_FragColor=vec4(0.,.5+c.r*.5,0.,1.); }',
    });
  const clear = renderer.getClearColor(new THREE.Color()),
    alpha = renderer.getClearAlpha(),
    auto = renderer.autoClear;
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.autoClear = false;
  shapes.forEach(({ leaf, trunk, map }, i) => {
    const a = new THREE.Mesh(leaf, mat(true, map)),
      b = new THREE.Mesh(trunk, mat(false, map));
    scene.add(a, b);
    target.viewport.set(i * size, 0, size, size);
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    scene.remove(a, b);
    a.material.dispose();
    b.material.dispose();
  });
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  renderer.autoClear = auto;
  return target.texture;
}
function farForest(scene, trees, texture) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = new Float32Array(trees.length * 4),
    color = new Float32Array(trees.length * 4),
    c = new THREE.Color();
  trees.forEach((t, i) => {
    spot.set([t.x, t.y, t.z, t.s], i * 4);
    const l = tones(t);
    c.set(l[(t.tone * l.length) | 0]);
    color.set([c.r, c.g, c.b, t.kind], i * 4);
  });
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4));
  g.setAttribute('paint', new THREE.InstancedBufferAttribute(color, 4));
  g.instanceCount = trees.length;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        map: { value: texture },
        uSunlight: { value: new THREE.Color() },
        uAmbient: { value: new THREE.Color() },
        uEye: { value: new THREE.Vector3() },
      },
      vertexShader: `attribute vec4 spot,paint; varying vec2 vU; varying vec3 vC,vN; uniform vec3 uEye; void main(){ vec2 e=uEye.xz-spot.xz; float d=length(e); vec3 f=vec3(e/d,0.).xzy, r=vec3(f.z,0.,-f.x); vec3 p=spot.xyz+(r*position.x*16.+vec3(0.,position.y*16.,0.))*spot.w; vU=vec2((position.x+.5+paint.w)*.25,position.y); vC=paint.rgb; vN=normalize(r*position.x*2.+vec3(0.,position.y*1.5-.2,0.)+f*.7); gl_Position=d<${(MID - 14).toFixed(1)}?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader:
        'varying vec2 vU; varying vec3 vC,vN; uniform sampler2D map; uniform vec3 uSun,uSunlight,uAmbient; void main(){ vec4 t=texture2D(map,vU); if(t.a<.42) discard; t.rgb/=t.a; vec3 c=t.g>.3?vec3(.1,.05,.05):vC*t.r; float l=smoothstep(.0,.25,dot(normalize(vN),uSun)); gl_FragColor=vec4(c*(uAmbient+uSunlight*l),1.); }',
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
export function createForest(scene, renderer, trees, solids) {
  const r = makeRandom(31),
    leaves = leafTexture(),
    levels = [],
    M = new THREE.Matrix4(),
    color = new THREE.Color(),
    cards = [];
  // Only the thin crown casts shadows; this saves half of the shadow time on the GPU
  const shadeOnly = (m) => {
    m.customDepthMaterial = new THREE.MeshDepthMaterial({ map: leaves, alphaTest: 0.5, side: THREE.DoubleSide });
    return m;
  };
  for (const kind of [0, 1, 2, 3]) {
    const s = SHAPE[kind],
      full = crown(s.blobs, r, s.card, s.cards),
      thin = crown(s.blobs, r, s.card * 1.75, Math.round(s.cards / 4)),
      trunk = bark(kind);
    cards.push({ leaf: full, trunk, map: leaves });
    const list = trees.filter((t) => t.kind === kind),
      stem = toon({ key: 'stamm' }),
      make = (geo, material, max, shadow, lit = shadow) => {
        const m = new THREE.InstancedMesh(geo, material, Math.min(max, Math.max(1, list.length)));
        m.frustumCulled = false;
        m.castShadow = shadow;
        m.receiveShadow = lit;
        m.count = 0;
        scene.add(m);
        return m;
      };
    const leaf = (near) =>
      toon({
        side: THREE.DoubleSide,
        map: leaves,
        alphaTest: 0.5,
        key: near ? 'laub-nah' : 'laub',
        brush: 0.2,
        ...LEAF,
        fColor: near
          ? '{ float nearCam=length(vViewPosition); if(nearCam<7.&&h12(floor(gl_FragCoord.xy))>smoothstep(3.,7.,nearCam)) discard; }'
          : '',
      });
    levels.push({
      list,
      reach: kind === KIND.bambus ? NEAR_BAMBOO : NEAR,
      near: make(full, leaf(true), MAX_NEAR, false, true),
      mid: make(thin, leaf(false), MAX_MID, false),
      wood: make(trunk, stem, MAX_NEAR, true),
      poles: make(farBark(kind), stem, MAX_MID, false),
      shade: shadeOnly(
        make(thin, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), MAX_NEAR, true),
      ),
    });
  }
  for (const t of trees) {
    const w = (t.kind === KIND.bambus ? 1.4 : 0.45) * t.s,
      high = t.y + (t.kind === KIND.bambus ? 9 : 3.6) * t.s;
    solids.add({ x0: t.x - w, x1: t.x + w, z0: t.z - w, z1: t.z + w, base: t.y, pass: !!t.pass, top: () => high });
  }
  const far = farForest(scene, trees, paintCards(renderer, cards)),
    last = new THREE.Vector3(1e9, 0, 0);
  return {
    far,
    update(eye) {
      far.material.uniforms.uEye.value.copy(eye);
      if (Math.hypot(eye.x - last.x, eye.z - last.z) < 7) return;
      last.copy(eye);
      for (const { list, reach, near, mid, wood, poles, shade } of levels) {
        let a = 0,
          b = 0;
        for (const t of list) {
          const d = Math.hypot(t.x - eye.x, t.z - eye.z);
          if (d > MID) continue;
          const l = tones(t);
          at(t.x, t.y, t.z, t.a, t.s).toArray(M.elements);
          color.set(l[(t.tone * l.length) | 0]);
          if (d < reach && a < near.instanceMatrix.count) {
            for (const m of [near, wood, shade]) m.setMatrixAt(a, M);
            near.setColorAt(a++, color);
          } else if (b < mid.instanceMatrix.count) {
            for (const m of [mid, poles]) m.setMatrixAt(b, M);
            mid.setColorAt(b++, color);
          }
        }
        for (const [m, n] of [
          [near, a],
          [wood, a],
          [shade, a],
          [mid, b],
          [poles, b],
        ]) {
          m.count = n;
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
      }
    },
  };
}
/** Flower: thin stem and five petals. tip above 1 means petal. */
function flowerShape(pos, tip) {
  pos.push(-0.012, 0, 0, 0.012, 0, 0, 0, 0.42, 0);
  tip.push(0, 0, 0.3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283,
      p = (q, l, y) => [Math.sin(q) * l, y, Math.cos(q) * l],
      A = p(a - 0.5, 0.09, 0.45),
      B = p(a, 0.17, 0.48),
      C = p(a + 0.5, 0.09, 0.45);
    pos.push(0, 0.42, 0, ...A, ...B, 0, 0.42, 0, ...B, ...C);
    tip.push(1.1, 1.3, 1.5, 1.1, 1.5, 1.3);
  }
}
/** Grass blades in a square that moves with the hero. Color and height come from the same textures as the ground. */
export function createGrass(scene, tex, { count, reach, blade, inner = 0, bloom = false }) {
  const r = makeRandom(8),
    g = new THREE.InstancedBufferGeometry(),
    pos = [],
    tip = [];
  if (bloom) flowerShape(pos, tip);
  else
    for (let b = 0; b < 5; b++) {
      const a = b * 1.7,
        x = (b - 2) * 0.13,
        w = 0.03 * blade,
        h = (0.19 + (b % 3) * 0.09) * blade,
        l = 0.1 * blade;
      pos.push(
        x - w * Math.cos(a),
        0,
        -w * Math.sin(a),
        x + w * Math.cos(a),
        0,
        w * Math.sin(a),
        x + l * Math.sin(a),
        h,
        l * Math.cos(a),
      );
      tip.push(0, 0, h);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) seed.set([r() * reach * 2, r() * reach * 2, r()], i * 3);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3));
  g.instanceCount = count;
  const uAt = { value: new THREE.Vector3() },
    uSunlight = { value: new THREE.Color() },
    uAmbient = { value: new THREE.Color() },
    side = (reach * 2).toFixed(1);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...U, ...tex, uAt, uSunlight, uAmbient },
      vertexShader: `attribute float tip; attribute vec3 seed; uniform vec3 uAt,uSunlight,uAmbient; uniform float uTime,uWind; varying vec3 vC; varying float vT; ${NOISE_GLSL} ${LAND_GLSL} float t0(vec2 c){ vec4 t=tone(c); return step(t.g,t.b); }
      void main(){ vec2 c=uAt.xz+mod(seed.xy-uAt.xz,${side})-${reach.toFixed(1)}; vec4 d=detail(c); float far=distance(c,uAt.xz), s=step(.45+seed.z*.35,d.b)*smoothstep(${reach.toFixed(1)},${(reach * 0.62).toFixed(1)},far)*${bloom ? 'step(.56,vn(c*.045+7.))*step(t0(c),.5)*(.42+seed.z*.3)' : `${inner ? `smoothstep(${(inner - 5).toFixed(1)},${(inner + 5).toFixed(1)},far)*` : ''}(.65+seed.z*.75)`}; if(s<=.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec4 t=tone(c); float lush=vn(c*.07); s*=.7+.7*lush; float a=seed.z*40.; vec3 p=position; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; p*=s; float gust=sin(c.x*.13+uTime*2.1)*sin(c.y*.1+uTime*1.2); vec2 push=c-uAt.xz; float near=smoothstep(1.3,.2,length(push)); p.xz+=(vec2(.5,.16)*(gust*.5+.6)*(uWind+.25)+normalize(push+.001)*near*1.4)*min(tip,.5);
        vec3 g0=grassTone(t.rgb,c); g0*=g0; vC=g0*mix(.72,1.5,min(tip,.4)*2.6); if(tip>1.){ float k=fract(seed.z*17.); vC=k<.4?vec3(1.,.93,.8):k<.72?vec3(1.,.74,.12):vec3(.95,.3,.34); vC*=tip-.45; } vC*=(uAmbient+uSunlight*.72*smoothstep(.25,.75,t.a)); vT=tip; gl_Position=projectionMatrix*viewMatrix*vec4(c.x+p.x,ground(c)+p.y-.03,c.y+p.z,1.); }`,
      fragmentShader: 'varying vec3 vC; varying float vT; void main(){ gl_FragColor=vec4(vC,1.); }',
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return { m, at: uAt.value };
}
/** Boulders: small ones just lie around, large ones can be climbed. */
export function createRocks(scene, land, solids) {
  const r = makeRandom(515),
    g = new THREE.IcosahedronGeometry(1, 1),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.82 + 0.3 * Math.abs(Math.sin(v.x * 3.1 + 1) * Math.cos(v.z * 2.7) + 0.4 * Math.sin(v.y * 4.4));
    p.setXYZ(i, v.x * k, v.y * k * 0.78, v.z * k);
  }
  g.computeVertexNormals();
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeVertexNormals();
  flat.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 3).fill(1), 3),
  );
  const list = [];
  for (let i = 0; i < 9000 && list.length < 760; i++) {
    const x = (r() - 0.5) * 2 * (HALF - 120),
      z = (r() - 0.5) * 2 * (HALF - 120),
      h = land.ground(x, z),
      q = index(x, z) * 4;
    if (h < -0.4 || land.detail[q + 3] > 0.1) continue;
    const big = r() < 0.2,
      s = big ? 1.6 + r() * 2.6 : 0.35 + r() * 0.8;
    list.push({ x, z, y: h, s, a: r() * 6.28, ash: region(x, z).ash });
  }
  const m = new THREE.InstancedMesh(
      flat,
      toon({
        key: 'fels',
        brush: 0.3,
        fColor:
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.33,.09),smoothstep(.45,.8,vUp)*.85*step(.2,diffuseColor.g));',
        vDecl: 'varying float vUp;',
        fDecl: 'varying float vUp;',
        vMain: 'vUp=normal.y;',
      }),
      list.length,
    ),
    c = new THREE.Color();
  list.forEach((q, i) => {
    m.setMatrixAt(i, at(q.x, q.y + q.s * 0.15, q.z, q.a, q.s));
    m.setColorAt(i, c.set(q.ash > 0.4 ? '#3f3448' : '#a39a94'));
    if (q.s > 1.5) {
      const w = q.s * 0.78,
        top = q.y + q.s * 0.86;
      solids.add({
        x0: q.x - w,
        x1: q.x + w,
        z0: q.z - w,
        z1: q.z + w,
        base: q.y,
        top: (x, z) => {
          const d = Math.hypot(x - q.x, z - q.z) / (q.s * 0.95);
          return d > 1 ? -99 : top - d * d * q.s * 0.55;
        },
      });
    }
  });
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
export { CELL };
