// Ruß, the three-legged sun raven, and Kiesel, the moon hare. Ancient legendary animals, in their own design. Plus spirit lights.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, ink, U } from '../toon.js';
import { damp, angle } from '../noise.js';
import { GOLD, SILVER } from '../palette/chapter.js';
import { STAGE } from '../palette/stage.js';
const ball = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h),
  eye = (k, s, x, y, z, r, iris) => {
    k.add(ball(r), STAGE.eye.white, at(s * x, y, z, s * 0.42, [0.8, 1, 0.45]), 0.35);
    k.add(ball(r * 0.68), iris, at(s * x * 1.02, y - r * 0.05, z + r * 0.24, s * 0.42, [0.8, 1.05, 0.4]), 0.5);
    k.add(ball(r * 0.4), STAGE.eye.pupil, at(s * x * 1.02, y - r * 0.05, z + r * 0.42, s * 0.42, [0.8, 1.1, 0.4]));
    k.add(ball(r * 0.17), STAGE.eye.glint, at(s * x * 1.02 - r * 0.18, y + r * 0.25, z + r * 0.56), 1.5);
  };
const inked = (kit, mat) => {
  const g = new THREE.Group(),
    m = kit.mesh(mat);
  g.add(m, new THREE.Mesh(m.geometry, ink));
  return g;
};
function raven(mat) {
  const g = new THREE.Group(),
    k = new Kit(),
    dark = STAGE.raven.feather,
    deep = STAGE.raven.featherDeep;
  k.add(ball(0.2), dark, at(0, 0, -0.02, 0, [0.95, 0.95, 1.18], 0.35));
  k.add(ball(0.165), dark, at(0, 0.185, 0.12));
  for (let i = 0; i < 5; i++)
    k.add(
      new THREE.ConeGeometry(0.03, 0.13, 6),
      deep,
      at((i - 2) * 0.03, 0.345 - Math.abs(i - 2) * 0.02, 0.05 - Math.abs(i - 2) * 0.01, 0, 1, -0.7, (2 - i) * 0.22),
    );
  k.add(new THREE.ConeGeometry(0.052, 0.17, 12), GOLD, at(0, 0.165, 0.335, 0, [1, 1, 0.8], Math.PI / 2 + 0.12));
  k.add(new THREE.ConeGeometry(0.036, 0.1, 10), STAGE.raven.beakLower, at(0, 0.128, 0.29, 0, 1, Math.PI / 2 + 0.3));
  for (const s of [-1, 1]) eye(k, s, 0.085, 0.215, 0.235, 0.052, STAGE.raven.iris);
  for (const s of [-1, 1]) k.box(0.075, 0.017, 0.02, deep, at(s * 0.088, 0.273, 0.262, s * 0.4, 1, 0, s * 0.32));
  k.cyl(0.075, 0.075, 0.012, GOLD, at(0, 0.02, 0.2, 0, 1, Math.PI / 2 - 0.25), 0.9, 28);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283;
    k.add(
      new THREE.ConeGeometry(0.014, 0.05, 4),
      GOLD,
      at(Math.sin(a) * 0.1, 0.02 + Math.cos(a) * 0.1, 0.2 - Math.cos(a) * 0.025, 0, [1, 1, 0.4], 0, -a),
      0.9,
    );
  }
  for (const x of [-0.07, 0, 0.07]) {
    k.rod([x, -0.15, 0], [x * 1.1, -0.3, 0.04 - Math.abs(x)], 0.014, GOLD);
    for (const q of [-1, 0, 1])
      k.rod([x * 1.1, -0.3, 0.04 - Math.abs(x)], [x * 1.1 + q * 0.028, -0.325, 0.1 - Math.abs(x)], 0.01, GOLD);
  }
  for (let i = 0; i < 5; i++)
    k.add(
      ball(0.07, 12, 8),
      i % 2 ? deep : dark,
      at((i - 2) * 0.05, -0.05, -0.31 - 0.03 * (2 - Math.abs(i - 2)), (2 - i) * -0.15, [0.5, 0.18, 2.1], -0.25),
    );
  g.add(inked(k, mat));
  const wings = [-1, 1].map((s) => {
    const w = new Kit();
    for (let i = 0; i < 6; i++) {
      const a = i * 0.27;
      w.add(
        ball(0.1, 12, 8),
        i % 2 ? STAGE.raven.wingAlt : deep,
        at(s * (0.1 + 0.23 * Math.cos(a * 0.8)), -0.01 * i, -0.02 - 0.24 * Math.sin(a), s * a * 0.9, [
          2.1 - i * 0.12,
          0.13,
          0.55,
        ]),
      );
    }
    w.add(ball(0.085, 14, 10), dark, at(s * 0.09, 0, 0, 0, [1.5, 0.45, 1]));
    const p = inked(w, mat);
    p.position.set(s * 0.13, 0.06, 0.02);
    g.add(p);
    return { p, s };
  });
  return { g, wings };
}
function hare(mat) {
  const g = new THREE.Group(),
    k = new Kit(),
    fur = STAGE.hare.fur,
    shade = STAGE.hare.shade;
  k.add(ball(0.17), fur, at(0, -0.02, 0, 0, [1, 1.08, 0.95]));
  k.add(ball(0.165), fur, at(0, 0.235, 0.03, 0, [1.08, 0.94, 1]));
  k.add(ball(0.12), STAGE.hare.chest, at(0, -0.02, 0.07, 0, [0.9, 1.05, 0.95]));
  k.add(ball(0.06), STAGE.hare.chest, at(0, 0.0, -0.17));
  for (const s of [-1, 1]) {
    eye(k, s, 0.082, 0.25, 0.155, 0.05, STAGE.hare.iris);
    k.add(ball(0.04), STAGE.hare.blush, at(s * 0.115, 0.195, 0.14, 0, [1, 0.55, 0.4]));
    k.add(ball(0.05), fur, at(s * 0.08, 0.0, 0.16, 0, [0.8, 0.8, 1.2]));
    k.add(ball(0.065), fur, at(s * 0.09, -0.17, 0.09, 0, [0.85, 0.6, 1.5]));
  }
  k.add(ball(0.016), STAGE.hare.nose, at(0, 0.215, 0.196, 0, [1.3, 0.8, 0.7]));
  k.add(new THREE.TorusGeometry(0.135, 0.022, 8, 30), STAGE.hare.collar, at(0, 0.12, 0.01, 0, 1, Math.PI / 2));
  k.add(ball(0.03), SILVER, at(0, 0.09, 0.15), 0.9);
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.42, Math.PI * 1.06, Math.PI * 1.94, false);
  s.absarc(0, 0.2, 0.44, Math.PI * 1.82, Math.PI * 1.18, true);
  k.add(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.11,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 3,
      curveSegments: 26,
    }),
    SILVER,
    at(0, 0.02, -0.055),
    0.9,
  );
  g.add(inked(k, mat));
  const ears = [-1, 1].map((q) => {
    const e = new Kit();
    e.add(ball(0.055), fur, at(0, 0.17, 0, 0, [0.85, 3.2, 0.5]));
    e.add(ball(0.035), STAGE.hare.blush, at(0, 0.17, 0.018, 0, [0.8, 3.4, 0.4]));
    void shade;
    const p = inked(e, mat);
    p.position.set(q * 0.07, 0.35, 0.0);
    g.add(p);
    return { p, s: q };
  });
  return { g, ears };
}
export function createCompanions(scene, solids) {
  const mat = toon({ brush: 0.06, key: 'tier' }),
    r = raven(mat),
    h = hare(mat),
    list = {
      russ: { ...r, off: [0.95, 1.95, 0.35], amp: 0.12, scale: 0.8 },
      kiesel: { ...h, off: [-0.95, 1.75, 0.3], amp: 0.06, scale: 0.8 },
    },
    v = new THREE.Vector3();
  let time = 0;
  for (const c of Object.values(list)) {
    Object.assign(c, { pos: new THREE.Vector3(), yaw: 0, here: false, hop: 0 });
    c.g.visible = false;
    scene.add(c.g);
  }
  return {
    list,
    show(who, pos) {
      const c = list[who];
      if (c.here) return;
      c.here = true;
      c.g.visible = true;
      c.pos.copy(pos);
      c.age = 0;
    },
    talk(who) {
      if (list[who]) list[who].hop = 1;
    },
    snap(p, yaw) {
      for (const c of Object.values(list)) {
        c.pos.set(p.x + Math.cos(yaw) * -c.off[0], p.y + c.off[1], p.z + Math.sin(yaw) * c.off[0]);
      }
    },
    update(dt, runner, focus, fight, talking) {
      time += dt;
      const { pos: p, yaw } = runner;
      for (const [who, c] of Object.entries(list)) {
        if (!c.here) continue;
        c.age += dt;
        c.hop = Math.max(0, c.hop - dt * 1.6);
        const [a0, b0, c0] = c.off,
          ox = a0 * (fight ? 2.4 : 1),
          oy = b0 + (fight ? 1.1 : talking ? -0.32 : 0),
          oz = c0,
          cs = Math.cos(yaw),
          sn = Math.sin(yaw),
          far = runner.speed > 6 ? -0.9 : oz;
        v.set(p.x + cs * -ox + sn * far, p.y + oy, p.z + sn * ox + cs * far);
        if (runner.speed > 6) v.y += 0.25;
        const k = c.pos.distanceTo(v) > 14 ? 9 : 5.5;
        for (const a of ['x', 'y', 'z']) c.pos[a] = damp(c.pos[a], v[a], k, dt);
        c.pos.y = Math.max(c.pos.y, solids.top(c.pos.x, c.pos.z, c.pos.y + 0.4) + 0.6);
        const look = focus ? Math.atan2(focus.x - c.pos.x, focus.z - c.pos.z) : yaw;
        c.yaw += angle(look - c.yaw) * (1 - Math.exp(-7 * dt));
        c.g.position.copy(c.pos);
        c.g.position.y += Math.sin(time * 2.3 + ox) * c.amp + Math.sin(c.hop * Math.PI) * 0.16;
        c.g.rotation.set(Math.sin(c.hop * 12) * 0.12, c.yaw, Math.sin(time * 1.7 + ox) * 0.05);
        c.g.scale.setScalar(c.scale * Math.min(1, c.age * 3));
        if (who === 'russ')
          for (const w of c.wings)
            w.p.rotation.set(0, 0, w.s * (0.15 + Math.sin(time * (runner.speed > 6 ? 17 : 10)) * 0.75));
        else
          for (const e of c.ears)
            e.p.rotation.set(
              -0.12 - Math.min(0.9, runner.speed * 0.06) + Math.sin(time * 2 + e.s) * 0.05 + c.hop * 0.3,
              0,
              -e.s * (0.16 + Math.sin(time * 1.3) * 0.05),
            );
      }
    },
  };
}
/** Little spirits of light: homecoming shadows and the lost child. */
export function createSpirits(scene) {
  const make = () => {
    const k = new Kit();
    const g = new THREE.LatheGeometry(
      [
        [0, 0.5],
        [0.05, 0.4],
        [0.13, 0.26],
        [0.2, 0.1],
        [0.215, -0.03],
        [0.17, -0.14],
        [0.08, -0.2],
        [0, -0.21],
      ]
        .map(([x, y]) => new THREE.Vector2(x, y))
        .reverse(),
      24,
    );
    g.computeVertexNormals();
    k.add(g, STAGE.spirit.body, at(0, 0, 0));
    for (const s of [-1, 1]) k.add(ball(0.034), STAGE.spirit.eye, at(s * 0.075, 0.02, 0.195, 0, [0.8, 1.35, 0.5]));
    const uTone = { value: new THREE.Color(SILVER) },
      m = k.mesh(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: true,
          uniforms: { uTone, uTime: U.uTime, uShow: { value: 1 } },
          vertexShader:
            'attribute vec3 color; varying vec3 vC,n,p; uniform float uTime; void main(){ vec3 q=position; q.x+=sin(uTime*4.+q.y*7.)*.05*smoothstep(.1,.5,q.y); vC=color; vec4 w=modelViewMatrix*vec4(q,1.); n=normalize(normalMatrix*normal); p=-w.xyz; gl_Position=projectionMatrix*w; }',
          fragmentShader:
            'varying vec3 vC,n,p; uniform vec3 uTone; uniform float uShow; void main(){ float r=1.-max(dot(normalize(n),normalize(p)),0.); vec3 c=vC*mix(uTone*1.25,uTone*3.2,r); gl_FragColor=vec4(c,uShow*(vC.r<.5?1.:mix(.82,1.,r))); }',
        }),
        false,
      );
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    return { m, uTone, on: false };
  };
  const child = make(),
    homes = Array.from({ length: 5 }, make),
    v = new THREE.Vector3();
  let time = 0;
  child.m.scale.setScalar(1.5);
  child.pos = new THREE.Vector3();
  return {
    child,
    send(from, to, tone = STAGE.spirit.send) {
      const s = homes.find((q) => !q.on);
      if (!s) return;
      Object.assign(s, { on: true, t: 0, a: from.clone(), b: to.clone() });
      s.uTone.value.set(tone);
    },
    update(dt, moon) {
      time += dt;
      child.m.visible = child.on && moon > 0.05;
      child.m.material.uniforms.uShow.value = moon;
      child.m.position.copy(child.pos);
      child.m.position.y += Math.sin(time * 2.1) * 0.12;
      for (const s of homes) {
        s.m.visible = s.on;
        if (!s.on) continue;
        s.t += dt * 0.34;
        v.lerpVectors(s.a, s.b, Math.max(0, s.t - 0.16) / 0.84);
        v.y += Math.sin(Math.min(1, s.t) * Math.PI) * 9;
        s.m.position.copy(v);
        s.m.rotation.y = time * 2;
        s.m.scale.setScalar(1.3 * Math.min(1, (1.05 - s.t) * 6));
        if (s.t > 1) s.on = false;
      }
    },
  };
}
