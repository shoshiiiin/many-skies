// The magpie runs a fixed lap across alleys, roofs and river. When you get closer it speeds up, but its breath doesn't last forever.
import * as THREE from 'three';
import { person } from './figure.js';
import { WATER } from './land.js';
import { angle, damp, clamp } from './noise.js';
import { RUNNER } from './palette/runner.js';
const ROUTE = [
  [14, 6],
  [44, 7],
  [66, -8],
  [98, -9],
  [124, -22],
  [118, -52],
  [92, -53],
  [58, -52],
  [30, -51],
  [18, -62],
  [2, -72],
  [-14, -78],
  [-34, -92],
  [-60, -93],
  [-94, -92],
  [-122, -84],
  [-124, -52],
  [-96, -51],
  [-66, -50],
  [-36, -36],
  [-12, -30],
  [-20, -8],
  [-50, -8],
  [-84, -6],
  [-108, 10],
  [-92, 28],
  [-60, 26],
  [-30, 31],
  [0, 36],
  [22, 46],
  [34, 70],
  [16, 92],
  [-16, 84],
  [-22, 62],
  [6, 50],
  [30, 40],
  [60, 42],
  [92, 30],
  [112, 6],
  [84, -34],
  [100, -76],
  [128, -94],
  [104, -120],
  [70, -132],
  [40, -118],
  [12, -112],
  [-22, -118],
  [-52, -132],
  [-84, -131],
  [-70, -104],
  [-40, -76],
  [-20, -44],
  [0, -24],
  [0, -4],
];
export function createThief(scene, solids, dust, events) {
  const p = person({
    style: 'magpie',
    hair: RUNNER.thief.hair,
    top: RUNNER.thief.top,
    trim: RUNNER.thief.trim,
    pants: RUNNER.thief.pants,
    wrap: RUNNER.thief.wrap,
    shoe: RUNNER.thief.shoe,
    sash: RUNNER.thief.sash,
    iris: RUNNER.thief.iris,
  });
  scene.add(p.root);
  p.root.traverse((m) => {
    if (m.isMesh) m.frustumCulled = false;
  });
  const curve = new THREE.CatmullRomCurve3(
      ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    ),
    length = curve.getLength(),
    pos = new THREE.Vector3(),
    q = new THREE.Vector3(),
    S = { at: 0.012 * length, y: 0, vy: 0, speed: 0, yaw: 0, breath: 1, stun: 0, on: false, laugh: 0, height: 0 };
  const ground = (x, z) => Math.max(solids.top(x, z), WATER),
    spot = (d, out) => curve.getPointAt((((d % length) + length) % length) / length, out);
  const place = () => {
    spot(S.at, pos);
    S.y = pos.y = ground(pos.x, pos.z);
    S.vy = 0;
    p.root.position.copy(pos);
  };
  place();
  return {
    S,
    p,
    pos,
    length,
    reset() {
      S.at = 0.012 * length;
      S.breath = 1;
      S.stun = 0;
      S.speed = 0;
      place();
    },
    /** After the catch: gone in a cloud of feathers, back again a bit further on. */
    flee(ahead) {
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * 6.28,
          v = 2 + Math.random() * 5;
        dust.emit({
          x: pos.x,
          y: pos.y + 0.9,
          z: pos.z,
          vx: Math.cos(a) * v,
          vy: 2 + Math.random() * 4,
          vz: Math.sin(a) * v,
          g: 5,
          life: 0.9 + Math.random() * 0.8,
          size: 0.34,
          grow: 0.1,
          color: i % 2 ? RUNNER.thief.featherDark : RUNNER.thief.featherLight,
          feather: 1,
          a: 1,
        });
        if (i < 16)
          dust.emit({
            x: pos.x,
            y: pos.y + 0.4 + Math.random() * 1.2,
            z: pos.z,
            vx: Math.cos(a) * 1.6,
            vy: 0.8,
            vz: Math.sin(a) * 1.6,
            life: 0.8,
            size: 0.75,
            grow: 0.9,
            color: RUNNER.thief.smoke,
            a: 0.95,
          });
      }
      S.at += ahead;
      S.breath = 1;
      S.stun = 0;
      S.speed = 0;
      place();
    },
    update(dt, hero, stage, time) {
      const d = Math.hypot(hero.x - pos.x, hero.z - pos.z),
        near = d < 13;
      S.breath = clamp(S.breath + (near ? -dt / 4.2 : dt / 6));
      let want = 9.6 + stage * 1.1;
      if (near && S.breath > 0.02) want = 14.3 + stage * 0.5;
      else if (d > 48) want = 0;
      else if (d > 34) want = 4.5;
      if (!S.on) want = 0;
      S.speed = damp(S.speed, want, 3.2, dt);
      S.at += S.speed * dt;
      spot(S.at, q);
      const ahead = 1 + S.speed * 0.2,
        a = spot(S.at + ahead, new THREE.Vector3()),
        gx = ground(q.x, q.z),
        ga = ground(a.x, a.z),
        dx = q.x - pos.x,
        dz = q.z - pos.z;
      if (Math.hypot(dx, dz) > 0.005) S.yaw += angle(Math.atan2(dx, dz) - S.yaw) * (1 - Math.exp(-12 * dt));
      else S.yaw += angle(Math.atan2(hero.x - pos.x, hero.z - pos.z) - S.yaw) * (1 - Math.exp(-5 * dt));
      const goal = Math.max(gx, ga),
        onFloor = S.y <= gx + 0.05;
      if (goal > S.y + 0.7 && S.vy < 3) S.vy = Math.sqrt(2 * 24 * (goal - S.y + 0.9));
      S.vy -= 24 * dt;
      S.y += S.vy * dt;
      if (S.y < gx) {
        S.y = gx;
        S.vy = Math.max(0, S.vy);
      }
      const air = S.y > gx + 0.35 || (!onFloor && S.vy > 1);
      pos.set(q.x, S.y, q.z);
      p.root.position.copy(pos);
      p.root.rotation.y = S.yaw;
      p.pose(dt, {
        mode: air ? 'air' : 'ground',
        speed: S.speed,
        spread: clamp((S.speed - 8) / 4),
        vy: S.vy,
        idle: time,
      });
      if (!air && S.speed > 6) {
        S.laugh -= dt * S.speed;
        if (S.laugh < 0) {
          S.laugh = 3;
          const w = pos.y < WATER + 0.1;
          events.step(pos.x, pos.y, pos.z, w);
        }
      }
      return d;
    },
  };
}
