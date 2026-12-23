// The island as pure computation: height, paths, water, colors, trees. Rendering, movement and map all read the same fields.
import { makeRandom, fbm, noise2, clamp, lerp, smooth } from '../noise.js';

export const SIZE = 2048,
  HALF = SIZE / 2,
  CELL = 2,
  N = SIZE / CELL,
  ROW = N + 1,
  WATER = -0.9;
export const TINT = 512,
  TINT_CELL = SIZE / TINT;
/** Where the sun stands. The moon sits exactly behind it, so the baked shadow holds for both. */
export const SUN_DIR = [-0.74, 0.5, -0.45];

/** Places: r = flat area, y = its height. */
export const PLACE = {
  klippe: { x: 50, z: 770, r: 15, y: 58, soft: 38 },
  hafen: { x: 340, z: 318, r: 74, y: 3.4 },
  baum: { x: 0, z: 0, r: 46, y: 4.5 },
  hain: { x: -430, z: 430, r: 24, y: 16 },
  gipfel: { x: -640, z: -230, r: 20, y: 150, soft: 78 },
  inseln: { x: 500, z: -330, r: 24, y: 15 },
  krater: { x: -90, z: -575, r: 18, y: 60, soft: 85 },
};
/** Rifts: flat arenas where the echoes come out. The last one only opens once the others are closed. */
export const RIFTS = [
  { id: 'wiese', x: 150, z: 540, r: 25, y: 14 },
  { id: 'bambus', x: -540, z: 330, r: 25, y: 20 },
  { id: 'pfeiler', x: 610, z: -440, r: 25, y: 17 },
  { id: 'tore', x: -400, z: -190, r: 25, y: 40 },
  { id: 'krater', x: -90, z: -730, r: 34, y: 16, last: true },
];
export const CAMPS = [
  [90, 650, 1],
  [255, 455, 2],
  [-140, 610, 2],
  [-300, 520, 2],
  [180, 150, 2],
  [-210, 110, 3],
  [-330, -20, 2],
  [430, 60, 3],
  [560, -180, 3],
  [260, -260, 3],
  [-180, -380, 3],
  [90, -500, 3],
  [-560, 90, 3],
  [640, 210, 2],
];
/** Floating islands above the rock pillars: x, height, z, radius. */
export const ISLES = [
  [470, 78, -400, 13],
  [520, 96, -455, 10],
  [575, 112, -395, 12],
  [630, 128, -345, 9],
  [560, 146, -310, 15],
  [480, 168, -345, 9],
  [520, 190, -400, 18],
];
/** Updrafts: x, z, radius, height. */
export const WINDS = [
  [500, -352, 7, 92],
  [548, -425, 7, 128],
  [600, -368, 7, 150],
  [518, -322, 7, 182],
  [50, 712, 8, 74],
  [-78, 62, 8, 120],
  [-600, -190, 7, 200],
  [-90, -640, 8, 86],
  [300, 250, 7, 60],
];
export const RIVER = [
  [92, 34],
  [170, 95],
  [240, 190],
  [262, 290],
  [300, 400],
  [400, 470],
  [520, 560],
  [640, 690],
  [760, 800],
];
export const PATHS = [
  [
    [50, 752],
    [95, 690],
    [120, 600],
    [150, 560],
    [205, 470],
    [240, 400],
    [320, 340],
  ],
  [
    [330, 250],
    [260, 150],
    [180, 130],
    [95, 118],
    [40, 100],
  ],
  [
    [-60, 90],
    [-170, 170],
    [-260, 290],
    [-350, 380],
    [-425, 425],
  ],
  [
    [-425, 430],
    [-300, 540],
    [-150, 620],
    [-20, 690],
    [40, 745],
  ],
  [
    [-98, -20],
    [-210, -40],
    [-320, -110],
    [-400, -170],
    [-455, -112],
    [-530, -82],
    [-640, -92],
    [-738, -165],
    [-748, -272],
    [-672, -318],
    [-586, -290],
    [-566, -222],
    [-606, -166],
    [-668, -178],
    [-684, -232],
    [-656, -244],
  ],
  [
    [20, -104],
    [30, -230],
    [-40, -360],
    [-85, -470],
    [-90, -560],
    [-90, -640],
    [-90, -705],
  ],
  [
    [380, 270],
    [450, 130],
    [500, -30],
    [490, -180],
    [498, -310],
    [560, -390],
    [600, -430],
  ],
  [
    [-425, 430],
    [-480, 380],
    [-530, 340],
  ],
];
const PEAKS = [
  [-640, -230, 330, 150],
  [-800, -440, 230, 130],
  [-600, -640, 260, 160],
  [-350, -830, 200, 105],
  [720, -640, 230, 120],
  [330, -760, 240, 90],
  [-800, 180, 170, 70],
];

/** Array index of the grid sample nearest to (x, z). */
export const index = (x, z) => Math.round((z + HALF) / CELL) * ROW + Math.round((x + HALF) / CELL);
const inside = (i) => i >= 0 && i <= N;

/** Smooth curve through control points, one point every `step` metres. */
export function spline(points, step = 2) {
  const out = [];
  for (let s = 0; s < points.length - 1; s++) {
    const [a, b, c, d] = [
      points[Math.max(0, s - 1)],
      points[s],
      points[s + 1],
      points[Math.min(points.length - 1, s + 2)],
    ];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let i = 0; i < n; i++) {
      const t = i / n,
        q = (k) =>
          0.5 *
          (2 * b[k] +
            (c[k] - a[k]) * t +
            (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
            (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([q(0), q(1)]);
    }
  }
  return [...out, points.at(-1)];
}
/** Distance to the nearest line, up to reach metres; who remembers the closest point. */
function distanceField(lines, reach) {
  const f = new Float32Array(ROW * ROW).fill(reach),
    who = new Int32Array(ROW * ROW).fill(-1),
    k = Math.ceil(reach / CELL),
    points = [];
  f.who = who;
  f.points = points;
  for (const [n, line] of lines.entries())
    for (const [x, z] of spline(line)) {
      const id = points.push([x, z, n]) - 1;
      const ci = Math.round((x + HALF) / CELL),
        cj = Math.round((z + HALF) / CELL);
      for (let j = cj - k; j <= cj + k; j++)
        if (inside(j))
          for (let i = ci - k; i <= ci + k; i++)
            if (inside(i)) {
              const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z),
                q = j * ROW + i;
              if (d < f[q]) {
                f[q] = d;
                who[q] = id;
              }
            }
    }
  return f;
}
/** Rock pillars: one pillar per grid cell, position and height from the cell's randomness. */
const pillarSpots = (() => {
  const r = makeRandom(404),
    list = [],
    { inseln } = PLACE,
    clear = [inseln, RIFTS[2]];
  for (let gx = -6; gx <= 6; gx++)
    for (let gz = -6; gz <= 6; gz++) {
      const x = 540 + gx * 44 + (r() - 0.5) * 26,
        z = -370 + gz * 44 + (r() - 0.5) * 26,
        rad = 7 + r() * 8,
        far = Math.hypot(x - 540, z + 370),
        h = (34 + r() * 62) * smooth(290, 120, far);
      if (r() < 0.22 || h < 12 || clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + rad + 8)) continue;
      list.push({ x, z, rad, h });
    }
  return list;
})();
export { pillarSpots };

/** Regions with soft, jittered borders. All values 0 to 1. */
export function region(x, z) {
  const wx = x + (noise2(x * 0.011, z * 0.011) - 0.5) * 90,
    wz = z + (noise2(x * 0.011 + 40, z * 0.011 + 9) - 0.5) * 90,
    near = (px, pz, a, b) => smooth(b, a, Math.hypot(wx - px, wz - pz));
  return {
    ash: near(-90, -730, 190, 300),
    autumn: near(-560, -170, 210, 330),
    bamboo: near(-470, 400, 120, 190),
    cherry: Math.max(near(60, 760, 90, 170), near(340, 320, 110, 200)),
    stone: near(540, -370, 210, 330),
  };
}

/** Ridges and gullies for the mountains, 0 to 1. */
const fold = (v) => 1 - Math.abs(2 * v - 1),
  ridge = (x, z) =>
    fold(noise2(x * 0.011 + 7, z * 0.011)) * 0.55 +
    fold(noise2(x * 0.026, z * 0.026 + 5)) * 0.3 +
    fold(noise2(x * 0.06 + 2, z * 0.06)) * 0.15;
function heightAt(x, z, q, river, path) {
  const near = smooth(14, 4, path[q]),
    r = Math.hypot(x, z);
  if (r > 1045) return -10;
  let h =
    8.5 + Math.max(0, fbm(x * 0.0021 + 3, z * 0.0021 + 8, 4) - 0.37) * 205 + (fbm(x * 0.012, z * 0.012, 3) - 0.5) * 6;
  // Painterly terraces: flat ledges with rock walls between them to run up
  const t = h / 11,
    step = 11 * (Math.floor(t) + smooth(0.62, 0.84, t - Math.floor(t)));
  h = lerp(lerp(step, h, 0.25), h, near);
  for (const [px, pz, reach, high] of PEAKS) {
    const d = Math.hypot(x - px, z - pz);
    if (d >= reach) continue;
    const m = smooth(reach, 0, d),
      rough = ridge(x, z);
    h += high * Math.pow(m, 1.35) * lerp(0.3 + 1.05 * rough, 0.95, near);
  }
  const kr = Math.hypot(x + 90, z + 730);
  if (kr < 300) {
    const wall = Math.exp(-(((kr - 128) / 44) ** 2)),
      gate = 1 - 0.55 * smooth(34, 8, Math.abs(x + 90)) * (z > -730 ? 1 : 0);
    h = lerp(15 + (noise2(x * 0.05, z * 0.05) - 0.5) * 3, h, smooth(70, 250, kr)) + wall * 56 * gate;
  }
  for (const p of pillarSpots) {
    const dx = x - p.x,
      dz = z - p.z;
    if (Math.abs(dx) > 22 || Math.abs(dz) > 22) continue;
    const d = Math.hypot(dx, dz) + (noise2(x * 0.16, z * 0.16) - 0.5) * 5;
    h = Math.max(h, lerp(h, h + p.h, smooth(p.rad + 2.4, p.rad - 1.6, d)));
  }
  // Water: river valley and ring lake around the tree
  const v = river[q];
  h = Math.min(h, 2.6 + Math.max(0, v - 17) * 0.5);
  h = lerp(-3.6, h, smooth(9, 19, v));
  if (r < 260) {
    h = lerp(Math.min(h, 3.5 + Math.max(0, r - 118) * 0.2), h, smooth(118, 250, r));
    const ring = smooth(48, 60, r) * smooth(112, 98, r);
    h = lerp(h, -4.2, ring);
  }
  for (const p of FLAT) {
    const dx = x - p.x,
      dz = z - p.z,
      out = p.soft ?? p.r * 1.7 + 12;
    if (Math.abs(dx) < out && Math.abs(dz) < out) h = lerp(p.y, h, smooth(p.r, out, Math.hypot(dx, dz)));
  }
  // Coast
  const a = Math.atan2(z, x),
    coast = 925 + (fbm(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5, 4) - 0.5) * 230;
  h = lerp(-10, h, smooth(coast, coast - 95, r));
  if (h > -2.5 && h < 2.2) h = lerp(h, h * 0.55, smooth(coast - 150, coast - 60, r));
  return h;
}
const FLAT = [...Object.values(PLACE), ...RIFTS],
  PAVED = FLAT.filter((p) => p !== PLACE.baum && p !== PLACE.klippe);

const RAMP = 0.7;
/** Cuts the paths into the slope: level across, smoothed along, blending softly into the terrain at the edges. */
function layRoads(height, path) {
  const raw = surface(Float32Array.from(height)),
    { who, points } = path,
    level = points.map(([x, z]) => raw(x, z)),
    soft = level.map((_, i) => {
      let sum = 0,
        n = 0;
      for (let k = -9; k <= 9; k++)
        if (points[i + k]?.[2] === points[i][2]) {
          sum += level[i + k];
          n++;
        }
      const edge = Math.min(...FLAT.map((p) => Math.hypot(points[i][0] - p.x, points[i][1] - p.z) - p.r));
      return lerp(level[i], sum / n, smooth(6, 34, edge));
    });
  // Ramp to the summit: the path is built up until it can be walked everywhere
  const top = PLACE.gipfel,
    climb = (i, k) => {
      const p = points[i],
        n = points[k];
      if (n?.[2] === p[2] && Math.hypot(p[0] - top.x, p[1] - top.z) < 170)
        soft[i] = Math.max(soft[i], soft[k] - RAMP * Math.hypot(p[0] - n[0], p[1] - n[1]));
    };
  for (let i = points.length - 1; i >= 0; i--) climb(i, i + 1);
  for (let i = 0; i < points.length; i++) climb(i, i - 1);
  for (let q = 0; q < height.length; q++) {
    if (path[q] >= 10 || who[q] < 0 || soft[who[q]] < 1.4) continue;
    const x = (q % ROW) * CELL - HALF,
      z = Math.floor(q / ROW) * CELL - HALF;
    if (FLAT.some((p) => Math.abs(x - p.x) < p.r + 3 && Math.abs(z - p.z) < p.r + 3)) continue;
    height[q] = lerp(soft[who[q]], height[q], smooth(3.2, 10, path[q]));
  }
}
/** Computes all fields. pause() lets the loading indicator draw in between. */
export async function bake(pause = async () => {}) {
  const height = new Float32Array(ROW * ROW),
    river = distanceField([RIVER], 60),
    path = distanceField(PATHS, 24);
  await pause(0.1);
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const q = j * ROW + i;
      height[q] = heightAt(i * CELL - HALF, j * CELL - HALF, q, river, path);
    }
    if (j % 128 === 127) await pause(0.1 + (0.6 * j) / N);
  }
  layRoads(height, path);
  const ground = surface(height),
    detail = new Float32Array(ROW * ROW * 4);
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const q = j * ROW + i,
        x = i * CELL - HALF,
        z = j * CELL - HALF,
        l = height[j * ROW + Math.max(0, i - 1)],
        r = height[j * ROW + Math.min(N, i + 1)],
        u = height[Math.max(0, j - 1) * ROW + i],
        d = height[Math.min(N, j + 1) * ROW + i],
        nx = l - r,
        nz = u - d,
        len = Math.hypot(nx, 2 * CELL, nz),
        ny = (2 * CELL) / len;
      let way = path[q] < 7 ? smooth(4.4, 2.2, path[q] + (noise2(x * 0.3, z * 0.3) - 0.5) * 2) : 0;
      for (const p of PAVED) {
        const dx = x - p.x,
          dz = z - p.z;
        if (Math.abs(dx) < p.r + 1 && Math.abs(dz) < p.r + 1)
          way = Math.max(
            way,
            0.85 *
              smooth(
                p.r + 1,
                p.r - 3,
                Math.hypot(dx, dz) + (p === PLACE.hafen ? (noise2(x * 0.09, z * 0.09) - 0.3) * 34 : 0),
              ),
          );
      }
      const grass = smooth(0.66, 0.8, ny) * smooth(0.5, 1.5, height[q]) * (1 - way);
      detail.set([nx / len, nz / len, grass, way], q * 4);
    }
  await pause(0.85);
  const tint = paint(ground);
  await pause(0.95);
  return { height, detail, tint, ground, trees: plantTrees(ground, detail), path, river };
}
/** Height between the samples, on the same triangles as the rendered mesh. */
export function surface(height) {
  return (x, z) => {
    const u = clamp((x + HALF) / CELL, 0, N - 0.001),
      v = clamp((z + HALF) / CELL, 0, N - 0.001),
      i = u | 0,
      j = v | 0,
      fx = u - i,
      fz = v - j,
      q = j * ROW + i,
      a = height[q],
      b = height[q + 1],
      c = height[q + ROW],
      d = height[q + ROW + 1];
    return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  };
}
const GRASS = {
  wiese: [0.36, 0.6, 0.16],
  cherry: [0.44, 0.66, 0.24],
  autumn: [0.72, 0.52, 0.17],
  bamboo: [0.2, 0.5, 0.2],
  stone: [0.25, 0.54, 0.29],
  ash: [0.25, 0.19, 0.3],
  hoch: [0.44, 0.55, 0.25],
};
/** Grass color per region, plus the soft shadow of the mountains (alpha). */
function paint(ground) {
  const out = new Uint8Array(TINT * TINT * 4),
    [sx, sy, sz] = SUN_DIR,
    flat = Math.hypot(sx, sz),
    dx = sx / flat,
    dz = sz / flat,
    rise = sy / flat;
  for (let j = 0; j < TINT; j++)
    for (let i = 0; i < TINT; i++) {
      const x = (i + 0.5) * TINT_CELL - HALF,
        z = (j + 0.5) * TINT_CELL - HALF,
        h = ground(x, z),
        w = region(x, z),
        c = [...GRASS.wiese],
        mix = (t, k) => {
          for (let q = 0; q < 3; q++) c[q] = lerp(c[q], t[q], k);
        };
      mix(GRASS.hoch, smooth(40, 90, h));
      for (const k of ['cherry', 'stone', 'bamboo', 'autumn', 'ash']) mix(GRASS[k], w[k]);
      const broad = 0.86 + 0.28 * fbm(x * 0.012 + 70, z * 0.012, 3);
      let clear = 1;
      if (h > WATER)
        for (let t = 8; t < 340; t += 5 + t * 0.09) {
          const gap = h + 1.5 + t * rise - ground(x + dx * t, z + dz * t);
          clear = Math.min(clear, 0.5 + (gap * 9) / t);
          if (clear <= 0) break;
        }
      out.set([...c.map((v) => clamp(v * broad) * 255), clamp(clear) * 255], (j * TINT + i) * 4);
    }
  return out;
}
export const KIND = { ahorn: 0, kiefer: 1, bambus: 2, kahl: 3 };
/** Trees on a jittered grid; density from noise and region. */
export function plantTrees(ground, detail) {
  const r = makeRandom(2027),
    list = [],
    step = 9;
  for (let gz = -HALF + 60; gz < HALF - 60; gz += step)
    for (let gx = -HALF + 60; gx < HALF - 60; gx += step) {
      const x = gx + (r() - 0.5) * 7,
        z = gz + (r() - 0.5) * 7,
        luck = r(),
        s = r(),
        tone = r(),
        h = ground(x, z);
      if (h < 1.6) continue;
      const q = index(x, z) * 4;
      if (detail[q + 2] < 0.7) continue;
      if (FLAT.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 6)) continue;
      const w = region(x, z),
        wood = fbm(x * 0.0065 + 20, z * 0.0065 + 4, 3);
      let dense = smooth(0.5, 0.66, wood) * 0.62 + 0.035;
      dense = lerp(dense, 0.95, w.bamboo);
      dense = lerp(dense, 0.2, w.stone * 0.6);
      dense = lerp(dense, 0.12, w.ash);
      dense = Math.max(dense, w.cherry * 0.14, w.autumn * 0.3);
      if (luck > dense) continue;
      const kind =
          w.bamboo > 0.45
            ? KIND.bambus
            : w.ash > 0.5
              ? KIND.kahl
              : w.autumn < 0.4 && w.cherry < 0.3 && (h > 46 || s > 0.8)
                ? KIND.kiefer
                : KIND.ahorn,
        land = w.autumn > 0.4 ? 1 : w.cherry > 0.35 ? 2 : 0;
      list.push({
        x,
        z,
        y: h - 0.2,
        kind,
        land,
        tone,
        s: kind === KIND.bambus ? 0.8 + s * 0.6 : 0.9 + s * 0.95,
        a: tone * 6.283,
      });
    }
  return list;
}
