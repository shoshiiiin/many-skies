// Clothing from the body shape: take triangles of a skinned mesh, cut cleanly, subdivide, deform, weld smoothly.
import * as THREE from 'three';
/** Mesh -> loose triangles; each vertex carries position, 4 joints and 4 weights. */
export function soup(mesh) {
  const { position: p, skinIndex: s, skinWeight: w } = mesh.geometry.attributes,
    ix = mesh.geometry.index,
    out = [],
    at = (i) => ({
      p: [p.getX(i), p.getY(i), p.getZ(i)],
      s: [s.getX(i), s.getY(i), s.getZ(i), s.getW(i)],
      w: [w.getX(i), w.getY(i), w.getZ(i), w.getW(i)],
    });
  const n = ix ? ix.count : p.count;
  for (let i = 0; i < n; i += 3) out.push([0, 1, 2].map((k) => at(ix ? ix.getX(i + k) : i + k)));
  return out;
}
function between(a, b, t) {
  const joints = new Map();
  for (const [v, k] of [
    [a, 1 - t],
    [b, t],
  ])
    for (let i = 0; i < 4; i++) if (v.w[i] > 0) joints.set(v.s[i], (joints.get(v.s[i]) ?? 0) + v.w[i] * k);
  const top = [...joints].sort((x, y) => y[1] - x[1]).slice(0, 4),
    sum = top.reduce((q, x) => q + x[1], 0) || 1;
  while (top.length < 4) top.push([0, 0]);
  return { p: a.p.map((v, i) => v + (b.p[i] - v) * t), s: top.map((x) => x[0]), w: top.map((x) => x[1] / sum) };
}
/** Keeps the side with side(p) > 0 and cuts exactly at the boundary. */
export function cut(tris, side) {
  const out = [];
  for (const t of tris) {
    const d = t.map((v) => side(v.p));
    if (d.every((x) => x <= 0)) continue;
    if (d.every((x) => x >= 0)) {
      out.push(t);
      continue;
    }
    const poly = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (d[i] >= 0) poly.push(t[i]);
      if ((d[i] > 0 && d[j] < 0) || (d[i] < 0 && d[j] > 0)) poly.push(between(t[i], t[j], d[i] / (d[i] - d[j])));
    }
    for (let i = 1; i < poly.length - 1; i++) out.push([poly[0], poly[i], poly[i + 1]]);
  }
  return out;
}
export const refine = (tris) =>
  tris.flatMap(([a, b, c]) => {
    const x = between(a, b, 0.5),
      y = between(b, c, 0.5),
      z = between(c, a, 0.5);
    return [
      [a, x, z],
      [x, b, y],
      [z, y, c],
      [x, y, z],
    ];
  });
/** Deform, weld points at the same position, smooth normals. rest = position before deformation (for the pattern). */
export function sew(tris, shape = (p) => p, part = 0) {
  const ids = new Map(),
    pos = [],
    rest = [],
    si = [],
    sw = [],
    index = [];
  for (const t of tris) {
    const f = t.map((v) => {
      const key = v.p.map((x) => Math.round(x * 20000)).join();
      let i = ids.get(key);
      if (i === undefined) {
        i = ids.size;
        ids.set(key, i);
        pos.push(...shape(v.p));
        rest.push(...v.p);
        si.push(...v.s);
        sw.push(...v.w);
      }
      return i;
    });
    if (f[0] !== f[1] && f[1] !== f[2] && f[2] !== f[0]) index.push(...f);
  }
  const g = new THREE.BufferGeometry(),
    n = ids.size;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('rest', new THREE.Float32BufferAttribute(rest, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('emit', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
