// The "Paper Dragon" technique: paper kites gather into a long body, circle the hero and shoot off.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, U } from '../toon.js';
import { makeRandom, clamp, smooth } from '../noise.js';
import { SCENE } from '../palette/scene.js';
const SEGMENTS = 26,
  GAP = 0.36,
  UP = new THREE.Vector3(0, 1, 0);
/** Path: circles around the hero, then spiraling to the enemy, then up into the sky. */
function buildPath(from, to) {
  const p = [],
    turns = 2.35,
    n = 40,
    a0 = Math.PI * 0.5 - turns * Math.PI * 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = a0 + turns * Math.PI * 2 * t,
      r = 2.4 - 0.85 * t;
    p.push(
      new THREE.Vector3(
        from.x + Math.cos(a) * r,
        from.y + 0.1 + 2.15 * t + 0.12 * Math.sin(a * 2),
        from.z + Math.sin(a) * r,
      ),
    );
  }
  const coil = p.length - 1;
  const start = p[p.length - 1].clone();
  for (let i = 1; i <= 12; i++) {
    const t = i / 12,
      a = t * 9,
      r = 0.55 * Math.sin(Math.PI * t);
    p.push(
      new THREE.Vector3(
        start.x + (to.x - start.x) * t,
        start.y + (to.y - start.y) * t + Math.cos(a) * r * 0.6,
        start.z + (to.z - start.z) * smooth(0, 0.6, t) + Math.sin(a) * r,
      ),
    );
  }
  const hit = p.length - 1;
  for (let i = 1; i <= 26; i++) {
    const t = i / 26,
      a = t * 8.5;
    p.push(
      new THREE.Vector3(
        to.x + 3 + 10 * t + Math.sin(a) * (2 + 5 * t),
        to.y + 1.2 * i ** 0.9 + 9 * t * t,
        to.z - 26 * t * t + (1 - Math.cos(a)) * (1.5 + 3 * t),
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(p, false, 'centripetal');
  curve.arcLengthDivisions = 1600;
  const L = curve.getLengths(1600),
    len = (i) => L[Math.round((i / (p.length - 1)) * 1600)];
  return { curve, total: L[1600], coil: len(coil), hit: len(hit) };
}
export function dragonHead() {
  const k = new Kit(),
    red = SCENE.dragon.red,
    cream = SCENE.dragon.cream,
    gold = SCENE.dragon.gold,
    e = 0.35,
    tri = (c, ...pts) => {
      for (const s of [1, -1]) {
        const q = pts.map(([x, y, z]) => [x * s, y, z]);
        k.tris(s > 0 ? q.flat() : [...q[0], ...q[2], ...q[1]], c);
      }
    };
  tri(red, [0, 0.2, -0.3], [0.24, 0.1, -0.1], [0, 0.27, 0.05]);
  tri(red, [0, 0.27, 0.05], [0.24, 0.1, -0.1], [0.17, 0.12, 0.26]);
  tri(red, [0, 0.27, 0.05], [0.17, 0.12, 0.26], [0, 0.17, 0.36]);
  tri(cream, [0, 0.17, 0.36], [0.17, 0.12, 0.26], [0.13, 0.08, 0.72]);
  tri(cream, [0, 0.17, 0.36], [0.13, 0.08, 0.72], [0, 0.13, 0.78]);
  tri(red, [0.24, 0.1, -0.1], [0.2, -0.03, 0.02], [0.17, 0.12, 0.26]);
  tri(red, [0.17, 0.12, 0.26], [0.2, -0.03, 0.02], [0.13, 0.0, 0.7]);
  tri(red, [0.17, 0.12, 0.26], [0.13, 0.0, 0.7], [0.13, 0.08, 0.72]);
  tri(gold, [0, 0.13, 0.78], [0.13, 0.08, 0.72], [0, 0.02, 0.8]);
  tri(gold, [0.13, 0.08, 0.72], [0.13, 0, 0.7], [0, 0.02, 0.8]);
  tri(SCENE.dragon.shade, [0, -0.02, 0], [0.13, 0, 0.7], [0.2, -0.03, 0.02]);
  tri(SCENE.dragon.shade, [0, -0.02, 0], [0, 0.02, 0.8], [0.13, 0, 0.7]);
  tri(SCENE.dragon.shade, [0, -0.06, 0], [0.17, -0.06, 0.02], [0.1, -0.12, 0.6]);
  tri(SCENE.dragon.shade, [0, -0.06, 0], [0.1, -0.12, 0.6], [0, -0.12, 0.66]);
  tri(cream, [0, -0.17, 0.02], [0.1, -0.12, 0.6], [0.17, -0.06, 0.02]);
  tri(cream, [0, -0.17, 0.02], [0, -0.12, 0.66], [0.1, -0.12, 0.6]);
  tri(red, [0, -0.02, 0], [0.2, -0.03, 0.02], [0.17, -0.06, 0.02]);
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      k.add(
        new THREE.ConeGeometry(0.02, 0.085, 5),
        SCENE.dragon.tooth,
        at(s * (0.135 - i * 0.004), -0.03, 0.64 - i * 0.13, 0, 1, Math.PI),
        e,
      );
    }
  for (const s of [-1, 1]) {
    k.add(new THREE.SphereGeometry(0.042, 12, 8), SCENE.dragon.eye, at(s * 0.17, 0.135, 0.2, 0, [0.6, 0.8, 1.2]), 5);
    let p = [s * 0.1, 0.22, -0.08];
    for (let i = 0; i < 5; i++) {
      const q = [p[0] + s * (0.05 + i * 0.012), p[1] + 0.1 - i * 0.008, p[2] - 0.1 - i * 0.02];
      k.rod(p, q, 0.034 - i * 0.006, gold, 0.028 - i * 0.006);
      p = q;
    }
    for (let i = 0; i < 5; i++) {
      const y = 0.14 - i * 0.06;
      k.tris(
        [s * 0.2, y + 0.05, -0.06, s * (0.44 - i * 0.03), y + 0.12 - i * 0.05, -0.42, s * 0.16, y - 0.04, -0.1],
        i % 2 ? gold : cream,
      );
      k.tris(
        [s * 0.2, y + 0.05, -0.06, s * 0.16, y - 0.04, -0.1, s * (0.44 - i * 0.03), y + 0.12 - i * 0.05, -0.42],
        i % 2 ? gold : cream,
      );
    }
  }
  return k;
}
export function kitePiece() {
  const g = new Kit(),
    put = (c, a, b, d) => {
      g.tris([...a, ...b, ...d], c);
      g.tris([...a, ...d, ...b], c);
    };
  const T = [0, 0.05, 0.34],
    B = [0, 0.05, -0.44],
    L = [-0.42, -0.05, 0],
    R = [0.42, -0.05, 0],
    C = [0, 0.13, 0.02];
  put(SCENE.kite.paper, C, T, R);
  put(SCENE.kite.paperShade, C, R, B);
  put(SCENE.kite.paper, C, L, T);
  put(SCENE.kite.paperShade, C, B, L);
  for (const s of [-1, 1]) put(SCENE.kite.paper, [s * 0.4, -0.05, 0], [s * 0.62, -0.09, -0.3], [s * 0.34, -0.05, -0.1]);
  put(SCENE.kite.paper, [0, 0.05, -0.4], [0.07, 0.04, -0.66], [-0.07, 0.04, -0.66]);
  put(SCENE.kite.paper, [0, 0.06, 0.24], [0, 0.42, -0.16], [0, 0.06, -0.34]);
  put(SCENE.kite.paperFin, [0, 0.0, 0.16], [0, -0.2, -0.08], [0, 0.0, -0.26]);
  return g;
}
export function createTechnique(group, from, to) {
  const path = buildPath(from, to),
    glow = toon({
      side: THREE.DoubleSide,
      key: 'papier',
      brush: 0.05,
      uniforms: { uHot: { value: 0.5 } },
      fDecl: 'uniform float uHot;',
      fEnd: 'outgoingLight+=diffuseColor.rgb*vec3(1.,.78,.5)*uHot;',
    }),
    head = dragonHead().mesh(glow),
    body = new THREE.InstancedMesh(kitePiece().build(), glow, SEGMENTS),
    M = new THREE.Matrix4(),
    pos = new THREE.Vector3(),
    tan = new THREE.Vector3(),
    X = new THREE.Vector3(),
    Y = new THREE.Vector3(),
    scale = new THREE.Vector3(),
    Q = new THREE.Quaternion(),
    tones = SCENE.dragon.body;
  head.scale.setScalar(1.25);
  for (let i = 0; i < SEGMENTS; i++) body.setColorAt(i, new THREE.Color(tones[i % 4]));
  body.frustumCulled = head.frustumCulled = false;
  body.castShadow = true;
  group.add(head, body);
  const frame = (d, roll) => {
    const u = clamp(d / path.total, 0, 0.9999);
    path.curve.getPointAt(u, pos);
    path.curve.getTangentAt(u, tan);
    X.crossVectors(UP, tan).normalize();
    Y.crossVectors(tan, X);
    if (roll) {
      X.applyAxisAngle(tan, roll);
      Y.applyAxisAngle(tan, roll);
    }
    M.makeBasis(X, Y, tan);
    Q.setFromRotationMatrix(M);
  };
  // Wind streaks along the path
  const uHead = { value: -9 },
    uPower = { value: 0 },
    sp = [],
    ss = [],
    sw = [],
    si = [],
    N = 420,
    STR = 7,
    r = makeRandom(9),
    c = new THREE.Vector3();
  for (let s = 0; s < STR; s++) {
    const base = sp.length / 3,
      ph = (s / STR) * 6.283,
      rad = 0.35 + r() * 0.55;
    for (let i = 0; i <= N; i++) {
      const d = (i / N) * path.total;
      frame(d, 0);
      const a = ph + d * (1.5 + s * 0.07),
        w = 0.03 + r() * 0.0 + 0.03 * (s % 3);
      for (const q of [-1, 1]) {
        const b = a + (q * w) / rad;
        c.copy(pos)
          .addScaledVector(X, Math.cos(b) * rad)
          .addScaledVector(Y, Math.sin(b) * rad);
        sp.push(c.x, c.y, c.z);
        ss.push(d, s);
        sw.push(q);
      }
      if (i < N) {
        const v = base + i * 2;
        si.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute('along', new THREE.Float32BufferAttribute(ss, 2));
  sg.setAttribute('q', new THREE.Float32BufferAttribute(sw, 1));
  sg.setIndex(si);
  const strokes = new THREE.Mesh(
    sg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uHead, uPower, uTime: U.uTime },
      vertexShader:
        'attribute vec2 along; attribute float q; varying vec2 vS; varying float vQ; void main(){ vS=along; vQ=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 vS; varying float vQ; uniform float uHead,uPower,uTime; void main(){ float d=uHead-vS.x+sin(vS.y*7.)*.5, L=3.2+2.*fract(vS.y*.37); float a=smoothstep(0.,.25,d)*smoothstep(L,L*.2,d); float w=1.-smoothstep(a*.75,a*.75+.25,abs(vQ)); gl_FragColor=vec4(mix(vec3(1.,.55,.22),vec3(1.4,1.25,1.),a)*1.5,a*w*uPower); }',
    }),
  );
  strokes.frustumCulled = false;
  group.add(strokes);
  // Loose paper kites: fly in while gathering, rain down at the end
  const COUNT = 80,
    loose = new THREE.InstancedMesh(
      body.geometry,
      toon({
        side: THREE.DoubleSide,
        key: 'lose',
        brush: 0.05,
        fEnd: 'outgoingLight+=diffuseColor.rgb*vec3(1.,.72,.45)*.35;',
      }),
      COUNT,
    ),
    seeds = Array.from({ length: COUNT }, (_, i) => {
      loose.setColorAt(i, new THREE.Color(tones[i % 4]));
      return [r(), r(), r(), r()];
    });
  loose.frustumCulled = false;
  group.add(loose);
  const E = new THREE.Euler();
  return {
    path,
    update(headAt, gather, rain, power, time) {
      uHead.value = headAt;
      uPower.value = power;
      const shown = headAt > 0;
      head.visible = shown;
      if (shown) {
        frame(headAt, 0);
        head.position.copy(pos);
        head.quaternion.copy(Q);
      }
      for (let i = 0; i < SEGMENTS; i++) {
        const d = headAt - 0.42 - i * GAP;
        if (d < 0) {
          M.makeScale(0, 0, 0);
          body.setMatrixAt(i, M);
          continue;
        }
        frame(d, Math.sin(time * 7 - i * 0.55) * 0.35);
        const s = (1.0 - (i / SEGMENTS) * 0.66) * Math.min(1, d * 2.5) * (i < 2 ? 0.8 : 1);
        pos.addScaledVector(Y, Math.sin(time * 9 - i * 0.6) * 0.05);
        body.setMatrixAt(i, M.compose(pos, Q, scale.setScalar(s)));
      }
      body.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < COUNT; i++) {
        const [a, b, q, s] = seeds[i];
        let size = 0;
        if (gather > 0 && gather < 1) {
          const t = clamp(gather * 1.5 - s * 0.5),
            far = (1 - t) ** 1.6,
            ang = a * 6.283 + t * 5 + far * 1.5,
            rad = 1.2 + far * (6 + b * 7);
          pos.set(
            from.x + Math.cos(ang) * rad,
            from.y + 0.4 + q * 2 + far * (b * 5 - 0.5),
            from.z + Math.sin(ang) * rad,
          );
          size = 0.42 * smooth(0, 0.15, t) * smooth(1, 0.8, t);
          E.set(time * 3 + a * 6, ang, time * 2 + b * 6);
        } else if (rain > 0) {
          const t = rain - s * 1.6;
          if (t > 0) {
            pos.set(
              to.x - 7 + a * 15 + Math.sin(time * 1.1 + b * 6) * 0.7 - t * 0.5,
              to.y + 7 - t * (0.75 + q * 0.5),
              to.z - 6 + b * 11 + Math.cos(time * 0.9 + a * 6) * 0.6,
            );
            size = 0.34 * smooth(0, 0.5, t);
            E.set(Math.sin(time * 1.7 + a * 6) * 0.8, time * 0.7 + b * 6, Math.cos(time * 1.4 + q * 6) * 0.8);
          }
        }
        loose.setMatrixAt(i, M.compose(pos, Q.setFromEuler(E), scale.setScalar(size)));
      }
      loose.instanceMatrix.needsUpdate = true;
    },
  };
}
/** Impact: shockwaves, ink shards, flying tiles. All computed from time, so you can scrub back and forth. */
export function createImpact(group, at0, floor) {
  const r = makeRandom(23),
    parts = [],
    M = new THREE.Matrix4(),
    P = new THREE.Vector3(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    S = new THREE.Vector3(),
    make = (g, m, n) => {
      const q = new THREE.InstancedMesh(g, m, n);
      q.frustumCulled = false;
      q.castShadow = true;
      group.add(q);
      return q;
    };
  const inkGeo = new THREE.TetrahedronGeometry(0.13);
  const shards = make(inkGeo, new THREE.MeshBasicMaterial({ color: SCENE.impact.inkShard }), 190),
    embers = make(
      new THREE.OctahedronGeometry(0.03),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.9, 0.6) }),
      130,
    ),
    tg = new THREE.CylinderGeometry(0.125, 0.15, 0.5, 7, 1, false, 0, Math.PI),
    tiles = make(tg, new THREE.MeshToonMaterial({ color: SCENE.impact.roofTile, side: THREE.DoubleSide }), 26);
  for (const [mesh, speed, up, g, life, size] of [
    [shards, 9, 5, 7, 1.7, 1],
    [embers, 7, 5, 1.2, 2.6, 1],
    [tiles, 5, 7.5, 12, 1.8, 1],
  ])
    for (let i = 0; i < mesh.count; i++) {
      const a = r() * 6.283,
        v = speed * (0.25 + r());
      parts.push({
        mesh,
        i,
        v: [Math.cos(a) * v * 0.8 + speed * 0.55, up * (r() * 1.3 - 0.1), Math.sin(a) * v * 0.75],
        g,
        life: life * (0.6 + r() * 0.5),
        size: size * (0.4 + r()),
        spin: [r() * 14, r() * 14, r() * 14],
        y: mesh === tiles ? floor + 0.1 : at0.y - 0.7 + r() * 1.5,
      });
    }
  const rings = [
    [0, 7.5, 0.9],
    [0.05, 5, 0.6],
  ].map(([delay, size, life], i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { k: { value: 0 } },
        vertexShader:
          'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 v; uniform float k; void main(){ float d=length(v), a=atan(v.y,v.x), e=.86+.05*sin(a*7.)+.03*sin(a*17.), w=.16*(1.-k); float s=smoothstep(e-w,e-w*.3,d)*smoothstep(e+.02,e,d); gl_FragColor=vec4(vec3(1.8,1.25,.75),s*(1.-k)*(1.-k)); }',
      }),
    );
    m.position.copy(at0);
    if (i) m.rotation.y = Math.PI / 2;
    else {
      m.rotation.x = -Math.PI / 2;
      m.position.y = floor + 0.25;
    }
    group.add(m);
    return { m, delay, size, life };
  });
  return {
    update(t) {
      for (const q of rings) {
        const k = clamp((t - q.delay) / q.life);
        q.m.visible = t > q.delay && k < 1;
        const e = 1 - (1 - k) ** 3;
        q.m.scale.setScalar(0.3 + q.size * e);
        q.m.material.uniforms.k.value = k;
      }
      for (const p of parts) {
        const k = t / p.life,
          on = t > 0 && k < 1,
          drag = p.mesh === embers || p.mesh === shards ? (1 - Math.exp(-2.2 * t)) / 2.2 : t;
        P.set(at0.x + p.v[0] * drag, p.y + p.v[1] * drag - (p.g * t * t) / 2, at0.z + p.v[2] * drag);
        E.set(p.spin[0] * t, p.spin[1] * t, p.spin[2] * t);
        p.mesh.setMatrixAt(
          p.i,
          M.compose(P, Q.setFromEuler(E), S.setScalar(on ? p.size * (p.mesh === tiles ? 0.55 : 1 - k * k) : 0)),
        );
      }
      shards.visible = embers.visible = tiles.visible = t > 0;
      for (const m of [shards, embers, tiles]) m.instanceMatrix.needsUpdate = true;
    },
  };
}
