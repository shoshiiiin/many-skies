// Hairstyles, hats and luggage of the characters. The origin is the head or chest joint, +Z faces forward.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { makeRandom } from '../noise.js';
import { HEADGEAR } from '../palette/headgear.js';
const C = new THREE.Vector3(0, 0.095, -0.012),
  ball = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
/** Lock of hair: curved, flat, tapering to a point. */
function lock(k, a, b, c, width, color) {
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b),
    D = new THREE.Vector3(...c),
    N = 7,
    M = 6,
    rows = [],
    tris = [],
    p = new THREE.Vector3(),
    t = new THREE.Vector3(),
    out = new THREE.Vector3(),
    side = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      v = 1 - u;
    p.set(0, 0, 0)
      .addScaledVector(A, v * v)
      .addScaledVector(B, 2 * v * u)
      .addScaledVector(D, u * u);
    t.set(0, 0, 0)
      .addScaledVector(A, -2 * v)
      .addScaledVector(B, 2 * v - 2 * u)
      .addScaledVector(D, 2 * u)
      .normalize();
    out.copy(p).sub(C).addScaledVector(t, -p.clone().sub(C).dot(t)).normalize();
    side.crossVectors(t, out).normalize();
    const w = width * (0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.25))) * (1 - u ** 2.4);
    rows.push(
      Array.from({ length: M }, (_, j) => {
        const q = (j / M) * 6.283;
        return [
          p.x + side.x * Math.cos(q) * w + out.x * Math.sin(q) * w * 0.42,
          p.y + side.y * Math.cos(q) * w + out.y * Math.sin(q) * w * 0.42,
          p.z + side.z * Math.cos(q) * w + out.z * Math.sin(q) * w * 0.42,
        ];
      }),
    );
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const n = (j + 1) % M;
      tris.push(...rows[i][j], ...rows[i][n], ...rows[i + 1][n], ...rows[i][j], ...rows[i + 1][n], ...rows[i + 1][j]);
    }
  k.tris(tris, color);
}
/** Hair cap that leaves the face free. */
function cap(k, color, r = 0.134, line = 0) {
  const g = new THREE.SphereGeometry(r, 36, 26).toNonIndexed();
  g.scale(1, 1.12, 1.03);
  g.translate(C.x, C.y, C.z);
  const p = g.attributes.position,
    keep = [];
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3,
      z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    if (z < -0.02 + (y - 0.04) * 0.95 - line && y > -0.045)
      for (let j = 0; j < 3; j++) keep.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j));
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  const n = [];
  for (let i = 0; i < keep.length; i += 3) {
    const v = new THREE.Vector3(keep[i], keep[i + 1], keep[i + 2]).sub(C).normalize();
    n.push(v.x, v.y, v.z);
  }
  q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  k.add(q, color);
}
const dir = (az, el, r) => [
  C.x + Math.sin(az) * Math.cos(el) * r,
  C.y + Math.sin(el) * r * 1.12,
  C.z + Math.cos(az) * Math.cos(el) * r * 1.03,
];
/** Fringe: from the hairline downwards, all combed to one side. */
function fringe(k, color, { n = 7, len = 0.085, lean = 0.03, width = 0.026, from = -0.95, to = 0.95 }) {
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / (n - 1),
      s = 0.85 + 0.3 * Math.abs(Math.sin(i * 2.4)),
      A = dir(a, 0.86, 0.13),
      B = dir(a + lean * 3, 0.5, 0.165),
      D = dir(a + lean * 8, 0.5, 0.148);
    k && lock(k, A, B, [D[0], D[1] - len * s, D[2]], width, color);
  }
}
const HEAD = {
  jun(k, h) {
    const r = makeRandom(5);
    cap(k, h);
    for (const [el, n, len] of [
      [0.05, 13, 0.07],
      [0.5, 12, 0.1],
      [0.95, 9, 0.11],
      [1.35, 5, 0.1],
    ])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + el * 2;
        if (el < 0.4 && Math.cos(a) > 0.1) continue;
        const A = dir(a, el, 0.128),
          s = 0.8 + r() * 0.45,
          B = dir(a + 0.16, el + 0.06, 0.128 + len * 0.62),
          D = dir(a + 0.55, el - 0.36, 0.13 + len * s);
        lock(k, A, B, D, 0.03, h);
      }
    fringe(k, h, { n: 7, len: 0.06, lean: 0.07, width: 0.027 });
    for (const s of [-1, 1])
      lock(k, dir(s * 1.35, 0.45, 0.13), dir(s * 1.3, 0.1, 0.16), [s * 0.118, 0.005, 0.045], 0.02, h);
  },
  pim(k, h) {
    const r = makeRandom(12);
    cap(k, h, 0.13);
    for (let i = 0; i < 150; i++) {
      const el = Math.asin(1 - 1.28 * r()),
        a = r() * 6.283,
        [x, y, z] = dir(a, el, 0.132 + r() * 0.03);
      if (z > 0.045 && y < 0.165) continue;
      if (y < -0.03) continue;
      k.add(ball(0.026 + r() * 0.021, 10, 8), h, at(x, y, z, r() * 6, [1, 0.88, 1]));
    }
    for (let i = 0; i < 9; i++) {
      const a = -0.85 + (i / 8) * 1.7;
      const [x, y, z] = dir(a, 0.72 + 0.12 * Math.sin(i * 3), 0.147);
      k.add(ball(0.027 + 0.006 * Math.sin(i * 5), 12, 9), h, at(x, y - 0.012, z, 0, 1));
    }
  },
  oda(k, h, c) {
    cap(k, h, 0.135);
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + (i / 8) * 2.4;
      lock(
        k,
        dir(a, 0.82 - Math.abs(a) * 0.42, 0.13),
        dir(a * 0.8, 1.2, 0.158),
        dir(a * 0.4 + Math.PI, 1.18, 0.142),
        0.027,
        h,
      );
    }
    k.add(ball(0.062, 20, 14), h, at(0, 0.272, -0.052, 0, [1.05, 0.9, 1.05]));
    for (let i = 0; i < 6; i++)
      k.add(new THREE.TorusGeometry(0.047, 0.012, 7, 22), h, at(0, 0.272, -0.052, i * 0.53, [1.15, 1, 1]));
    k.add(new THREE.TorusGeometry(0.05, 0.011, 8, 24), c.red, at(0, 0.234, -0.045, 0, 1, 1.45));
    for (const s of [-1, 1]) {
      k.rod([s * 0.13, 0.325, -0.075], [-s * 0.095, 0.235, -0.03], 0.005, c.metal);
      k.tris(
        [
          s * 0.13,
          0.325,
          -0.075,
          s * 0.19,
          0.345,
          -0.08,
          s * 0.15,
          0.37,
          -0.09,
          s * 0.13,
          0.325,
          -0.075,
          s * 0.15,
          0.37,
          -0.09,
          s * 0.19,
          0.345,
          -0.08,
        ],
        c.trim,
      );
      lock(k, dir(s * 1.15, 0.55, 0.132), dir(s * 1.12, 0.2, 0.162), [s * 0.108, -0.075, 0.075], 0.015, h);
    }
  },
  maren(k, h, c) {
    fringe(k, h, { n: 6, len: 0.02, lean: 0, width: 0.03, from: -0.8, to: 0.8 });
    cap(k, c.red, 0.146, -0.012);
    k.add(
      new THREE.TorusGeometry(0.128, 0.013, 8, 40, 3.5),
      c.trim,
      at(0, 0.128, -0.002, 0, [1.05, 1.02, 1], -0.62, -0.18),
    );
    k.add(ball(0.034), c.red, at(0, 0.0, -0.155));
    for (const s of [-1, 1]) lock(k, [0, 0, -0.16], [s * 0.05, 0.01, -0.21], [s * 0.085, -0.09, -0.19], 0.026, c.red);
  },
  baecker(k, h) {
    fringe(k, h, { n: 7, len: 0.045, lean: -0.05, width: 0.028 });
    const w = HEADGEAR.baker.toque;
    cap(k, h, 0.132);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.283;
      k.add(ball(0.062), w, at(Math.sin(a) * 0.085, 0.262, -0.022 + Math.cos(a) * 0.085, 0, [1, 0.85, 1]));
    }
    k.add(ball(0.1), w, at(0, 0.29, -0.022, 0, [1.05, 0.7, 1.05]));
    k.cyl(0.128, 0.132, 0.055, HEADGEAR.baker.band, at(0, 0.205, -0.018), 0, 32);
    for (const s of [-1, 1])
      lock(k, dir(s * 1.5, 0.35, 0.13), dir(s * 1.45, 0, 0.165), [s * 0.115, -0.11, 0.03], 0.022, h);
  },
  fischer(k, h) {
    cap(k, h, 0.131);
    k.add(new THREE.ConeGeometry(0.3, 0.16, 40, 5, true), HEADGEAR.strawHat.straw, at(0, 0.262, -0.012, 0, 1, -0.06));
    k.add(
      new THREE.ConeGeometry(0.295, 0.152, 40, 1, true).scale(-1, 1, 1),
      HEADGEAR.strawHat.underside,
      at(0, 0.256, -0.012, 0, 1, -0.06),
    );
    for (let i = 1; i < 6; i++)
      k.add(
        new THREE.TorusGeometry(0.3 * (i / 5), 0.0045, 5, 40),
        HEADGEAR.strawHat.braid,
        at(0, 0.342 - 0.16 * (i / 5), -0.012 - 0.06 * (0.09 - 0.16 * (i / 5)), 0, 1, Math.PI / 2 - 0.06),
      );
    for (let i = 0; i < 9; i++) {
      const a = -0.95 + (i / 8) * 1.9;
      lock(
        k,
        [Math.sin(a) * 0.082, 0.002 + Math.abs(a) * 0.028, 0.03 + Math.cos(a) * 0.06],
        [Math.sin(a) * 0.1, -0.045, 0.045 + Math.cos(a) * 0.07],
        [Math.sin(a) * 0.055, -0.115 + Math.abs(a) * 0.03, 0.05 + Math.cos(a) * 0.045],
        0.022,
        h,
      );
    }
    for (const s of [-1, 1])
      lock(k, [s * 0.004, 0.03, 0.118], [s * 0.045, 0.036, 0.118], [s * 0.07, 0.0, 0.092], 0.012, h);
  },
  vesper(k, h, c) {
    cap(k, h, 0.132);
    for (let i = 0; i < 11; i++) {
      const a = 1.15 + (i / 10) * 3.98;
      lock(
        k,
        dir(a, 0.3, 0.128),
        dir(a, -0.1, 0.165),
        [Math.sin(a) * 0.15, -0.2 - 0.05 * Math.sin(i * 3), Math.cos(a) * 0.13 - 0.01],
        0.025,
        h,
      );
    }
    fringe(k, h, { n: 5, len: 0.075, lean: 0.09, width: 0.024, from: -0.9, to: 0.5 });
    k.add(
      new THREE.CylinderGeometry(0.345, 0.36, 0.014, 48),
      HEADGEAR.vesperHat.felt,
      at(0, 0.226, -0.01, 0, 1, -0.07),
    );
    k.cyl(0.1, 0.142, 0.115, HEADGEAR.vesperHat.felt, at(0, 0.285, -0.015, 0, 1, -0.07), 0, 32);
    k.cyl(0.139, 0.146, 0.026, c.red, at(0, 0.243, -0.013, 0, 1, -0.07), 0.2, 32);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283 + 0.2;
      if (Math.cos(a) > 0.82) continue;
      const x = Math.sin(a) * 0.345,
        z = Math.cos(a) * 0.345 - 0.01,
        l = 0.11 + 0.09 * Math.abs(Math.sin(i * 2.7));
      k.rod([x, 0.222, z], [x, 0.222 - l, z], 0.0028, c.red);
      k.add(ball(0.007, 8, 6), HEADGEAR.vesperHat.tassel, at(x, 0.218 - l, z));
    }
    const mask = new THREE.SphereGeometry(0.128, 30, 14, Math.PI / 2 - 1.2, 2.4, 1.62, 0.95);
    k.add(mask, HEADGEAR.vesperMask.face, at(0, 0.085, 0.004, 0, [0.93, 1.12, 0.98]));
    for (let i = 0; i < 9; i++) {
      const a = -0.72 + (i / 8) * 1.44,
        y = 0.034 + 0.008 * Math.cos(a * 3);
      k.rod(
        [Math.sin(a) * 0.117, y + 0.011, 0.006 + Math.cos(a) * 0.124],
        [Math.sin(a + 0.05) * 0.116, y - 0.013, 0.006 + Math.cos(a) * 0.122],
        0.0026,
        HEADGEAR.vesperMask.paint,
      );
    }
  },
};
const pins = (k, c) => {
  for (const s of [-1, 1]) {
    k.rod([s * 0.13, 0.325, -0.075], [-s * 0.095, 0.235, -0.03], 0.005, c.metal);
    k.tris(
      [
        s * 0.13,
        0.325,
        -0.075,
        s * 0.19,
        0.345,
        -0.08,
        s * 0.15,
        0.37,
        -0.09,
        s * 0.13,
        0.325,
        -0.075,
        s * 0.15,
        0.37,
        -0.09,
        s * 0.19,
        0.345,
        -0.08,
      ],
      c.trim,
    );
  }
};
/** Selectable hairstyles. 'pferdeschwanz' is the base model's hair and therefore not listed here. */
const STYLE = {
  kurz: (k, h) => HEAD.jun(k, h),
  locken: (k, h) => HEAD.pim(k, h),
  dutt(k, h) {
    cap(k, h, 0.135);
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + (i / 8) * 2.4;
      lock(
        k,
        dir(a, 0.82 - Math.abs(a) * 0.42, 0.13),
        dir(a * 0.8, 1.2, 0.158),
        dir(a * 0.4 + Math.PI, 1.18, 0.142),
        0.027,
        h,
      );
    }
    k.add(ball(0.062, 20, 14), h, at(0, 0.272, -0.052, 0, [1.05, 0.9, 1.05]));
    for (let i = 0; i < 6; i++)
      k.add(new THREE.TorusGeometry(0.047, 0.012, 7, 22), h, at(0, 0.272, -0.052, i * 0.53, [1.15, 1, 1]));
    fringe(k, h, { n: 5, len: 0.05, lean: 0.05, width: 0.02, from: -0.7, to: 0.7 });
    for (const s of [-1, 1])
      lock(k, dir(s * 1.15, 0.55, 0.132), dir(s * 1.12, 0.2, 0.162), [s * 0.108, -0.075, 0.075], 0.015, h);
  },
  lang(k, h) {
    cap(k, h, 0.135);
    fringe(k, h, { n: 9, len: 0.062, lean: 0.004, width: 0.023, from: -0.92, to: 0.92 });
    for (let i = 0; i < 15; i++) {
      const a = 1.12 + (i / 14) * 4.04,
        l = 0.44 + 0.07 * Math.sin(i * 2.1);
      lock(k, dir(a, 0.55, 0.13), dir(a, -0.05, 0.19), [Math.sin(a) * 0.135, -l, Math.cos(a) * 0.12 - 0.035], 0.035, h);
    }
    for (const s of [-1, 1])
      lock(k, dir(s * 1.12, 0.5, 0.133), dir(s * 1.08, 0.1, 0.17), [s * 0.112, -0.2, 0.07], 0.021, h);
  },
  wind(k, h) {
    const r = makeRandom(31);
    cap(k, h, 0.134);
    for (const [el, n, len] of [
      [0.1, 9, 0.12],
      [0.55, 11, 0.17],
      [0.95, 9, 0.19],
      [1.3, 5, 0.18],
    ])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + el;
        if (Math.cos(a) > 0.35 && el < 0.5) continue;
        const A = dir(a, el, 0.128),
          l = len * (0.8 + r() * 0.5);
        lock(
          k,
          A,
          [A[0] * 1.3, A[1] + 0.05, A[2] * 1.2 - 0.02],
          [A[0] * 1.25 + (r() - 0.5) * 0.04, A[1] + l * 0.45, A[2] - l],
          0.031,
          h,
        );
      }
    fringe(k, h, { n: 6, len: 0.055, lean: -0.08, width: 0.026 });
  },
  wild(k, h) {
    const r = makeRandom(77);
    cap(k, h, 0.137);
    for (const [el, n, len] of [
      [-0.05, 9, 0.34],
      [0.35, 12, 0.36],
      [0.75, 11, 0.32],
      [1.15, 7, 0.26],
    ])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + el * 3;
        if (Math.cos(a) > 0.2 && el < 0.7) continue;
        const A = dir(a, el, 0.128),
          l = len * (0.75 + r() * 0.5);
        lock(
          k,
          A,
          [A[0] * 2 + (r() - 0.5) * 0.06, A[1] + 0.07, A[2] * 1.5 - 0.06],
          [A[0] * 1.9, A[1] - l * 0.75, A[2] - l * 0.62],
          0.045,
          h,
        );
      }
    fringe(k, h, { n: 7, len: 0.07, lean: -0.06, width: 0.034 });
    for (const s of [-1, 1])
      lock(k, dir(s * 1.2, 0.5, 0.13), dir(s * 1.2, 0.1, 0.19), [s * 0.15, -0.15, 0.05], 0.03, h);
  },
  iro(k, h) {
    cap(k, h, 0.1275);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 12; i++) {
        const e = 0.72 + (i / 11) * 2.35,
          y = C.y + Math.sin(e) * 0.143,
          z = C.z + Math.cos(e) * 0.132,
          l = 0.12 + 0.05 * Math.sin((i / 11) * 3.14);
        lock(
          k,
          [(j - 0.5) * 0.026, y, z],
          [(j - 0.5) * 0.03, y + l * 0.6, z - 0.01],
          [(j - 0.5) * 0.012, y + l * (0.6 + Math.sin(e) * 0.5), z + Math.cos(e) * l * 0.6 - 0.035],
          0.028,
          h,
        );
      }
  },
};
/** Headwear, fits over any hairstyle. */
const GEAR = {
  band(k, c) {
    k.add(
      new THREE.TorusGeometry(0.137, 0.016, 8, 48),
      c.red,
      at(0, 0.168, -0.012, 0, [1.02, 1.05, 1.5], Math.PI / 2 - 0.1),
    );
    k.add(
      new THREE.CylinderGeometry(0.163, 0.163, 0.046, 24, 1, true, -0.55, 1.1),
      c.metal,
      at(0, 0.174, -0.012),
      0.12,
    );
    k.add(
      new THREE.CylinderGeometry(0.017, 0.017, 0.006, 20),
      c.trim,
      at(-0.018, 0.174, 0.151, -0.12, 1, Math.PI / 2),
      0.2,
    );
    k.add(new THREE.TorusGeometry(0.014, 0.005, 6, 18, 4.2), c.trim, at(0.024, 0.174, 0.15, 0.16, 1, 0, 0.9), 0.2);
    for (const s of [-1, 1])
      lock(k, [s * 0.012, 0.165, -0.155], [s * 0.05, 0.15, -0.22], [s * 0.075, 0.02, -0.26], 0.02, c.red);
  },
  brille(k, c) {
    k.add(
      new THREE.TorusGeometry(0.14, 0.012, 8, 44),
      HEADGEAR.goggles.strap,
      at(0, 0.19, -0.012, 0, [1, 1.03, 1.4], Math.PI / 2 - 0.2),
    );
    for (const s of [-1, 1]) {
      k.add(
        new THREE.CylinderGeometry(0.036, 0.04, 0.034, 24),
        c.metal,
        at(s * 0.046, 0.203, 0.127, s * 0.3, 1, Math.PI / 2 - 0.28),
      );
      k.add(
        new THREE.SphereGeometry(0.03, 18, 10),
        HEADGEAR.goggles.lens,
        at(s * 0.05, 0.208, 0.14, s * 0.3, [1, 1, 0.5]),
        0.45,
      );
    }
    k.rod([-0.016, 0.205, 0.142], [0.016, 0.205, 0.142], 0.007, c.metal);
  },
  nadeln: (k, c) => pins(k, c),
  falter(k, c) {
    for (const s of [-1, 1]) {
      k.add(ball(0.05, 18, 12), c.red, at(s * 0.062, 0.115, 0.108, s * 0.5, [0.95, 0.62, 0.16], 0, s * 0.35));
      k.add(ball(0.031, 14, 10), c.red, at(s * 0.052, 0.066, 0.112, s * 0.45, [0.9, 0.62, 0.18], 0, -s * 0.5));
      k.add(ball(0.02, 14, 10), HEADGEAR.moth.eyeSpot, at(s * 0.046, 0.094, 0.123, s * 0.4, [1.25, 0.5, 0.3]));
      k.add(ball(0.009, 10, 8), c.iris, at(s * 0.045, 0.094, 0.13, s * 0.4, [1.2, 0.6, 0.4]), 3);
      lock(k, [s * 0.006, 0.12, 0.128], [s * 0.03, 0.2, 0.15], [s * 0.075, 0.235, 0.12], 0.006, c.metal);
    }
    k.add(ball(0.012, 10, 8), c.metal, at(0, 0.1, 0.132, 0, [0.8, 2.6, 0.8]), 0.2);
  },
  strohhut(k) {
    k.add(new THREE.ConeGeometry(0.31, 0.15, 40, 5, true), HEADGEAR.strawHat.straw, at(0, 0.272, -0.012, 0, 1, -0.06));
    for (let i = 1; i < 6; i++)
      k.add(
        new THREE.TorusGeometry(0.31 * (i / 5), 0.0045, 5, 40),
        HEADGEAR.strawHat.braid,
        at(0, 0.347 - 0.15 * (i / 5), -0.016, 0, 1, Math.PI / 2 - 0.06),
      );
  },
  maske(k, c) {
    const g = new THREE.SphereGeometry(0.134, 30, 22, Math.PI / 2 - 1.15, 2.3, 0.72, 1.6);
    k.add(g, HEADGEAR.crackedMask.face, at(0, 0.076, 0.007, 0, [0.95, 1.2, 0.99]));
    const crack = [
      [0.012, 0.225],
      [-0.006, 0.18],
      [0.014, 0.14],
      [0.0, 0.1],
      [0.016, 0.05],
      [0.004, 0.0],
    ];
    for (let i = 0; i < crack.length - 1; i++) {
      const z = (y) => 0.007 + 0.1345 * Math.sqrt(Math.max(0, 1 - ((y - 0.076) / 0.161) ** 2));
      k.rod(
        [crack[i][0], crack[i][1], z(crack[i][1])],
        [crack[i + 1][0], crack[i + 1][1], z(crack[i + 1][1])],
        0.003,
        HEADGEAR.crackedMask.crack,
      );
    }
    k.add(ball(0.013, 14, 10), c.iris, at(-0.045, 0.094, 0.127, -0.36, [1, 1, 0.4]), 3);
    k.add(new THREE.TorusGeometry(0.022, 0.004, 8, 24), HEADGEAR.crackedMask.crack, at(-0.045, 0.094, 0.128, -0.36));
  },
  hoerner(k, c) {
    for (const s of [-1, 1]) {
      lock(k, [s * 0.075, 0.19, 0.055], [s * 0.17, 0.25, 0.09], [s * 0.15, 0.38, 0.03], 0.03, c.metal);
      k.add(new THREE.TorusGeometry(0.03, 0.009, 8, 20), c.red, at(s * 0.082, 0.197, 0.058, s * 0.9, 1, 1.1));
    }
  },
};
/** The hero's head: hairstyle plus headwear as one kit. */
export function crest(style, gear, look) {
  const k = new Kit();
  STYLE[style]?.(k, look.hair, look);
  if (gear === 'nadeln' && !STYLE[style]) lowPins(k, look);
  else GEAR[gear]?.(k, look);
  return k;
}
/** With the base model's ponytail the pins sit lower, straight through the root of the tail. */
function lowPins(k, c) {
  for (const s of [-1, 1]) {
    k.rod([s * 0.15, 0.225, -0.135], [-s * 0.1, 0.115, -0.115], 0.005, c.metal);
    k.tris(
      [
        s * 0.15,
        0.225,
        -0.135,
        s * 0.2,
        0.235,
        -0.14,
        s * 0.165,
        0.262,
        -0.14,
        s * 0.15,
        0.225,
        -0.135,
        s * 0.165,
        0.262,
        -0.14,
        s * 0.2,
        0.235,
        -0.14,
      ],
      c.trim,
    );
  }
}
/** Luggage on the back. */
const BACK = {
  oda(k, h, c) {
    k.add(new THREE.CylinderGeometry(0.052, 0.052, 0.86, 20), c.trim, at(0.02, 0.08, -0.17, 0, 1, 0.12, 0.72));
    for (const s of [-0.34, 0, 0.34])
      k.add(
        new THREE.CylinderGeometry(0.056, 0.056, 0.05, 20),
        s ? c.sash : c.red,
        at(0.02 - Math.sin(0.72) * s, 0.08 + Math.cos(0.72) * s, -0.17 + 0.12 * s, 0, 1, 0.12, 0.72),
      );
  },
  pim(k, h, c) {
    k.rod([0.12, -0.32, -0.15], [-0.16, 0.72, -0.17], 0.014, HEADGEAR.staff.wood);
    k.rod([-0.16, 0.72, -0.17], [-0.17, 0.74, 0.12], 0.011, HEADGEAR.staff.wood);
    k.rod([-0.17, 0.74, 0.11], [-0.17, 0.66, 0.11], 0.003, HEADGEAR.staff.string);
    k.add(ball(0.082, 20, 14), HEADGEAR.staff.lanternLight, at(-0.17, 0.57, 0.11, 0, [1, 1.12, 1]), 1.7);
    for (const y of [0.655, 0.485]) k.cyl(0.042, 0.042, 0.018, HEADGEAR.staff.lanternCap, at(-0.17, y, 0.11), 0, 18);
    for (let i = -1; i < 2; i++)
      k.add(
        new THREE.TorusGeometry(0.083 - Math.abs(i) * 0.012, 0.003, 5, 26),
        HEADGEAR.staff.lanternRib,
        at(-0.17, 0.57 + i * 0.042, 0.11, 0, 1, Math.PI / 2),
      );
    k.box(0.24, 0.27, 0.12, c.dark, at(0, -0.02, -0.15), 0);
    k.box(0.25, 0.1, 0.13, c.sash, at(0, 0.09, -0.15), 0);
  },
  vesper(k, h, c) {
    for (const s of [-1, 1]) {
      const a = s * 0.13 + 0.62,
        dx = Math.sin(a),
        dy = Math.cos(a),
        o = [0, 0.02, -0.2 - s * 0.012];
      k.tris(
        [
          o[0] - dx * 0.02 - dy * 0.05,
          o[1] - dy * 0.02 + dx * 0.05,
          o[2],
          o[0] - dx * 0.02 + dy * 0.05,
          o[1] - dy * 0.02 - dx * 0.05,
          o[2],
          o[0] - dx * 0.78,
          o[1] - dy * 0.78,
          o[2],
        ],
        HEADGEAR.blades.face,
      );
      k.tris(
        [
          o[0] - dx * 0.02 + dy * 0.05,
          o[1] - dy * 0.02 - dx * 0.05,
          o[2] - 0.004,
          o[0] - dx * 0.02 - dy * 0.05,
          o[1] - dy * 0.02 + dx * 0.05,
          o[2] - 0.004,
          o[0] - dx * 0.78,
          o[1] - dy * 0.78,
          o[2] - 0.004,
        ],
        HEADGEAR.blades.back,
      );
      k.rod([o[0], o[1], o[2]], [dx * 0.3, o[1] + dy * 0.3, o[2]], 0.018, HEADGEAR.blades.leather);
      k.add(
        new THREE.TorusGeometry(0.085, 0.018, 10, 26),
        HEADGEAR.blades.leather,
        at(dx * 0.38 + s * 0.05, o[1] + dy * 0.38, o[2]),
      );
    }
    k.cyl(0.026, 0.026, 0.05, c.metal, at(0, 0.02, -0.2, 0, 1, Math.PI / 2), 0.3, 16);
  },
};
/** Half echo mask for Oda, for when her shadow has been cut off. */
export function echoMask() {
  const k = new Kit(),
    g = new THREE.SphereGeometry(0.133, 26, 20, Math.PI / 2 - 1.05, 2.1, 0.75, 1.5);
  k.add(g, HEADGEAR.echoMask.face, at(0, 0.078, 0.006, 0, [0.95, 1.2, 0.98]));
  for (const s of [-1, 1]) {
    k.add(
      ball(1, 14, 8),
      HEADGEAR.echoMask.eyeHole,
      at(s * 0.045, 0.092, 0.127, s * 0.36, [0.027, 0.009, 0.008], 0, s * 0.42),
    );
    k.add(
      ball(1, 10, 6),
      HEADGEAR.echoMask.eyeGlow,
      at(s * 0.044, 0.091, 0.134, s * 0.36, [0.01, 0.0045, 0.004], 0, s * 0.42),
      5,
    );
  }
  k.box(0.009, 0.14, 0.006, HEADGEAR.echoMask.paint, at(0, 0.15, 0.135, 0, 1, -0.18));
  return k;
}
// Head and back kits for a named character.
export function gearOf(id, look) {
  const head = new Kit(),
    back = new Kit();
  HEAD[id](head, look.hair, look);
  BACK[id]?.(back, look.hair, look);
  return { head, back: BACK[id] ? back : null };
}
