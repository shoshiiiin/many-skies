// Things to find: chests, falling loot with a beam of light, and shy animals that drop something when you catch up with them.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, ink, U } from '../toon.js';
import { damp, angle, makeRandom } from '../noise.js';
import { RARE, roll } from './loot.js';
import { HALF } from './terrain.js';
import { LIGHT_COLORS } from '../palette/light.js';
const CHESTS = [
  [72, 742],
  [118, 612],
  [286, 452],
  [-32, 676],
  [-206, 590],
  [-386, 470],
  [-505, 452],
  [-270, 262],
  [-120, 128],
  [58, 128],
  [212, 196],
  [402, 356],
  [286, 372],
  [452, 140],
  [545, 40],
  [610, 150],
  [418, -262],
  [560, -250],
  [662, -380],
  [300, -150],
  [120, -300],
  [-60, -300],
  [-170, -470],
  [-360, -60],
  [-520, -20],
  [-730, -130],
  [-690, 60],
  [-240, -240],
  [20, -620],
  [-190, -640],
];
const HERDS = [
  [200, 600, 'fuchs'],
  [-80, 560, 'hirsch'],
  [-240, 480, 'hirsch'],
  [-340, 250, 'fuchs'],
  [60, 220, 'hirsch'],
  [160, 60, 'fuchs'],
  [-220, 30, 'hirsch'],
  [420, 180, 'hirsch'],
  [600, 60, 'fuchs'],
  [360, -140, 'fuchs'],
  [-420, 160, 'fuchs'],
  [-60, 320, 'hirsch'],
  [320, 540, 'fuchs'],
  [-560, 210, 'hirsch'],
  [180, -220, 'hirsch'],
  [-260, -140, 'fuchs'],
];
const SEE = 130,
  FLEE = 13,
  CATCH = 2.3,
  PACE = { fuchs: 15.5, hirsch: 14 },
  BACK = 150,
  DROPS = 12,
  GRAB = 1.6,
  PULL = 6;
function chestKit() {
  const k = new Kit(),
    lid = new Kit(),
    w = LIGHT_COLORS.chest.wood,
    d = LIGHT_COLORS.chest.woodDark,
    g = LIGHT_COLORS.chest.gold;
  k.box(1.25, 0.62, 0.8, w, at(0, 0.31, 0));
  for (const x of [-0.5, 0, 0.5]) k.box(0.11, 0.66, 0.84, d, at(x, 0.32, 0));
  k.box(1.3, 0.09, 0.86, g, at(0, 0.6, 0));
  k.box(1.3, 0.08, 0.86, d, at(0, 0.04, 0));
  lid.add(
    new THREE.CylinderGeometry(0.42, 0.42, 1.25, 24, 1, false, 0, Math.PI),
    w,
    at(0, 0, 0.4, 0, [0.95, 1, 0.8], 0, Math.PI / 2),
  );
  for (const x of [-0.5, 0, 0.5])
    lid.add(
      new THREE.CylinderGeometry(0.44, 0.44, 0.1, 24, 1, false, 0, Math.PI),
      g,
      at(x, 0, 0.4, 0, [0.96, 1, 0.81], 0, Math.PI / 2),
    );
  lid.add(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20), g, at(0, -0.02, 0.82, 0, 1, Math.PI / 2), 0.4);
  return [k, lid];
}
function animalKit(kind) {
  const b = new Kit(),
    leg = new Kit(),
    ball = (r) => new THREE.SphereGeometry(r, 18, 13);
  if (kind === 'fuchs') {
    const o = LIGHT_COLORS.fox.fur,
      w = LIGHT_COLORS.fox.belly,
      d = LIGHT_COLORS.fox.dark;
    b.add(ball(0.2), o, at(0, 0.46, 0, 0, [0.92, 0.95, 1.85]));
    b.add(ball(0.15), w, at(0, 0.41, 0.22, 0, [0.85, 0.9, 1.1]));
    b.add(ball(0.17), o, at(0, 0.68, 0.42, 0, [1.05, 0.95, 1]));
    b.add(new THREE.ConeGeometry(0.095, 0.24, 14), o, at(0, 0.64, 0.6, 0, [1, 1, 0.8], Math.PI / 2 + 0.12));
    b.add(ball(0.085), w, at(0, 0.61, 0.52, 0, [1.3, 0.7, 1.2]));
    b.add(ball(0.03), d, at(0, 0.635, 0.71));
    for (const s of [-1, 1]) {
      b.add(new THREE.ConeGeometry(0.065, 0.19, 10), o, at(s * 0.1, 0.86, 0.38, 0, [1, 1, 0.55], -0.1, -s * 0.2));
      b.add(new THREE.ConeGeometry(0.035, 0.1, 8), d, at(s * 0.112, 0.9, 0.385, 0, [1, 1, 0.6], -0.1, -s * 0.2));
      b.add(ball(0.026), LIGHT_COLORS.fox.eye, at(s * 0.082, 0.715, 0.555, 0, [0.8, 1.2, 0.6]));
    }
    for (let i = 0; i < 6; i++)
      b.add(
        ball(0.12 - Math.abs(i - 2.5) * 0.012),
        i > 3 ? w : o,
        at(0, 0.5 + i * 0.045, -0.36 - i * 0.1, 0, [0.95, 0.9, 1.15]),
      );
    leg.rod([0, 0, 0], [0, -0.34, 0.02], 0.045, o, 0.032);
    leg.add(ball(0.045), d, at(0, -0.36, 0.035, 0, [0.9, 0.7, 1.4]));
    return {
      b,
      leg,
      legs: [
        [0.1, 0.4, 0.22],
        [-0.1, 0.4, 0.22],
        [0.1, 0.4, -0.22],
        [-0.1, 0.4, -0.22],
      ],
      size: 1.25,
    };
  }
  const o = LIGHT_COLORS.deer.fur,
    w = LIGHT_COLORS.deer.belly,
    d = LIGHT_COLORS.deer.dark,
    g = LIGHT_COLORS.deer.antler;
  b.add(ball(0.27), o, at(0, 1.02, 0, 0, [0.9, 1, 1.85]));
  b.add(ball(0.2), w, at(0, 0.9, 0.05, 0, [0.8, 0.75, 1.9]));
  b.rod([0, 1.12, 0.36], [0, 1.6, 0.6], 0.14, o, 0.09);
  b.add(ball(0.13), o, at(0, 1.68, 0.66, 0, [0.85, 0.95, 1.15]));
  b.add(ball(0.08), w, at(0, 1.62, 0.82, 0, [0.9, 0.8, 1.2]));
  b.add(ball(0.03), d, at(0, 1.64, 0.92));
  for (const s of [-1, 1]) {
    b.add(ball(0.06), o, at(s * 0.16, 1.76, 0.58, 0, [1.7, 0.6, 0.8], 0, s * 0.5));
    b.add(ball(0.026), LIGHT_COLORS.deer.eye, at(s * 0.088, 1.71, 0.75, 0, [0.7, 1.2, 0.8]));
    const p = [
      [0.05, 1.8, 0.6],
      [0.2, 2.06, 0.52],
      [0.31, 2.36, 0.58],
      [0.25, 2.6, 0.7],
    ];
    for (let i = 0; i < 3; i++)
      b.rod(
        [s * p[i][0], p[i][1], p[i][2]],
        [s * p[i + 1][0], p[i + 1][1], p[i + 1][2]],
        0.03 - i * 0.006,
        g,
        0.024 - i * 0.006,
      );
    b.rod([s * 0.2, 2.06, 0.52], [s * 0.12, 2.3, 0.68], 0.019, g, 0.008);
    b.rod([s * 0.31, 2.36, 0.58], [s * 0.45, 2.5, 0.5], 0.017, g, 0.007);
  }
  b.add(ball(0.08), w, at(0, 1.12, -0.5, 0, [0.8, 1.2, 0.8]));
  for (let i = 0; i < 9; i++)
    b.add(
      ball(0.03),
      w,
      at((i % 2 ? 1 : -1) * (0.17 + 0.03 * Math.sin(i)), 1.17 + 0.05 * Math.sin(i * 2), -0.3 + i * 0.07),
    );
  leg.rod([0, 0, 0], [0, -0.45, -0.02], 0.07, o, 0.045);
  leg.rod([0, -0.45, -0.02], [0, -0.86, 0.02], 0.042, o, 0.032);
  leg.add(ball(0.05), d, at(0, -0.88, 0.03, 0, [0.9, 0.8, 1.2]));
  return {
    b,
    leg,
    legs: [
      [0.13, 0.92, 0.32],
      [-0.13, 0.92, 0.32],
      [0.13, 0.92, -0.34],
      [-0.13, 0.92, -0.34],
    ],
    size: 1.05,
  };
}
export function createFinds(scene, { solids, S, fx, sound, get, keep, level, luck, take, gain, busy }) {
  const mat = toon({ brush: 0.12, key: 'fund', side: THREE.DoubleSide }),
    [base, lid] = chestKit(),
    baseGeo = base.build(),
    lidGeo = lid.build(),
    r = makeRandom(19),
    v = new THREE.Vector3(),
    beamMat = (hex) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: U.uTime, c: { value: new THREE.Color(hex) } },
        vertexShader:
          'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 v; uniform vec3 c; uniform float uTime; void main(){ gl_FragColor=vec4(c*1.8,(1.-v.y)*(1.-v.y)*(.5+.14*sin(uTime*4.+v.y*18.))); }',
      });
  const flat = (x, z) => {
    let best = [x, z],
      low = 9;
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4,
        d = i * 0.5,
        px = x + Math.sin(a) * d,
        pz = z + Math.cos(a) * d,
        y = solids.top(px, pz),
        s =
          Math.abs(solids.top(px + 1, pz) - y) +
          Math.abs(solids.top(px, pz + 1) - y) +
          Math.abs(solids.top(px - 1, pz) - y) +
          Math.abs(solids.top(px, pz - 1) - y) +
          (y < 0.3 ? 9 : 0) +
          (y - solids.ground(px, pz) > 0.4 ? 6 : 0);
      if (s < low) {
        low = s;
        best = [px, pz];
      }
      if (s < 0.5) break;
    }
    return best;
  };
  const chests = CHESTS.map(([x0, z0], i) => {
    const [x, z] = flat(x0, z0),
      g = new THREE.Group(),
      a = new THREE.Mesh(baseGeo, mat),
      b = new THREE.Mesh(lidGeo, mat),
      y = solids.top(x, z);
    b.position.set(0, 0.62, -0.4);
    a.castShadow = b.castShadow = true;
    g.add(a, new THREE.Mesh(baseGeo, ink), b);
    b.add(new THREE.Mesh(lidGeo, ink));
    g.position.set(x, y - 0.03, z);
    g.rotation.y = r() * 6.28;
    g.scale.setScalar(1.15);
    scene.add(g);
    return { i, g, lid: b, x, y, z, open: get().chests.includes(i), t: 0 };
  });
  const gem = new Kit();
  gem.add(new THREE.OctahedronGeometry(0.24), LIGHT_COLORS.gem, at(0, 0, 0, 0, [0.8, 1.25, 0.8]), 0.8);
  const gemGeo = gem.build(),
    beam = new THREE.CylinderGeometry(0.16, 0.34, 7, 16, 1, true).translate(0, 3.5, 0),
    mats = RARE.map((hex) => {
      const m = toon({ key: 'beute', brush: 0.02, vertexColors: false });
      m.color.set(hex);
      m.emissive = new THREE.Color(hex).multiplyScalar(0.7);
      return [m, beamMat(hex)];
    });
  const drops = Array.from({ length: DROPS }, () => {
    const g = new THREE.Group(),
      m = new THREE.Mesh(gemGeo, mats[0][0]),
      b = new THREE.Mesh(beam, mats[0][1]);
    g.add(m, b);
    g.visible = false;
    scene.add(g);
    return { g, m, b, on: false, pos: g.position, vel: new THREE.Vector3(), t: 0, item: null };
  });
  const parts = { fuchs: animalKit('fuchs'), hirsch: animalKit('hirsch') },
    geo = Object.fromEntries(
      Object.entries(parts).map(([k, p]) => [k, { body: p.b.build(), leg: p.leg.build(), legs: p.legs, size: p.size }]),
    ),
    animals = HERDS.map(([x, z, kind], i) => {
      const g = new THREE.Group(),
        G = geo[kind],
        body = new THREE.Mesh(G.body, mat);
      body.castShadow = true;
      g.add(body, new THREE.Mesh(G.body, ink));
      const legs = G.legs.map((p) => {
        const l = new THREE.Mesh(G.leg, mat);
        l.castShadow = true;
        l.position.set(...p);
        g.add(l);
        return l;
      });
      g.scale.setScalar(G.size);
      g.visible = false;
      scene.add(g);
      const [px, pz] = flat(x, z);
      return {
        g,
        legs,
        kind,
        home: [px, pz],
        x: px,
        z: pz,
        y: solids.top(px, pz),
        yaw: r() * 6,
        goal: r() * 6,
        wait: r() * 5,
        speed: 0,
        step: 0,
        gone: 0,
        seed: i,
      };
    });
  function drop(source, p) {
    const item = roll(source, level(), Math.random, luck());
    if (!item) return false;
    const d = drops.find((q) => !q.on) ?? drops[0],
      a = Math.random() * 6.283;
    Object.assign(d, { on: true, t: 0, item, floor: p.y });
    d.m.material = mats[item.rare][0];
    d.b.material = mats[item.rare][1];
    d.pos.set(p.x, p.y + 1, p.z);
    d.vel.set(Math.sin(a) * 3.4, 6, Math.cos(a) * 3.4);
    d.g.visible = true;
    sound.play('drop', { at: d.pos, rarity: item.rare });
    return true;
  }
  function chestTick(dt, c) {
    const d = Math.hypot(c.x - S.pos.x, c.z - S.pos.z);
    c.g.visible = d < 170;
    if (!c.open && d < 2.4 && Math.abs(S.pos.y - c.y) < 2.5 && !busy()) {
      c.open = true;
      c.t = 0;
      keep({ chests: [...get().chests, c.i] });
      v.set(c.x, c.y + 1, c.z);
      fx.ring(v, 5, LIGHT_COLORS.chest.openGlow, { life: 0.6 });
      fx.burst(v, { n: 34, color: LIGHT_COLORS.chest.openGlow, glow: 3, speed: 3, up: 9, g: 8, life: 1 });
      sound.play('chest');
      gain(12);
      drop('truhe', v);
      if (Math.random() < 0.5) drop('truhe', v);
    }
    if (c.open) {
      c.t += dt;
      c.lid.rotation.x = damp(c.lid.rotation.x, -1.9, 8, dt);
    }
  }
  function dropTick(dt, d) {
    d.t += dt;
    if (d.t < GRAB * 0.5 || d.vel.y !== 0) {
      d.vel.y -= 18 * dt;
      d.pos.addScaledVector(d.vel, dt);
      const y = solids.top(d.pos.x, d.pos.z, d.pos.y + 1) + 0.65;
      if (d.pos.y < y && d.vel.y < 0) {
        d.pos.y = y;
        d.vel.set(0, 0, 0);
      }
    } else {
      const l = Math.hypot(S.pos.x - d.pos.x, S.pos.z - d.pos.z);
      if (l < PULL && Math.abs(S.pos.y - d.pos.y) < 5) {
        v.copy(S.pos).setY(S.pos.y + 0.9);
        d.pos.lerp(v, 1 - Math.exp(-(l < 2 ? 14 : 4) * dt));
      }
      if (d.pos.distanceTo(v.copy(S.pos).setY(S.pos.y + 0.9)) < 1 && !busy()) {
        if (take(d.item)) {
          d.on = false;
          d.g.visible = false;
          fx.ring(d.pos, 3, RARE[d.item.rare], { life: 0.4, flat: false });
          fx.burst(d.pos, { n: 14, color: RARE[d.item.rare], glow: 2, speed: 4, up: 4, g: 5, life: 0.6 });
          sound.play('pickup');
        } else d.t = 0;
      }
    }
    d.m.rotation.y += dt * 2.4;
    d.m.position.y = Math.sin(d.t * 3) * 0.08;
    if (d.t > 240) {
      d.on = false;
      d.g.visible = false;
    }
  }
  function animalTick(dt, a) {
    if (a.gone > 0) {
      a.gone -= dt;
      a.g.visible = false;
      if (a.gone <= 0) {
        [a.x, a.z] = a.home;
        a.y = solids.top(a.x, a.z);
      }
      return;
    }
    const dx = a.x - S.pos.x,
      dz = a.z - S.pos.z,
      d = Math.hypot(dx, dz);
    a.g.visible = d < SEE;
    if (!a.g.visible) return;
    const scared = d < FLEE && (S.speed > 3.5 || d < 6);
    a.scare = scared ? 2.6 : Math.max(0, (a.scare ?? 0) - dt);
    a.wait -= dt;
    if (a.scare > 0) {
      a.goal = Math.atan2(dx, dz) + Math.sin(a.scare * 2.6 + a.seed) * 0.75;
      a.speed = damp(a.speed, PACE[a.kind], 3.4, dt);
    } else {
      if (a.wait < 0) {
        a.wait = 3 + Math.random() * 5;
        const far = Math.hypot(a.x - a.home[0], a.z - a.home[1]) > 26;
        a.goal = far ? Math.atan2(a.home[0] - a.x, a.home[1] - a.z) : Math.random() * 6.283;
        a.walk = Math.random() < 0.55 || far ? 1.7 : 0;
      }
      a.speed = damp(a.speed, a.walk ?? 0, 3, dt);
    }
    a.yaw += angle(a.goal - a.yaw) * (1 - Math.exp(-(a.scare > 0 ? 6 : 2) * dt));
    const nx = a.x + Math.sin(a.yaw) * a.speed * dt,
      nz = a.z + Math.cos(a.yaw) * a.speed * dt,
      y = solids.top(nx, nz, a.y + 1.4);
    if (y < 0.1 || y - a.y > 1.1 || Math.abs(nx) > HALF - 40 || Math.abs(nz) > HALF - 40) {
      a.goal += 1.3;
      a.yaw += 2.2 * dt;
    } else {
      a.x = nx;
      a.z = nz;
      a.y = damp(a.y, y, 14, dt);
    }
    a.step += a.speed * dt * (a.kind === 'fuchs' ? 3.4 : 2.4);
    const run = Math.min(1, a.speed / 7),
      swing = Math.min(0.85, a.speed * 0.12);
    a.legs.forEach((l, i) => {
      l.rotation.x =
        Math.sin(a.step + (run > 0.5 ? (i < 2 ? 0 : 2.5) + (i % 2) * 0.4 : i === 0 || i === 3 ? 0 : Math.PI)) * swing;
    });
    a.g.position.set(a.x, a.y + Math.abs(Math.sin(a.step)) * 0.16 * run, a.z);
    a.g.rotation.set(Math.sin(a.step + 0.6) * 0.09 * run, a.yaw, 0, 'YXZ');
    if (d < CATCH && Math.abs(S.pos.y - a.y) < 2 && !busy()) {
      a.gone = BACK;
      v.set(a.x, a.y + 1, a.z);
      fx.ring(v, 4, LIGHT_COLORS.chest.openGlow, { life: 0.5 });
      fx.burst(v, { n: 26, color: LIGHT_COLORS.animal.catchSpark, glow: 2, speed: 4, up: 6, g: 5, life: 0.8 });
      sound.play('pickup');
      gain(16);
      drop('tier', v);
    }
  }
  return {
    chests,
    animals,
    drops,
    drop,
    update(dt) {
      for (const c of chests) chestTick(dt, c);
      for (const d of drops) if (d.on) dropTick(dt, d);
      for (const a of animals) animalTick(dt, a);
    },
  };
}
export const CHEST_COUNT = CHESTS.length;
