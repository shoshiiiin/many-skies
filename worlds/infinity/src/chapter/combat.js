// Everything the hero does in combat and what happens to her: combo, cranes, the turn, technique, hits.
import * as THREE from 'three';
import { clamp, angle } from '../noise.js';
import { SUN, MOON, other, strike, strikeBoth, gain, might, guard, PARRY } from '../rpg/rules.js';
import { stats } from '../rpg/tech.js';
import { tint } from './projectiles.js';
import { GOLD, SILVER, EMBER } from '../palette/chapter.js';
import { FIGHT } from '../palette/fight.js';
const COMBO = [
  { clip: 'Punch_Jab', rate: 2.1, hitAt: 0.15, dur: 0.36, free: 0.27, dmg: 8 },
  { clip: 'Punch_Cross', rate: 2.3, hitAt: 0.15, dur: 0.38, free: 0.28, dmg: 9 },
  { clip: 'Melee_Hook', rate: 1.35, hitAt: 0.18, dur: 0.46, free: 0.38, dmg: 15, last: true },
];
const SHOT = { clip: 'Spell_Simple_Shoot', rate: 1.7, hitAt: 0.08, dur: 0.3, free: 0.2 },
  SHOT_DMG = 8,
  TURN_WAIT = 0.4,
  LIFE = 100;
export function createFight({ runner, foes, shots, fx, state, sound, ui, turned, calm }) {
  const S = runner.S,
    F = {
      life: LIFE,
      energy: 0,
      combo: 0,
      comboTime: 0,
      want: 0,
      struck: false,
      turnWait: 0,
      safe: 0,
      hurtFlash: 0,
      warned: 0,
      target: null,
    },
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    fwd = () => w.set(Math.sin(S.yaw), 0, Math.cos(S.yaw));
  const shake = (k) => {
      state.shake = Math.max(state.shake, calm ? 0 : k);
    },
    stop = (t) => {
      state.stop = Math.max(state.stop, t);
    },
    slow = (t, k) => {
      state.slow = { t, k };
    };
  function aim(range) {
    const t = foes.nearest(S.pos, range);
    if (t) S.yaw = Math.atan2(t.pos.x - S.pos.x, t.pos.z - S.pos.z);
    return t;
  }
  function attack() {
    if (S.act || S.hurt > 0 || S.down > 0 || S.frozen || S.kneel || S.state === 'climb' || S.dash > 0.1) return;
    F.want = 0;
    F.struck = false;
    if (state.side === SUN) {
      const t = aim(6.2),
        a = COMBO[F.combo % 3],
        d = t ? Math.hypot(t.pos.x - S.pos.x, t.pos.z - S.pos.z) : 2.4;
      runner.act({ ...a, lunge: clamp((d - 1.35 * (t?.big ?? 1)) / a.hitAt, 0, 26) });
      F.now = a;
      if (t && S.state === 'air') S.vel.y = clamp((t.pos.y - S.pos.y) * 5, -14, 4);
    } else {
      F.target = aim(26);
      runner.act({ ...SHOT, lunge: 0.6 });
      F.now = SHOT;
    }
    if (state.side === SUN) sound.play('swing', { combo: F.combo % 3, heavy: !!F.now.last });
    F.combo++;
    F.comboTime = 0.8;
  }
  function land() {
    F.struck = true;
    const a = F.now;
    if (state.side === MOON || a === SHOT) {
      const n = F.combo % 3 === 0 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const b = S.yaw + (i - (n - 1) / 2) * 0.5;
        v.set(S.pos.x + Math.sin(S.yaw) * 0.5, S.pos.y + 1.25, S.pos.z + Math.cos(S.yaw) * 0.5);
        shots.crane(v, new THREE.Vector3(Math.sin(b), 0.06, Math.cos(b)).multiplyScalar(26), {
          target: F.target,
          dmg: SHOT_DMG,
          side: MOON,
        });
      }
      sound.play('crane');
      return;
    }
    const f = fwd();
    v.copy(S.pos).addScaledVector(f, 1.15);
    v.y += 1.1;
    fx.arc(v, S.yaw, a.last ? 0.9 : F.combo % 2 ? 0.25 : -0.35, a.last ? 2.1 : 1.5, GOLD);
    const reach = a.last ? 2.5 : 1.9;
    for (const t of foes.around(v, reach)) wound(t, SUN, a.dmg, f, { push: a.last ? 13 : 4 });
    if (a.last) fx.ring(v.clone().setY(S.pos.y + 0.2), 2.8, GOLD, { life: 0.4 });
  }
  /** Hit one half; reports if it is already empty. */
  function wound(t, side, dmg, dir, { push = 4, both = false } = {}) {
    const power =
        dmg *
        might(state.save.soul) *
        (state.power ?? 1) *
        (state.gear ?? 1) *
        (t.mode === 'stun' ? 1.5 : 1) *
        (t.weak ?? 1),
      r = both ? strikeBoth(t.rules, side, power) : strike(t.rules, side, power),
      sunny = side === SUN;
    v.set(t.pos.x, t.pos.y + 1.3 * t.big, t.pos.z);
    F.energy =
      (state.save.tech || state.skilled) && !both
        ? Math.min(1, F.energy + (gain(F.energy, state.sinceTurn, r.dealt) - F.energy) * (state.charge ?? 1))
        : F.energy;
    foes.hit(t, r.foe, dir, { push: r.dealt ? push : 1 });
    if (!r.dealt) {
      sound.play('hitBody', { at: v, gain: 0.25 });
      fx.burst(v, { n: 4, color: FIGHT.strike.miss, speed: 3, life: 0.4, size: 0.6 });
      if (state.clock - F.warned > 2.5) {
        F.warned = state.clock;
        ui.tip('empty', 2.2);
        ui.nudge();
      }
      return;
    }
    fx.star(v, 1.5 + push * 0.05, sunny ? GOLD : SILVER);
    fx.burst(v, {
      n: both ? 26 : 9,
      speed: 5 + push * 0.3,
      up: 4,
      dir: { x: dir.x / (Math.hypot(dir.x, dir.z) || 1), z: dir.z / (Math.hypot(dir.x, dir.z) || 1) },
    });
    fx.burst(v, { n: 5, color: sunny ? EMBER : SILVER, glow: 3, speed: 5, g: 2, life: 0.5, size: 0.4 });
    stop(push > 10 ? 0.075 : 0.035);
    shake(push > 10 ? 0.3 : 0.1);
    sound.play(sunny ? 'hitBody' : 'hitMind', { at: v, heavy: push > 10 });
    if (both && sunny) sound.play('hitMind', { at: v });
  }
  function turn() {
    if (F.turnWait > 0 || !state.canTurn || S.down > 0) return false;
    F.turnWait = TURN_WAIT;
    state.side = other(state.side);
    state.sinceTurn = 0;
    F.combo = 0;
    if (S.act) S.act = null;
    v.copy(S.pos).setY(S.pos.y + 1);
    fx.ring(v, 4, state.side === SUN ? GOLD : SILVER, { life: 0.5 });
    turned();
    sound.play('turn', { side: state.side });
    return true;
  }
  function technique() {
    const t = state.save.tech;
    if (!t || F.energy < 1 || S.frozen || S.down > 0 || S.hurt > 0 || S.state === 'climb') return false;
    F.energy = 0;
    const s = stats(t),
      tones = tint(t.body),
      target = aim(30),
      base = { dmg: s.damage, push: s.push, both: true, side: state.side, tones };
    runner.act({ clip: 'Spell_Simple_Shoot', rate: 0.8, hitAt: 9, dur: 0.6, free: 0.45, lunge: 0.4 });
    v.copy(S.pos).setY(S.pos.y + 1.3);
    fx.ring(v.clone().setY(S.pos.y + 0.2), 5, tones[0], { life: 0.6 });
    fx.burst(v, { n: 26, color: tones[1], glow: 2.4, speed: 6, up: 5, g: 3 });
    state.flash = calm ? 0.1 : 0.35;
    shake(0.4);
    sound.play(t.spirit === 'drache' ? 'dragon' : t.spirit === 'kreis' ? 'push' : 'wind');
    sound.play('charge');
    if (t.spirit === 'drache')
      shots.dragon(v, S.yaw, { ...base, target, last: target, speed: s.speed, radius: s.radius });
    if (t.spirit === 'schwarm')
      for (let i = 0; i < s.count; i++) {
        const a = S.yaw + (i - 2.5) * 0.62;
        shots.crane(v, new THREE.Vector3(Math.sin(a), 0.75, Math.cos(a)).setLength(s.speed), {
          ...base,
          target: foes.pool.filter(foes.open)[i % Math.max(1, foes.pool.filter(foes.open).length)] ?? null,
          size: 1.15,
          turn: 5,
          reach: 1.3,
          life: 2.4,
        });
      }
    if (t.spirit === 'kreis') {
      state.circle = { t: 0, r: s.radius, hits: new Set(), ...base };
    }
    if (s.heal) heal(s.heal);
    return true;
  }
  const heal = (n) => {
    F.life = Math.min(LIFE, F.life + n);
    sound.play('heal');
    fx.burst(v.copy(S.pos).setY(S.pos.y + 0.6), {
      n: 14,
      color: FIGHT.heal,
      glow: 2,
      speed: 1.6,
      up: 5,
      g: 0,
      life: 1,
      size: 0.5,
    });
  };
  /** An enemy strikes. A last-moment turn leaves only the mirror image standing. */
  function attacked(from, dmg) {
    if (S.frozen || S.down > 0 || S.kneel || F.safe > 0 || state.ghost > 0) return 'dodge';
    if (state.sinceTurn < PARRY * (state.parry ?? 1)) {
      F.safe = 0.7;
      state.sinceTurn = 0.5;
      F.energy = state.save.tech ? Math.min(1, F.energy + 0.25) : 0;
      slow(1.1, 0.35);
      ui.tip('parry', 1.3);
      if (from) foes.stun(from, 2);
      v.copy(S.pos).setY(S.pos.y + 1);
      fx.ring(v, 6, state.side === SUN ? GOLD : SILVER, { flat: false });
      state.ink = calm ? 0 : 0.09;
      sound.play('counter');
      return 'parry';
    }
    if (S.dash > 0) return 'dodge';
    hurt(dmg * guard(state.save.soul) * (state.armor ?? 1));
    S.hurt = 0.32;
    S.act = null;
    if (from) {
      const a = Math.atan2(S.pos.x - from.pos.x, S.pos.z - from.pos.z);
      S.vel.x = Math.sin(a) * 9;
      S.vel.z = Math.cos(a) * 9;
    }
    F.safe = 0.75;
    stop(0.06);
    shake(0.45);
    return 'hit';
  }
  function hurt(dmg) {
    if (S.down > 0) return;
    F.life -= dmg;
    F.hurtFlash = 1;
    sound.play(F.life <= 0 ? 'down' : 'hurt');
    if (F.life <= 0) {
      F.life = 0;
      S.down = 9;
      state.fallen = 0;
    }
  }
  return {
    F,
    turn,
    technique,
    attacked,
    hurt,
    heal,
    slow,
    shake,
    LIFE,
    press() {
      F.want = 0.22;
    },
    struck(foe, shot, dir) {
      wound(foe, shot.side ?? MOON, shot.dmg, dir, { push: shot.push ?? 3, both: shot.both });
    },
    revive() {
      F.life = LIFE;
      F.safe = 1.5;
      S.down = 0;
      F.combo = 0;
    },
    update(dt, held) {
      for (const k of ['turnWait', 'safe', 'comboTime', 'want']) F[k] = Math.max(0, F[k] - dt);
      F.hurtFlash = Math.max(0, F.hurtFlash - dt * 1.8);
      if (F.comboTime <= 0) F.combo = 0;
      if (F.want > 0 || held) attack();
      if (S.act && !F.struck && S.act.t >= S.act.hitAt) land();
      if (!S.act) F.struck = true;
      const c = state.circle;
      if (c) {
        c.t += dt;
        const k = clamp(c.t / 0.7),
          r = 0.8 + k * c.r;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 6.283 + c.t * 7;
          v.set(S.pos.x + Math.cos(a) * r, S.pos.y + 0.9, S.pos.z + Math.sin(a) * r);
          fx.burst(v, { n: 1, color: c.tones[i % 3], glow: 2, speed: 1, up: 2, g: 2, life: 0.7, size: 1 });
        }
        if (!c.rung) {
          c.rung = true;
          for (const h of [0.3, 1.1, 1.9])
            fx.ring(v.set(S.pos.x, S.pos.y + h, S.pos.z), c.r * 1.1, c.tones[0], { life: 0.8 });
        }
        for (const f of foes.around(v.copy(S.pos), r))
          if (!c.hits.has(f)) {
            c.hits.add(f);
            wound(f, c.side, c.dmg, { x: f.pos.x - S.pos.x, z: f.pos.z - S.pos.z }, { push: c.push, both: true });
          }
        if (k >= 1) state.circle = null;
      }
      void angle;
    },
  };
}
