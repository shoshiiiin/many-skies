// Coat tails as a cloth grid: Verlet points at the hips, legs as chains of spheres, wind.
import * as THREE from 'three';
const G = -8.6,
  PASSES = 7;
export function cloth({ cols, rows, anchor, length, material }) {
  const n = cols * rows,
    p = Array.from({ length: n }, () => new THREE.Vector3()),
    o = p.map(() => new THREE.Vector3()),
    id = (i, j) => j * cols + i,
    g = new THREE.BufferGeometry(),
    pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3),
    nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3),
    uv = [],
    index = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) uv.push(i / (cols - 1), j / (rows - 1));
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++)
      index.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));
  g.setAttribute('position', pos);
  g.setAttribute('normal', nor);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('emit', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const v = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    out = new THREE.Vector3();
  let started = false;
  const pull = (q, r, rest, fixQ) => {
    v.copy(r).sub(q);
    const l = v.length() || 1e-6;
    v.multiplyScalar((l - rest) / l);
    if (fixQ) r.sub(v);
    else {
      q.addScaledVector(v, 0.5);
      r.addScaledVector(v, -0.5);
    }
  };
  const spread = [];
  for (let j = 0; j < rows; j++) spread.push(1 + j * 0.075);
  return {
    mesh,
    step(dt, frame, wind, time, balls) {
      const h = Math.min(dt, 1 / 30);
      for (let i = 0; i < cols; i++) {
        p[id(i, 0)].copy(anchor(i / (cols - 1))).applyMatrix4(frame);
        if (!started)
          for (let j = 1; j < rows; j++) {
            p[id(i, j)].copy(p[id(i, 0)]);
            p[id(i, j)].y -= (j * length(i / (cols - 1))) / (rows - 1);
            o[id(i, j)].copy(p[id(i, j)]);
          }
      }
      started = true;
      if (h <= 0) return;
      const damp = Math.exp(-3.4 * h);
      for (let j = 1; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const k = id(i, j),
            gust = Math.sin(time * 9 - j * 0.9 + i * 0.7) * wind.length() * 0.22;
          v.copy(p[k]).sub(o[k]).multiplyScalar(damp);
          o[k].copy(p[k]);
          p[k].add(v);
          p[k].x += (wind.x + gust * 0.5) * h * h;
          p[k].y += (G + Math.abs(gust) + wind.length() * 0.12) * h * h;
          p[k].z += (wind.z + gust * 0.3) * h * h;
        }
      for (let r = 0; r < PASSES; r++) {
        for (let j = 1; j < rows; j++)
          for (let i = 0; i < cols; i++)
            pull(p[id(i, j - 1)], p[id(i, j)], length(i / (cols - 1)) / (rows - 1), j === 1);
        for (let j = 1; j < rows; j++)
          for (let i = 1; i < cols; i++) {
            const rest =
              v
                .copy(p[id(i, 0)])
                .sub(p[id(i - 1, 0)])
                .length() * spread[j];
            pull(p[id(i - 1, j)], p[id(i, j)], rest, false);
          }
        for (const [q, rad] of balls)
          for (let k = cols; k < n; k++) {
            out.copy(p[k]).sub(q);
            const l = out.length();
            if (l < rad && l > 1e-5) p[k].addScaledVector(out, (rad - l) / l);
          }
      }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          a.copy(p[id(Math.min(cols - 1, i + 1), j)]).sub(p[id(Math.max(0, i - 1), j)]);
          b.copy(p[id(i, Math.min(rows - 1, j + 1))]).sub(p[id(i, Math.max(0, j - 1))]);
          v.crossVectors(b, a).normalize();
          const k = id(i, j);
          pos.setXYZ(k, p[k].x, p[k].y, p[k].z);
          nor.setXYZ(k, v.x, v.y, v.z);
        }
      pos.needsUpdate = nor.needsUpdate = true;
    },
  };
}
