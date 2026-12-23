// The hero: running, jumping, up walls, across water, dodging. combat.js drives attacks through act().
import * as THREE from 'three';
import { clamp, lerp, damp, angle } from '../noise.js';
import { WATER, HALF } from '../land.js';
import { createActor } from './actor.js';
export const RUN = 11.5;
const GRAVITY = 25,
  JUMP = 10.8,
  STEP_UP = 0.85,
  CLIMB = 9.5,
  DASH = 21,
  DASH_TIME = 0.3,
  DASH_WAIT = 0.5;
/** The open world provides its own bounds and speed, and sets S.glide for gliding. */
export function createRunner({
  solids,
  hero,
  outfit,
  foot,
  sound,
  limit = HALF - 14,
  pace = () => RUN,
  ground = () => 'roof',
}) {
  const actor = createActor(hero),
    S = {
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: Math.PI / 2,
      state: 'ground',
      jumps: 0,
      coyote: 0,
      buffer: 0,
      wall: 0,
      dash: 0,
      dashWait: 0,
      dashDir: 0,
      act: null,
      hurt: 0,
      down: 0,
      flip: 0,
      squash: 0,
      stepAt: 0,
      land: 0,
      air: 0,
      speed: 0,
      frozen: false,
      mood: {},
      kneel: false,
      lift: 0,
    },
    wind = new THREE.Vector3();
  const free = (x, z, y, sx, sz) =>
    solids.top(x + sx * 0.25, z, y) <= y + STEP_UP &&
    solids.top(x, z + sz * 0.25, y) <= y + STEP_UP &&
    solids.top(x, z, y) <= y + STEP_UP;
  const under = () => (S.pos.y <= WATER + 0.05 ? 'water' : ground(S.pos)),
    step = () => {
      S.left = !S.left;
      sound.play('step', { ground: under(), speed: S.speed, left: S.left });
    };
  function jump(first, voice = first ? 'jump' : 'jumpAgain') {
    const { vel: V, pos: P } = S;
    V.y = first ? JUMP : JUMP * 0.96;
    S.state = 'air';
    S.coyote = 0;
    S.buffer = 0;
    S.air = 0;
    S.jumps = first ? 1 : 2;
    S.flip = first ? 0 : 1;
    if (S.act && S.act.t > S.act.hitAt) S.act = null;
    sound.play(voice);
    foot(P.x, P.y, P.z, 'jump');
  }
  function climb(dt, amount, want) {
    const { pos: P, vel: V } = S;
    V.y = CLIMB;
    P.y += V.y * dt;
    const sx = Math.sin(S.wall),
      sz = Math.cos(S.wall),
      top = solids.top(P.x + sx * 0.75, P.z + sz * 0.75);
    S.stepAt -= dt * 9;
    if (S.stepAt < 0) {
      S.stepAt = 1.4;
      foot(P.x + sx * 0.3, P.y, P.z + sz * 0.3, 'step');
      sound.play('step', { ground: 'stone', speed: 12, left: (S.left = !S.left) });
    }
    if (P.y > top - 0.25) {
      S.state = 'air';
      S.air = 0.3;
      V.set(sx * 7, 6.4, sz * 7);
      S.jumps = 1;
    } else if (S.buffer > 0) {
      S.yaw = S.wall + Math.PI;
      jump(true, 'wallJump');
      V.set(-sx * 10, 9.5, -sz * 10);
    } else if (amount < 0.2 || Math.cos(want - S.wall) < 0.3) {
      S.state = 'air';
      V.set(-sx * 2.5, 1, -sz * 2.5);
    }
  }
  function steer(dt, amount, want, slow) {
    const V = S.vel,
      air = S.state === 'air';
    if (S.dash > 0) {
      V.x = Math.sin(S.dashDir) * DASH;
      V.z = Math.cos(S.dashDir) * DASH;
      V.y = Math.max(V.y - GRAVITY * 0.3 * dt, -3);
      return;
    }
    if (S.act?.lunge) {
      const k = S.act.t < S.act.hitAt ? S.act.lunge : 0;
      V.x = damp(V.x, Math.sin(S.yaw) * k, 18, dt);
      V.z = damp(V.z, Math.cos(S.yaw) * k, 18, dt);
    } else if (amount > 0.05 && !slow) {
      const speed = Math.hypot(V.x, V.z),
        target = amount * (S.glide ? 19 * (S.wing ?? 1) : pace());
      S.yaw += angle(want - S.yaw) * (1 - Math.exp(-(S.glide ? 2.6 : air ? 6 : 13) * dt));
      const ns = speed > target ? damp(speed, target, air ? 1 : 6, dt) : Math.min(target, speed + (air ? 18 : 40) * dt),
        k = 1 - Math.exp(-(air ? 5 : 14) * dt);
      V.x = lerp(V.x, Math.sin(S.yaw) * ns, k);
      V.z = lerp(V.z, Math.cos(S.yaw) * ns, k);
      const l = Math.hypot(V.x, V.z);
      if (l > 0.01) {
        V.x *= ns / l;
        V.z *= ns / l;
      }
    } else {
      const k = Math.exp(-(air ? 1 : 11) * dt);
      V.x *= k;
      V.z *= k;
    }
    if (S.glide && air) V.y = damp(V.y, S.rise || -2.7 * (S.sink ?? 1), S.rise ? 2.2 : 5, dt);
    else if (air) V.y -= GRAVITY * (V.y < 0 ? 1.25 : 1) * dt;
  }
  function travel(dt, amount, want) {
    const { pos: P, vel: V } = S,
      speed = Math.hypot(V.x, V.z),
      parts = Math.max(1, Math.ceil((speed * dt) / 0.3));
    let hit = null;
    for (let q = 0; q < parts; q++) {
      const nx = P.x + (V.x * dt) / parts,
        nz = P.z + (V.z * dt) / parts,
        sx = Math.sign(V.x),
        sz = Math.sign(V.z);
      if (free(nx, nz, P.y, sx, sz)) {
        P.x = nx;
        P.z = nz;
      } else if (free(nx, P.z, P.y, sx, 0)) {
        P.x = nx;
        hit = 'z';
      } else if (free(P.x, nz, P.y, 0, sz)) {
        P.z = nz;
        hit = 'x';
      } else hit = 'both';
    }
    if (hit) {
      const wall =
        hit === 'both' ? S.yaw : Math.atan2(hit === 'z' ? 0 : Math.sign(V.x), hit === 'x' ? 0 : Math.sign(V.z));
      if (amount > 0.3 && !S.act && Math.cos(want - wall) > 0.55) {
        S.state = 'climb';
        S.wall = wall;
        S.yaw = wall;
        S.jumps = 0;
        S.dash = 0;
        V.set(0, 0, 0);
        return;
      }
      if (hit !== 'z') V.x *= 0.2;
      if (hit !== 'x') V.z *= 0.2;
    }
    P.x = clamp(P.x, -limit, limit);
    P.z = clamp(P.z, -limit, limit);
  }
  function settle(dt) {
    const { pos: P, vel: V } = S,
      speed = Math.hypot(V.x, V.z),
      solid = solids.top(P.x, P.z, P.y),
      swim = solid < WATER - 0.35,
      floor = swim ? (speed > 6 ? WATER : WATER - 0.95) : solid;
    if (S.state === 'air') {
      S.air += dt;
      P.y += V.y * dt;
      if (P.y <= floor && V.y <= 0) {
        const drop = -V.y;
        P.y = floor;
        S.state = 'ground';
        S.jumps = 0;
        V.y = 0;
        S.flip = 0;
        if (drop > 6) {
          S.squash = clamp(drop / 34);
          S.land = drop > 12 && speed < 4 ? 0.4 : 0;
          if (swim) sound.play('splash', { force: clamp(drop / 26) });
          else sound.play('land', { ground: under(), force: clamp(drop / 26) });
          foot(P.x, P.y, P.z, swim ? 'splash' : 'land');
        }
      }
    } else if (floor < P.y - 0.55 && !(swim && P.y < WATER + 0.4)) {
      S.state = 'air';
      S.coyote = 0.13;
      S.air = 0.4;
      V.y = 0;
    } else P.y = damp(P.y, floor, swim ? 9 : 26, dt);
    if (S.state === 'ground') {
      S.coyote = 0.13;
      if (speed > 2) {
        S.stepAt -= speed * dt;
        if (S.stepAt < 0) {
          S.stepAt = swim ? 1.7 : 2.4;
          step();
          foot(P.x, Math.max(P.y, swim ? WATER : -99), P.z, swim ? 'splash' : 'step');
        }
      }
    }
  }
  function animate(dt, fight) {
    const { vel: V } = S,
      sp = (S.speed = Math.hypot(V.x, V.z));
    let arms = 0;
    if (S.kneel) actor.play('Fixing_Kneeling', { fade: 0.3 });
    else if (S.act) {
      if (!S.act.shown) {
        S.act = { ...S.act, shown: true };
        actor.play(S.act.clip, { rate: S.act.rate, loop: false, fade: 0.06, from: S.act.from ?? 0, again: true });
      }
    } else if (S.down > 0) actor.play('Death01', { loop: false, rate: 1.4 });
    else if (S.hurt > 0) actor.play('Hit_Chest', { loop: false, fade: 0.05 });
    else if (S.dash > 0) {
      if (S.state === 'air') actor.play('NinjaJump_Idle_Loop', { fade: 0.06 });
      else actor.play('Roll', { rate: 2.7, loop: false, from: 0.12, fade: 0.05 });
    } else if (S.state === 'climb') {
      actor.play('Sprint_Loop', { rate: 1.7, fade: 0.1 });
      arms = 1;
    } else if (S.state === 'air') {
      if (S.air < 0.32 && S.jumps === 1)
        actor.play('NinjaJump_Start', { loop: false, from: 0.14, rate: 1.4, fade: 0.08 });
      else actor.play('NinjaJump_Idle_Loop', { fade: 0.18 });
    } else if (sp > 6) {
      actor.play('Sprint_Loop', { rate: clamp(sp / 6.4, 0.9, 1.75), fade: 0.12 });
      arms = clamp((sp - 7) / 3);
    } else if (sp > 0.7) actor.play('Jog_Fwd_Loop', { rate: clamp(sp / 3.6, 0.6, 1.5), fade: 0.14 });
    else if (S.land > 0) actor.play('NinjaJump_Land', { loop: false, from: 0.1, rate: 1.3, fade: 0.06 });
    else actor.play('Idle_Loop', { fade: 0.25 });
    S.armsNow = damp(S.armsNow ?? 0, arms, 10, dt);
    actor.pose(dt, { arms: S.armsNow, mood: { angry: fight ? 0.55 : 0.12, ...S.mood } });
  }
  return {
    S,
    actor,
    act(a) {
      S.act = { t: 0, ...a };
    },
    get busy() {
      return S.act !== null || S.hurt > 0 || S.down > 0;
    },
    dash(dir) {
      if (S.dashWait > 0 || S.frozen || S.down > 0 || S.state === 'climb') return false;
      S.dash = DASH_TIME;
      S.dashWait = DASH_WAIT;
      S.dashDir = dir ?? S.yaw;
      S.yaw = S.dashDir;
      S.act = null;
      sound.play('dash');
      foot(S.pos.x, S.pos.y, S.pos.z, 'land');
      return true;
    },
    place([x, y, z], yaw) {
      S.pos.set(x, y, z);
      S.vel.set(0, 0, 0);
      if (yaw !== undefined) S.yaw = yaw;
      S.state = 'ground';
      S.act = null;
      S.dash = S.hurt = S.down = 0;
    },
    step(dt, i, camYaw, fight) {
      const still = S.frozen || S.down > 0 || S.kneel,
        amount = still ? 0 : Math.hypot(i.x, i.y),
        want = camYaw - Math.atan2(i.x, i.y);
      for (const k of ['buffer', 'coyote', 'dash', 'dashWait', 'hurt', 'land', 'down']) S[k] = Math.max(0, S[k] - dt);
      S.squash = damp(S.squash, 0, 9, dt);
      if (S.act) {
        S.act = { ...S.act, t: S.act.t + dt };
        if (S.act.t >= S.act.dur || (S.act.t > S.act.free && amount > 0.4)) S.act = null;
      }
      if (S.lift > 0) {
        S.pos.y += S.lift * dt;
        S.state = 'air';
        S.vel.set(0, 0, 0);
        S.air = 1;
      } else if (S.state === 'climb') climb(dt, amount, want);
      else {
        steer(dt, amount, want, S.hurt > 0);
        if (S.buffer > 0 && !still) {
          if (S.coyote > 0) jump(true);
          else if (S.jumps < 2) jump(false);
        }
        travel(dt, amount, want);
        if (S.state !== 'climb') settle(dt);
      }
      animate(dt, fight);
      const { root } = hero,
        sx = Math.sin(S.yaw),
        sz = Math.cos(S.yaw),
        wall = S.state === 'climb';
      S.flip = Math.max(0, S.flip - dt * 2.3);
      const roll = S.flip > 0 ? (1 - S.flip) * Math.PI * 2 : 0;
      root.rotation.set(wall ? -1.32 : roll || (S.tilt ?? 0), S.yaw, wall ? 0 : (S.bank ?? 0), 'YXZ');
      root.position.copy(S.pos);
      if (wall) root.position.set(S.pos.x + sx * 0.2, S.pos.y, S.pos.z + sz * 0.2);
      else if (roll) {
        root.position.y += 0.9 - 0.9 * Math.cos(roll);
        root.position.x -= sx * 0.9 * Math.sin(roll);
        root.position.z -= sz * 0.9 * Math.sin(roll);
      }
      const size = S.size ?? 1;
      root.scale.set(size * (1 + S.squash * 0.1), size * (1 - S.squash * 0.18), size * (1 + S.squash * 0.1));
      const wx = -1.6 - S.vel.x * 1.4,
        wz = 1.2 - S.vel.z * 1.4;
      wind.set(wx * sz - wz * sx, wall ? -12 : -S.vel.y * 0.8, wx * sx + wz * sz);
      outfit.update(dt, wind);
    },
  };
}
