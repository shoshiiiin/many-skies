// Combat effects: shards, shockwaves, strike arcs, warning circles, lights. Everything comes from fixed pools; nothing new is created during combat.
import * as THREE from 'three';
import { clamp } from '../noise.js';
import { FIGHT } from '../palette/fight.js';
const RING_FS =
    'varying vec2 v; uniform float k; uniform vec3 c; void main(){ float d=length(v), a=atan(v.y,v.x), e=.88+.04*sin(a*7.)+.03*sin(a*17.), w=.18*(1.-k); float s=smoothstep(e-w,e-w*.3,d)*smoothstep(e+.02,e,d); gl_FragColor=vec4(c,s*(1.-k)); }',
  V = 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const glowing = (fragmentShader, uniforms = {}) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { k: { value: 0 }, c: { value: new THREE.Color() }, ...uniforms },
    vertexShader: V,
    fragmentShader,
  });
export function createEffects(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const pool = (n, make) => {
    const list = Array.from({ length: n }, () => {
      const m = make();
      m.visible = false;
      m.frustumCulled = false;
      group.add(m);
      return { m, t: 9, life: 1 };
    });
    let i = 0;
    return { list, next: () => list[(i = (i + 1) % n)] };
  };
  const rings = pool(12, () => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowing(RING_FS))),
    arcs = pool(
      6,
      () =>
        new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          glowing(
            'varying vec2 v; uniform float k; uniform vec3 c; void main(){ float d=length(v), a=atan(v.y,v.x)/3.14159, h=1.4-k*2.6; float s=smoothstep(.0,.35,a-h)*smoothstep(1.,.5,a-h+k*.4); float w=smoothstep(.55,.78,d)*smoothstep(1.,.93,d); gl_FragColor=vec4(mix(c,vec3(3.),smoothstep(.86,.95,d)*.6),s*w*(1.-k*k)); }',
          ),
        ),
    );
  const marks = pool(10, () => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
        glowing(
          'varying vec2 v; uniform float k; uniform vec3 c; void main(){ float d=length(v); float edge=smoothstep(.93,.96,d)*smoothstep(1.,.98,d); float fill=smoothstep(k,k-.05,d)*.4+smoothstep(.07,.0,abs(d-k))*.8; gl_FragColor=vec4(c,(edge+fill)*step(d,1.)); }',
        ),
      );
      m.renderOrder = 3;
      return m;
    }),
    strips = pool(9, () => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
        glowing(
          'varying vec2 v; uniform float k; uniform vec3 c; void main(){ float x=abs(v.x), y=v.y*.5+.5; float edge=smoothstep(.8,.92,x)*smoothstep(1.,.97,x); float run=smoothstep(k,k-.12,y)*.42+smoothstep(.05,.0,abs(y-k))*.7; gl_FragColor=vec4(c,(edge+run*(1.-x*.4))*smoothstep(1.,.96,abs(v.y))); }',
        ),
      );
      m.renderOrder = 3;
      return m;
    }),
    stars = pool(
      5,
      () =>
        new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          glowing(
            'varying vec2 v; uniform float k; uniform vec3 c; void main(){ vec2 q=abs(v); float s=smoothstep(.06,.0,q.x*q.y*8.)*smoothstep(1.,.1,length(v)); gl_FragColor=vec4(c*2.,s*sin(k*3.14159)); }',
          ),
        ),
    );
  const N = 420,
    bits = {
      tri: new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.13), new THREE.MeshBasicMaterial(), N),
      list: Array.from({ length: N }, () => ({ t: 9, life: 1 })),
      i: 0,
    };
  bits.tri.frustumCulled = false;
  group.add(bits.tri);
  for (let i = 0; i < N; i++) bits.tri.setColorAt(i, new THREE.Color(FIGHT.bits.blank));
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    S = new THREE.Vector3(),
    P = new THREE.Vector3(),
    col = new THREE.Color();
  const start = (p, at, life, color, power) => {
    const q = p.next();
    q.t = 0;
    q.life = life;
    q.m.position.copy(at);
    q.m.material.uniforms.c.value.set(color).multiplyScalar(power);
    q.m.material.uniforms.k.value = 0;
    return q;
  };
  return {
    ring(at, size, color, { life = 0.6, flat = true, power = 1.8 } = {}) {
      const q = start(rings, at, life, color, power);
      q.size = size;
      q.flat = flat;
    },
    arc(at, yaw, tilt, size, color, life = 0.24) {
      const q = start(arcs, at, life, color, 2.2);
      q.m.rotation.set(-Math.PI / 2 + tilt, yaw, 0, 'YXZ');
      q.m.scale.setScalar(size);
    },
    /** Warning circle that fills up; the blow lands when it is full. */
    mark(at, radius, life, color) {
      const q = start(marks, at, life, color, 1.6);
      q.m.scale.setScalar(radius);
      return q;
    },
    /** Warning strip for a straight slash: center, direction, length, width. */
    strip(at, yaw, length, width, life, color) {
      const q = start(strips, at, life, color, 1.7);
      q.m.rotation.y = yaw;
      q.m.scale.set(width / 2, 1, length / 2);
      return q;
    },
    star(at, size, color) {
      const q = start(stars, at, 0.34, color, 1.5);
      q.size = size;
    },
    burst(
      at,
      { n = 16, color = FIGHT.bits.ink, glow = 1, speed = 6, up = 3, g = 9, life = 0.9, size = 1, dir = null } = {},
    ) {
      for (let i = 0; i < n; i++) {
        const p = bits.list[(bits.i = (bits.i + 1) % N)],
          a = Math.random() * 6.283,
          v = speed * (0.25 + Math.random());
        Object.assign(p, {
          t: 0,
          life: life * (0.6 + Math.random() * 0.6),
          x: at.x,
          y: at.y,
          z: at.z,
          vx: Math.cos(a) * v + (dir ? dir.x * speed : 0),
          vy: up * (Math.random() * 1.4 - 0.2),
          vz: Math.sin(a) * v + (dir ? dir.z * speed : 0),
          g,
          size: size * (0.4 + Math.random()),
          r: Math.random() * 14,
        });
        bits.tri.setColorAt(bits.i, col.set(color).multiplyScalar(glow));
      }
      bits.tri.instanceColor.needsUpdate = true;
    },
    clear() {
      for (const p of [rings, arcs, marks, stars, strips]) for (const q of p.list) q.t = q.life + 1;
    },
    update(dt, camera) {
      for (const [p, kind] of [
        [rings, 0],
        [arcs, 1],
        [marks, 2],
        [stars, 3],
        [strips, 4],
      ])
        for (const q of p.list) {
          q.t += dt;
          const k = clamp(q.t / q.life);
          q.m.visible = k < 1;
          if (!q.m.visible) continue;
          q.m.material.uniforms.k.value = k;
          if (kind === 0) {
            q.m.scale.setScalar(0.2 + q.size * (1 - (1 - k) ** 3));
            if (q.flat) q.m.rotation.set(-Math.PI / 2, 0, 0);
            else q.m.quaternion.copy(camera.quaternion);
          }
          if (kind === 3) {
            q.m.quaternion.copy(camera.quaternion);
            q.m.scale.setScalar(q.size * (0.6 + k * 0.6));
          }
        }
      bits.list.forEach((p, i) => {
        p.t += dt;
        const on = p.t < p.life,
          t = p.t,
          d = on ? (1 - Math.exp(-2.2 * t)) / 2.2 : 0;
        if (on) {
          P.set(p.x + p.vx * d, p.y + p.vy * d - (p.g * t * t) / 2, p.z + p.vz * d);
          E.set(p.r * t, p.r * 0.7 * t, p.r * t * 1.3);
          M.compose(P, Q.setFromEuler(E), S.setScalar(p.size * (1 - (t / p.life) ** 2)));
        } else M.makeScale(0, 0, 0);
        bits.tri.setMatrixAt(i, M);
      });
      bits.tri.instanceMatrix.needsUpdate = true;
    },
  };
}
