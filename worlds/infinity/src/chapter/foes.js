// Echoes and the sun warden. In the sun they strike (body), in moonlight they throw ink (mind).
import * as THREE from 'three';
import { clamp, damp, angle, smooth } from '../noise.js';
import { newFoe, isDown, SUN } from '../rpg/rules.js';
import { EMBER, GOLD, SILVER } from '../palette/chapter.js';
import { createActor } from './actor.js';
import { FIGHT } from '../palette/fight.js';
const TELL = 0.68,
  REACH = 1.95,
  RISE = 1.25,
  LEAVE = 1.15;
export function createFoes({ solids, fx, shots, state, sound, hooks }) {
  const pool = [],
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    wind = new THREE.Vector3(),
    foesApi = {
      pool,
      add(hero, echo, extra = {}) {
        hero.root.visible = false;
        const f = {
          hero,
          echo,
          actor: createActor(hero),
          pos: new THREE.Vector3(),
          vel: new THREE.Vector3(),
          yaw: 0,
          mode: 'off',
          t: 0,
          rules: newFoe(1),
          home: new THREE.Vector3(),
          wait: 0,
          big: 1,
          arms: 0,
          ...extra,
        };
        pool.push(f);
        return f;
      },
      spawn([x, y, z], { body = 34, mind = body, boss = false, yaw = 0, who = null } = {}) {
        const f = pool.find((q) => q.mode === 'off' && (who ? q.id === who : !q.person && !!q.boss === boss));
        if (!f) return null;
        f.pos.set(x, solids.top(x, z, y + 1), z);
        f.home.copy(f.pos);
        f.vel.set(0, 0, 0);
        f.yaw = yaw;
        f.start = newFoe(body, mind);
        f.rules = f.start;
        f.phase = 1;
        f.wait = 0.9 + Math.random();
        f.labels = f.onChoice = null;
        f.mute = f.keep = false;
        f.hold = false;
        f.vanish = false;
        set(f, 'rise');
        f.echo.uGone.value = 1;
        f.actor.play('NinjaJump_Land', { rate: 0.6, loop: false, from: 0.05, again: true });
        sound.play(boss ? 'bossAppear' : 'foeAppear', { at: f.pos });
        fx.ring(f.pos.clone().setY(f.pos.y + 0.15), 3.4, FIGHT.foe.riseRing, { life: 0.9 });
        fx.burst(f.pos, { n: 26, up: 7, g: 5, speed: 2.4, life: 1.2 });
        return f;
      },
      open: (f) => !!f && !['off', 'rise', 'kneel', 'leave'].includes(f.mode),
      get active() {
        return pool.filter((f) => f.mode !== 'off');
      },
      get fighting() {
        return pool.some((f) => foesApi.open(f) || f.mode === 'rise');
      },
      get kneeling() {
        return pool.filter((f) => f.mode === 'kneel');
      },
      nearest(p, range, skip) {
        let best = null,
          d0 = range;
        for (const f of pool) {
          if (!foesApi.open(f) || skip?.has(f)) continue;
          const d = f.pos.distanceTo(p);
          if (d < d0) {
            d0 = d;
            best = f;
          }
        }
        return best;
      },
      around: (p, r) =>
        pool.filter(
          (f) =>
            foesApi.open(f) &&
            Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < r + 0.4 * f.big &&
            p.y > f.pos.y - r &&
            p.y < f.pos.y + 2.4 * f.big + r * 0.5,
        ),
      near: (p, r) => foesApi.around(p, r)[0],
      /** Hit: push shoves away, stun holds in place. */
      hit(f, rules, dir, { push = 5, stun = 0.34 } = {}) {
        f.rules = rules;
        const l = Math.hypot(dir.x, dir.z) || 1,
          k = f.boss ? 0.2 : 1;
        f.vel.x += (dir.x / l) * push * k;
        f.vel.z += (dir.z / l) * push * k;
        if (isDown(rules)) {
          set(f, 'kneel');
          f.actor.play('Fixing_Kneeling', { fade: 0.4, from: 1 });
          shots.clearOrbs();
          sound.play('finish', { at: f.pos });
          sound.play('foeKneel', { at: f.pos });
          hooks.down(f);
        } else if (!f.boss && f.mode !== 'stun') {
          set(f, 'hurt');
          f.stay = stun;
          f.actor.play(push > 12 ? 'Hit_Knockback' : 'Hit_Head', { loop: false, fade: 0.04, again: true });
        }
      },
      stun(f, time) {
        if (f.boss) time *= 0.6;
        set(f, 'stun');
        f.stay = time;
        f.actor.play('Hit_Knockback', { loop: false, rate: 0.7, fade: 0.05, again: true });
      },
      leave(f) {
        set(f, 'leave');
      },
      reset() {
        for (const f of pool)
          if (f.mode !== 'off') {
            f.rules = f.start;
            f.pos.copy(f.home);
            f.vel.set(0, 0, 0);
            set(f, f.boss ? 'hunt' : 'rise');
            f.wait = 2;
          }
      },
      clear() {
        for (const f of pool) {
          f.mode = 'off';
          f.hero.root.visible = false;
        }
      },
      update(dt, player) {
        const busy = pool.filter((f) => f.mode === 'tell').length;
        for (const f of pool)
          if (f.mode !== 'off') {
            f.t += dt;
            f.hero.root.visible = !f.vanish;
            think(f, dt, player, busy);
            body(f, dt);
          }
      },
    };
  function set(f, mode) {
    f.mode = mode;
    f.t = 0;
  }
  const toward = (f, p) => Math.atan2(p.x - f.pos.x, p.z - f.pos.z);
  function walk(f, dir, speed, dt) {
    f.vel.x = damp(f.vel.x, Math.sin(dir) * speed, 7, dt);
    f.vel.z = damp(f.vel.z, Math.cos(dir) * speed, 7, dt);
  }
  function think(f, dt, player, busy) {
    const p = player.pos,
      d = Math.hypot(p.x - f.pos.x, p.z - f.pos.z),
      dy = Math.abs(p.y - f.pos.y);
    if (f.mode === 'rise') {
      f.echo.uGone.value = 1 - smooth(0, RISE, f.t);
      f.yaw = toward(f, p);
      if (f.t > RISE) set(f, 'hunt');
      return;
    }
    if (f.mode === 'kneel') {
      walk(f, 0, 0, dt);
      return;
    }
    if (f.mode === 'leave') {
      f.echo.uGone.value = smooth(0.05, LEAVE, f.t);
      if (f.t > LEAVE) {
        f.mode = 'off';
        f.hero.root.visible = false;
      }
      return;
    }
    if (f.mode === 'hurt' || f.mode === 'stun') {
      f.vel.multiplyScalar(Math.exp(-6 * dt));
      if (f.t > f.stay) {
        set(f, 'hunt');
        f.wait = Math.max(f.wait, 0.35);
      }
      return;
    }
    if (f.hold) {
      walk(f, 0, 0, dt);
      f.yaw += angle(toward(f, p) - f.yaw) * (1 - Math.exp(-5 * dt));
      f.actor.play('Idle_FoldArms_Loop', { fade: 0.3 });
      return;
    }
    if (f.brain) {
      f.brain(f, dt, player, { set, walk, toward, d });
      return;
    }
    if (f.mode === 'tell') {
      f.vel.multiplyScalar(Math.exp(-9 * dt));
      const sun = f.side === SUN;
      if (f.t < TELL - 0.18) {
        f.yaw += angle(toward(f, p) - f.yaw) * (1 - Math.exp(-9 * dt));
        if (sun) {
          const reach = clamp(d, 1.2, 4.2);
          f.mark.m.position.set(f.pos.x + Math.sin(f.yaw) * reach, 0, f.pos.z + Math.cos(f.yaw) * reach);
          f.mark.m.position.y = solids.top(f.mark.m.position.x, f.mark.m.position.z, f.pos.y + 1) + 0.14;
        }
      }
      if (f.t >= TELL) strike(f, player);
      return;
    }
    if (f.mode === 'rest') {
      f.vel.multiplyScalar(Math.exp(-7 * dt));
      if (f.t > 0.75) {
        set(f, 'hunt');
        f.wait = 0.8 + Math.random() * 1.2;
      }
      return;
    }
    // jagen: close in, circle, wait for an opening
    f.wait -= dt;
    f.yaw += angle(toward(f, p) - f.yaw) * (1 - Math.exp(-7 * dt));
    const sun = state.side === SUN,
      want = sun ? 3 : 7.5,
      far = d - want,
      side = f.yaw + Math.PI / 2,
      dir = Math.abs(far) > 1 ? (far > 0 ? f.yaw : f.yaw + Math.PI) : side + (Math.floor(f.t / 2.2) % 2) * Math.PI,
      speed = far > 7 ? 8 : Math.abs(far) > 1 ? 4.6 : 1.7;
    if (dy < 9) walk(f, dir, player.frozen ? 0 : speed, dt);
    else walk(f, 0, 0, dt);
    if (f.wait < 0 && busy < 1 && dy < 3 && d < (sun ? 4.6 : 13) && !player.frozen) {
      set(f, 'tell');
      f.side = state.side;
      sound.play('warn', { at: f.pos, mind: !sun });
      if (sun) {
        f.mark = fx.mark(f.pos, REACH, TELL, EMBER);
        f.actor.play('Melee_Hook', { rate: 0.32, loop: false, fade: 0.12, again: true });
      } else {
        fx.star(v.set(f.pos.x, f.pos.y + 2.4, f.pos.z), 1.4, SILVER);
        f.actor.play('Spell_Simple_Enter', { rate: 0.8, loop: false, fade: 0.12, again: true });
      }
    }
  }
  function strike(f, player) {
    set(f, 'rest');
    if (f.side === SUN) {
      const m = f.mark.m.position,
        d = Math.hypot(m.x - f.pos.x, m.z - f.pos.z);
      f.vel.x = Math.sin(f.yaw) * d * 8;
      f.vel.z = Math.cos(f.yaw) * d * 8;
      f.actor.play('Punch_Cross', { rate: 1.7, loop: false, from: 0.22, fade: 0.04, again: true });
      fx.arc(v.set(m.x, f.pos.y + 1.2, m.z), f.yaw, 0.3, 2, EMBER);
      sound.play('foeSwing', { at: f.pos });
      if (Math.hypot(player.pos.x - m.x, player.pos.z - m.z) < REACH && Math.abs(player.pos.y - m.y) < 1.7)
        hooks.attack(f, 12);
    } else {
      f.actor.play('Spell_Simple_Shoot', { rate: 1.1, loop: false, fade: 0.05, again: true });
      v.set(f.pos.x + Math.sin(f.yaw) * 0.9, f.pos.y + 1.7, f.pos.z + Math.cos(f.yaw) * 0.9);
      w.set(player.pos.x, player.pos.y + 1.1, player.pos.z)
        .sub(v)
        .setLength(12);
      shots.orb(v, w, { from: f });
      sound.play('foeShot', { at: f.pos });
    }
  }
  function body(f, dt) {
    const { pos: P, vel: V } = f,
      nx = P.x + V.x * dt,
      nz = P.z + V.z * dt,
      y = solids.top(nx, nz, P.y + 0.6);
    if (y < P.y + 0.95 && y > P.y - 1.6) {
      P.x = nx;
      P.z = nz;
    } else {
      V.x *= -0.2;
      V.z *= -0.2;
    }
    P.y = damp(P.y, solids.top(P.x, P.z, P.y + 0.6), 18, dt);
    if (P.distanceTo(f.home) > 34 || P.y < f.home.y - 9) P.copy(f.home);
    for (const q of pool)
      if (q !== f && q.mode !== 'off') {
        const dx = P.x - q.pos.x,
          dz = P.z - q.pos.z,
          l = Math.hypot(dx, dz);
        if (l < 1.3 && l > 0.01) {
          P.x += (dx / l) * (1.3 - l) * 0.3;
          P.z += (dz / l) * (1.3 - l) * 0.3;
        }
      }
    const sp = Math.hypot(V.x, V.z);
    if (f.mode === 'hunt' && !f.hold && !f.pose) {
      if (sp > 5.5) f.actor.play('Sprint_Loop', { rate: clamp(sp / 7, 0.8, 1.5) });
      else if (sp > 0.8) f.actor.play('Walk_Loop', { rate: clamp(sp / 1.9, 0.7, 2) });
      else f.actor.play('Idle_Loop', { rate: 0.7, fade: 0.25 });
    }
    f.arms = damp(f.arms, f.mode === 'hunt' && sp > 5.5 ? 1 : 0, 8, dt);
    f.actor.pose(dt, { arms: f.arms });
    const { root } = f.hero,
      sx = Math.sin(f.yaw),
      sz = Math.cos(f.yaw);
    root.position.copy(P);
    root.position.y += f.lift ?? 0;
    root.rotation.y = f.yaw;
    const wx = -1.4 - V.x * 1.5,
      wz = 1 - V.z * 1.5;
    wind.set(wx * sz - wz * sx, 1.4, wx * sx + wz * sz);
    f.echo.update(dt, wind);
  }
  return Object.assign(foesApi, { set, GOLD });
}
