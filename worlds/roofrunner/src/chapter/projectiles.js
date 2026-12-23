// Things that fly: the hero's paper cranes, the enemies' ink balls, the big paper dragon.
import * as THREE from 'three';
import { toon } from '../toon.js';
import { dragonHead, kitePiece } from '../scene/technique.js';
import { SILVER } from './colors.js';
const CRANES = 36,
  ORBS = 24,
  BODY = 22,
  GAP = 0.42,
  UP = new THREE.Vector3(0, 1, 0),
  TINT = {
    glut: ['#ff5a2c', '#ffb23c', '#fff0d0'],
    stoss: ['#fff6e0', '#f2ab3a', '#ffffff'],
    schutz: ['#8fe0b0', '#e8fff0', '#cfe0ff'],
    mond: ['#ffffff', '#cfe0ff', '#a9c0ff'],
  };
export const tint = (body) => TINT[body];
export function createShots(scene, fx, hooks) {
  const paper = toon({
      side: THREE.DoubleSide,
      key: 'kranich',
      brush: 0.05,
      fEnd: 'outgoingLight+=diffuseColor.rgb*.75;',
    }),
    piece = kitePiece().build(),
    birds = new THREE.InstancedMesh(piece, paper, CRANES),
    body = new THREE.InstancedMesh(piece, paper, BODY),
    head = dragonHead().mesh(paper),
    ink = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.34, 2),
      new THREE.ShaderMaterial({
        vertexShader:
          'varying vec3 n,p; void main(){ vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.); n=normalize(normalMatrix*mat3(instanceMatrix)*normal); p=-q.xyz; gl_Position=projectionMatrix*q; }',
        fragmentShader:
          'varying vec3 n,p; void main(){ float r=1.-max(dot(normalize(n),normalize(p)),0.); gl_FragColor=vec4(mix(vec3(.02,.01,.04),vec3(1.9,.35,.9),smoothstep(.45,.9,r)),1.); }',
      }),
      ORBS,
    );
  for (const m of [birds, body, ink, head]) {
    m.frustumCulled = false;
    scene.add(m);
  }
  for (let i = 0; i < CRANES; i++) birds.setColorAt(i, new THREE.Color('#fff'));
  for (let i = 0; i < BODY; i++) body.setColorAt(i, new THREE.Color('#fff'));
  const cranes = Array.from({ length: CRANES }, () => ({ on: false })),
    orbs = Array.from({ length: ORBS }, () => ({ on: false })),
    D = { on: false, trail: [] },
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    X = new THREE.Vector3(),
    Y = new THREE.Vector3(),
    Z = new THREE.Vector3(),
    S = new THREE.Vector3(),
    aim = new THREE.Vector3(),
    col = new THREE.Color();
  let next = 0,
    clock = 0;
  const face = (dir, roll = 0) => {
    Z.copy(dir).normalize();
    X.crossVectors(UP, Z);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    Y.crossVectors(Z, X);
    if (roll) {
      X.applyAxisAngle(Z, roll);
      Y.applyAxisAngle(Z, roll);
    }
    return Q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  };
  const chest = (foe) => aim.set(foe.pos.x, foe.pos.y + 1.35 * (foe.big ?? 1), foe.pos.z),
    steer = (vel, to, from, speed, rate, dt) => {
      S.copy(to).sub(from);
      const l = S.length() || 1;
      S.multiplyScalar(speed / l);
      vel.lerp(S, 1 - Math.exp(-rate * dt));
      vel.setLength(speed);
    };
  return {
    crane(pos, vel, o) {
      const i = (next = (next + 1) % CRANES),
        c = cranes[i];
      Object.assign(c, {
        on: true,
        pos: pos.clone(),
        vel: vel.clone(),
        life: 1.7,
        speed: vel.length(),
        size: 0.62,
        turn: 7,
        seed: Math.random() * 6,
        spark: 0,
        tones: TINT.mond,
        ...o,
      });
      birds.setColorAt(i, col.set(c.tones[i % 3]));
      birds.instanceColor.needsUpdate = true;
    },
    orb(pos, vel, o) {
      const c = orbs.find((q) => !q.on);
      if (c)
        Object.assign(c, { on: true, pos: pos.clone(), vel: vel.clone(), life: 3.2, dmg: 9, turn: 1.1, size: 1, ...o });
    },
    dragon(pos, yaw, o) {
      Object.assign(D, {
        on: true,
        pos: pos.clone(),
        vel: new THREE.Vector3(-Math.sin(yaw) * 8, 13, -Math.cos(yaw) * 8),
        t: 0,
        yaw,
        hits: new Set(),
        trail: [pos.clone()],
        ...o,
      });
      for (let i = 0; i < BODY; i++) body.setColorAt(i, col.set(o.tones[i % 3]));
      body.instanceColor.needsUpdate = true;
    },
    get flying() {
      return D.on;
    },
    clearOrbs() {
      for (const o of orbs) o.on = false;
    },
    update(dt, foes, player) {
      clock += dt;
      for (const [i, c] of cranes.entries()) {
        if (!c.on) {
          birds.setMatrixAt(i, M.makeScale(0, 0, 0));
          continue;
        }
        c.life -= dt;
        if (c.target && !foes.open(c.target)) c.target = null;
        if (c.target) steer(c.vel, chest(c.target), c.pos, c.speed, c.turn, dt);
        c.pos.addScaledVector(c.vel, dt);
        c.spark -= dt;
        if (c.spark < 0) {
          c.spark = 0.045;
          fx.burst(c.pos, { n: 1, color: c.tones[1], glow: 1.6, speed: 0.6, up: 0.4, g: 0.6, life: 0.4, size: 0.42 });
        }
        const hit = foes.near(c.pos, c.reach ?? 1.05);
        if (hit) {
          c.on = false;
          hooks.struck(hit, c, c.vel);
        }
        if (c.life <= 0) c.on = false;
        birds.setMatrixAt(
          i,
          M.compose(c.pos, face(c.vel, Math.sin(clock * 16 + c.seed) * 0.7), S.setScalar(c.on ? c.size : 0)),
        );
      }
      birds.instanceMatrix.needsUpdate = true;
      for (const [i, c] of orbs.entries()) {
        if (!c.on) {
          ink.setMatrixAt(i, M.makeScale(0, 0, 0));
          continue;
        }
        c.life -= dt;
        aim.set(player.x, player.y + 1.1, player.z);
        if (c.turn) steer(c.vel, aim, c.pos, c.vel.length(), c.turn, dt);
        c.pos.addScaledVector(c.vel, dt);
        if (c.pos.distanceTo(aim) < 0.85) {
          const r = hooks.touched(c);
          if (r !== 'dodge') {
            c.on = false;
            fx.burst(c.pos, { n: 10, speed: 4 });
          }
        }
        if (c.life <= 0) {
          c.on = false;
          fx.burst(c.pos, { n: 5, speed: 2 });
        }
        const s = c.size * (1 + 0.14 * Math.sin(clock * 21 + i));
        ink.setMatrixAt(i, M.compose(c.pos, Q.identity(), S.set(s, c.size * (1 + 0.14 * Math.cos(clock * 17 + i)), s)));
      }
      ink.instanceMatrix.needsUpdate = true;
      head.visible = D.on;
      if (D.on) {
        D.t += dt;
        if (D.t < 0.42) {
          const a = D.yaw + Math.PI + D.t * 9;
          aim.set(player.x + Math.sin(a) * 2.2, player.y + 1.2 + D.t * 5, player.z + Math.cos(a) * 2.2);
          steer(D.vel, aim, D.pos, 17, 14, dt);
        } else {
          if (D.target && (!foes.open(D.target) || D.hits.has(D.target)))
            D.target = foes.open(D.last) && !D.hits.has(D.last) ? D.last : foes.nearest(D.pos, 20, D.hits);
          if (D.target) steer(D.vel, chest(D.target), D.pos, D.speed, 9, dt);
          else {
            aim
              .copy(D.pos)
              .addScaledVector(D.vel, 1)
              .setY(D.pos.y + 16);
            steer(D.vel, aim, D.pos, D.speed, 2.2, dt);
          }
        }
        D.pos.addScaledVector(D.vel, dt);
        for (const f of foes.around(D.pos, D.radius))
          if (!D.hits.has(f)) {
            D.hits.add(f);
            hooks.struck(f, D, D.vel);
          }
        D.trail.unshift(D.pos.clone());
        if (D.trail.length > 90) D.trail.pop();
        head.position.copy(D.pos);
        head.quaternion.copy(face(D.vel));
        const fade = Math.min(1, (3.1 - D.t) * 2.5);
        head.scale.setScalar(1.7 * fade);
        if (D.t > 3.1) D.on = false;
        fx.burst(D.pos, { n: 2, color: D.tones[1], glow: 2, speed: 1.4, up: 1, g: 1, life: 0.6, size: 0.6 });
        let j = 0,
          walked = 0;
        for (let i = 0; i < BODY; i++) {
          const want = 0.7 + i * GAP;
          while (j + 1 < D.trail.length && walked + D.trail[j].distanceTo(D.trail[j + 1]) < want) {
            walked += D.trail[j].distanceTo(D.trail[j + 1]);
            j++;
          }
          if (j + 1 >= D.trail.length) {
            body.setMatrixAt(i, M.makeScale(0, 0, 0));
            continue;
          }
          const a = D.trail[j],
            b = D.trail[j + 1],
            l = a.distanceTo(b) || 1;
          Z.subVectors(a, b);
          const q = face(Z, Math.sin(clock * 9 - i * 0.6) * 0.35).clone();
          aim.lerpVectors(a, b, (want - walked) / l);
          body.setMatrixAt(i, M.compose(aim, q, S.setScalar(1.35 * (1 - (i / BODY) * 0.62) * fade)));
        }
      } else for (let i = 0; i < BODY; i++) body.setMatrixAt(i, M.makeScale(0, 0, 0));
      body.instanceMatrix.needsUpdate = true;
    },
  };
}
export const MOON_TINT = SILVER;
