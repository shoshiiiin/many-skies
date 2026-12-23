// Visuals for the abilities: lightning, wind orb, whirlwind, roots, sky rock, anchor. All from fixed pools.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, U } from '../toon.js';
import { NOISE_GLSL, makeRandom } from '../noise.js';
import { MAGIC } from '../palette/magic.js';
const glow = (
  fragmentShader,
  uniforms = {},
  vert = 'varying vec2 v; varying vec3 n,p; void main(){ v=uv; vec4 e=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); p=-e.xyz; gl_Position=projectionMatrix*e; }',
) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, k: { value: 0 }, ...uniforms },
    vertexShader: vert,
    fragmentShader: `varying vec2 v; varying vec3 n,p; uniform float uTime,k; ${NOISE_GLSL} ${fragmentShader}`,
  });
export function createProps3d(scene) {
  const group = new THREE.Group(),
    r = makeRandom(4);
  scene.add(group);
  const add = (m) => {
    m.visible = false;
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  const zig = () => {
    const pos = [];
    let x = 0,
      z = 0;
    const pts = [[0, 0, 0]];
    for (let i = 1; i <= 14; i++) {
      x = (r() - 0.5) * 3.4 * (i / 14 + 0.25);
      z = (r() - 0.5) * 3.4 * (i / 14 + 0.25);
      pts.push([x, i * 2.6, z]);
    }
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
    ])
      for (let i = 0; i < 14; i++) {
        const [a, b] = [pts[i], pts[i + 1]],
          q = 0.17 + 0.012 * i;
        pos.push(
          a[0] - dx * q,
          a[1],
          a[2] - dz * q,
          a[0] + dx * q,
          a[1],
          a[2] + dz * q,
          b[0] + dx * q,
          b[1],
          b[2] + dz * q,
          a[0] - dx * q,
          a[1],
          a[2] - dz * q,
          b[0] + dx * q,
          b[1],
          b[2] + dz * q,
          b[0] - dx * q,
          b[1],
          b[2] - dz * q,
        );
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return g;
  };
  const bolts = Array.from({ length: 7 }, () => ({
    m: add(
      new THREE.Mesh(
        zig(),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(MAGIC.thunder.bolt).multiplyScalar(4),
          transparent: true,
          side: THREE.DoubleSide,
        }),
      ),
    ),
    t: 1,
  }));
  let nb = 0;
  const orb = add(
    new THREE.Mesh(
      new THREE.SphereGeometry(1, 36, 24),
      glow(
        'void main(){ float r=1.-max(dot(normalize(n),normalize(p)),0.), s=vn(vec2(v.x*18.+v.y*9.-uTime*14.,v.y*7.)); vec3 c=mix(vec3(.35,1.5,1.25),vec3(1.8,2.1,2.),smoothstep(.45,.75,s)); gl_FragColor=vec4(c,.25+.6*smoothstep(.45,.7,s)+.5*r*r); }',
      ),
    ),
  );
  const storm = add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(5.4, 1.9, 9, 48, 12, true).translate(0, 4.5, 0),
      glow(
        'void main(){ float s=vn(vec2(v.x*22.+v.y*7.+uTime*8.,v.y*6.-uTime*1.5)), q=smoothstep(.5,.72,s); gl_FragColor=vec4(mix(vec3(.4,.95,.85),vec3(1.4,1.6,1.5),q),k*(.1+.75*q)*smoothstep(0.,.12,v.y)*smoothstep(1.,.65,v.y)); }',
      ),
    ),
  );
  const rootKit = new Kit();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r() * 0.5,
      high = i ? 1.2 + r() * 1.3 : 3.1,
      wide = i ? 0.75 : 0.05,
      bend = (r() - 0.5) * 1.7;
    let p = [Math.sin(a) * wide, -0.4, Math.cos(a) * wide],
      q = 0.3;
    for (let k = 1; k <= 6; k++) {
      const u = k / 6,
        c = a + bend * u,
        w = wide * (1 + Math.sin(u * 3.1) * 0.55 - u * 0.75) + Math.sin(u * 5 + i) * 0.13,
        n = [Math.sin(c) * w, -0.4 + (high + 0.4) * u, Math.cos(c) * w],
        z = 0.3 * (1 - u) ** 0.8 + 0.012;
      rootKit.rod(p, n, q, k % 2 ? MAGIC.root.barkDark : MAGIC.root.barkLight, z);
      p = n;
      q = z;
    }
    if (i % 2)
      for (const k of [0.4, 0.7])
        rootKit.add(
          new THREE.SphereGeometry(0.12, 8, 6),
          MAGIC.root.leaf,
          at(Math.sin(a + bend * k) * wide * 1.3, high * k, Math.cos(a + bend * k) * wide * 1.3, a, [1.7, 0.4, 1]),
        );
  }
  const rootGeo = rootKit.build(),
    wood = toon({ brush: 0.3, key: 'wurzel' }),
    roots = Array.from({ length: 10 }, () => ({ m: add(new THREE.Mesh(rootGeo, wood)), t: 9 }));
  let nr = 0;
  const rockKit = new Kit(),
    ico = new THREE.IcosahedronGeometry(2.6, 2),
    q = ico.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const f = 0.82 + 0.3 * Math.abs(Math.sin(q.getX(i) * 2.1 + q.getY(i) * 1.7) * Math.cos(q.getZ(i) * 2.3));
    q.setXYZ(i, q.getX(i) * f, q.getY(i) * f, q.getZ(i) * f);
  }
  ico.computeVertexNormals();
  rockKit.add(ico, MAGIC.moon.rock, at(0, 0, 0));
  const rock = add(
    rockKit.mesh(
      toon({
        brush: 0.35,
        key: 'brocken',
        fEnd: 'outgoingLight+=vec3(.7,.8,1.9)*smoothstep(.56,.66,vn(vWp.xy*1.6+vWp.z))*.9;',
      }),
    ),
  );
  const flag = new Kit();
  flag.rod([0, 0, 0], [0, 1.9, 0], 0.035, MAGIC.anchor.pole);
  flag.tris([0, 1.85, 0, 0.75, 1.5, 0, 0, 1.1, 0, 0, 1.85, 0, 0, 1.1, 0, 0.75, 1.5, 0], MAGIC.anchor.gold);
  flag.add(new THREE.TorusGeometry(0.5, 0.03, 6, 30), MAGIC.anchor.gold, at(0, 0.05, 0, 0, 1, Math.PI / 2), 1.5);
  const anchor = add(flag.mesh(toon({ brush: 0.05, key: 'anker', side: THREE.DoubleSide })));
  return {
    bolt(p) {
      const b = bolts[(nb = (nb + 1) % bolts.length)];
      b.t = 0;
      b.m.position.copy(p);
      b.m.rotation.y = Math.random() * 6;
      b.m.visible = true;
    },
    orb(p, s = 1) {
      orb.visible = !!p;
      if (p) {
        orb.position.copy(p);
        orb.scale.setScalar(s);
      }
    },
    storm(p, k = 0) {
      storm.visible = !!p;
      if (p) {
        storm.position.copy(p);
        storm.material.uniforms.k.value = k;
      }
    },
    root(p, yaw) {
      const o = roots[(nr = (nr + 1) % roots.length)];
      o.t = 0;
      o.s = 0.75 + Math.random() * 0.5;
      o.m.position.copy(p);
      o.m.rotation.y = yaw;
      o.m.visible = true;
    },
    rock(p, spin = 0) {
      rock.visible = !!p;
      if (p) {
        rock.position.copy(p);
        rock.rotation.set(spin * 2, spin * 3, 0);
      }
    },
    anchor(p) {
      anchor.visible = !!p;
      if (p) anchor.position.copy(p);
    },
    clear() {
      for (const m of group.children) m.visible = false;
    },
    update(dt) {
      for (const b of bolts) {
        if (!b.m.visible) continue;
        b.t += dt;
        b.m.material.opacity = Math.max(0, 1 - b.t * 4) * (Math.sin(b.t * 90) > -0.3 ? 1 : 0.4);
        b.m.visible = b.t < 0.25;
      }
      for (const o of roots) {
        if (!o.m.visible) continue;
        o.t += dt;
        const k = Math.min(1, o.t * 9) * Math.min(1, Math.max(0, 1.7 - o.t) * 4);
        o.m.scale.set(o.s ?? 1, Math.max(0.01, k * (o.s ?? 1)), o.s ?? 1);
        o.m.visible = o.t < 1.7;
      }
      anchor.rotation.y += dt;
    },
  };
}
