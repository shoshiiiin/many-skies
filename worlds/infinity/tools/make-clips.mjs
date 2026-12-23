// Builds data/clips.{json,bin} from the CC0 "Universal Animation Library" packs by Quaternius.
//
//   node tools/make-clips.mjs <AnimationLibrary_Godot_Standard.glb> <UAL2_Standard.glb>
//
// Every clip is sampled at 30 fps and stored as world-space rotations relative to the T-pose, so it
// fits any humanoid skeleton that rests in a T-pose. Downloads: https://quaternius.com
import { readFile, writeFile } from 'node:fs/promises';

const FPS = 30;
const CLIPS = [
  'Idle_Loop',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Sprint_Loop',
  'Jump_Loop',
  'Jump_Land',
  'NinjaJump_Start',
  'NinjaJump_Idle_Loop',
  'NinjaJump_Land',
  'Roll',
  'Punch_Jab',
  'Punch_Cross',
  'Melee_Hook',
  'Melee_Hook_Rec',
  'Hit_Chest',
  'Hit_Head',
  'Hit_Knockback',
  'LayToIdle',
  'Spell_Simple_Enter',
  'Spell_Simple_Shoot',
  'Spell_Simple_Exit',
  'Idle_FoldArms_Loop',
  'Idle_Talking_Loop',
  'Death01',
  'Slide_Start',
  'Slide_Loop',
  'Slide_Exit',
  'Fixing_Kneeling',
];

/** The first pack uses Blender (Rigify) joint names, the second one Unreal names. */
const unrealName = (name) => {
  if (!name?.startsWith('DEF-')) return name;
  const [, part, number, side] = name.match(/^DEF-([a-z_]+)(?:\.(\d+))?(?:\.([LR]))?$/);
  const base =
    {
      hips: 'pelvis',
      spine: `spine_${number?.slice(1)}`,
      neck: 'neck_01',
      head: 'Head',
      shoulder: 'clavicle',
      upper_arm: 'upperarm',
      forearm: 'lowerarm',
      hand: 'hand',
      thigh: 'thigh',
      shin: 'calf',
      foot: 'foot',
      toe: 'ball',
    }[part] ?? `${part.replace('f_', '')}_${number}`;
  return side ? `${base}_${side.toLowerCase()}` : base;
};

const mul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by,
  aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw,
  aw * bw - ax * bx - ay * by - az * bz,
];
const conj = ([x, y, z, w]) => [-x, -y, -z, w];
const turn = (q, [x, y, z]) => mul(mul(q, [x, y, z, 0]), conj(q)).slice(0, 3);
const unit = (q) => q.map((v) => v / (Math.hypot(...q) || 1));

async function openGlb(path) {
  const file = await readFile(path);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength));
  const start = 20 + jsonLength + 8;
  const floats = (index) => {
    const a = json.accessors[index],
      view = json.bufferViews[a.bufferView];
    if (a.componentType !== 5126) throw new Error(`accessor ${index} is not float`);
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type],
      step = view.byteStride ?? size * 4;
    const from = start + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: a.count }, (_, i) =>
      Array.from({ length: size }, (_, k) => file.readFloatLE(from + i * step + k * 4)),
    );
  };
  const parent = new Map();
  json.nodes.forEach((n, i) => n.children?.forEach((c) => parent.set(c, i)));
  return { json, floats, parent, byName: new Map(json.nodes.map((n, i) => [unrealName(n.name), i])) };
}

/** Reads one channel at time t. */
function sample({ times, values, step }, t, isRotation) {
  let i = times.findLastIndex(([x]) => x <= t + 1e-6);
  if (i < 0) i = 0;
  const a = values[i],
    b = values[Math.min(values.length - 1, i + 1)];
  const span = (times[i + 1]?.[0] ?? times[i][0]) - times[i][0];
  const u = step || span <= 0 ? 0 : Math.min(1, Math.max(0, (t - times[i][0]) / span));
  const sign = isRotation && a.reduce((s, v, k) => s + v * b[k], 0) < 0 ? -1 : 1;
  const mixed = a.map((v, k) => v * (1 - u) + b[k] * u * sign);
  return isRotation ? unit(mixed) : mixed;
}

/** World rotation and position of every node, with the given animation channels applied at time t. */
function pose(glb, channels, t) {
  const done = new Map();
  const world = (i) => {
    if (done.has(i)) return done.get(i);
    const n = glb.json.nodes[i],
      c = channels.get(i) ?? {};
    const q = c.rotation ? sample(c.rotation, t, true) : (n.rotation ?? [0, 0, 0, 1]);
    const p = c.translation ? sample(c.translation, t, false) : (n.translation ?? [0, 0, 0]);
    const s = n.scale?.[0] ?? 1;
    const up = glb.parent.has(i) ? world(glb.parent.get(i)) : { q: [0, 0, 0, 1], p: [0, 0, 0], s: 1 };
    const moved = turn(
      up.q,
      p.map((v) => v * up.s),
    );
    const w = { q: unit(mul(up.q, q)), p: moved.map((v, k) => v + up.p[k]), s: up.s * s };
    done.set(i, w);
    return w;
  };
  return world;
}

function channelsOf(glb, name) {
  const animation = glb.json.animations.find((a) => a.name === name);
  if (!animation) return null;
  const channels = new Map();
  let end = 0;
  for (const { sampler, target } of animation.channels) {
    if (target.path === 'scale') continue;
    const s = animation.samplers[sampler],
      times = glb.floats(s.input),
      values = glb.floats(s.output);
    end = Math.max(end, times.at(-1)[0]);
    channels.set(target.node, {
      ...channels.get(target.node),
      [target.path]: { times, values, step: s.interpolation === 'STEP' },
    });
  }
  return { channels, end };
}

const paths = process.argv.slice(2);
if (paths.length !== 2) throw new Error('usage: node tools/make-clips.mjs <pack1.glb> <pack2.glb>');
const packs = await Promise.all(paths.map(openGlb));
const [, second] = packs;
const joints = second.json.skins[0].joints,
  names = joints.map((i) => second.json.nodes[i].name);
const parents = joints.map((i) => joints.indexOf(second.parent.get(i)));
const chunks = [],
  clips = {};
let offset = 0,
  hipHeight = 0;
const add = (array) => {
  const bytes = Buffer.from(array.buffer),
    entry = { o: offset, n: array.length, t: array.constructor.name };
  chunks.push(bytes);
  offset += bytes.length;
  if (offset % 4) {
    const pad = 4 - (offset % 4);
    chunks.push(Buffer.alloc(pad));
    offset += pad;
  }
  return entry;
};

for (const name of CLIPS) {
  const glb = packs.find((p) => p.json.animations.some((a) => a.name === name));
  if (!glb) throw new Error(`clip ${name} not found`);
  const tPose = channelsOf(glb, 'A_TPose'),
    rest = pose(glb, tPose.channels, 0),
    { channels, end } = channelsOf(glb, name);
  const frames = Math.round(end * FPS) + 1,
    D = new Int16Array(frames * names.length * 4),
    P = new Float32Array(frames * 3);
  const pelvis = glb.byName.get('pelvis'),
    hips = rest(pelvis).p;
  if (glb !== second) hipHeight = hips[1];
  for (let f = 0; f < frames; f++) {
    const world = pose(glb, channels, Math.min(end, f / FPS));
    names.forEach((joint, k) => {
      const node = glb.byName.get(joint) ?? glb.byName.get(names[parents[k]]);
      const q = unit(mul(world(node).q, conj(rest(node).q)));
      q.forEach((v, e) => {
        D[(f * names.length + k) * 4 + e] = Math.round(v * 32767);
      });
    });
    world(pelvis).p.forEach((v, e) => {
      P[f * 3 + e] = v - hips[e];
    });
  }
  clips[name] = { nf: frames, dur: end, D: add(D), P: add(P) };
}
await writeFile(new URL('../data/clips.json', import.meta.url), JSON.stringify({ names, hipHeight, clips, parents }));
await writeFile(new URL('../data/clips.bin', import.meta.url), Buffer.concat(chunks));
console.log(`${Object.keys(clips).length} clips, ${(offset / 1024).toFixed(0)} KB, hip height ${hipHeight.toFixed(4)}`);
