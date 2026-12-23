// The fixed places: Ancient Tree, Wind Harbour with pagoda, gate path, bridges, floating islands, crystals in the crater.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon } from '../toon.js';
import { makeRandom, lerp, clamp, smooth } from '../noise.js';
import { crown } from '../nature.js';
import { house } from '../town.js';
import { PLACE, ISLES, PATHS, RIFTS, KIND, spline } from './terrain.js';
import { PLACES_COLORS } from '../palette/places.js';

const WOOD = PLACES_COLORS.wood,
  DARK = PLACES_COLORS.woodDark,
  RED = PLACES_COLORS.red,
  GOLD = PLACES_COLORS.gold,
  STONE = PLACES_COLORS.stone;
const merge = (scene, kit, options, shadow = true) => {
  const m = kit.mesh(toon(options), shadow);
  scene.add(m);
  return m;
};
/** Round surface in the air that you can walk under. */
const disc = (solids, x, y, z, r, inner = 0) =>
  solids.add({
    x0: x - r,
    x1: x + r,
    z0: z - r,
    z1: z + r,
    pass: true,
    base: 0,
    top: (a, b) => {
      const d = Math.hypot(a - x, b - z);
      return d < r && d >= inner ? y : -99;
    },
  });

// ---- Ancient Tree: roots to walk up, trunk to run up, three circular walkways, the crown above
export const TREE = {
  top: 112,
  rings: [
    [38, 17],
    [74, 16],
    [112, 19],
  ],
};
const trunkR = (y) => 7.4 + 13 * Math.exp(-y / 8) + smooth(84, 120, y) * 3;
function bigLeaves() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    r = makeRandom(9);
  g.fillStyle = PLACES_COLORS.texture.base;
  for (let i = 0; i < 190; i++) {
    const a = r() * 6.283,
      d = Math.sqrt(r()) * 112;
    g.save();
    g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    g.rotate(r() * 6.28);
    g.beginPath();
    g.ellipse(0, 0, 13, 5.5, 0, 0, 6.3);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
function greatTree(scene, solids) {
  const { x, z, y: g } = PLACE.baum,
    r = makeRandom(71),
    k = new Kit(),
    RAD = 56,
    H = 34,
    P = (i, j) => {
      const a = (i / RAD) * 6.283,
        y = (j / H) ** 1.4 * 118 - 1.5,
        wob = 1 + 0.13 * Math.sin(a * 7 + y * 0.05) * (0.4 + Math.exp(-y / 14)) + 0.05 * Math.sin(a * 17 - y * 0.12),
        q = trunkR(Math.max(0, y)) * wob;
      return [Math.sin(a) * q, y, Math.cos(a) * q];
    },
    tri = [];
  for (let j = 0; j < H; j++)
    for (let i = 0; i < RAD; i++) {
      const A = P(i, j),
        B = P(i + 1, j),
        C = P(i + 1, j + 1),
        D = P(i, j + 1);
      tri.push(...A, ...B, ...C, ...A, ...C, ...D);
    }
  k.tris(tri, PLACES_COLORS.rock.cliff, at(x, g, z));
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + r() * 0.3,
      y0 = 78 + r() * 26,
      l = 34 + r() * 22,
      tip = [x + Math.sin(a) * l, g + y0 + 24 + r() * 18, z + Math.cos(a) * l],
      mid = [x + Math.sin(a) * l * 0.5, g + y0 + 9, z + Math.cos(a) * l * 0.5];
    k.rod([x + Math.sin(a) * 4, g + y0, z + Math.cos(a) * 4], mid, 3.4, PLACES_COLORS.tree.trunk, 2.3);
    k.rod(mid, tip, 2.3, PLACES_COLORS.tree.trunk, 0.8);
    blobs.push([tip[0] - x, tip[1] - g + 4, tip[2] - z, 21 + r() * 7]);
  }
  blobs.push([0, 146, 0, 33], [12, 132, 16, 27], [-17, 130, -9, 28]);
  merge(scene, k, {
    brush: 0.42,
    key: 'rinde',
    fColor: '{ float s=vn(vec2(atan(vWp.x,vWp.z)*26.,vWp.y*.16)); diffuseColor.rgb*=.72+.5*smoothstep(.35,.62,s); }',
  });
  const leaf = crown(blobs, r, 13, 190),
    leaves = new THREE.Mesh(
      leaf,
      toon({
        side: THREE.DoubleSide,
        map: bigLeaves(),
        alphaTest: 0.5,
        key: 'krone',
        brush: 0.25,
        vMain:
          'float sw=sin(uTime*.9+position.x*.09)*.5+sin(uTime*2.3+position.z*.2)*.2; transformed.xz+=sw*(uWind+.3); transformed.y+=sw*.3;',
        fColor:
          '{ float q=vn(vWp.xz*.06+vWp.y*.04); vec3 day=mix(vec3(.78,.17,.045),vec3(1.,.5,.07),smoothstep(.3,.7,q)), night=mix(vec3(.16,.32,.9),vec3(.6,.8,1.),smoothstep(.35,.75,q)); diffuseColor.rgb*=mix(day,night,uMoon); }',
        fEnd: 'outgoingLight+=diffuseColor.rgb*mix(vec3(1.,.8,.45)*pow(clamp(dot(-normalize((viewMatrix*vec4(uSun,0.)).xyz),normalize(vViewPosition)),0.,1.),2.)*.7+.1,vec3(.75),uMoon);',
      }),
    );
  leaves.position.set(x, g, z);
  leaves.castShadow = false;
  scene.add(leaves);
  solids.add({
    x0: x - 21,
    x1: x + 21,
    z0: z - 21,
    z1: z + 21,
    base: g,
    top: (a, b) => {
      const d = Math.hypot(a - x, b - z);
      return d > 20.4 ? -99 : d < 7.6 ? g + TREE.top : Math.min(g + TREE.top, g - 8 * Math.log((d - 7.4) / 13));
    },
  });
  const deck = new Kit();
  for (const [h, R] of TREE.rings) {
    disc(solids, x, g + h, z, R, 6);
    const n = Math.round(R * 2.6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283,
        w = (6.283 * R) / n;
      deck.box(
        w * 0.97,
        0.3,
        R - 6,
        i % 3 ? PLACES_COLORS.deck.plank : PLACES_COLORS.deck.plankAlt,
        at(x + (Math.sin(a) * (R + 6)) / 2, g + h - 0.16, z + (Math.cos(a) * (R + 6)) / 2, a),
      );
      if (i % 2 === 0) {
        const px = x + Math.sin(a) * (R - 0.3),
          pz = z + Math.cos(a) * (R - 0.3);
        deck.rod([px, g + h, pz], [px, g + h + 1.1, pz], 0.09, RED);
        const b = ((i + 2) / n) * 6.283;
        if (i % 10)
          deck.rod(
            [px, g + h + 1.05, pz],
            [x + Math.sin(b) * (R - 0.3), g + h + 1.05, z + Math.cos(b) * (R - 0.3)],
            0.07,
            RED,
          );
      }
      if (i % 6 === 0) {
        const px = x + Math.sin(a) * (R - 1),
          pz = z + Math.cos(a) * (R - 1);
        deck.rod([x + Math.sin(a) * 7, g + h - 6, z + Math.cos(a) * 7], [px, g + h - 0.3, pz], 0.35, WOOD, 0.22);
        deck.add(
          new THREE.SphereGeometry(0.42, 12, 9),
          PLACES_COLORS.deck.lantern,
          at(px, g + h - 1.4, pz, 0, [1, 1.3, 1]),
          1.2,
        );
      }
    }
  }
  merge(scene, deck, { brush: 0.22 });
}

// ---- Wind Harbour
function village(scene, solids) {
  const { x: cx, z: cz, y: g } = PLACE.hafen,
    r = makeRandom(207),
    variants = [],
    wheels = [],
    lamps = [],
    spots = [];
  for (const [w, d, f, flip] of [
    [10, 9, 1, false],
    [12, 10, 2, false],
    [9, 11, 2, true],
    [13, 9, 1, false],
    [10, 10, 3, false],
  ]) {
    const k = new Kit(),
      bodies = [];
    house(k, { add: (b) => bodies.push(b) }, r, [], [], 0, 0, w, d, f, flip);
    variants.push({ geo: k.build(), bodies, list: [], w, d });
  }
  for (const [n, R, off] of [
    [8, 33, 0.2],
    [13, 58, 0.05],
  ])
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + off,
        px = cx + Math.sin(a) * R,
        pz = cz + Math.cos(a) * R,
        v = variants[(r() * variants.length) | 0];
      if (R > 50 && (i === 5 || i === 8)) continue;
      v.list.push({ x: px, z: pz, a: a + Math.PI + (r() - 0.5) * 0.25 });
      spots.push([px, pz]);
    }
  const material = toon({ brush: 0.2 });
  for (const v of variants) {
    if (!v.list.length) continue;
    const m = new THREE.InstancedMesh(v.geo, material, v.list.length);
    v.list.forEach((q, i) => {
      m.setMatrixAt(i, at(q.x, g - 0.1, q.z, q.a));
      const c = Math.cos(q.a),
        s = Math.sin(q.a);
      for (const b of v.bodies) {
        const mx = (b.x0 + b.x1) / 2,
          mz = (b.z0 + b.z1) / 2,
          hx = (b.x1 - b.x0) / 2,
          hz = (b.z1 - b.z0) / 2,
          wx = q.x + mx * c + mz * s,
          wz = q.z - mx * s + mz * c,
          ex = Math.abs(hx * c) + Math.abs(hz * s),
          ez = Math.abs(hx * s) + Math.abs(hz * c);
        solids.add({
          x0: wx - ex,
          x1: wx + ex,
          z0: wz - ez,
          z1: wz + ez,
          base: g,
          top: (a, b2) => {
            const dx = a - q.x,
              dz = b2 - q.z,
              lx = dx * c - dz * s,
              lz = dx * s + dz * c;
            return lx < b.x0 || lx > b.x1 || lz < b.z0 || lz > b.z1 ? -99 : g - 0.1 + b.top(lx, lz);
          },
        });
      }
    });
    m.castShadow = m.receiveShadow = true;
    m.computeBoundingSphere();
    scene.add(m);
  }
  // Pagoda: five tiers with curved roofs
  const k = new Kit(),
    levels = [];
  let y = g;
  for (let i = 0; i < 5; i++) {
    const s = 7.6 - i * 1.15,
      h = 5.2 - i * 0.35,
      eave = s + 2.2 - i * 0.12;
    k.box(s * 2, h, s * 2, i % 2 ? PLACES_COLORS.pagoda.wall : PLACES_COLORS.pagoda.wallAlt, at(cx, y + h / 2, cz));
    for (const a of [0, 1, 2, 3]) {
      const c = Math.cos(a * 1.5708),
        q = Math.sin(a * 1.5708);
      for (const o of [-0.98, -0.33, 0.33, 0.98])
        k.box(0.42, h, 0.42, RED, at(cx + c * s * o + q * s, y + h / 2, cz - q * s * o + c * s, a * 1.5708));
      for (const o of [-0.65, 0, 0.65])
        k.box(
          s * 0.4,
          h * 0.5,
          0.2,
          PLACES_COLORS.pagoda.window,
          at(cx + c * s * o + q * (s + 0.02), y + h * 0.52, cz - q * s * o + c * (s + 0.02), a * 1.5708),
          0.6,
        );
      const quad = [],
        P = (o, u) => {
          const e = lerp(s * 0.62, eave, u),
            up = 1.5 * (1 - u) ** 1.6 + 0.75 * Math.abs(o) ** 4 * u;
          return [cx + c * e * o + q * e, y + h + up, cz - q * e * o + c * e];
        };
      for (let j = 0; j < 10; j++)
        for (let m = 0; m < 4; m++) {
          const o0 = -1 + j / 5,
            o1 = -1 + (j + 1) / 5,
            A = P(o0, m / 4),
            B = P(o0, (m + 1) / 4),
            C = P(o1, (m + 1) / 4),
            D = P(o1, m / 4);
          quad.push(...A, ...B, ...C, ...A, ...C, ...D);
        }
      k.tris(quad, PLACES_COLORS.roof.tile);
      k.tris(
        quad
          .map((v, n) => (n % 3 === 1 ? v - 0.25 : v))
          .reduce((o, v, n, all) => {
            if (n % 9 === 0) o.push(...all.slice(n, n + 3), ...all.slice(n + 6, n + 9), ...all.slice(n + 3, n + 6));
            return o;
          }, []),
        WOOD,
      );
      for (let j = 0; j <= 12; j++) {
        const o = -1 + j / 6;
        for (let m = 0; m < 3; m++)
          k.rod(P(o, m / 3), P(o, (m + 1) / 3), 0.1, j % 2 ? PLACES_COLORS.roof.rib : PLACES_COLORS.roof.ribAlt);
      }
    }
    levels.push([eave, y + h + 0.3, s * 0.62, y + h + 1.6]);
    y += h + 1.3;
  }
  k.rod([cx, y - 0.6, cz], [cx, y + 7, cz], 0.32, GOLD, 0.08);
  for (let i = 0; i < 6; i++)
    k.add(
      new THREE.TorusGeometry(0.95 - i * 0.12, 0.12, 6, 18),
      GOLD,
      at(cx, y + 1 + i * 0.8, cz, 0, 1, Math.PI / 2),
      0.4,
    );
  merge(scene, k, { brush: 0.16, side: THREE.DoubleSide, key: 'pagode' });
  solids.add({
    x0: cx - 10,
    x1: cx + 10,
    z0: cz - 10,
    z1: cz + 10,
    base: g,
    top: (a, b) => {
      const d = Math.max(Math.abs(a - cx), Math.abs(b - cz));
      let h = -99;
      for (const [e, low, s, high] of levels)
        if (d <= e) h = Math.max(h, d < s ? high : lerp(high, low, (d - s) / (e - s)));
      return h;
    },
  });
  void wheels;
  void lamps;
  // Square with a ring of lanterns and market stalls
  const m = new Kit();
  m.cyl(17, 17.4, 0.3, PLACES_COLORS.market.ground, at(cx, g - 0.02, cz), 0, 48);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283,
      px = cx + Math.sin(a) * 17.6,
      pz = cz + Math.cos(a) * 17.6;
    m.rod([px, g, pz], [px, g + 4, pz], 0.1, DARK);
    m.add(
      new THREE.SphereGeometry(0.4, 12, 9),
      i % 2 ? PLACES_COLORS.market.lantern : PLACES_COLORS.market.lanternAlt,
      at(px, g + 3.7, pz, 0, [1, 1.3, 1]),
      1.1,
    );
    const b = ((i + 1) / 16) * 6.283,
      qx = cx + Math.sin(b) * 17.6,
      qz = cz + Math.cos(b) * 17.6;
    for (let j = 0; j < 6; j++) {
      const p = (t) => [lerp(px, qx, t), g + 4 - Math.sin(Math.PI * t) * 0.8, lerp(pz, qz, t)],
        u = p(j / 6),
        w = p((j + 1) / 6);
      m.rod(u, w, 0.025, DARK);
      m.tris([...u, ...w, (u[0] + w[0]) / 2, u[1] - 0.7, (u[2] + w[2]) / 2], PLACES_COLORS.market.awning[j % 4]);
    }
  }
  merge(scene, m, { side: THREE.DoubleSide, key: 'platz', brush: 0.18 });
  return spots;
}

// ---- Gate path to the summit
/** Positions and headings of the gates along the summit path. */
export function gateSpots(ground) {
  const line = spline(PATHS[4], 1),
    out = [];
  let run = 0;
  for (let i = 1; i < line.length - 8; i++) {
    const [x, z] = line[i];
    run++;
    if (Math.hypot(x - RIFTS[3].x, z - RIFTS[3].z) < 30 || x > -330) continue;
    if (run >= (i > line.length - 130 ? 6 : 11)) {
      run = 0;
      const [bx, bz] = line[i + 1];
      out.push({ x, z, y: ground(x, z), a: Math.atan2(bx - x, bz - z) });
    }
  }
  return out;
}
function gates(scene, solids) {
  const k = new Kit();
  for (const s of [-1, 1]) {
    k.rod([s * 2.9, -1.6, 0], [s * 2.6, 6.2, 0], 0.36, RED, 0.3);
    k.cyl(0.52, 0.56, 1.5, DARK, at(s * 2.88, 0, 0), 0, 10);
    k.rod([s * 2.6, 6.8, 0], [s * 4.5, 7.35, 0], 0.32, DARK, 0.3);
  }
  k.box(6.6, 0.42, 0.42, RED, at(0, 5.1, 0));
  k.box(6.4, 0.5, 0.62, RED, at(0, 6.35, 0));
  k.box(6.4, 0.34, 0.82, DARK, at(0, 6.8, 0));
  k.box(0.9, 1, 0.16, GOLD, at(0, 5.75, 0.2), 0.4);
  const list = gateSpots(solids.ground),
    m = new THREE.InstancedMesh(k.build(), toon({ brush: 0.18 }), list.length);
  list.forEach((q, i) => {
    m.setMatrixAt(i, at(q.x, q.y, q.z, q.a));
    solids.add({
      x0: q.x - 3.4,
      x1: q.x + 3.4,
      z0: q.z - 3.4,
      z1: q.z + 3.4,
      pass: true,
      base: 0,
      top: (a, b) => {
        const dx = a - q.x,
          dz = b - q.z;
        return Math.abs(dx * Math.sin(q.a) + dz * Math.cos(q.a)) < 0.7 ? q.y + 6.98 : -99;
      },
    });
  });
  m.castShadow = m.receiveShadow = true;
  m.computeBoundingSphere();
  scene.add(m);
  return list;
}
function bridge(k, solids, [ax, az], [bx, bz], w = 4.4) {
  const L = Math.hypot(bx - ax, bz - az),
    dx = (bx - ax) / L,
    dz = (bz - az) / L,
    yaw = Math.atan2(dx, dz),
    h0 = Math.max(0.2, solids.ground(ax, az)),
    h1 = Math.max(0.2, solids.ground(bx, bz)),
    y = (t) => lerp(h0, h1, t) + 0.12 + 3.4 * Math.sin(Math.PI * clamp(t)),
    n = Math.round(L / 0.95);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      s = -Math.atan((y(t + 0.01) - y(t - 0.01)) / (L * 0.02));
    k.box(
      w,
      0.2,
      0.9,
      i % 2 ? PLACES_COLORS.bridge.plank : PLACES_COLORS.bridge.plankAlt,
      at(ax + dx * L * t, y(t) - 0.1, az + dz * L * t, yaw, 1, s),
    );
  }
  for (const s of [-1, 1]) {
    const P = (t, up) => [ax + dx * L * t + dz * s * w * 0.5, y(t) + up, az + dz * L * t - dx * s * w * 0.5];
    for (let i = 0; i < 12; i++) {
      k.rod(P(i / 12, 1.15), P((i + 1) / 12, 1.15), 0.12, RED);
      k.rod(P(i / 12, -0.3), P((i + 1) / 12, -0.3), 0.2, PLACES_COLORS.bridge.beam);
      k.rod(P(i / 12, -0.3), P(i / 12, 1.4), 0.13, RED);
    }
    for (const t of [0.3, 0.7]) k.rod(P(t, -8), P(t, 0), 0.34, WOOD);
  }
  const reach = L / 2 + w;
  const mx = (ax + bx) / 2,
    mz = (az + bz) / 2;
  solids.add({
    x0: mx - reach,
    x1: mx + reach,
    z0: mz - reach,
    z1: mz + reach,
    pass: true,
    base: 0,
    top: (a, b) => {
      const u = (a - ax) * dx + (b - az) * dz,
        v = (a - ax) * dz - (b - az) * dx;
      return u < 0 || u > L || Math.abs(v) > w / 2 ? -99 : y(u / L);
    },
  });
}
function isles(scene, solids, trees) {
  const k = new Kit(),
    r = makeRandom(88);
  for (const [x, y, z, R] of ISLES) {
    const rock = new THREE.IcosahedronGeometry(1, 3),
      p = rock.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i),
        n = 1 + 0.16 * Math.sin(a * 5 + x) * Math.cos(c * 4 + z),
        low = b < 0 ? Math.abs(b) ** 0.8 * (1.35 + 0.35 * Math.sin(a * 9) * Math.cos(c * 7)) : 0;
      p.setXYZ(
        i,
        a * n * (b < 0 ? 1 - 0.45 * low * 0.7 : 1),
        b < 0 ? -low : b * 0.02,
        c * n * (b < 0 ? 1 - 0.45 * low * 0.7 : 1),
      );
    }
    rock.computeVertexNormals();
    k.add(rock, PLACES_COLORS.isle.rock, at(x, y - 0.75, z, 0, [R, R, R]));
    k.cyl(R * 0.98, R * 0.94, 0.9, PLACES_COLORS.isle.grass, at(x, y - 0.44, z), 0, 40);
    for (let i = 0; i < R * 1.6; i++) {
      const a = r() * 6.283,
        l = 1.5 + r() * 4;
      k.add(
        new THREE.ConeGeometry(0.4 + r() * 0.5, l, 5),
        PLACES_COLORS.isle.moss,
        at(x + Math.sin(a) * R * 0.96, y - l / 2 - 0.3, z + Math.cos(a) * R * 0.96, a, 1, Math.PI),
      );
    }
    disc(solids, x, y, z, R);
    const n = Math.round(R / 5);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283,
        d = R * (0.45 + r() * 0.35);
      trees.push({
        x: x + Math.sin(a) * d,
        z: z + Math.cos(a) * d,
        y: y - 0.1,
        kind: KIND.ahorn,
        land: 2,
        tone: r(),
        s: 0.8 + r() * 0.5,
        a: r() * 6,
        pass: true,
      });
    }
  }
  merge(scene, k, { brush: 0.28 });
}
function crystals(scene, ground) {
  const k = new Kit();
  k.add(new THREE.ConeGeometry(0.55, 4.4, 6), PLACES_COLORS.crystal.tall, at(0, 1.8, 0), 0.75);
  k.add(new THREE.ConeGeometry(0.34, 2.6, 6), PLACES_COLORS.crystal.mid, at(0.6, 0.9, 0.2, 0, 1, 0.2, -0.5), 0.9);
  k.add(new THREE.ConeGeometry(0.3, 2.1, 6), PLACES_COLORS.crystal.small, at(-0.5, 0.7, -0.2, 0, 1, -0.3, 0.6), 0.75);
  const r = makeRandom(12),
    list = [],
    c = RIFTS[4];
  for (let i = 0; i < 400 && list.length < 120; i++) {
    const a = r() * 6.283,
      d = 37 + r() ** 0.7 * 190,
      x = c.x + Math.sin(a) * d,
      z = c.z + Math.cos(a) * d;
    if (Math.abs(x - c.x) < 9 && z > c.z) continue;
    list.push([x, ground(x, z) - 0.3, z, r() * 6, 0.7 + r() ** 3 * 4, (r() - 0.5) * 0.5]);
  }
  const m = new THREE.InstancedMesh(k.build(), toon({ brush: 0.1, key: 'kristall' }), list.length);
  list.forEach((q, i) => m.setMatrixAt(i, at(q[0], q[1], q[2], q[3], q[4], q[5])));
  m.computeBoundingSphere();
  m.castShadow = true;
  scene.add(m);
}
/** Builds all places. Trees on the islands are added to the tree list, so call this before the forest. */
export function createPlaces(scene, solids, trees) {
  greatTree(scene, solids);
  const homes = village(scene, solids),
    gateList = gates(scene, solids),
    k = new Kit();
  for (const [a, b] of [
    [
      [40, 101],
      [18, 47],
    ],
    [
      [-62, 91],
      [-28, 41],
    ],
    [
      [-107, -22],
      [-49, -10],
    ],
    [
      [21, -108],
      [9, -49],
    ],
    [
      [232, 262],
      [285, 282],
    ],
    [
      [196, 118],
      [150, 88],
    ],
  ])
    bridge(k, solids, a, b);
  merge(scene, k, { brush: 0.22 });
  isles(scene, solids, trees);
  crystals(scene, solids.ground);
  return { homes, gates: gateList };
}
export { STONE };
