// Custom clothing for the VRM figure: recolor fabrics, scarf with fluttering ends, sash, wraps, dragon clasp.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon } from '../toon.js';
/** Two paths: harmony (good) and darkness (evil). */
export const PATHS = {
  einklang: {
    cloth: '#24606b',
    stripe: '#f4e7cb',
    piping: '#e39a2d',
    pants: '#2c3350',
    hair: '#1f3d52',
    iris: '#d98a1e',
    shoe: '#4a3140',
    scarf: '#d8452f',
    sash: '#e39a2d',
    wrap: '#e8d6ae',
    metal: '#f0b23c',
    glow: '#ffcf6b',
  },
  finsternis: {
    cloth: '#1b1a22',
    stripe: '#8f1f33',
    piping: '#e9e4dc',
    pants: '#121118',
    hair: '#d9d6dc',
    iris: '#e0203c',
    shoe: '#0e0d12',
    scarf: '#2a2732',
    sash: '#8f1f33',
    wrap: '#5b5866',
    metal: '#b9b6c4',
    glow: '#ff3b57',
  },
};
const PARTS = [
  ['Tops', 'top'],
  ['Bottoms', 'pants'],
  ['Hair', 'hair'],
  ['EyeIris', 'iris'],
  ['Shoes', 'shoe'],
];
const LIGHT = 0.72; // our sunlight is brighter than VRoid expects
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
/** Recolors a pixel: brightness is kept as a fold, the hue comes from the chosen path. */
function dye(kind, r, g, b, c) {
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    sat = hi ? (hi - lo) / hi : 0,
    lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
  const tint = (hex, base) => rgb(hex).map((v) => Math.min(255, v * (0.55 + 0.45 * Math.min(2.2, lum / base))));
  if (kind === 'top' || kind === 'pants') {
    if (r > b + 30 && sat > 0.3) return tint(c.piping, 0.7);
    if (lum > 0.6) return tint(c.stripe, 0.9);
    return tint(kind === 'top' ? c.cloth : c.pants, 0.24);
  }
  if (kind === 'hair') return tint(c.hair, 0.2);
  if (kind === 'iris') return tint(c.iris, 0.3);
  return tint(c.shoe, 0.85);
}
export function dyed(source, kind, colors) {
  const img = source.image,
    cv = document.createElement('canvas');
  cv.width = Math.min(1024, img.width);
  cv.height = Math.min(1024, img.height);
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, cv.width, cv.height);
  const d = g.getImageData(0, 0, cv.width, cv.height),
    p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const n = dye(kind, p[i], p[i + 1], p[i + 2], colors);
    p[i] = n[0];
    p[i + 1] = n[1];
    p[i + 2] = n[2];
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  Object.assign(t, {
    flipY: source.flipY,
    colorSpace: THREE.SRGBColorSpace,
    wrapS: source.wrapS,
    wrapT: source.wrapT,
    anisotropy: 4,
  });
  t.repeat.copy(source.repeat);
  t.offset.copy(source.offset);
  return t;
}
/** Fluttering ribbon: points with Verlet steps, drawn as a flat strip. */
export function ribbon(length, width, material, n = 11) {
  const p = Array.from({ length: n }, () => new THREE.Vector3()),
    o = p.map((v) => v.clone()),
    seg = length / (n - 1),
    g = new THREE.BufferGeometry(),
    pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3),
    nor = new THREE.BufferAttribute(new Float32Array(n * 6), 3),
    index = [];
  for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setIndex(index);
  g.setAttribute('position', pos);
  g.setAttribute('normal', nor);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6).fill(1), 3));
  g.setAttribute('emit', new THREE.BufferAttribute(new Float32Array(n * 2), 1));
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const v = new THREE.Vector3(),
    side = new THREE.Vector3(),
    face = new THREE.Vector3();
  let started = false;
  return {
    mesh,
    step(dt, anchor, across, wind, time, phase) {
      if (!started) {
        p.forEach((q, i) => {
          q.copy(anchor);
          q.y -= i * seg;
          o[i].copy(q);
        });
        started = true;
      }
      const h = Math.min(dt, 1 / 30),
        damp = Math.exp(-2.6 * h);
      p[0].copy(anchor);
      for (let i = 1; i < n; i++) {
        v.copy(p[i]).sub(o[i]).multiplyScalar(damp);
        o[i].copy(p[i]);
        const k = i / n,
          gust = Math.sin(time * 7 + phase - i * 0.75);
        p[i].add(v);
        p[i].y += (-7.5 + wind.length() * 0.42 + gust * wind.length() * 0.16) * h * h;
        p[i].x += (wind.x + gust * (0.6 + wind.length() * 0.22)) * k * h * h;
        p[i].z += (wind.z - 1.2) * h * h;
      }
      for (let r = 0; r < 6; r++)
        for (let i = 1; i < n; i++) {
          v.copy(p[i]).sub(p[i - 1]);
          const l = v.length() || 1e-6;
          v.multiplyScalar((l - seg) / l);
          if (i > 1) {
            p[i].addScaledVector(v, -0.5);
            p[i - 1].addScaledVector(v, 0.5);
          } else p[i].sub(v);
        }
      for (let i = 0; i < n; i++) {
        v.copy(p[Math.min(n - 1, i + 1)])
          .sub(p[Math.max(0, i - 1)])
          .normalize();
        side.copy(across).addScaledVector(v, -across.dot(v)).normalize();
        face.crossVectors(v, side).normalize();
        const w = width * (0.45 + 0.55 * Math.min(1, i / 3)) * (i === n - 1 ? 0.55 : 1) * 0.5;
        for (const s of [0, 1]) {
          const k = i * 2 + s,
            q = s ? w : -w;
          pos.setXYZ(k, p[i].x + side.x * q, p[i].y + side.y * q, p[i].z + side.z * q);
          nor.setXYZ(k, face.x, face.y, face.z);
        }
      }
      pos.needsUpdate = nor.needsUpdate = true;
    },
  };
}
export function dress(hero, start = 'einklang') {
  const mats = [];
  hero.vrm.scene.traverse((o) => {
    if (o.isMesh) for (const m of [o.material].flat()) if (!mats.includes(m)) mats.push(m);
  });
  for (const m of mats) {
    m.color?.multiplyScalar(LIGHT);
    m.shadeColorFactor?.multiplyScalar(LIGHT * 0.86);
    if (m.rimLightingMixFactor !== undefined) m.rimLightingMixFactor = 1;
  }
  const looks = mats
      .map((m) => ({
        m,
        kind: PARTS.find(([n]) => m.name.includes(n) && m.name.includes('N00') && !m.name.includes('FACE'))?.[1],
        map: m.map,
        shade: m.shadeMultiplyTexture,
      }))
      .filter((l) => l.kind && l.map),
    cache = new Map(),
    white = toon({ brush: 0.08, key: 'kleid' }),
    cloth = toon({ brush: 0.08, side: THREE.DoubleSide, key: 'schal' }),
    scene = hero.vrm.scene,
    joint = Object.fromEntries(hero.joints.map((j) => [j.name, j])),
    mounts = new Map();
  let gear = [],
    tails = null,
    time = 0,
    path = start;
  const mount = (name) => {
      if (!mounts.has(name)) {
        const g = new THREE.Group();
        scene.add(g);
        mounts.set(name, g);
      }
      return mounts.get(name);
    },
    wear = (name, kit) => {
      const m = kit.mesh(white);
      m.castShadow = true;
      mount(name).add(m);
      gear.push(m);
    };
  const follow = () => {
    scene.updateWorldMatrix(true, false);
    for (const [name, g] of mounts) {
      g.position.copy(scene.worldToLocal(hero.vrm.humanoid.getRawBoneNode(name).getWorldPosition(new THREE.Vector3())));
      g.quaternion.copy(joint[name].world);
    }
  };
  const build = (c) => {
    for (const m of gear) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    gear = [];
    const s = new Kit();
    s.add(
      new THREE.TorusGeometry(0.068, 0.029, 9, 26),
      c.scarf,
      at(0, 0.004, 0.012, 0, [1.06, 1.02, 1], Math.PI / 2 - 0.22),
    );
    s.add(
      new THREE.TorusGeometry(0.074, 0.021, 8, 26),
      c.scarf,
      at(0, -0.026, 0.016, 0, [1.08, 1.05, 1], Math.PI / 2 - 0.38),
    );
    s.add(new THREE.SphereGeometry(0.027, 12, 9), c.scarf, at(-0.045, -0.012, -0.062));
    wear('neck', s);
    const b = new Kit();
    b.add(new THREE.TorusGeometry(0.128, 0.027, 8, 30), c.sash, at(0, 0.055, 0.006, 0, [1.08, 0.86, 1.5], Math.PI / 2));
    b.add(new THREE.SphereGeometry(0.028, 10, 8), c.sash, at(0.115, 0.052, 0.082));
    b.box(0.05, 0.2, 0.01, c.sash, at(0.132, -0.045, 0.09, 0.6, 1, 0.05, 0.12));
    b.box(0.04, 0.15, 0.01, c.scarf, at(0.106, -0.025, 0.104, 0.45, 1, 0.08, -0.06));
    b.cyl(0.013, 0.028, 0.04, c.metal, at(-0.118, -0.012, 0.09), 0.15, 14);
    b.add(new THREE.TorusGeometry(0.028, 0.005, 6, 16), c.metal, at(-0.118, -0.031, 0.09, 0, 1, Math.PI / 2));
    wear('hips', b);
    for (const [side, q] of [
      ['left', 1],
      ['right', -1],
    ]) {
      const w = new Kit();
      for (let i = 0; i < 7; i++)
        w.add(
          new THREE.TorusGeometry(0.047 - i * 0.0012, 0.0095, 7, 20),
          i === 0 ? c.scarf : c.wrap,
          at(q * (0.1 + i * 0.0135), 0, 0, Math.PI / 2, 1, i % 2 ? 0.12 : -0.1),
        );
      wear(`${side}LowerArm`, w);
      const l = new Kit();
      for (let i = 0; i < 14; i++)
        l.add(
          new THREE.TorusGeometry(0.057 - i * 0.0006, 0.0105, 7, 22),
          i === 0 ? c.scarf : c.wrap,
          at(0, -0.15 - i * 0.0142, -0.012, 0, [1, 1.12, 1], Math.PI / 2 + (i % 2 ? 0.09 : -0.07)),
        );
      wear(`${side}LowerLeg`, l);
    }
    const k = new Kit();
    k.add(new THREE.SphereGeometry(0.013, 10, 8), c.metal, at(0.092, 0.13, 0.022));
    for (const [a, col] of [
      [0.35, c.scarf],
      [0.85, c.stripe],
    ])
      k.tris(
        [
          0.094,
          0.13,
          0.015,
          0.108 + a * 0.012,
          0.13 + a * 0.05,
          -0.035,
          0.1,
          0.11 + a * 0.05,
          -0.03,
          0.094,
          0.13,
          0.015,
          0.1,
          0.11 + a * 0.05,
          -0.03,
          0.108 + a * 0.012,
          0.13 + a * 0.05,
          -0.035,
        ],
        col,
      );
    wear('head', k);
    cloth.color.set(c.scarf);
  };
  tails = [ribbon(0.82, 0.105, cloth), ribbon(0.64, 0.09, cloth)];
  for (const t of tails) scene.add(t.mesh);
  const anchor = new THREE.Vector3(),
    across = new THREE.Vector3(),
    wind = new THREE.Vector3();
  const api = {
    get path() {
      return path;
    },
    set(name) {
      path = name;
      const c = PATHS[name];
      looks.forEach((l, i) => {
        const id = `${name}|${i}`;
        if (!cache.has(id)) cache.set(id, dyed(l.map, l.kind, c));
        const t = cache.get(id);
        l.m.map = t;
        if (l.shade) l.m.shadeMultiplyTexture = t;
        l.m.needsUpdate = true;
      });
      build(c);
    },
    update(dt, speed = 0) {
      time += dt;
      follow();
      const g = mount('neck');
      wind.set(0, 0, -speed * 1.5);
      across.set(1, 0, 0).applyQuaternion(g.quaternion);
      tails.forEach((t, i) => {
        anchor
          .set(-0.05 + i * 0.022, -0.012, -0.07)
          .applyQuaternion(g.quaternion)
          .add(g.position);
        t.step(dt, anchor, across, wind, time, i * 1.9);
      });
    },
    dispose() {
      for (const m of gear) m.geometry.dispose();
      for (const t of tails) t.mesh.geometry.dispose();
      for (const t of cache.values()) t.dispose();
      white.dispose();
      cloth.dispose();
    },
  };
  api.set(start);
  return api;
}
