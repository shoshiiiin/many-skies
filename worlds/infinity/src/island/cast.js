// The cast: Oda, Jun, Pim, Vesper and the village. All share the same base model; hair, hats, clothes and size make the difference.
import * as THREE from 'three';
import { toon, ink } from '../toon.js';
import { damp, angle, clamp } from '../noise.js';
import { createActor } from '../chapter/actor.js';
import { wearOutfit, LOOK, LOOK_ECHO } from '../scene/dress.js';
import { gearOf, echoMask, crest } from './headgear.js';
import { TEAM } from './steps.js';
import { CAST } from '../palette/cast.js';
const TEXTURES = [
    'map',
    'normalMap',
    'emissiveMap',
    'shadeMultiplyTexture',
    'shadingShiftTexture',
    'matcapTexture',
    'rimMultiplyTexture',
    'outlineWidthMultiplyTexture',
    'uvAnimationMaskTexture',
  ],
  SEE = 75,
  NEAR = 26,
  HOP = 0.62,
  PIXEL =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const materials = (hero) => {
  const list = [];
  hero.vrm.scene.traverse((o) => {
    if (o.isMesh) for (const m of [o.material].flat()) if (!list.includes(m)) list.push(m);
  });
  return list;
};
/** Load the model once. Every further character gets a version without images and shares those of the first one. */
export async function loadModel(url = 'data/juno.vrm') {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const full = await r.arrayBuffer(),
    view = new DataView(full),
    size = view.getUint32(12, true),
    json = JSON.parse(new TextDecoder().decode(new Uint8Array(full, 20, size)));
  let text = new TextEncoder().encode(
    JSON.stringify({ ...json, images: json.images.map(({ name }) => ({ name, uri: PIXEL })) }),
  );
  const pad = (4 - (text.length % 4)) % 4;
  if (pad) {
    const t = new Uint8Array(text.length + pad).fill(32);
    t.set(text);
    text = t;
  }
  const rest = new Uint8Array(full, 20 + size),
    head = new DataView(new ArrayBuffer(20));
  head.setUint32(0, view.getUint32(0, true), true);
  head.setUint32(4, 2, true);
  head.setUint32(8, 20 + text.length + rest.length, true);
  head.setUint32(12, text.length, true);
  head.setUint32(16, view.getUint32(16, true), true);
  const blob = (parts) => URL.createObjectURL(new Blob(parts, { type: 'model/gltf-binary' }));
  let shared = null;
  return {
    full: blob([full]),
    light: blob([head.buffer, text, rest]),
    keep(hero) {
      shared = materials(hero).map((m) =>
        Object.fromEntries(TEXTURES.filter((k) => m[k]?.isTexture).map((k) => [k, m[k]])),
      );
    },
    share(hero) {
      materials(hero).forEach((m, i) => {
        for (const [k, t] of Object.entries(shared[i] ?? {})) {
          m[k]?.dispose();
          m[k] = t;
        }
        m.needsUpdate = true;
      });
    },
  };
}
const look = (o) => ({ ...LOOK, ...o });
/** size: body height, head: head size, idle: default stance, mood: default mood. */
export const PEOPLE = {
  oda: {
    size: 1.07,
    head: 0.96,
    mood: { relaxed: 0.45 },
    look: look({
      cloth: CAST.oda.cloth,
      dark: CAST.oda.dark,
      trim: CAST.oda.trim,
      red: CAST.oda.red,
      pants: CAST.oda.pants,
      sash: CAST.oda.sash,
      hair: CAST.oda.hair,
      iris: CAST.oda.iris,
    }),
  },
  jun: {
    size: 1.05,
    head: 0.98,
    idle: 'Idle_FoldArms_Loop',
    mood: { angry: 0.38 },
    look: look({
      cloth: CAST.jun.cloth,
      dark: CAST.jun.dark,
      trim: CAST.jun.trim,
      red: CAST.jun.red,
      pants: CAST.jun.pants,
      sash: CAST.jun.sash,
      wrap: CAST.jun.wrap,
      metal: CAST.jun.metal,
      hair: CAST.jun.hair,
      iris: CAST.jun.iris,
      shoe: CAST.jun.shoe,
    }),
  },
  pim: {
    size: 0.86,
    head: 1.17,
    mood: { surprised: 0.16, happy: 0.12 },
    look: look({
      cloth: CAST.pim.cloth,
      dark: CAST.pim.dark,
      trim: CAST.pim.trim,
      red: CAST.pim.red,
      pants: CAST.pim.pants,
      sash: CAST.pim.sash,
      hair: CAST.pim.hair,
      iris: CAST.pim.iris,
    }),
  },
  vesper: {
    size: 1.24,
    head: 0.92,
    mood: { angry: 0.25 },
    look: look({
      cloth: CAST.vesper.cloth,
      dark: CAST.vesper.dark,
      trim: CAST.vesper.trim,
      red: CAST.vesper.red,
      pants: CAST.vesper.pants,
      under: CAST.vesper.under,
      wrap: CAST.vesper.wrap,
      sash: CAST.vesper.sash,
      metal: CAST.vesper.metal,
      hair: CAST.vesper.hair,
      iris: CAST.vesper.iris,
      shoe: CAST.vesper.shoe,
    }),
  },
  maren: {
    size: 1.02,
    head: 1,
    mood: { angry: 0.2 },
    look: look({
      cloth: CAST.maren.cloth,
      dark: CAST.maren.dark,
      trim: CAST.maren.trim,
      red: CAST.maren.red,
      pants: CAST.maren.pants,
      sash: CAST.maren.sash,
      hair: CAST.maren.hair,
      iris: CAST.maren.iris,
    }),
  },
  fischer: {
    size: 1.12,
    head: 0.95,
    mood: { angry: 0.3 },
    look: look({
      cloth: CAST.fisher.cloth,
      dark: CAST.fisher.dark,
      trim: CAST.fisher.trim,
      red: CAST.fisher.red,
      pants: CAST.fisher.pants,
      sash: CAST.fisher.sash,
      hair: CAST.fisher.hair,
      iris: CAST.fisher.iris,
    }),
  },
  gast: { size: 1.1, head: 0.97, mood: { angry: 0.3 }, look: look({}), guest: true },
  baecker: {
    size: 0.98,
    head: 1.03,
    mood: { happy: 0.12 },
    look: look({
      cloth: CAST.baker.cloth,
      dark: CAST.baker.dark,
      trim: CAST.baker.trim,
      red: CAST.baker.red,
      pants: CAST.baker.pants,
      sash: CAST.baker.sash,
      hair: CAST.baker.hair,
      iris: CAST.baker.iris,
    }),
  },
};
export const FIGHTERS = ['oda', 'jun', 'vesper', 'gast'];
/**
 * @param {object} o  make(id): new character with shared images; S: the hero; foes: enemy pool for duels
 */
export async function createCast({ scene, make, solids, S, camera, foes, fx, brain, step, forms }) {
  const cloth = toon({ brush: 0.07, key: 'kopfputz', side: THREE.DoubleSide }),
    list = {},
    wind = new THREE.Vector3(),
    v = new THREE.Vector3(),
    M = new THREE.Matrix4(),
    frustum = new THREE.Frustum(),
    ball = new THREE.Sphere(new THREE.Vector3(), 3);
  let time = 0,
    spot = 0;
  for (const [id, P] of Object.entries(PEOPLE)) {
    const hero = await make(),
      outfit = wearOutfit(hero, P.look),
      scene0 = hero.vrm.scene,
      human = hero.vrm.humanoid,
      joint = Object.fromEntries(hero.joints.map((j) => [j.name, j]));
    hero.vrm.scene.traverse((o) => {
      if (o.isSkinnedMesh && [o.material].flat().some((m) => m.name.includes('Hair') || m.name.includes('HAIR')))
        o.visible = false;
    });
    const kits = P.guest ? { head: crest('kurz', 'nichts', P.look) } : gearOf(id, P.look),
      mounts = [];
    const mount = (kit, bone, scale) => {
      const g = new THREE.Group(),
        m = kit.mesh(cloth),
        line = new THREE.Mesh(m.geometry, ink);
      m.frustumCulled = line.frustumCulled = false;
      g.add(m, line);
      scene0.add(g);
      mounts.push([g, bone, scale]);
      return g;
    };
    const crown = mount(kits.head, 'head', P.head);
    if (kits.back) mount(kits.back, 'chest', 1);
    let mask = null;
    if (id === 'oda') {
      mask = mount(echoMask(), 'head', P.head);
      mask.visible = false;
    }
    human.getRawBoneNode('head').scale.setScalar(P.head);
    scene0.scale.setScalar(P.size);
    hero.vrm.springBoneManager = undefined;
    hero.root.visible = false;
    scene.add(hero.root);
    const dressUp = (dt, air) => {
      outfit.update(dt, air);
      for (const [g, bone, s] of mounts) {
        if (!g.visible) continue;
        scene0.worldToLocal(human.getRawBoneNode(bone).getWorldPosition(g.position));
        g.quaternion.copy(joint[bone].world);
        g.scale.setScalar(s);
      }
    };
    const p = {
      id,
      hero,
      outfit,
      mask,
      size: P.size,
      idle: P.idle ?? 'Idle_Loop',
      base: P.mood,
      mood: null,
      pos: new THREE.Vector3(),
      yaw: 0,
      face: null,
      mode: 'away',
      clip: null,
      hop: null,
      speed: 0,
      arms: 0,
      slot: 0,
      strike: 2 + spot,
      crown,
      update: dressUp,
      look: P.look,
    };
    if (FIGHTERS.includes(id)) {
      p.foe = foes.add(
        hero,
        { uGone: { value: 0 }, update: dressUp },
        { id, boss: true, person: true, big: P.size * 1.05, brain },
      );
      p.actor = p.foe.actor;
    } else p.actor = createActor(hero);
    list[id] = p;
    spot++;
    await step(spot / Object.keys(PEOPLE).length);
  }
  const crowns = {};
  for (const id of Object.keys(forms))
    if (!list[id]) Object.defineProperty(list, id, { value: list.gast, enumerable: false });
  /** The guest character takes on the form of a legend. */
  function guest(id) {
    const p = list.gast,
      F = forms[id];
    if (p.as === id) return p;
    p.as = id;
    p.size = F.size;
    p.foe.big = F.size * 1.05;
    p.hero.vrm.scene.scale.setScalar(F.size);
    p.outfit.recolor(F.look);
    crowns[id] ??= crest(F.hair, F.gear, F.look).build();
    for (const m of p.crown.children) m.geometry = crowns[id];
    return p;
  }
  const ground = (x, z, y) => solids.top(x, z, y),
    busy = (p) => p.foe && p.foe.mode !== 'off',
    poof = (p) => {
      fx.ring(v.copy(p.pos).setY(p.pos.y + 0.2), 2.6, CAST.poof, { life: 0.45 });
    };
  function place(id, x, z, yaw = 0, y = null) {
    const p = list[id];
    p.pos.set(x, y ?? ground(x, z, solids.ground(x, z) + 1.2), z);
    p.yaw = yaw;
    p.face = null;
    p.hop = null;
    p.clip = null;
    p.mood = null;
    p.mode = 'stand';
    p.speed = 0;
    return p;
  }
  /** A free spot near the hero, at a similar height. */
  function near(a, r) {
    for (const [da, k] of [
      [0, 1],
      [0.35, 1],
      [-0.35, 1],
      [0, 0.65],
      [0.8, 0.9],
      [-0.8, 0.9],
      [1.6, 0.8],
      [-1.6, 0.8],
      [3.1, 0.8],
    ]) {
      const x = S.pos.x + Math.sin(a + da) * r * k,
        z = S.pos.z + Math.cos(a + da) * r * k,
        y = ground(x, z, S.pos.y + 1.4);
      if (Math.abs(y - S.pos.y) < 0.9) return [x, y, z];
    }
    return [S.pos.x + Math.sin(a) * 1.2, S.pos.y, S.pos.z + Math.cos(a) * 1.2];
  }
  function jump(p, to, time = HOP, high = 2.6) {
    p.hop = { a: p.pos.clone(), b: new THREE.Vector3(...to), t: 0, time, high };
    p.yaw = Math.atan2(to[0] - p.pos.x, to[2] - p.pos.z);
  }
  function follow(p, dt) {
    const side = p.slot ? 1 : -1,
      a = S.yaw + Math.PI - side * 0.75,
      r = 2.7,
      gx = S.pos.x + Math.sin(a) * r,
      gz = S.pos.z + Math.cos(a) * r,
      dx = gx - p.pos.x,
      dz = gz - p.pos.z,
      d = Math.hypot(dx, dz),
      dy = S.pos.y - p.pos.y,
      steady = S.state === 'ground';
    if (steady && (d > 34 || Math.abs(dy) > 14)) {
      const b = camera.position;
      p.pos.set(b.x - Math.sin(S.yaw) * 5 + side * 2, Math.max(b.y, S.pos.y) + 7, b.z - Math.cos(S.yaw) * 5);
      jump(p, near(a, r), 0.95, 2);
      return;
    }
    if (steady && Math.abs(dy) > 2.4 && d < 16) {
      jump(p, near(a, r), 0.7, 2.4 + Math.max(0, dy));
      return;
    }
    const want = d < 0.7 ? 0 : clamp(d * 2.6, 0, 20);
    p.speed = damp(p.speed, want, 7, dt);
    if (p.speed > 0.4 && d > 0.3) {
      p.yaw += angle(Math.atan2(dx, dz) - p.yaw) * (1 - Math.exp(-10 * dt));
      const k = Math.min(1, (p.speed * dt) / d),
        x = p.pos.x + dx * k,
        z = p.pos.z + dz * k,
        y = ground(x, z, p.pos.y + 1.2);
      if (y - p.pos.y > 1 || p.pos.y - y > 2.5) {
        if (steady && d < 20) jump(p, near(a, r), 0.7, 3);
        else p.speed = 0;
      } else {
        p.pos.x = x;
        p.pos.z = z;
      }
    } else p.yaw += angle(S.yaw - p.yaw) * (1 - Math.exp(-3 * dt));
  }
  function animate(p, dt) {
    if (p.hop) p.actor.play('NinjaJump_Idle_Loop', { fade: 0.08 });
    else if (p.clip) p.actor.play(p.clip, { fade: 0.3 });
    else if (p.speed > 6) p.actor.play('Sprint_Loop', { rate: clamp(p.speed / 6.4, 0.9, 1.75), fade: 0.12 });
    else if (p.speed > 0.7) p.actor.play('Jog_Fwd_Loop', { rate: clamp(p.speed / 3.6, 0.6, 1.5) });
    else p.actor.play(p.idle, { fade: 0.35, rate: p.idle === 'Idle_Loop' ? 0.75 : 1 });
    p.arms = damp(p.arms, p.speed > 7 && !p.hop ? 1 : 0, 9, dt);
    p.actor.pose(dt, { arms: p.arms, mood: { ...p.base, ...p.mood } });
    const { root } = p.hero,
      sx = Math.sin(p.yaw),
      sz = Math.cos(p.yaw),
      wx = -1.3 - sx * p.speed * 1.4,
      wz = 1 - sz * p.speed * 1.4;
    root.position.copy(p.pos);
    root.rotation.set(p.speed > 8 ? 0.12 : 0, p.yaw, 0, 'YXZ');
    wind.set(wx * sz - wz * sx, p.hop ? 6 : 0, wx * sx + wz * sz);
    p.update(dt, wind);
  }
  return {
    list,
    guest,
    place,
    jump,
    near,
    poof,
    busy,
    away(id) {
      const p = list[id];
      p.mode = 'away';
      if (!busy(p)) p.hero.root.visible = false;
    },
    team: () => Object.values(list).filter((p) => p.mode === TEAM),
    /** Line-up for a step. Whoever is already tagging along keeps doing so. */
    stage(map) {
      let slot = 0;
      if (!busy(list.gast)) this.away('gast');
      for (const [id, where] of Object.entries(map)) {
        const p = list[id];
        if (!where) {
          this.away(id);
          continue;
        }
        if (where === TEAM) {
          p.slot = slot++;
          if (p.mode !== TEAM) {
            if (p.mode === 'away') {
              const a = S.yaw + Math.PI + (p.slot ? -0.75 : 0.75);
              p.pos.set(...near(a, 2.7));
              p.yaw = S.yaw;
            }
            Object.assign(p, { mode: TEAM, clip: null, face: null, hop: null });
          }
          continue;
        }
        place(id, ...where);
      }
    },
    /** After a duel the stage takes the character back over. */
    back(id, clip = null) {
      const p = list[id],
        f = p.foe;
      f.mode = 'off';
      f.lift = 0;
      f.pose = false;
      p.pos.copy(f.pos);
      p.yaw = f.yaw;
      Object.assign(p, { mode: 'stand', clip, hop: null, face: null, speed: 0 });
      return p;
    },
    echo(on) {
      const p = list.oda;
      p.outfit.recolor(on ? LOOK_ECHO : p.look);
      p.mask.visible = on;
    },
    shadow(id, on) {
      list[id].hero.vrm.scene.traverse((o) => {
        if (o.isSkinnedMesh && o.userData.cast === undefined) o.userData.cast = o.castShadow;
        if (o.isMesh) o.castShadow = on && (o.userData.cast ?? o.material !== ink);
      });
    },
    update(dt) {
      time += dt;
      frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let odd = Math.floor(time * 60);
      for (const p of Object.values(list)) {
        odd++;
        if (busy(p) || p.mode === 'away') continue;
        if (p.hop) {
          const h = p.hop;
          h.t += dt;
          const k = clamp(h.t / h.time);
          p.pos.lerpVectors(h.a, h.b, k);
          p.pos.y += Math.sin(Math.PI * k) * h.high;
          if (k >= 1) {
            p.hop = null;
            p.speed = 0;
            h.done?.();
          }
        } else if (p.mode === TEAM && !p.still) {
          follow(p, dt);
          p.pos.y = damp(p.pos.y, ground(p.pos.x, p.pos.z, p.pos.y + 1.2), 20, dt);
        } else if (p.face !== null) p.yaw += angle(p.face - p.yaw) * (1 - Math.exp(-6 * dt));
        ball.center.copy(p.pos);
        ball.center.y += 1;
        const d = camera.position.distanceTo(p.pos),
          seen = d < SEE && frustum.intersectsSphere(ball) && camera.position.distanceTo(ball.center) > 1.25;
        p.hero.root.visible = seen;
        p.late = (p.late ?? 0) + dt;
        if (!seen || (d > NEAR && odd % 3)) continue;
        animate(p, Math.min(p.late, 0.1));
        p.late = 0;
      }
    },
  };
}
