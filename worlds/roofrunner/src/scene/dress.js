// The hero's outfit: wrap jacket, baggy trousers, bandages, sash, coat tails, scarf. Patterns are painted per pixel.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon } from '../toon.js';
import { dyed, ribbon } from '../rpg/outfit.js';
import { soup, cut, refine, sew } from './shape.js';
import { cloth } from './cloth.js';
export const LOOK = {
  cloth: '#1f5563',
  dark: '#17323f',
  trim: '#f1e2c2',
  red: '#cf3f2b',
  pants: '#2b2940',
  under: '#1a1822',
  wrap: '#e4d3ad',
  sash: '#dd9330',
  metal: '#f0b23c',
  hair: '#1f3148',
  iris: '#d98a1e',
  shoe: '#2b2233',
};
/** Dark counterpart for the echo. */
export const LOOK_ECHO = {
  cloth: '#1b1824',
  dark: '#0d0b13',
  trim: '#8f8798',
  red: '#a3172a',
  pants: '#14111c',
  under: '#08070c',
  wrap: '#4d4757',
  sash: '#6d1423',
  metal: '#9a95a6',
  hair: '#0b0910',
  iris: '#a3172a',
  shoe: '#0b0910',
};
const NECK = 1.335,
  ELBOW = 0.352,
  KNEE = 0.345,
  ARM = [1.292, 0.001],
  LEG = 0.077,
  SKIN_LIGHT = 0.66;
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const around = (p, cy, cz, f) => {
  const y = p[1] - cy,
    z = p[2] - cz,
    r = Math.hypot(y, z) || 1e-6,
    k = f(r, Math.atan2(z, y)) / r;
  return [p[0], cy + y * k, cz + z * k];
};
/** Wide sleeve down to the elbow. */
const sleeve = (p) => {
  const x = Math.abs(p[0]);
  if (x < 0.13) return p;
  const t = smooth(0.13, ELBOW, x);
  return around(p, ...ARM, (r, a) => r + t * 0.03 + t * 0.0035 * Math.sin(a * 6 + x * 30));
};
const chestIn = (p) =>
  p[1] > 1.09 && p[1] < 1.31 && p[2] > 0.06 && Math.abs(p[0]) < 0.14 ? [p[0], p[1], 0.06 + (p[2] - 0.06) * 0.5] : p;
const guard = (p) => {
  const x = Math.abs(p[0]);
  return around(p, ...ARM, (r) => 0.0385 - (x - 0.34) * 0.042 + r * 0.02);
};
/** Baggy trousers: wide at the thigh, gathered below the knee. */
const bag = (p) => {
  const [x, y, z] = p,
    s = Math.sign(x) || 1,
    dx = x - s * LEG,
    dz = z - 0.004,
    r = Math.hypot(dx, dz) || 1e-6,
    inner = Math.max(0, (-s * dx) / r),
    wide = smooth(0.93, 0.62, y) * 0.03 + smooth(0.66, 0.43, y) * 0.026,
    tuck = smooth(0.43, KNEE, y),
    a = Math.atan2(dz, dx),
    fold = (0.0035 + 0.004 * smooth(0.6, 0.42, y)) * Math.sin(a * 7 + y * 11) * smooth(0.95, 0.7, y),
    grown = r + wide * (1 - inner * smooth(0.5, 0.75, y)) + fold,
    k = (grown + (0.05 - grown) * tuck) / r;
  return [s * LEG + dx * k, y - 0.012 * Math.sin(a * 5) * smooth(0.5, 0.4, y) * (1 - tuck), 0.004 + dz * k];
};
const shin = (p) => {
  const [x, y, z] = p,
    s = Math.sign(x) || 1,
    dx = x - s * LEG,
    dz = z + 0.004,
    r = Math.hypot(dx, dz) || 1e-6,
    calf = 0.05 + 0.013 * Math.sin(Math.PI * smooth(0.1, 0.42, y)),
    k = calf / r;
  return [s * LEG + dx * k, y, -0.004 + dz * k * (dz < 0 ? 1.1 : 1)];
};
const PAINT = /* glsl */ `
uniform vec3 cCloth,cDark,cTrim,cRed,cPants,cUnder,cWrap; varying vec3 vB; varying float vPart;
float edge(float d){ return clamp(d/max(fwidth(d),1e-5)+.5,0.,1.); }
vec3 bandage(float u,float a,vec3 base){ float q=u+a*.159*.9, i=floor(q), f=fract(q); vec3 c=base*mix(.9,1.06,h12(vec2(i,3.))); c*=mix(.55,1.,smoothstep(.0,.14,f)); return c*mix(1.,.86,smoothstep(.75,1.,f)); }
vec3 paint(){ vec3 b=vB; float x=abs(b.x);
  if(vPart>2.5){ float a=atan(b.z+.004,b.x-sign(b.x)*.077); vec3 c=bandage((b.y+sin(a)*.006)*52.,a*sign(b.x),cWrap); return mix(c,cRed,edge(b.y-.322)); }
  if(vPart>1.5){ float a=atan(b.z,b.x-sign(b.x)*.077); float f=vn(vec2(a*2.2+b.y*5.,b.y*9.)); vec3 c=mix(cPants*.72,cPants,smoothstep(.36,.42,f)); return mix(c,cPants*1.35,smoothstep(.72,.76,f)*.6); }
  if(vPart>.5){ float a=atan(b.z,b.y-1.292); vec3 c=bandage((x+sin(a)*.004)*66.,a,cWrap); c=mix(c,cDark,edge(x-.5)); return mix(c,cRed,edge(.012-abs(x-.505))*.0+edge(.0035-abs(x-.499))); }
  float f=vn(vec2(b.x*9.+b.y*4.,b.y*7.-x*5.)); vec3 c=mix(cCloth*.8,cCloth,smoothstep(.33,.38,f));
  float cuff=x-.318; c=mix(c,cTrim,edge(cuff)); c=mix(c,cRed,edge(.0035-abs(cuff-.004))); 
  if(x<.16){
    if(b.z>0.){ float w=.0165; vec2 A=vec2(-.052,1.335),B=vec2(.075,1.0); vec2 d=normalize(B-A); float l1=(b.x-A.x)*d.y-(b.y-A.y)*d.x; vec2 C=vec2(.052,1.335),D=vec2(-.075,1.0); vec2 e=normalize(D-C); float l2=(b.x-C.x)*e.y-(b.y-C.y)*e.x;
      float over=-l1, back=l2; vec3 u=cUnder; vec3 r=mix(u,cTrim,edge(back)); r=mix(r,cRed,edge(.0022-abs(back-w))); r=mix(r,c*.9,edge(back-w)); vec3 l=mix(r,cTrim,edge(over)); l=mix(l,cRed,edge(.0022-abs(over-w))); c=mix(l,c,edge(over-w)); }
    else { vec2 q=(b.xy-vec2(0.,1.19))/.058; float ring=abs(length(q)-1.)-.09; float kite=max(abs(q.x)*1.35+max(q.y-.12,0.)*1.5,abs(q.x)*1.35+max(.12-q.y,0.)*.78)-.62; float bar=min(abs(q.x),abs(q.y-.12))-.035; float m=max(edge(-ring*.058),edge(-kite*.058)*(1.-edge(-bar*.058))); c=mix(c,cTrim,m); float band=b.y-1.318; c=mix(c,cTrim,edge(band)); }
  }
  return c; }`;
/** Ink outline material for skinned meshes. */
export const skinInk = (width = 0.0042) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uW: { value: width } },
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform float uW; void main(){ vec3 objectNormal=normal; vec3 transformed=position;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vec4 p=modelViewMatrix*vec4(transformed,1.); p.xyz+=normalize(normalMatrix*objectNormal)*uW*clamp(-p.z*.3,.5,2.6); p.z-=.002; gl_Position=projectionMatrix*p; }`,
    fragmentShader: 'void main(){ gl_FragColor=vec4(.02,.012,.03,1.); }',
  });
export function sceneMeshes(hero) {
  const list = [];
  hero.vrm.scene.traverse((o) => {
    if (o.isSkinnedMesh) list.push(o);
  });
  return list;
}
const named = (list, part) => list.find((m) => [m.material].flat().some((q) => q.name.includes(part)));
/** extra: { uniforms, fDecl, fColor, fEnd } for all fabrics, e.g. the echo's disintegration. */
export function wearOutfit(hero, c = LOOK, extra = null) {
  const stuff = (o) =>
    toon(
      extra
        ? {
            ...o,
            key: `${o.key}-${extra.key}`,
            uniforms: { ...o.uniforms, ...extra.uniforms },
            fDecl: `${o.fDecl ?? ''}\n${extra.fDecl}`,
            fColor: `${o.fColor ?? ''}\n${extra.fColor}`,
            fEnd: `${o.fEnd ?? ''}\n${extra.fEnd}`,
          }
        : o,
    );
  const dyes = [],
    scene = hero.vrm.scene,
    meshes = sceneMeshes(hero),
    top = named(meshes, '_Tops_'),
    bottom = named(meshes, '_Bottoms_'),
    human = hero.vrm.humanoid;
  if (!top || !bottom) throw new Error('Kleidung im Modell nicht gefunden');
  for (const m of new Set(meshes.flatMap((q) => [q.material].flat()))) {
    const kind = m.name.includes('_HAIR')
      ? 'hair'
      : m.name.includes('EyeIris')
        ? 'iris'
        : m.name.includes('Shoes')
          ? 'shoe'
          : null;
    if (m.isOutline) continue;
    m.color?.multiplyScalar(SKIN_LIGHT);
    m.shadeColorFactor?.multiplyScalar(SKIN_LIGHT * 0.9);
    if (kind && m.map) {
      const raw = m.map,
        t = dyed(raw, kind, c);
      dyes.push({ m, raw, kind });
      m.map = t;
      if (m.shadeMultiplyTexture) m.shadeMultiplyTexture = t;
      m.needsUpdate = true;
    }
  }
  const uniforms = Object.fromEntries(
    [
      ['cCloth', c.cloth],
      ['cDark', c.dark],
      ['cTrim', c.trim],
      ['cRed', c.red],
      ['cPants', c.pants],
      ['cUnder', c.under],
      ['cWrap', c.wrap],
    ].map(([k, v]) => [k, { value: new THREE.Color(v) }]),
  );
  const fabric = stuff({
      vertexColors: false,
      key: 'wickel',
      brush: 0.05,
      uniforms,
      vDecl: 'attribute vec3 rest; attribute float part; varying vec3 vB; varying float vPart;',
      vMain: 'vB=rest; vPart=part;',
      fDecl: PAINT,
      fColor: 'diffuseColor.rgb=paint();',
    }),
    line = skinInk(),
    made = [];
  const add = (geometry, source) => {
    for (const m of extra ? [fabric] : [fabric, line]) {
      const q = new THREE.SkinnedMesh(geometry, m);
      q.userData.garment = true;
      q.bind(source.skeleton, source.bindMatrix);
      q.frustumCulled = false;
      q.castShadow = m === fabric;
      q.receiveShadow = m === fabric;
      source.parent.add(q);
      made.push(q);
    }
  };
  const T = refine(soup(top)),
    B = refine(soup(bottom));
  top.visible = bottom.visible = false;
  add(
    sew(
      cut(
        cut(T, (p) => ELBOW - Math.abs(p[0])),
        (p) => Math.min(NECK - p[1], p[1] - 0.945),
      ),
      (p) => chestIn(sleeve(p)),
      0,
    ),
    top,
  );
  add(
    sew(
      cut(T, (p) => Math.abs(p[0]) - 0.322),
      guard,
      1,
    ),
    top,
  );
  add(
    sew(
      cut(B, (p) => p[1] - KNEE),
      bag,
      2,
    ),
    bottom,
  );
  add(
    sew(
      cut(B, (p) => KNEE + 0.03 - p[1]),
      shin,
      3,
    ),
    bottom,
  );
  // Sash: circumference from the actual clothing measurements, then as a band with a bulge
  const joint = Object.fromEntries(hero.joints.map((j) => [j.name, j])),
    mounts = new Map(),
    mount = (n) => {
      if (!mounts.has(n)) {
        const g = new THREE.Group();
        scene.add(g);
        mounts.set(n, g);
      }
      return mounts.get(n);
    },
    solid = stuff({ brush: 0.06, key: 'zubehoer' }),
    hipY =
      human.getNormalizedBoneNode('hips').getWorldPosition(new THREE.Vector3()).y -
      scene.getWorldPosition(new THREE.Vector3()).y;
  const BINS = 48,
    girth = new Float32Array(BINS);
  for (const t of [...T, ...B])
    for (const v of t)
      if (v.p[1] > 0.93 && v.p[1] < 1.02 && Math.abs(v.p[0]) < 0.2) {
        const a = Math.atan2(v.p[0], v.p[2]),
          i = ((Math.round((a / (Math.PI * 2)) * BINS) % BINS) + BINS) % BINS;
        girth[i] = Math.max(girth[i], Math.hypot(v.p[0], v.p[2]));
      }
  for (let r = 0; r < 4; r++) {
    const q = girth.slice();
    for (let i = 0; i < BINS; i++)
      girth[i] = Math.max(q[i] * 0.98, (q[(i + 1) % BINS] + q[(i + BINS - 1) % BINS] + q[i]) / 3);
  }
  const radius = (a) => {
    const f = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * BINS,
      i = Math.floor(f);
    return girth[i % BINS] + (girth[(i + 1) % BINS] - girth[i % BINS]) * (f - i);
  };
  const band = (y0, y1, out, color, tilt = 0) => {
    const pos = [],
      P = (i, j) => {
        const a = (i / 64) * Math.PI * 2,
          u = j / 6,
          r = radius(a) + out + 0.009 * Math.sin(Math.PI * u);
        return [Math.sin(a) * r, y0 + (y1 - y0) * u - hipY + tilt * Math.sin(a), Math.cos(a) * r];
      };
    for (let i = 0; i < 64; i++)
      for (let j = 0; j < 6; j++)
        pos.push(...P(i, j), ...P(i + 1, j), ...P(i + 1, j + 1), ...P(i, j), ...P(i + 1, j + 1), ...P(i, j + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      const x = pos[i * 3],
        z = pos[i * 3 + 2],
        l = Math.hypot(x, z),
        u = (pos[i * 3 + 1] + hipY - y0) / (y1 - y0) - 0.5;
      n.setXYZ(i, x / l, u * 1.2, z / l);
    }
    return [g, color];
  };
  const belt = new Kit();
  belt.add(...band(0.93, 0.972, 0.006, c.sash, 0.003));
  belt.add(...band(0.964, 1.004, 0.004, new THREE.Color(c.sash).multiplyScalar(0.86), -0.003));
  belt.add(...band(0.958, 0.971, 0.0135, c.red, 0.002));
  const kr = radius(0.75) + 0.026,
    kx = Math.sin(0.75) * kr,
    kz = Math.cos(0.75) * kr;
  belt.add(new THREE.SphereGeometry(0.021, 14, 10), c.red, at(kx, 0.963 - hipY, kz, 0, [1, 0.85, 0.8]));
  for (const s of [-1, 1])
    belt.add(
      new THREE.TorusGeometry(0.024, 0.0085, 8, 18),
      c.red,
      at(kx + s * 0.022, 0.97 - hipY, kz - s * 0.018, 0.75, [1, 0.7, 1], 0, s * 0.5),
    );
  belt.cyl(0.008, 0.021, 0.032, c.metal, at(-kx * 0.92, 0.918 - hipY, kz * 0.98), 0.1, 18);
  belt.add(
    new THREE.TorusGeometry(0.021, 0.0035, 8, 20),
    c.metal,
    at(-kx * 0.92, 0.902 - hipY, kz * 0.98, 0, 1, Math.PI / 2),
  );
  belt.add(new THREE.SphereGeometry(0.006, 8, 6), '#7a4320', at(-kx * 0.92, 0.897 - hipY, kz * 0.98));
  {
    const m = belt.mesh(solid);
    mount('hips').add(m);
  }
  {
    const k = new Kit(),
      wrapRing = (R, r, y, z, tilt, seed) => {
        const g = new THREE.TorusGeometry(R, r, 14, 56),
          p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const a = Math.atan2(p.getY(i), p.getX(i)),
            l = Math.hypot(p.getX(i), p.getY(i)),
            f = 1 + 0.035 * Math.sin(a * 5 + seed) + 0.02 * Math.sin(a * 11 + p.getZ(i) * 160);
          p.setXYZ(
            i,
            p.getX(i) * f,
            p.getY(i) * f * (1 + 0.04 * Math.sin(l)),
            p.getZ(i) * (1 + 0.3 * Math.sin(a * 3 + seed)),
          );
        }
        g.computeVertexNormals();
        return k.add(g, c.red, at(0, y, z, 0, [1.04, 1, 1], Math.PI / 2 + tilt));
      };
    wrapRing(0.06, 0.027, 0.016, 0.006, -0.16, 1);
    wrapRing(0.069, 0.024, -0.012, 0.012, -0.34, 4);
    k.add(new THREE.SphereGeometry(0.024, 14, 10), c.red, at(-0.05, -0.004, -0.058, 0, [1, 0.9, 0.9]));
    mount('neck').add(k.mesh(solid));
  }
  {
    const k = new Kit();
    k.add(new THREE.SphereGeometry(0.0085, 12, 8), c.metal, at(0.1, 0.12, 0.012));
    for (const [a, col] of [
      [0.1, c.red],
      [0.5, c.trim],
      [0.9, c.red],
    ]) {
      const y = 0.12 + a * 0.05,
        t = [0.1, 0.12, 0.008, 0.116, y + 0.012, -0.05, 0.112, y - 0.008, -0.056];
      k.tris([...t, ...t.slice(0, 3), ...t.slice(6), ...t.slice(3, 6)], col);
    }
    mount('head').add(k.mesh(solid));
  }
  // Coat tails, long at the back, open at the front
  const tail = stuff({
    vertexColors: false,
    side: THREE.DoubleSide,
    key: 'schoss',
    brush: 0.05,
    uniforms,
    vDecl: 'varying vec2 vT;',
    vMain: 'vT=uv;',
    fDecl:
      'varying vec2 vT; uniform vec3 cCloth,cDark,cTrim,cRed; float edge(float d){ return clamp(d/max(fwidth(d),1e-5)+.5,0.,1.); }',
    fColor:
      '{ float side=min(vT.x,1.-vT.x), hem=1.-vT.y; float d=min(side*2.2,hem); vec3 k=mix(cCloth*.84,cCloth,smoothstep(.4,.44,vn(vec2(vT.x*7.,vT.y*1.6)))); k=mix(k,cRed,edge(.085-d)); k=mix(k,cTrim,edge(.065-d)); if(!gl_FrontFacing) k=mix(cRed*.78,cTrim,edge(.05-d)); diffuseColor.rgb=k; }',
  });
  const panel = (a0, a1, len) =>
    cloth({
      cols: 11,
      rows: 9,
      material: tail,
      length: len,
      anchor: (u) => {
        const a = a0 + (a1 - a0) * u,
          r = radius(a) + 0.011;
        return new THREE.Vector3(Math.sin(a) * r, 0.94 - hipY, Math.cos(a) * r);
      },
    });
  const deg = Math.PI / 180,
    panels = [
      panel(38 * deg, 176 * deg, (u) => 0.24 + 0.27 * smooth(0, 0.9, u)),
      panel(184 * deg, 322 * deg, (u) => 0.51 - 0.27 * smooth(0.1, 1, u)),
    ];
  for (const q of panels) scene.add(q.mesh);
  const silk = stuff({ side: THREE.DoubleSide, key: 'schal', brush: 0.05 });
  silk.color.set(c.red);
  const tails = [ribbon(1.05, 0.12, silk, 18), ribbon(0.8, 0.1, silk, 15)];
  for (const t of tails) scene.add(t.mesh);
  const v = new THREE.Vector3(),
    anchor = new THREE.Vector3(),
    across = new THREE.Vector3(),
    balls = Array.from({ length: 14 }, () => [new THREE.Vector3(), 0]),
    M = new THREE.Matrix4(),
    one = new THREE.Vector3(1, 1, 1),
    bone = (n, out) => scene.worldToLocal(human.getRawBoneNode(n).getWorldPosition(out)),
    P = [0, 1, 2].map(() => new THREE.Vector3());
  let time = 0;
  /** Recolor without rebuilding: fabrics via uniforms, accessories via vertex colors, hair dyed anew. */
  function recolor(next) {
    const n = { ...c, ...next },
      pairs = [
        ...['red', 'sash', 'metal', 'trim'].map((k) => [new THREE.Color(c[k]), new THREE.Color(n[k])]),
        [new THREE.Color(c.sash).multiplyScalar(0.86), new THREE.Color(n.sash).multiplyScalar(0.86)],
      ];
    for (const [u, k] of [
      ['cCloth', 'cloth'],
      ['cDark', 'dark'],
      ['cTrim', 'trim'],
      ['cRed', 'red'],
      ['cPants', 'pants'],
      ['cUnder', 'under'],
      ['cWrap', 'wrap'],
    ])
      uniforms[u].value.set(n[k]);
    silk.color.set(n.red);
    for (const g of mounts.values())
      for (const mesh of g.children) {
        const a = mesh.geometry.attributes.color;
        mesh.userData.first ??= a.array.slice();
        const f = mesh.userData.first;
        for (let i = 0; i < a.count; i++) {
          const hit = pairs.find(
            ([o]) => Math.abs(o.r - f[i * 3]) + Math.abs(o.g - f[i * 3 + 1]) + Math.abs(o.b - f[i * 3 + 2]) < 0.004,
          );
          if (hit) a.setXYZ(i, hit[1].r, hit[1].g, hit[1].b);
        }
        a.needsUpdate = true;
      }
    for (const { m, raw, kind } of dyes) {
      const t = dyed(raw, kind, n),
        old = m.map;
      m.map = t;
      if (m.shadeMultiplyTexture) m.shadeMultiplyTexture = t;
      m.needsUpdate = true;
      if (old !== raw) old.dispose();
    }
  }
  return {
    meshes: made,
    recolor,
    hide(list) {
      for (const m of list) m.visible = false;
    },
    update(dt, wind) {
      time += dt;
      scene.updateWorldMatrix(true, true);
      for (const [n, g] of mounts) {
        bone(n, g.position);
        g.quaternion.copy(joint[n].world);
      }
      let b = 0;
      for (const s of ['left', 'right']) {
        bone(`${s}UpperLeg`, P[0]);
        bone(`${s}LowerLeg`, P[1]);
        bone(`${s}Foot`, P[2]);
        for (let i = 0; i < 4; i++) {
          balls[b][0].lerpVectors(P[0], P[1], 0.12 + i * 0.27);
          balls[b++][1] = 0.112;
        }
        for (let i = 0; i < 3; i++) {
          balls[b][0].lerpVectors(P[1], P[2], 0.15 + i * 0.28);
          balls[b++][1] = 0.082;
        }
      }
      const hips = mount('hips');
      M.compose(hips.position, hips.quaternion, one);
      for (const q of panels) q.step(dt, M, wind, time, balls);
      const neck = mount('neck');
      across.set(1, 0, 0).applyQuaternion(neck.quaternion);
      tails.forEach((t, i) => {
        anchor
          .set(-0.058 + i * 0.02, -0.008, -0.066)
          .applyQuaternion(neck.quaternion)
          .add(neck.position);
        t.step(dt, anchor, across, v.copy(wind).multiplyScalar(1.15), time, i * 1.9);
      });
    },
  };
}
