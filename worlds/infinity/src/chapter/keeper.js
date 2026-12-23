// Haru, the sun warden: leaping strike, fan of light, sun rain and a floor whose wrong half burns.
import * as THREE from 'three';
import { clamp, angle, damp, smooth } from '../noise.js';
import { SUN } from '../rpg/rules.js';
import { half, PLACE, ARENA_R } from './stage.js';
import { GOLD, SILVER, EMBER } from '../palette/chapter.js';
import { FIGHT } from '../palette/fight.js';
const LEAP = 0.95,
  RAIN = 1.15,
  HEAT = 6,
  SLASH = 0.62,
  SLASH_LONG = 11,
  CUT = 0.95,
  CUT_LONG = 30;
/** arena: center and radius of the battleground; without half there is no burning floor. */
export function createKeeper({ fx, shots, state, sound, hooks, world, arena = { at: PLACE.arena, r: ARENA_R, half } }) {
  const v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    B = { heat: 0, tick: 0, drops: [], order: ['leap', 'fan', 'leap', 'rain'], n: 0, waves: [], cuts: [] };
  const inside = (p) => {
    const dx = p.x - arena.at[0],
      dz = p.z - arena.at[2],
      l = Math.hypot(dx, dz),
      m = arena.r - 2.4;
    if (l > m) {
      p.x = arena.at[0] + (dx / l) * m;
      p.z = arena.at[2] + (dz / l) * m;
    }
    return p;
  };
  function begin(f, move, player, { set }) {
    f.move = move;
    f.fired = 0;
    f.pose = true;
    set(f, 'move');
    sound.play(move === 'leap' ? 'foeLeap' : 'warn', { at: f.pos, mind: state.side !== SUN });
    if (move === 'leap') {
      inside(v.copy(player.pos));
      f.from = f.pos.clone();
      f.to = v.clone().setY(arena.at[1]);
      f.mark = fx.mark(w.copy(f.to).setY(arena.at[1] + 0.12), 3.3, LEAP, EMBER);
      f.actor.play('NinjaJump_Start', { loop: false, rate: 1.1, again: true, fade: 0.1 });
    }
    if (move === 'fan') {
      fx.star(w.set(f.pos.x, f.pos.y + 3, f.pos.z), 2.6, state.side === SUN ? GOLD : SILVER);
      f.actor.play('Spell_Simple_Enter', { loop: false, rate: 0.7, again: true });
    }
    if (move === 'rain') {
      f.actor.play('Spell_Simple_Enter', { loop: false, rate: 0.5, again: true });
      const n = f.phase > 1 ? 9 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283,
          r = i === 0 ? 0 : 3.4 + Math.random() * 6;
        inside(v.set(player.pos.x + Math.cos(a) * r, 0, player.pos.z + Math.sin(a) * r));
        B.drops.push({ x: v.x, z: v.z, t: -i * 0.13, shown: false });
      }
    }
    if (move === 'slash') aimSlash(f, player);
    if (move === 'cut') {
      f.actor.play('Spell_Simple_Enter', { loop: false, rate: 0.6, again: true });
      const n = f.phase > 1 ? 5 : 3,
        a0 = Math.random() * 3;
      for (let i = 0; i < n; i++) {
        const r = i ? 2.6 : 0,
          b = Math.random() * 6.283;
        B.cuts.push({
          x: player.pos.x + Math.sin(b) * r,
          z: player.pos.z + Math.cos(b) * r,
          yaw: a0 + i * 1.15,
          t: -i * 0.24,
          shown: false,
        });
      }
    }
    if (move === 'heat') {
      B.heat = HEAT;
      hooks.tip('halves');
      f.actor.play('Idle_FoldArms_Loop', { fade: 0.2 });
    }
  }
  /** Straight slash right through the hero; its path lights up beforehand. */
  function aimSlash(f, player) {
    f.yaw = Math.atan2(player.pos.x - f.pos.x, player.pos.z - f.pos.z);
    f.from = f.pos.clone();
    f.to = inside(
      new THREE.Vector3(f.pos.x + Math.sin(f.yaw) * SLASH_LONG, arena.at[1], f.pos.z + Math.cos(f.yaw) * SLASH_LONG),
    );
    const l = f.from.distanceTo(f.to);
    w.lerpVectors(f.from, f.to, 0.5).setY(arena.at[1] + 0.13);
    fx.strip(w, f.yaw, l, 2.3, SLASH, f.tone ?? EMBER);
    f.actor.play('Melee_Hook', { loop: false, rate: 0.3, again: true, fade: 0.1 });
    f.cut = false;
  }
  const acrossLine = (p, x, z, yaw, half) => {
    const dx = p.x - x,
      dz = p.z - z;
    return (
      Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 1.25 &&
      Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < half &&
      p.y < arena.at[1] + 1.5
    );
  };
  function act(f, dt, player, tools) {
    const { set, toward } = tools;
    f.vel.set(0, 0, 0);
    if (f.move !== 'slash') f.yaw += angle(toward(f, player.pos) - f.yaw) * (1 - Math.exp(-7 * dt));
    let over = false;
    if (f.move === 'leap') {
      const k = clamp(f.t / LEAP),
        e = smooth(0.18, 1, k);
      f.pos.x = f.from.x + (f.to.x - f.from.x) * e;
      f.pos.z = f.from.z + (f.to.z - f.from.z) * e;
      f.lift = Math.sin(Math.PI * e) * 6;
      if (k > 0.35 && !f.fired) {
        f.fired = 1;
        f.actor.play('NinjaJump_Idle_Loop');
      }
      if (k >= 1 && f.fired < 2) {
        f.fired = 2;
        f.lift = 0;
        f.actor.play('NinjaJump_Land', { loop: false, rate: 1.1, from: 0.08, again: true, fade: 0.05 });
        w.copy(f.pos).setY(f.pos.y + 0.2);
        fx.ring(w, 9, EMBER, { life: 0.7 });
        fx.burst(w, { n: 34, color: GOLD, glow: 1.6, speed: 9, up: 6 });
        hooks.shake(0.55);
        sound.play('foeSlam', { at: f.pos });
        if (Math.hypot(player.pos.x - f.pos.x, player.pos.z - f.pos.z) < 3.3 && player.pos.y < f.pos.y + 2)
          hooks.attack(f, 18);
        else B.waves.push({ x: f.pos.x, z: f.pos.z, r: 3.3, done: false });
      }
      over = f.t > LEAP + (f.phase > 1 ? 0.85 : 1.25);
    }
    if (f.move === 'fan') {
      const shotsN = f.phase > 1 ? 3 : 2;
      if (f.fired < shotsN && f.t > 0.7 + f.fired * 0.55) {
        f.fired++;
        f.actor.play('Spell_Simple_Shoot', { loop: false, again: true, fade: 0.05 });
        sound.play('foeShot', { at: f.pos });
        const n = 5 + (f.fired % 2);
        for (let i = 0; i < n; i++) {
          const a = f.yaw + (i - (n - 1) / 2) * 0.27;
          v.set(f.pos.x + Math.sin(a), f.pos.y + 1.2, f.pos.z + Math.cos(a));
          shots.orb(v, w.set(Math.sin(a) * 13, 0, Math.cos(a) * 13), { from: f, turn: 0, dmg: 10, life: 2.6 });
        }
      }
      over = f.t > 1.3 + shotsN * 0.55;
    }
    if (f.move === 'slash') {
      const k = clamp((f.t - SLASH) / 0.14);
      if (k > 0 && !f.cut) {
        f.cut = true;
        f.actor.play('Punch_Cross', { loop: false, rate: 1.8, from: 0.2, again: true, fade: 0.04 });
        for (let i = 0; i < 3; i++)
          fx.arc(
            w.lerpVectors(f.from, f.to, 0.2 + i * 0.3).setY(f.pos.y + 1.1),
            f.yaw + i,
            i % 2 ? 0.5 : -0.5,
            2.6,
            f.tone ?? EMBER,
          );
        w.lerpVectors(f.from, f.to, 0.5);
        if (acrossLine(player.pos, w.x, w.z, f.yaw, f.from.distanceTo(f.to) / 2 + 0.6)) hooks.attack(f, 14);
        hooks.shake(0.25);
        sound.play('foeSwing', { at: f.pos });
      }
      if (k > 0) f.pos.lerpVectors(f.from, f.to, k);
      if (f.t > SLASH + 0.36) {
        f.fired++;
        if (f.fired < (f.phase > 1 ? 3 : 2)) {
          f.t = 0;
          aimSlash(f, player);
        } else over = f.t > SLASH + 0.7;
      }
    }
    if (f.move === 'cut') over = f.t > (f.phase > 1 ? 2.5 : 2);
    if (f.move === 'rain') over = f.t > 2.3;
    if (f.move === 'heat') over = f.t > 1.1;
    if (over) {
      f.pose = false;
      set(f, 'hunt');
      f.wait = f.phase > 1 ? 0.55 : 1.05;
    }
  }
  return {
    B,
    reset() {
      B.heat = 0;
      B.drops = [];
      B.waves = [];
      B.cuts = [];
      B.n = 0;
    },
    brain(f, dt, player, tools) {
      if (f.auto && f.phase === 1 && f.rules.body + f.rules.mind < (f.rules.maxBody + f.rules.maxMind) / 2) {
        f.phase = 2;
        hooks.phase?.(f);
      }
      if (f.mode === 'move') return act(f, dt, player, tools);
      f.lift = 0;
      f.pose = false;
      if (f.mode !== 'hunt') tools.set(f, 'hunt');
      const { d, toward, walk } = tools;
      f.yaw += angle(toward(f, player.pos) - f.yaw) * (1 - Math.exp(-6 * dt));
      walk(f, f.yaw + (d < 5 ? Math.PI / 2 : 0), player.frozen ? 0 : d > 5 ? 4.4 : 1.8, dt);
      f.wait -= dt;
      if (f.wait > 0 || player.frozen) return;
      const order =
        f.moves?.[f.phase - 1] ??
        (f.phase > 1
          ? arena.half
            ? ['heat', 'leap', 'fan', 'leap', 'rain', 'leap']
            : ['leap', 'leap', 'fan', 'rain']
          : B.order);
      begin(f, order[B.n++ % order.length], player, tools);
    },
    update(dt, f, player) {
      const active = f && ['hunt', 'move', 'hurt', 'stun'].includes(f.mode),
        g = player.pos;
      B.heat = active ? Math.max(0, B.heat - dt) : 0;
      const on = B.heat > 0 && B.heat < HEAT - 1.3;
      if (arena.half) world.arena.uHeat.value = damp(world.arena.uHeat.value, B.heat > 0 ? (on ? 1 : 0.3) : 0, 6, dt);
      B.tick -= dt;
      if (on && B.tick < 0 && g.y < arena.at[1] + 0.5 && arena.half?.(g.x, g.z) === state.side) {
        B.tick = 0.7;
        hooks.burn(7);
      }
      B.drops = B.drops.filter((q) => {
        q.t += dt;
        if (q.t >= 0 && !q.shown) {
          q.shown = true;
          fx.mark(v.set(q.x, arena.at[1] + 0.12, q.z), 2.1, RAIN, GOLD);
        }
        if (q.t < RAIN) return true;
        if (active) {
          v.set(q.x, arena.at[1] + 0.2, q.z);
          fx.ring(v, 3, GOLD, { life: 0.5 });
          fx.burst(v, { n: 14, color: FIGHT.keeper.pillarSpark, glow: 3, speed: 3, up: 13, g: 14, life: 0.8 });
          hooks.shake(0.18);
          sound.play('foeSlam', { at: v, gain: 0.6 });
          if (Math.hypot(g.x - q.x, g.z - q.z) < 2.1 && g.y < arena.at[1] + 3) hooks.attack(f, 13);
        }
        return false;
      });
      B.cuts = B.cuts.filter((q) => {
        q.t += dt;
        if (q.t >= 0 && !q.shown) {
          q.shown = true;
          fx.strip(v.set(q.x, arena.at[1] + 0.14, q.z), q.yaw, CUT_LONG, 2.1, CUT, FIGHT.keeper.cutLine);
        }
        if (q.t < CUT) return true;
        if (active) {
          for (let i = -2; i < 3; i++)
            fx.burst(v.set(q.x + Math.sin(q.yaw) * i * 4, arena.at[1] + 0.3, q.z + Math.cos(q.yaw) * i * 4), {
              n: 5,
              color: FIGHT.keeper.cutSpark,
              glow: 3,
              speed: 2,
              up: 11,
              g: 16,
              life: 0.5,
              size: 0.7,
            });
          hooks.shake(0.16);
          sound.play('foeSwing', { at: v });
          if (acrossLine(g, q.x, q.z, q.yaw, CUT_LONG / 2)) hooks.attack(f, 13);
        }
        return false;
      });
      B.waves = B.waves.filter((q) => {
        q.r += dt * 12;
        const d = Math.hypot(g.x - q.x, g.z - q.z);
        if (!q.done && Math.abs(d - q.r) < 0.6 && g.y < arena.at[1] + 0.45 && active && q.r < 9) {
          q.done = true;
          hooks.attack(f, 9);
        }
        return q.r < 10;
      });
    },
  };
}
