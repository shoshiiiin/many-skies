// Jointed figures: wind courier, magpie, townspeople. Movement is purely formula-based, without animation files.
import * as THREE from 'three';
import { Kit, at } from './kit.js';
import { damp, lerp, clamp } from './noise.js';
import { toon, ink } from './toon.js';
import { FIGURE } from './palette/figure.js';

const skinMat = toon({ brush: 0.05 }),
  cap = (r, l) => new THREE.CapsuleGeometry(r, l, 7, 20),
  ball = (r) => new THREE.SphereGeometry(r, 18, 14);
function face(skin, iris) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = skin;
  g.fillRect(0, 0, 256, 128);
  for (const s of [-1, 1]) {
    const x = 128 + s * 35;
    g.fillStyle = FIGURE.face.eyeWhite;
    g.beginPath();
    g.ellipse(x, 60, 18, 21, 0, 0, 7);
    g.fill();
    g.fillStyle = iris;
    g.beginPath();
    g.ellipse(x - s * 2, 62, 13, 18, 0, 0, 7);
    g.fill();
    g.fillStyle = FIGURE.face.pupil;
    g.beginPath();
    g.ellipse(x - s * 2, 63, 7, 11, 0, 0, 7);
    g.fill();
    g.fillStyle = FIGURE.face.glint;
    g.beginPath();
    g.arc(x - s * 2 - 5, 53, 5, 0, 7);
    g.fill();
    g.strokeStyle = FIGURE.face.lash;
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(x, 60, 20, 22, 0, Math.PI * 1.08, Math.PI * 1.92);
    g.stroke();
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(x - 14, 29 + (s > 0 ? 4 : -2));
    g.lineTo(x + 14, 29 + (s > 0 ? -2 : 4));
    g.stroke();
    g.fillStyle = FIGURE.face.blush;
    g.beginPath();
    g.ellipse(x + s * 9, 84, 11, 6, 0, 0, 7);
    g.fill();
  }
  g.strokeStyle = FIGURE.face.mouth;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(120, 97);
  g.quadraticCurveTo(129, 102, 138, 95);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function person(o = {}) {
  const c = {
    skin: FIGURE.hero.skin,
    hair: FIGURE.hero.hair,
    streak: FIGURE.hero.streak,
    top: FIGURE.hero.top,
    trim: FIGURE.hero.trim,
    pants: FIGURE.hero.pants,
    wrap: FIGURE.hero.wrap,
    shoe: FIGURE.hero.shoe,
    sash: FIGURE.hero.sash,
    iris: FIGURE.hero.iris,
    style: 'runner',
    ...o,
  };
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const J = { body },
    joint = (name, parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      J[name] = g;
      return g;
    };
  const skin = (kit, g, line = true) => {
    const m = kit.mesh(skinMat);
    g.add(m);
    if (line) {
      const l = new THREE.Mesh(m.geometry, ink);
      g.add(l);
    }
    return m;
  };
  const hips = joint('hips', body, 0, 0.92, 0),
    chest = joint('chest', hips, 0, 0.1, 0),
    head = joint('head', chest, 0, 0.53, 0.01);
  skin(
    new Kit()
      .add(cap(0.125, 0.07), c.pants, at(0, 0, 0, 0, [1.12, 1, 0.92]))
      .add(new THREE.TorusGeometry(0.14, 0.042, 8, 18), c.sash, at(0, 0.09, 0, 0, [1.08, 1, 1.6], Math.PI / 2))
      .box(0.07, 0.3, 0.03, c.sash, at(0.1, -0.06, -0.15, 0.2, 1, 0.12))
      .box(0.06, 0.24, 0.03, c.trim, at(0.03, -0.03, -0.16, 0, 1, 0.16)),
    hips,
  );
  const t = new Kit()
    .add(cap(0.135, 0.2), c.top, at(0, 0.23, 0, 0, [1.15, 1, 0.86]))
    .add(ball(0.1), c.top, at(0.16, 0.4, 0))
    .add(ball(0.1), c.top, at(-0.16, 0.4, 0))
    .cyl(0.055, 0.06, 0.12, c.skin, at(0, 0.5, 0))
    .add(new THREE.TorusGeometry(0.085, 0.03, 8, 16), c.trim, at(0, 0.46, 0.005, 0, 1, Math.PI / 2))
    .box(0.05, 0.36, 0.02, c.trim, at(0, 0.24, 0.128, 0, 1, 0.05));
  if (c.style === 'runner')
    t.add(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 12), FIGURE.gear.tube, at(0.02, 0.24, -0.19, 0, 1, 0, 0.7))
      .cyl(0.085, 0.085, 0.05, c.sash, at(-0.11, 0.35, -0.19, 0, 1, 0, 0.7))
      .rod([0.17, 0.42, -0.08], [-0.14, 0.1, 0.13], 0.018, FIGURE.gear.strap)
      .rod([-0.26, 0.62, -0.23], [0.2, 0.02, -0.23], 0.024, FIGURE.gear.staff)
      .rod([-0.26, 0.62, -0.23], [-0.34, 0.725, -0.23], 0.02, FIGURE.gear.staffTip)
      .add(new THREE.TorusGeometry(0.105, 0.052, 10, 20), c.trim, at(0, 0.5, 0.012, 0, 1, Math.PI / 2 + 0.12))
      .box(0.12, 0.1, 0.16, FIGURE.gear.pouch, at(-0.17, 0.0, -0.06));
  if (c.style === 'magpie') {
    for (let i = -4; i <= 4; i++)
      for (let q = 0; q < 2; q++)
        t.box(
          0.095,
          0.62 - Math.abs(i) * 0.05 - q * 0.2,
          0.025,
          q ? FIGURE.magpie.featherWhite : i % 2 ? FIGURE.magpie.featherDark : FIGURE.magpie.featherBlue,
          at(i * 0.066, 0.16 + q * 0.13, -0.15 - q * 0.02 + Math.abs(i) * 0.014, 0, 1, 0.28 + q * 0.08, i * 0.09),
        );
    t.add(ball(0.16), FIGURE.magpie.loot, at(0.2, 0.18, -0.28));
  }
  skin(t, chest);
  {
    // Head: sphere with a drawn face, hair made of strands
    const hb = new Kit().add(ball(0.158), c.skin, at(0, 0.13, 0, 0, [0.95, 1.06, 0.97]));
    for (const s of [-1, 1]) hb.add(ball(0.032), c.skin, at(s * 0.152, 0.11, 0));
    skin(hb, head);
    const fg = new THREE.SphereGeometry(0.1605, 24, 14, Math.PI / 2 - 0.98, 1.96, 0.95, 1.12),
      f = new THREE.Mesh(
        fg,
        new THREE.MeshToonMaterial({ map: face(c.skin, c.iris), gradientMap: skinMat.gradientMap }),
      );
    f.position.set(0, 0.13, 0);
    f.scale.set(0.95, 1.06, 0.985);
    head.add(f); // The middle of the sphere surface faces +z
    const h = new Kit(),
      lock = (x, y, z, l, r, rx, rz, col = c.hair) =>
        h.add(new THREE.ConeGeometry(r, l, 7), col, at(x, y, z, 0, [1, 1, 0.6], rx, rz));
    h.add(new THREE.SphereGeometry(0.176, 18, 12, 0, 6.29, 0, 1.62), c.hair, at(0, 0.15, -0.014, 0, 1, -0.32));
    if (c.style === 'magpie') {
      h.add(new THREE.ConeGeometry(0.4, 0.16, 20), FIGURE.magpie.hat, at(0, 0.29, 0));
      h.add(new THREE.TorusGeometry(0.39, 0.014, 6, 24), FIGURE.magpie.hatBrim, at(0, 0.215, 0, 0, 1, Math.PI / 2));
      h.box(0.32, 0.12, 0.3, FIGURE.magpie.collar, at(0, 0.045, 0.02));
      h.add(new THREE.ConeGeometry(0.05, 0.2, 6), FIGURE.magpie.beak, at(0, 0.1, 0.22, 0, 1, Math.PI / 2));
    } else {
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (0.36 + (i / 10) * 1.28),
          x = Math.sin(a),
          z = Math.cos(a),
          back = 1 - Math.abs(i - 5) / 5;
        h.add(
          new THREE.SphereGeometry(0.075, 12, 9),
          i === 2 ? c.streak : c.hair,
          at(x * 0.128, 0.075 - back * 0.03, z * 0.128 - 0.012, a, [0.92, 1.75 + (i % 2) * 0.18, 0.72]),
        );
      }
      for (const [x, y, rz, sy] of [
        [-0.118, 0.205, -0.5, 1.5],
        [-0.06, 0.228, -0.24, 1.25],
        [0.004, 0.232, 0.08, 1.15],
        [0.07, 0.222, 0.4, 1.4],
        [0.122, 0.195, 0.6, 1.6],
      ])
        h.add(
          new THREE.SphereGeometry(0.05, 12, 9),
          x > 0.1 ? c.streak : c.hair,
          at(x, y, 0.118 - Math.abs(x) * 0.42, 0, [0.95, sy, 0.62], -0.2, rz),
        );
      if (c.style === 'runner') {
        h.add(new THREE.TorusGeometry(0.034, 0.013, 6, 12), c.sash, at(0.165, 0.2, -0.02, Math.PI / 2));
        for (let i = 0; i < 4; i++)
          h.box(0.012, 0.16, 0.05, i % 2 ? c.trim : c.streak, at(0.175, 0.27, -0.06 - i * 0.02, 0, 1, -0.5 - i * 0.25));
      }
      if (c.style === 'folk' && c.hat)
        h.add(new THREE.ConeGeometry(0.34, 0.17, 18), FIGURE.townsfolk.strawHat, at(0, 0.3, 0));
    }
    skin(h, head);
  }
  for (const s of [-1, 1]) {
    const n = s > 0 ? 'L' : 'R',
      arm = joint(`arm${n}`, chest, s * 0.2, 0.41, 0),
      fore = joint(`fore${n}`, arm, 0, -0.27, 0);
    skin(new Kit().add(cap(0.05, 0.19), c.skin, at(0, -0.13, 0)).cyl(0.075, 0.09, 0.13, c.top, at(0, -0.04, 0)), arm);
    skin(
      new Kit()
        .add(cap(0.042, 0.16), c.skin, at(0, -0.1, 0))
        .cyl(0.052, 0.046, 0.15, c.wrap, at(0, -0.12, 0))
        .add(ball(0.052), c.skin, at(0, -0.255, 0, 0, [0.85, 1.15, 1])),
      fore,
    );
    const leg = joint(`leg${n}`, hips, s * 0.085, -0.04, 0),
      shin = joint(`shin${n}`, leg, 0, -0.42, 0);
    skin(
      new Kit()
        .add(cap(0.083, 0.26), c.pants, at(0, -0.18, 0))
        .add(ball(0.088), c.pants, at(0, -0.36, 0, 0, [1.05, 0.9, 1.05])),
      leg,
    );
    skin(
      new Kit()
        .add(cap(0.056, 0.26), c.wrap, at(0, -0.18, 0, 0, [1, 1, 1.1]))
        .add(cap(0.06, 0.13), c.shoe, at(0, -0.415, 0.06, 0, [1.05, 1, 0.85], Math.PI / 2))
        .cyl(0.062, 0.058, 0.05, c.trim, at(0, -0.33, 0)),
      shin,
    );
  }
  let phase = 0;
  const set = (g, x, y, z, k) => {
    g.rotation.x += (x - g.rotation.x) * k;
    g.rotation.y += (y - g.rotation.y) * k;
    g.rotation.z += (z - g.rotation.z) * k;
  };
  return {
    root,
    J,
    get phase() {
      return phase;
    },
    /** mode: ground | air | climb; speed in m/s; spread 0..1 = arms like wings. */
    pose(dt, { mode = 'ground', speed = 0, spread = 0, back = 0, vy = 0, turn = 0, idle = 0 }) {
      const k = 1 - Math.exp(-16 * dt),
        run = clamp(speed / 7),
        fast = clamp((speed - 6) / 7);
      phase += dt * (mode === 'climb' ? 17 : 3.4 + speed * 1.12) * (speed > 0.3 || mode === 'climb' ? 1 : 0);
      const s = Math.sin(phase),
        c2 = Math.cos(phase),
        breathe = Math.sin(idle * 2.1) * 0.02;
      if (mode === 'air') {
        const up = clamp(vy / 9, -1, 1);
        set(J.legL, -1.15 - up * 0.2, 0, 0.06, k);
        set(J.shinL, 1.5, 0, 0, k);
        set(J.legR, 0.35 + up * 0.2, 0, -0.06, k);
        set(J.shinR, 0.7 - up * 0.3, 0, 0, k);
        set(J.armL, 0.5, 0, 1.25 + up * 0.35, k);
        set(J.armR, 0.5, 0, -1.25 - up * 0.35, k);
        set(J.foreL, -0.3, 0, 0.15, k);
        set(J.foreR, -0.3, 0, -0.15, k);
        set(J.chest, 0.28 - up * 0.2, 0, 0, k);
        set(J.head, -0.15, 0, 0, k);
        body.position.y = damp(body.position.y, 0, 14, dt);
      } else {
        const A = lerp(0.5, 1.12, fast) * run,
          legs = (q, r2) => [-q * A - fast * 0.2 * run, Math.max(0.08, (r2 * 0.95 + 0.55) * run * (1 + fast * 0.4))];
        const [l1, k1] = legs(s, c2),
          [l2, k2] = legs(-s, -c2);
        set(J.legL, l1, 0, 0.02, k * 1);
        set(J.legR, l2, 0, -0.02, k);
        set(J.shinL, k1, 0, 0, k);
        set(J.shinR, k2, 0, 0, k);
        const w = spread * run;
        set(J.armL, lerp(s * A * 0.95, 0.55 + s * 0.08, w), 0, lerp(0.14, 1.2, w), k);
        set(J.armR, lerp(-s * A * 0.95, 0.55 - s * 0.08, w), 0, lerp(-0.14, -1.2, w), k);
        set(J.foreL, lerp(-0.25 - run * 1.15, -0.12, w), 0, 0, k);
        set(J.foreR, lerp(-0.25 - run * 1.15, -0.12, w), 0, 0, k);
        if (back) {
          const b = back * run;
          for (const [a, f, q] of [
            [J.armL, J.foreL, 1],
            [J.armR, J.foreR, -1],
          ]) {
            set(a, lerp(a.rotation.x, 0.66 + s * 0.05 * q, b), 0, lerp(a.rotation.z, 0.24 * q, b), 1);
            set(f, lerp(f.rotation.x, 0.02, b), 0, 0, 1);
          }
        }
        set(J.chest, run * 0.12 + fast * (0.34 + back * 0.16) + breathe, -s * 0.16 * run * (1 - back * 0.6), 0, k);
        set(J.head, -run * 0.08 - fast * (0.3 + back * 0.14), s * 0.08 * run, 0, k);
        body.position.y = Math.abs(c2) * 0.07 * run - 0.045 * run + breathe * 0.4;
      }
      if (mode === 'ground' && run < 0.15) {
        const q = 1 - run / 0.15;
        J.legL.rotation.z += 0.1 * q * k;
        J.legR.rotation.x -= 0.16 * q * k;
        J.shinR.rotation.x += 0.2 * q * k;
        J.armR.rotation.x -= 0.25 * q * k;
        J.armR.rotation.z -= 0.5 * q * k;
        J.foreR.rotation.x -= 1.25 * q * k;
        J.foreR.rotation.z += 0.9 * q * k;
        J.armL.rotation.z += 0.06 * q * k;
        J.foreL.rotation.x -= 0.2 * q * k;
        J.hips.rotation.z = damp(J.hips.rotation.z, 0.07 * q, 8, dt);
        J.chest.rotation.z -= 0.1 * q * k;
        J.head.rotation.z += 0.08 * q * k;
        J.head.rotation.y += Math.sin(idle * 0.6) * 0.25 * q * k;
      } else J.hips.rotation.z = damp(J.hips.rotation.z, 0, 12, dt);
      body.rotation.z = damp(body.rotation.z, clamp(-turn * 0.11, -0.4, 0.4) * run, 8, dt);
      body.rotation.x = damp(body.rotation.x, mode === 'climb' ? -0.75 : fast * 0.1, 12, dt);
      if (mode === 'climb') {
        body.position.y = 0.05;
      }
    },
  };
}
/** Motionless people merged into a single mesh. */
export function crowd(scene, places) {
  const k = new Kit(),
    tones = FIGURE.townsfolk.skin,
    tops = FIGURE.townsfolk.tops,
    v = new THREE.Vector3();
  places.forEach(([x, y, z, a], i) => {
    const p = person({
      style: 'folk',
      hat: i % 3 === 0,
      skin: tones[i % 4],
      hair: FIGURE.townsfolk.hair[i % 3],
      top: tops[i % 6],
      trim: tops[(i + 2) % 6],
      pants: FIGURE.townsfolk.pants[i % 3],
      sash: tops[(i + 4) % 6],
    });
    p.J.armL.rotation.set(-0.2 - (i % 3) * 0.4, 0, 0.16);
    p.J.armR.rotation.set(0.1, 0, -0.16);
    p.J.foreL.rotation.x = -0.5 - (i % 2);
    p.J.chest.rotation.y = (i % 5) * 0.1 - 0.2;
    p.root.position.set(x, y, z);
    p.root.rotation.y = a;
    p.root.scale.setScalar(0.94 + (i % 4) * 0.05);
    p.root.updateMatrixWorld(true);
    p.root.traverse((m) => {
      if (m.isMesh && m.material === skinMat) k.add(m.geometry, null, m.matrixWorld);
    });
  });
  void v;
  scene.add(k.mesh(skinMat));
}

/** Two long strips of cloth that follow the movement. */
export function ribbons(scene, colors = FIGURE.ribbons) {
  const N = 14,
    L = 0.17,
    strips = [-1, 1].map((s, q) => {
      const g = new THREE.BufferGeometry(),
        pos = new Float32Array(N * 6),
        col = [],
        ids = [],
        a = new THREE.Color(colors[q]),
        b = new THREE.Color(colors[1 - q]);
      for (let i = 0; i < N; i++) {
        const c = i > N - 5 ? b : a;
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (i < N - 1) ids.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(ids);
      const m = new THREE.Mesh(g, toon({ side: THREE.DoubleSide, brush: 0.05 }));
      m.frustumCulled = false;
      m.castShadow = true;
      scene.add(m);
      return {
        s,
        m,
        p: Array.from({ length: N }, () => new THREE.Vector3()),
        o: Array.from({ length: N }, () => new THREE.Vector3()),
      };
    }),
    d = new THREE.Vector3(),
    side = new THREE.Vector3(),
    root = new THREE.Vector3();
  return {
    strips,
    reset(p) {
      for (const r of strips)
        for (let i = 0; i < N; i++) {
          r.p[i].copy(p).y -= i * L * 0.9;
          r.o[i].copy(r.p[i]);
        }
    },
    update(dt, chest, time, wind) {
      const h = Math.min(dt, 1 / 30);
      for (const r of strips) {
        root.set(r.s * 0.09, 0.42, -0.15);
        chest.localToWorld(root);
        r.p[0].copy(root);
        for (let i = 1; i < N; i++) {
          const p = r.p[i],
            o = r.o[i];
          d.subVectors(p, o).multiplyScalar(Math.pow(0.1, h * 1.6));
          o.copy(p);
          p.add(d);
          const f = i / N;
          p.x += (1.6 * wind + 0.5) * h * h * 3.2 * (0.4 + f) + Math.sin(time * 7 + i * 0.8 + r.s) * 0.0012 * f;
          p.y += -7.5 * h * h + Math.sin(time * 5 + i * 0.6 + r.s * 2) * 0.001 * f;
          p.y = Math.max(p.y, root.y - 1.3);
          p.z += Math.cos(time * 6 + i * 0.7) * 0.001 * f;
        }
        for (let k = 0; k < 5; k++)
          for (let i = 1; i < N; i++) {
            d.subVectors(r.p[i], r.p[i - 1]);
            const l = d.length() || 1e-4;
            d.multiplyScalar((l - L) / l);
            r.p[i].sub(d);
          }
        const a = r.m.geometry.attributes.position;
        side.set(1, 0, 0).applyQuaternion(chest.getWorldQuaternion(new THREE.Quaternion()));
        for (let i = 0; i < N; i++) {
          const w = 0.036 + (i / N) * 0.028,
            tw = Math.sin(time * 3 + i * 0.5 + r.s) * 0.5;
          a.setXYZ(i * 2, r.p[i].x - side.x * w, r.p[i].y - w * tw, r.p[i].z - side.z * w);
          a.setXYZ(i * 2 + 1, r.p[i].x + side.x * w, r.p[i].y + w * tw, r.p[i].z + side.z * w);
        }
        a.needsUpdate = true;
        r.m.geometry.computeVertexNormals();
      }
    },
  };
}
