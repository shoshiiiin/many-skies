// Animations: rotations relative to the T-pose, fitting any skeleton in T-pose. The file stores them in world space;
// on load they are converted relative to the parent joint, otherwise hands flip over while blending.
const FPS = 30;
export async function loadClips(base = 'data/') {
  const get = async (f) => {
    const r = await fetch(base + f);
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return r;
  };
  const [meta, bin] = await Promise.all([
    get('clips.json').then((r) => r.json()),
    get('clips.bin').then((r) => r.arrayBuffer()),
  ]);
  const clips = Object.fromEntries(
    Object.entries(meta.clips).map(([k, c]) => [
      k,
      {
        nf: c.nf,
        dur: c.dur,
        D: toLocal(new Int16Array(bin, c.D.o, c.D.n), meta.parents, c.nf),
        P: new Float32Array(bin, c.P.o, c.P.n),
      },
    ]),
  );
  return { names: meta.names, hipHeight: meta.hipHeight, clips };
}
/** World-space rotation -> rotation relative to the parent joint (conjugated parent times child), per frame and joint. */
export function toLocal(D, parents, frames) {
  const n = parents.length,
    out = new Int16Array(D.length);
  for (let f = 0; f < frames; f++)
    for (let k = 0; k < n; k++) {
      const o = (f * n + k) * 4,
        [bx, by, bz, bw] = [D[o] / 32767, D[o + 1] / 32767, D[o + 2] / 32767, D[o + 3] / 32767],
        p = parents[k],
        q = (f * n + p) * 4,
        [ax, ay, az, aw] =
          p < 0 ? [0, 0, 0, 1] : [-D[q] / 32767, -D[q + 1] / 32767, -D[q + 2] / 32767, D[q + 3] / 32767];
      const r = [
          aw * bx + ax * bw + ay * bz - az * by,
          aw * by - ax * bz + ay * bw + az * bx,
          aw * bz + ax * by - ay * bx + az * bw,
          aw * bw - ax * bx - ay * by - az * bz,
        ],
        l = Math.hypot(...r) || 1;
      for (let e = 0; e < 4; e++) out[o + e] = Math.round((r[e] / l) * 32767);
    }
  return out;
}
/** Blends weighted layers [{clip, t, loop, w}] into rotations (4 values per joint) and hip offset. */
export function mix(lib, layers, rot, hip) {
  const n = lib.names.length;
  rot.fill(0);
  hip.fill(0);
  const sum = layers.reduce((s, l) => s + l.w, 0);
  if (!sum) return;
  for (const l of layers) {
    const c = lib.clips[l.clip],
      w = l.w / sum,
      last = c.nf - 1,
      raw = l.t * FPS,
      f = l.loop ? ((raw % last) + last) % last : Math.max(0, Math.min(last, raw)),
      i = Math.floor(f),
      j = Math.min(last, i + 1),
      u = f - i;
    for (let k = 0; k < n; k++)
      for (const [frame, part] of [
        [i, 1 - u],
        [j, u],
      ]) {
        const o = k * 4,
          s = (frame * n + k) * 4,
          D = c.D,
          dot = rot[o] * D[s] + rot[o + 1] * D[s + 1] + rot[o + 2] * D[s + 2] + rot[o + 3] * D[s + 3],
          z = ((dot < 0 ? -1 : 1) * part * w) / 32767;
        for (let e = 0; e < 4; e++) rot[o + e] += D[s + e] * z;
      }
    for (let e = 0; e < 3; e++) hip[e] += (c.P[i * 3 + e] * (1 - u) + c.P[j * 3 + e] * u) * w;
  }
}
