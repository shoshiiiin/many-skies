// The town: houses with curved roofs, retaining walls, stairs, bridges, wind tower. Each part also reports its walkable height.
import * as THREE from 'three';
import { Kit, at } from './kit.js';
import { makeRandom, clamp, lerp } from './noise.js';
import { terrain, EDGES, STAIRS, STAIR, STEP, riverZ, HALF, WATER } from './land.js';
import { toon, U } from './toon.js';
import { TOWN } from './palette/town.js';

const CELL = 12,
  NC = Math.ceil((HALF * 2) / CELL);
/** Walkable solids in a grid. top(x,z) = height; pass = you can get through underneath. */
export function createSolids() {
  const grid = Array.from({ length: NC * NC }, () => []),
    ci = (v) => clamp(Math.floor((v + HALF) / CELL), 0, NC - 1);
  return {
    add(b) {
      for (let j = ci(b.z0); j <= ci(b.z1); j++) for (let i = ci(b.x0); i <= ci(b.x1); i++) grid[j * NC + i].push(b);
    },
    /** Highest surface that, at foot height y, you can stand on or bump into. */
    top(x, z, y = 1e9) {
      let h = terrain(x, z);
      for (const b of grid[ci(z) * NC + ci(x)]) {
        if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
        const t = b.top(x, z);
        if (b.pass && y < t - 0.9) continue;
        if (t > h) h = t;
      }
      return h;
    },
  };
}

const PLASTER = TOWN.wall.plaster,
  CLOTH = TOWN.cloth.colors,
  WOOD = TOWN.wood.beam,
  DARK = TOWN.wood.dark,
  TILE = TOWN.roof.tiles;
function roof(k, solids, { x, y, z, along, span, rise, flip, color, base }) {
  const H = span / 2,
    L = along / 2,
    prof = (u) => rise * Math.pow(1 - u, 1.5),
    up = (a) => 0.55 * Math.pow(Math.abs(a) / L, 5),
    P = (a, s, u, dy = 0) => {
      const o = s * u * H,
        h = y + prof(u) + up(a) * (0.35 + 0.65 * u) + dy;
      return flip ? [x + o, h, z + a] : [x + a, h, z + o];
    };
  const c = new THREE.Color(color),
    dark = c.clone().multiplyScalar(0.62),
    nu = 5,
    na = 6,
    quads = [],
    under = [];
  const quad = (A, B, C, D, out) => out.push(...A, ...B, ...C, ...A, ...C, ...D);
  for (const s of [-1, 1])
    for (let i = 0; i < na; i++)
      for (let j = 0; j < nu; j++) {
        const a0 = lerp(-L, L, i / na),
          a1 = lerp(-L, L, (i + 1) / na),
          u0 = j / nu,
          u1 = (j + 1) / nu,
          f = s > 0 !== !!flip;
        const A = [P(a0, s, u0), P(a0, s, u1), P(a1, s, u1), P(a1, s, u0)],
          B = [P(a0, s, u0, -0.22), P(a0, s, u1, -0.22), P(a1, s, u1, -0.22), P(a1, s, u0, -0.22)];
        if (f) {
          quad(...A, quads);
          quad(B[0], B[3], B[2], B[1], under);
        } else {
          quad(A[0], A[3], A[2], A[1], quads);
          quad(...B, under);
        }
      }
  k.tris(quads, color);
  k.tris(under, TOWN.roof.underside);
  const n = Math.round(along / 0.62); // Tile ribs
  for (const s of [-1, 1])
    for (let i = 0; i <= n; i++) {
      const a = lerp(-L + 0.08, L - 0.08, i / n);
      for (let j = 0; j < 4; j++) k.rod(P(a, s, j / 4, 0.03), P(a, s, (j + 1) / 4, 0.03), 0.085, i % 2 ? color : dark);
      k.box(0.2, 0.2, 0.2, TOWN.roof.tileEnd, at(...P(a, s, 1, 0.0), 0, 1));
    }
  for (let i = 0; i < na; i++)
    k.rod(
      P(lerp(-L - 0.15, L + 0.15, i / na), 1, 0, 0.12),
      P(lerp(-L - 0.15, L + 0.15, (i + 1) / na), 1, 0, 0.12),
      0.2,
      dark,
    );
  for (const e of [-1, 1]) {
    k.add(new THREE.SphereGeometry(0.3, 8, 6), TOWN.roof.finial, at(...P(e * L, 1, 0, 0.4)));
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++)
        k.rod(P(e * L, s, j / 4, -0.08), P(e * L, s, (j + 1) / 4, -0.08), 0.13, TOWN.roof.gableRidge);
  }
  const [w, d] = flip ? [H, L] : [L, H];
  solids.add({
    x0: x - w,
    x1: x + w,
    z0: z - d,
    z1: z + d,
    base,
    top: (px, pz) => {
      const a = flip ? pz - z : px - x,
        o = flip ? px - x : pz - z,
        u = Math.min(1, Math.abs(o) / H);
      return y + prof(u) + up(a) * (0.35 + 0.65 * u) + 0.08;
    },
  });
}
export function house(k, solids, r, wheels, lamps, x, z, w, d, floors, flip) {
  const g = terrain(x, z),
    wall = PLASTER[(r() * PLASTER.length) | 0],
    H = 3 * floors + 0.7,
    tile = TILE[(r() * TILE.length) | 0],
    fz = z + d / 2;
  k.box(w + 0.4, 0.8, d + 0.4, TOWN.wall.plinth, at(x, g + 0.1, z));
  k.box(w, H, d, wall, at(x, g + H / 2 + 0.3, z));
  k.box(w + 0.06, 2.6, d + 0.06, TOWN.wall.lowerBand, at(x, g + 1.7, z));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.28, H, 0.28, WOOD, at(x + (sx * w) / 2, g + H / 2 + 0.3, z + (sz * d) / 2));
  for (let f = 0; f <= floors; f++) k.box(w + 0.2, 0.2, d + 0.2, WOOD, at(x, g + 0.45 + f * 3, z));
  // Street side: door, shutters, windows
  const bays = Math.max(2, Math.round(w / 2.9)),
    door = (r() * bays) | 0;
  for (let f = 0; f < floors; f++)
    for (let b = 0; b < bays; b++) {
      const bx = x - w / 2 + (b + 0.5) * (w / bays),
        by = g + 1.75 + f * 3;
      for (const [s, zz] of [
        [1, fz],
        [-1, z - d / 2],
      ]) {
        if (f === 0 && b === door && s > 0) {
          k.box(1.6, 2.4, 0.12, DARK, at(bx, by - 0.1, zz + 0.05));
          for (const q of [-0.4, 0.4]) k.box(0.72, 2.2, 0.08, TOWN.window.door, at(bx + q, by - 0.15, zz + 0.12));
          continue;
        }
        const lit = r() < 0.3;
        k.box(1.7, 1.35, 0.14, WOOD, at(bx, by + 0.15, zz + s * 0.04));
        k.box(
          1.45,
          1.1,
          0.1,
          lit ? TOWN.window.lit : TOWN.window.unlit,
          at(bx, by + 0.15, zz + s * 0.09),
          lit ? 0.55 : 0,
        );
        k.box(0.07, 1.1, 0.06, WOOD, at(bx, by + 0.15, zz + s * 0.16));
        k.box(1.45, 0.07, 0.06, WOOD, at(bx, by + 0.15, zz + s * 0.16));
        if (r() < 0.35 && f > 0) {
          k.box(1.8, 0.12, 0.55, WOOD, at(bx, by - 0.6, zz + s * 0.3));
          for (let q = 0; q < 4; q++)
            k.add(
              new THREE.SphereGeometry(0.2, 6, 5),
              TOWN.window.flowers[q % 3],
              at(bx - 0.6 + q * 0.4, by - 0.4, zz + s * 0.35),
            );
        }
      }
    }
  for (const s of [-1, 1])
    for (let f = 0; f < floors; f++) {
      const by = g + 1.9 + f * 3;
      k.box(0.12, 1.1, 1.3, WOOD, at(x + s * (w / 2 + 0.03), by, z));
      k.box(0.1, 0.9, 1.1, TOWN.window.unlit, at(x + s * (w / 2 + 0.07), by, z));
    }
  if (r() < 0.65) {
    // Cloth canopy over the street
    const c = CLOTH[(r() * CLOTH.length) | 0],
      aw = w * (0.5 + r() * 0.4),
      stripes = Math.round(aw / 0.6);
    for (let i = 0; i < stripes; i++)
      k.box(
        aw / stripes,
        0.06,
        1.9,
        i % 2 ? c : TOWN.cloth.stripe,
        at(x - aw / 2 + (i + 0.5) * (aw / stripes), g + 3.05, fz + 0.85, 0, 1, 0.32),
      );
    for (const s of [-1, 1]) k.rod([x + (s * aw) / 2, g, fz + 1.7], [x + (s * aw) / 2, g + 2.75, fz + 1.7], 0.06, WOOD);
    for (let i = 0; i < 4; i++) {
      const q = x - aw / 2 + 0.6 + i * (aw / 4);
      k.box(0.75, 0.5, 0.6, TOWN.stall.crate, at(q, g + 0.3, fz + 0.9));
      for (let b = 0; b < 5; b++)
        k.add(
          new THREE.SphereGeometry(0.13, 6, 5),
          TOWN.stall.fruit[i % 3],
          at(q - 0.25 + (b % 3) * 0.24, g + 0.62, fz + 0.75 + (b > 2 ? 0.26 : 0)),
        );
    }
  }
  if (r() < 0.6) {
    const lx = x + (r() < 0.5 ? -1 : 1) * (w / 2 - 0.5),
      ly = g + 3.7;
    k.rod([lx, ly + 0.5, fz], [lx, ly + 0.5, fz + 0.9], 0.04, DARK);
    k.add(new THREE.SphereGeometry(0.34, 10, 8), TOWN.lantern.doorPaper, at(lx, ly, fz + 0.85, 0, [1, 1.25, 1]), 0.6);
    k.box(0.3, 0.08, 0.3, DARK, at(lx, ly + 0.42, fz + 0.85));
    lamps.push([lx, ly, fz + 0.85]);
  }
  const y = g + H + 0.35;
  roof(k, solids, {
    x,
    y,
    z,
    along: (flip ? d : w) + 2.4,
    span: (flip ? w : d) + 2.6,
    rise: 2.4 + r() * 0.9,
    flip,
    color: tile,
    base: g,
  });
  // Close the gables
  {
    const span = flip ? w : d,
      along = (flip ? d : w) / 2;
    for (const e of [-1, 1]) {
      const t = [];
      for (let i = 0; i < 6; i++) {
        const u0 = -1 + i / 3,
          u1 = -1 + (i + 1) / 3,
          h = (u) => 2.4 * Math.pow(1 - Math.abs(u) * (span / (span + 2.6)), 1.5),
          p = (u, hh) =>
            flip
              ? [x + (u * span) / 2, y - 0.2 + hh, z + e * along]
              : [x + e * along, y - 0.2 + hh, z + (u * span) / 2];
        const A = p(u0, -0.2),
          B = p(u1, -0.2),
          C = p(u1, h(u1)),
          D = p(u0, h(u0));
        if (e > 0 !== !flip) t.push(...A, ...B, ...C, ...A, ...C, ...D);
        else t.push(...A, ...C, ...B, ...A, ...D, ...C);
      }
      k.tris(t, wall);
    }
  }
  const topper = r();
  if (topper > 0.62) {
    // Water tank on the roof
    const sd = r() < 0.5 ? -1 : 1,
      tx = flip ? x + sd * w * 0.27 : x + (r() - 0.5) * w * 0.55,
      tz = flip ? z + (r() - 0.5) * d * 0.55 : z + sd * d * 0.27,
      ty = y + 1.5;
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        k.rod([tx + a * 0.95, ty - 1.4, tz + b * 0.95], [tx + a * 0.8, ty + 1.7, tz + b * 0.8], 0.09, WOOD);
    k.cyl(1.25, 1.25, 1.9, TOWN.tank.barrel, at(tx, ty + 2.6, tz), 0, 16);
    for (const q of [1.95, 3.2]) k.cyl(1.31, 1.31, 0.12, DARK, at(tx, ty + q, tz), 0, 16);
    k.add(new THREE.ConeGeometry(1.5, 0.75, 16), tile, at(tx, ty + 3.9, tz));
    solids.add({ x0: tx - 1.25, x1: tx + 1.25, z0: tz - 1.25, z1: tz + 1.25, base: ty, top: () => ty + 4.05 });
  } else if (topper < 0.4) {
    const sd = r() < 0.5 ? -1 : 1;
    wheels.push({
      x: flip ? x + sd * w * 0.36 : x + (r() - 0.5) * w * 0.6,
      y: y + 4.4 + r() * 1.2,
      z: flip ? z + (r() - 0.5) * d * 0.6 : z + sd * d * 0.36,
      s: 1.2 + r() * 0.6,
      base: y + 0.3,
    });
  }
}
export function createTown(scene, solids) {
  const r = makeRandom(77),
    wheels = [],
    lamps = [],
    spots = [],
    material = toon({ brush: 0.2 }),
    chunks = new Map(),
    kit = (x, z) => {
      const id = `${Math.floor(x / 74)}|${Math.floor(z / 60)}`;
      if (!chunks.has(id)) chunks.set(id, new Kit());
      return chunks.get(id);
    };
  const rows = [
    [-9, 11, 1],
    [-52, 12, 2],
    [-92, 12, 2],
    [-132, 12, 2],
  ];
  rows.forEach(([z, d, base], ri) => {
    let x = -166;
    while (x < 162) {
      const w = 9 + r() * 6;
      const c = x + w / 2;
      if (STAIRS.some((s) => Math.abs(c - s) < w / 2 + 7) || (ri === 3 && Math.abs(c) < 30)) {
        x += 2;
        continue;
      }
      const fl = base + (r() < 0.42 ? 1 : 0),
        dd = d - 1 + r() * 2;
      house(kit(c, z), solids, r, wheels, lamps, c, z + (r() - 0.5) * 1.4, w, dd, fl, r() < 0.28);
      spots.push([c, z]);
      x += w + 3.4 + r() * 3.2;
    }
  });
  for (const e of EDGES) {
    // Retaining walls, railings, stairs
    const low = terrain(20, e + 12),
      hi = low + STEP;
    let x = -190;
    const cuts = [...STAIRS.map((s) => [s - STAIR.half, s + STAIR.half]), [190, 190]];
    for (const [a, b] of cuts) {
      const L = a - x,
        c = (a + x) / 2;
      for (let q = x; q < a - 0.1; q += 9.5) {
        const w = Math.min(9.5, a - q),
          k = kit(q, e);
        k.box(
          w,
          STEP + 1,
          2.6,
          r() < 0.5 ? TOWN.terrace.stoneDark : TOWN.terrace.stoneLight,
          at(q + w / 2, low + STEP / 2 - 0.35, e),
        );
        for (let i = 0; i < 9; i++)
          k.box(
            0.9 + r() * 1.1,
            0.5 + r() * 0.3,
            0.16,
            r() < 0.5 ? TOWN.terrace.patchDark : TOWN.terrace.patchLight,
            at(q + 0.8 + r() * (w - 1.6), low + 0.4 + r() * (STEP - 1), e + 1.32),
          );
        k.box(w, 0.22, 3, TOWN.terrace.coping, at(q + w / 2, hi + 0.2, e));
        k.box(0.24, 0.9, 0.24, TOWN.terrace.railPost, at(q + 0.3, hi + 0.7, e + 1.1));
        k.rod([q, hi + 1.1, e + 1.1], [q + w, hi + 1.1, e + 1.1], 0.07, TOWN.terrace.rail);
      }
      if (L > 0) solids.add({ x0: x, x1: a, z0: e - 1.3, z1: e + 1.45, base: low, top: () => hi + 0.31 });
      void c;
      x = b;
    }
    for (const s of STAIRS) {
      const k = kit(s, e);
      for (let i = 0; i < 14; i++)
        k.box(
          STAIR.half * 2,
          STEP / 14 + 0.5,
          STAIR.run / 14 + 0.05,
          i % 2 ? TOWN.stairs.stepLight : TOWN.stairs.stepDark,
          at(s, low + ((i + 0.5) * STEP) / 14 - 0.2, e + STAIR.run - ((i + 0.5) * STAIR.run) / 14),
        );
      for (const q of [-1, 1]) {
        k.box(
          0.9,
          STEP + 0.6,
          STAIR.run + 1.4,
          TOWN.terrace.stoneDark,
          at(s + q * (STAIR.half + 0.35), low + STEP / 2 - 0.2, e + STAIR.run / 2),
        );
        solids.add({
          x0: s + q * (STAIR.half + 0.35) - 0.45,
          x1: s + q * (STAIR.half + 0.35) + 0.45,
          z0: e - 0.7,
          z1: e + STAIR.run + 0.7,
          base: low,
          top: () => hi + 0.1,
        });
        k.box(0.7, 1.5, 0.7, TOWN.wall.plinth, at(s + q * (STAIR.half + 0.35), hi + 0.8, e + STAIR.run + 0.3));
        k.box(1, 0.3, 1, TOWN.stairs.lampCap, at(s + q * (STAIR.half + 0.35), hi + 1.7, e + STAIR.run + 0.3));
        k.box(0.5, 0.5, 0.5, TOWN.lantern.paper, at(s + q * (STAIR.half + 0.35), hi + 1.3, e + STAIR.run + 0.3), 0.8);
        lamps.push([s + q * (STAIR.half + 0.35), hi + 1.3, e + STAIR.run + 0.3]);
      }
    }
  }
  for (const [bx, w] of [
    [0, 6],
    [-104, 4.4],
    [104, 4.4],
  ]) {
    // Bridges
    const k = kit(bx, 34),
      z0 = riverZ(bx) + 15,
      z1 = riverZ(bx) - 15,
      y = (z) => 0.35 + 2.3 * Math.sin(Math.PI * clamp((z - z1) / (z0 - z1)));
    for (let i = 0; i < 34; i++) {
      const z = lerp(z1, z0, (i + 0.5) / 34);
      k.box(
        w,
        0.18,
        0.84,
        i % 2 ? TOWN.bridge.plankLight : TOWN.bridge.plankDark,
        at(bx, y(z) - 0.08, z, 0, 1, -Math.atan((y(z + 0.4) - y(z - 0.4)) / 0.8)),
      );
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const a = lerp(z1, z0, i / 10),
          b = lerp(z1, z0, (i + 1) / 10);
        k.rod([bx + (s * w) / 2, y(a) + 1.1, a], [bx + (s * w) / 2, y(b) + 1.1, b], 0.1, TOWN.bridge.rail);
        k.rod([bx + (s * w) / 2, y(a) - 0.3, a], [bx + (s * w) / 2, y(b) - 0.3, b], 0.16, TOWN.bridge.beam);
        k.box(0.2, 1.3, 0.2, TOWN.bridge.rail, at(bx + (s * w) / 2, y(a) + 0.5, a));
      }
      for (const z of [lerp(z1, z0, 0.33), lerp(z1, z0, 0.67)])
        k.box(0.5, 6, 0.5, TOWN.bridge.pier, at(bx + s * (w / 2 - 0.4), y(z) - 3.2, z));
    }
    solids.add({ x0: bx - w / 2, x1: bx + w / 2, z0: z1, z1: z0, pass: true, base: 0, top: (_, z) => y(z) + 0.02 });
  }
  // Wind tower on the top terrace
  const T = { x: 0, z: -131, g: terrain(0, -131) },
    k = kit(0, -131);
  let y = T.g;
  for (const [rad, h, c] of [
    [11, 9, TOWN.tower.base],
    [8.4, 9, TOWN.tower.middle],
    [6, 10, TOWN.tower.top],
  ]) {
    k.cyl(rad * 0.94, rad, h, c, at(0, y + h / 2, T.z), 0, 24);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.box(0.4, h, 0.4, WOOD, at(Math.sin(a) * rad * 0.98, y + h / 2, T.z + Math.cos(a) * rad * 0.98, a));
      if (i % 2)
        k.box(
          1.3,
          2.4,
          0.3,
          TOWN.window.lit,
          at(Math.sin(a + 0.26) * rad * 0.96, y + h * 0.5, T.z + Math.cos(a + 0.26) * rad * 0.96, a + 0.26),
          0.35,
        );
    }
    k.cyl(rad * 0.8, rad + 2.1, 1.5, TOWN.tower.roof, at(0, y + h + 0.6, T.z), 0, 24);
    k.cyl(rad + 2.15, rad + 2.15, 0.22, TOWN.tower.roofTrim, at(0, y + h - 0.12, T.z), 0, 24);
    const top = y + h + 1.35,
      rr = rad + 2.1;
    solids.add({
      x0: -rr,
      x1: rr,
      z0: T.z - rr,
      z1: T.z + rr,
      base: T.g,
      top: (px, pz) => {
        const q = Math.hypot(px, pz - T.z);
        return q > rr ? -99 : q < rad * 0.8 ? top : lerp(top, top - 1.5, (q - rad * 0.8) / (rr - rad * 0.8));
      },
    });
    y += h + 0.9;
  }
  k.cyl(0.42, 0.75, 15, WOOD, at(0, y + 7, T.z));
  wheels.push({ x: 0, y: y + 13.4, z: T.z + 1.4, s: 8.2, base: null, big: true });
  // Street lanterns and pennant lines
  for (const [z, q] of [
    [13, 0],
    [-31.8, 5],
    [-71.8, 10],
    [-111.8, 15],
  ])
    for (let x = -160; x <= 160; x += 26) {
      if (STAIRS.some((s) => Math.abs(x - s) < 7)) continue;
      const kk = kit(x, z);
      kk.rod([x, q, z], [x, q + 4.4, z], 0.09, DARK);
      kk.rod([x, q + 4.3, z], [x + 0.9, q + 4.6, z], 0.06, DARK);
      kk.add(new THREE.SphereGeometry(0.3, 10, 8), TOWN.lantern.paper, at(x + 0.9, q + 4.15, z, 0, [1, 1.3, 1]), 0.8);
      lamps.push([x + 0.9, q + 4.1, z]);
    }
  for (const [z, q] of [
    [12.4, 0],
    [-32.6, 5],
    [-72.6, 10],
    [-112.6, 15],
  ]) {
    let prev = null;
    for (let x = -152; x <= 160; x += 26) {
      if (STAIRS.some((s) => Math.abs(x - s) < 6.5)) {
        prev = null;
        continue;
      }
      const kk = kit(x, z);
      kk.rod([x, q, z], [x, q + 9.2, z], 0.13, WOOD, 0.1);
      for (const h of [8.8, 8.1]) kk.box(0.12, 0.12, 1.7, WOOD, at(x, q + h, z));
      if (prev !== null)
        for (const [h, o] of [
          [8.9, -0.7],
          [8.9, 0.7],
          [8.2, 0],
        ])
          for (let j = 0; j < 8; j++) {
            const p = (t) => [lerp(prev, x, t), q + h - Math.sin(Math.PI * t) * 1.1, z + o];
            kk.rod(p(j / 8), p((j + 1) / 8), 0.025, DARK);
          }
      prev = x;
    }
  }
  const flags = new Kit();
  for (let i = 0; i < 26; i++) {
    const [x, z] = spots[(r() * spots.length) | 0],
      g = terrain(x, z),
      a = [x, g + 7.4, z + 7],
      b = [x + 9 + r() * 6, g + 7.2, z + 14 + r() * 3];
    for (let j = 0; j < 12; j++) {
      const t = j / 12,
        p = (q) => [lerp(a[0], b[0], q), lerp(a[1], b[1], q) - Math.sin(Math.PI * q) * 1.3, lerp(a[2], b[2], q)],
        u = p(t),
        v = p(t + 1 / 12);
      flags.rod(u, v, 0.02, DARK);
      flags.tris([...u, u[0] + 0.55, u[1], u[2] + 0.3, u[0] + 0.28, u[1] - 0.75, u[2] + 0.15], CLOTH[j % 5]);
    }
    kit(b[0], b[2]).rod([b[0], g, b[2]], [b[0], g + 7.3, b[2]], 0.09, WOOD);
  }
  for (const c of chunks.values()) scene.add(c.mesh(material));
  scene.add(
    flags.mesh(
      toon({
        side: THREE.DoubleSide,
        key: 'flag',
        vMain: 'transformed.z+=sin(uTime*4.+position.x*1.7+position.y*3.)*.09*(uWind+.3);',
      }),
      false,
    ),
  );
  for (const w of wheels)
    if (w.base) {
      const kk = new Kit().rod([w.x, w.base, w.z], [w.x, w.y, w.z], 0.09, WOOD);
      scene.add(kk.mesh(material));
    }
  // Windmills turn with the wind
  const blade = new Kit();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      m = at(0, 0, 0, 0, 1, 0, a);
    blade.box(0.05, 1, 0.05, WOOD, m.clone().multiply(at(0, 0.5, 0)));
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0.22, 0.02, 0.36, 0.42, 0.12, 0.3, 0.98, 0.12, 0, 0.22, 0.02, 0.3, 0.98, 0.12, 0, 1, 0.02],
        3,
      ),
    );
    g.computeVertexNormals();
    blade.add(g, CLOTH[[0, 4, 1, 4, 2, 4, 3, 4][i]], m);
  }
  blade.add(new THREE.SphereGeometry(0.12, 8, 6), TOWN.windmill.hub, at(0, 0, 0.08));
  const spin = new THREE.InstancedMesh(blade.build(), toon({ side: THREE.DoubleSide }), wheels.length);
  spin.castShadow = true;
  spin.frustumCulled = false;
  scene.add(spin);
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    Z = new THREE.Vector3(0, 0, 1);
  let turn = 0;
  return {
    lamps,
    spots,
    tower: T,
    update(dt) {
      turn += dt * (0.12 + U.uWind.value * 2.6);
      wheels.forEach((w, i) => {
        Q.setFromAxisAngle(Z, (w.big ? -0.35 : -1) * turn + i);
        M.compose(new THREE.Vector3(w.x, w.y, w.z + (w.big ? 0 : 0.2)), Q, new THREE.Vector3(w.s, w.s, w.s));
        spin.setMatrixAt(i, M);
      });
      spin.instanceMatrix.needsUpdate = true;
    },
  };
}
export { WATER };
