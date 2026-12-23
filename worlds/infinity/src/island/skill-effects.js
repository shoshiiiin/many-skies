// What the skills do. Rules and costs live in skills.js; this is where they happen: damage, movement, visuals.
import * as THREE from 'three';
import { clamp, damp } from '../noise.js';
import { SUN } from '../rpg/rules.js';
import { NODES, SLOTS } from './skills.js';
import { LEGENDS, SELF } from './legends.js';
import { total, giftsOf } from './loot.js';
import { createProps3d } from './effects.js';
import { MAGIC } from '../palette/magic.js';
const REGEN = 0.014,
  SAP = 0.028,
  TAIL = 0.05,
  FIRE_TIME = 0.55,
  CLONE_TIME = 9,
  GIANT_TIME = 9,
  GIANT = 3.3,
  SIGHT = 26,
  PURPLE = MAGIC.shadow.violet,
  BLUE = MAGIC.blink.blue;
export function createSkills({
  scene,
  S,
  F,
  state,
  foes,
  fight,
  fx,
  shots,
  solids,
  sound,
  doubles,
  runner,
  get,
  tip,
  calm,
}) {
  const cool = {},
    A = {
      last: null,
      anchor: null,
      crit: 0,
      bloom: 0,
      fire: 0,
      storm: 0,
      clones: 0,
      giant: 0,
      orb: null,
      star: null,
      line: null,
      act: null,
    },
    burns = new Map(),
    props = createProps3d(scene),
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    later = [];
  let mods = null,
    sum = total({}),
    gifts = [],
    clock = 0,
    tick = 0;
  const form = () => get().form,
    bar = () => (form() === SELF ? get().skills.bar : LEGENDS[form()].bar),
    has = (id) =>
      (form() === SELF ? get().skills.learned.includes(id) : LEGENDS[form()].gifts.includes(id)) || gifts.includes(id);
  const soon = (t, fn) => later.push({ t, fn }),
    open = () => foes.pool.filter(foes.open),
    near = (r, p = S.pos) =>
      open().filter((f) => Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < r && Math.abs(f.pos.y - p.y) < 6),
    ahead = () => w.set(Math.sin(S.yaw), 0, Math.cos(S.yaw));
  const hit = (f, dmg, push = 6, from = S.pos) => {
      if (foes.open(f))
        fight.struck(
          f,
          { side: state.side, dmg, both: true, push },
          { x: f.pos.x - from.x || 0.01, z: f.pos.z - from.z },
        );
    },
    face = (f) => {
      S.yaw = Math.atan2(f.pos.x - S.pos.x, f.pos.z - S.pos.z);
    },
    target = (r = SIGHT) => {
      const f = foes.nearest(S.pos, r);
      if (f) face(f);
      return f;
    };
  const pose = (clip = 'Spell_Simple_Shoot', dur = 0.45, rate = 1.2) =>
      runner.act({ clip, rate, hitAt: 9, dur, free: dur * 0.7, lunge: 0.2 }),
    high = (p, y) => v.copy(p).setY(p.y + y);
  /** Moves the hero to a new spot without ending up inside walls. */
  function blink(x, z) {
    fx.burst(high(S.pos, 1), { n: 16, color: BLUE, glow: 3, speed: 4, up: 3, g: 2, life: 0.4 });
    const y = solids.top(x, z, S.pos.y + 1.6);
    if (y > S.pos.y + 4) return false;
    S.pos.set(x, Math.max(y, -0.9), z);
    S.vel.set(0, 0, 0);
    S.state = 'ground';
    fx.ring(high(S.pos, 0.2), 3, BLUE, { life: 0.35 });
    fx.burst(high(S.pos, 1), { n: 16, color: MAGIC.blink.flash, glow: 3, speed: 5, up: 3, g: 2, life: 0.4 });
    sound.play('zap');
    return true;
  }
  function line(long, wide, dmg, push, stun = 0) {
    const d = ahead().clone(),
      o = S.pos.clone();
    for (const f of open()) {
      const x = f.pos.x - o.x,
        z = f.pos.z - o.z,
        u = x * d.x + z * d.z;
      if (u < -0.5 || u > long || Math.abs(x * d.z - z * d.x) > wide + 0.4 * f.big || Math.abs(f.pos.y - o.y) > 4)
        continue;
      hit(f, dmg, push, o);
      if (stun) foes.stun(f, stun);
    }
    return { d, o };
  }
  const CAST = {
    feuer() {
      target(12);
      pose('Spell_Simple_Shoot', 0.6, 0.8);
      A.fire = FIRE_TIME;
      sound.play('fire');
    },
    spiegel() {
      sound.play('mirror');
      const f = target(),
        kind = A.last ?? 'fan';
      pose();
      fx.star(high(S.pos, 1.7), 2, MAGIC.mirror.star);
      if (kind === 'leap' || kind === 'rain') {
        fx.ring(high(S.pos, 0.2), 15, MAGIC.mirror.ring, { life: 0.6 });
        fight.shake(0.5);
        for (const q of near(8)) hit(q, 24, 15);
        if (kind === 'rain')
          for (const q of near(20))
            soon(0.4, () => {
              fx.ring(high(q.pos, 0.2), 4, MAGIC.mirror.rain, { life: 0.5 });
              hit(q, 14);
            });
      } else if (kind === 'slash' || kind === 'cut') {
        const { d, o } = line(13, 1.6, 30, 8);
        for (let i = 0; i < 4; i++)
          fx.arc(
            v
              .copy(o)
              .addScaledVector(d, 2 + i * 3)
              .setY(o.y + 1.1),
            S.yaw + i,
            i % 2 ? 0.5 : -0.5,
            2.6,
            MAGIC.mirror.slash,
          );
        S.dash = 0.3;
        S.dashDir = S.yaw;
        state.ghost = 0.35;
      } else
        for (let i = 0; i < 7; i++) {
          const a = S.yaw + (i - 3) * 0.24;
          shots.crane(high(S.pos, 1.3).clone(), new THREE.Vector3(Math.sin(a) * 22, 1, Math.cos(a) * 22), {
            target: f,
            dmg: 10,
            both: true,
            side: state.side,
            tones: [MAGIC.mirror.slash, MAGIC.mirror.craneGold, MAGIC.mirror.craneLight],
            turn: 5,
          });
        }
    },
    schwarzfeuer() {
      const f = target();
      if (!f) return false;
      pose('Idle_FoldArms_Loop', 0.4, 1);
      burns.set(f, 6);
      fx.star(high(f.pos, 1.5 * f.big), 3, MAGIC.blackFire.star);
      sound.play('blackFire', { at: f.pos });
    },
    schritt() {
      const f = target(22);
      A.crit = 1.6;
      if (f) {
        const a = f.yaw + Math.PI,
          r = 1.5 + f.big * 0.4;
        if (!blink(f.pos.x + Math.sin(a) * r, f.pos.z + Math.cos(a) * r))
          blink(f.pos.x - Math.sin(a) * r, f.pos.z - Math.cos(a) * r);
        face(f);
        return;
      }
      let far = 2;
      const d = ahead();
      while (
        far < 13 &&
        solids.top(S.pos.x + d.x * (far + 1), S.pos.z + d.z * (far + 1), S.pos.y + 1.6) < S.pos.y + 1.2
      )
        far++;
      blink(S.pos.x + d.x * far, S.pos.z + d.z * far);
    },
    hand() {
      target(16);
      S.dash = 0.36;
      S.dashDir = S.yaw;
      state.ghost = 0.42;
      A.line = { t: 0.36, hits: new Set() };
      sound.play('zap');
      fight.shake(0.2);
    },
    anker() {
      if (!A.anchor) {
        A.anchor = S.pos.clone();
        props.anchor(A.anchor);
        fx.ring(high(S.pos, 0.2), 3, MAGIC.anchor.gold, { life: 0.5 });
        tip('anchor');
        sound.play('anchor');
        return 'halb';
      }
      fx.burst(high(S.pos, 1), { n: 16, color: BLUE, glow: 3, speed: 4, up: 3, g: 2, life: 0.4 });
      S.pos.copy(A.anchor);
      S.vel.set(0, 0, 0);
      S.state = 'air';
      sound.play('voidStep');
      A.anchor = null;
      props.anchor(null);
      fx.ring(high(S.pos, 0.3), 11, MAGIC.anchor.gold, { life: 0.5 });
      fight.shake(0.35);
      for (const f of near(6)) hit(f, 22, 14);
    },
    gewitter() {
      const l = near(22).slice(0, 7);
      if (!l.length) return false;
      pose('Spell_Simple_Enter', 0.6, 0.8);
      l.forEach((f, i) =>
        soon(0.12 + i * 0.13, () => {
          props.bolt(f.pos);
          fx.ring(high(f.pos, 0.2), 4.5, MAGIC.thunder.spark, { life: 0.4 });
          hit(f, 26, 5);
          if (!f.boss) foes.stun(f, 0.8);
          fight.shake(0.25);
          state.flash = calm ? 0.03 : 0.12;
          sound.play('thunder', { at: f.pos });
        }),
      );
    },
    doppel() {
      A.clones = CLONE_TIME * (has('tausend') ? 1.5 : 1);
      A.cloneHit = 0;
      fx.burst(high(S.pos, 1), { n: 30, color: MAGIC.shadow.burst, speed: 5, up: 4, g: 1, life: 0.8 });
      sound.play('shadow');
    },
    fessel() {
      const l = near(12);
      if (!l.length) return false;
      pose('Spell_Simple_Enter', 0.5, 0.9);
      fx.ring(high(S.pos, 0.15), 24, PURPLE, { life: 0.8 });
      for (const f of l) {
        foes.stun(f, 3);
        fx.ring(high(f.pos, 0.15), 3, MAGIC.shadow.bind, { life: 1.2, power: 6 });
        hit(f, 4, 1);
        f.vel.set(0, 0, 0);
      }
      sound.play('shadow');
    },
    kugel() {
      const f = target();
      pose();
      const d = ahead();
      A.orb = {
        p: v
          .copy(S.pos)
          .addScaledVector(d, 1.2)
          .setY(S.pos.y + 1.2)
          .clone(),
        d: d.clone(),
        f,
        t: 0,
      };
      sound.play('charge');
    },
    aufwind() {
      S.vel.y = 21;
      S.state = 'air';
      S.jumps = 1;
      S.air = 0.4;
      S.act = null;
      fx.ring(high(S.pos, 0.2), 10, MAGIC.wind.ring, { life: 0.6 });
      fx.burst(S.pos, { n: 30, color: MAGIC.wind.spray, glow: 1.6, speed: 3, up: 14, g: 9, life: 0.8 });
      for (const f of near(6)) hit(f, 12, 16);
      sound.play('updraft');
    },
    wirbel() {
      A.storm = 5;
      sound.play('whirl');
    },
    bluete() {
      A.bloom = 5;
      fx.ring(high(S.pos, 0.2), 6, MAGIC.root.green, { life: 0.9 });
      sound.play('bloom');
    },
    wall() {
      target(15);
      pose('Punch_Cross', 0.5, 1.2);
      const { d, o } = line(15, 1.8, 20, 5, 1.5);
      for (let i = 0; i < 7; i++)
        soon(i * 0.05, () => {
          v.copy(o).addScaledVector(d, 1.8 + i * 2);
          v.x += (i % 2 ? 0.5 : -0.5) * d.z;
          v.z -= (i % 2 ? 0.5 : -0.5) * d.x;
          v.setY(solids.top(o.x + d.x * (1.8 + i * 2), o.z + d.z * (1.8 + i * 2), o.y + 2));
          props.root(v, S.yaw + i);
          fx.burst(v, { n: 6, color: MAGIC.root.soil, speed: 3, up: 6 });
        });
      fight.shake(0.35);
      sound.play('roots');
    },
    ahne() {
      A.giant = GIANT_TIME;
      fx.ring(high(S.pos, 0.3), 14, MAGIC.ancestor.gold, { life: 0.9 });
      state.flash = calm ? 0.04 : 0.16;
      fight.shake(0.7);
      sound.play('giant');
    },
    stoss() {
      pose('Spell_Simple_Shoot', 0.4, 1.4);
      fx.ring(high(S.pos, 0.6), 22, MAGIC.moon.pale, { life: 0.55 });
      fx.ring(high(S.pos, 1.4), 16, MAGIC.moon.blue, { life: 0.5 });
      for (const f of near(12)) hit(f, 14, 26);
      fight.shake(0.45);
      sound.play('push');
    },
    zug() {
      pose('Spell_Simple_Enter', 0.4, 1);
      fx.ring(high(S.pos, 0.6), 20, MAGIC.shadow.violet, { life: 0.5 });
      for (const f of near(20)) {
        const x = S.pos.x - f.pos.x,
          z = S.pos.z - f.pos.z,
          l = Math.hypot(x, z) || 1,
          k = Math.max(0, l - 2.4) * (f.boss ? 2 : 5.6);
        hit(f, 8, 0);
        foes.stun(f, 0.9);
        f.vel.set((x / l) * k, 0, (z / l) * k);
      }
      sound.play('pull');
    },
    phase() {
      state.ghost = 2.2;
      A.phase = 2.2;
      fx.burst(high(S.pos, 1), { n: 20, color: MAGIC.moon.blue, glow: 2, speed: 2, up: 3, g: 0, life: 0.7 });
      sound.play('voidStep');
    },
    stern() {
      const f = target(30),
        p = f ? f.pos.clone() : v.copy(S.pos).addScaledVector(ahead(), 11).clone();
      p.y = solids.top(p.x, p.z, p.y + 2);
      pose('Spell_Simple_Enter', 0.7, 0.7);
      A.star = { p, t: 0, f };
      fx.mark(high(p, 0.14), 6.5, 1.25, MAGIC.moon.blue);
      sound.play('starfall');
    },
  };
  function use(slot) {
    const id = bar()[slot],
      n = NODES[id];
    if (!n || S.frozen || S.down > 0 || S.kneel || S.state === 'climb') return false;
    if (cool[id] > 0) {
      tip('soon');
      sound.play('refuse');
      return false;
    }
    if (F.energy < n.aktiv.e && !(id === 'anker' && A.anchor)) {
      tip('power');
      sound.play('refuse');
      return false;
    }
    S.glide = false;
    const r = CAST[id]();
    if (r === false) {
      tip('none');
      sound.play('refuse');
      return false;
    }
    if (r !== 'halb') cool[id] = n.aktiv.c / (1 + sum.ruhe / 100);
    if (!(id === 'anker' && r !== 'halb')) F.energy = Math.max(0, F.energy - n.aktiv.e);
    return true;
  }
  /** Turns gifts and gear into numbers for combat and movement. */
  function passives(dt) {
    state.skilled = true;
    state.gear = (1 + sum.kraft / 100) * (1 + (state.side === SUN ? sum.sonne : sum.mond) / 100) * (A.crit > 0 ? 2 : 1);
    state.armor =
      (1 - Math.min(0.6, sum.schutz / 100)) *
      (has('rinde') ? 0.82 : 1) *
      (has('haut') && F.life < 34 ? 0.45 : 1) *
      (A.giant > 0 ? 0.35 : 1);
    state.charge = 1 + sum.energie / 100;
    state.parry = has('glutauge') ? 1.6 : 1;
    state.pace = (1 + sum.tempo / 100) * (has('leicht') ? 1.12 : 1);
    S.wing = has('schwinge') ? 1.3 : 1;
    S.sink = has('schwinge') ? 0.62 : 1;
    const gain = REGEN + (has('saft') ? SAP : 0) + (has('ruecken') && (S.glide || S.speed > 13) ? TAIL : 0);
    F.energy = Math.min(1, F.energy + gain * dt);
    const eye = has('glutauge'),
      burnUp = has('finster'),
      heavy = has('schwere');
    for (const f of foes.pool) {
      const busy = f.mode === 'tell' || f.mode === 'move';
      if (f.mode === 'move') A.last = f.move;
      if (!busy) f.seen = false;
      else if (eye && !f.seen && f.t > 0.34 && f.pos.distanceTo(S.pos) < 13 && f.mode !== 'off') {
        f.seen = true;
        if (!calm) fight.slow(0.42, 0.45);
        fx.star(high(S.pos, 1.75), 0.9, MAGIC.blackFire.eye);
      }
      f.weak = (burnUp && burns.has(f) ? 1.33 : 1) * (heavy && f.mode === 'stun' ? 1.25 : 1);
    }
  }
  function ongoing(dt) {
    if (A.crit > 0) A.crit -= dt;
    state.ghost = Math.max(0, (state.ghost ?? 0) - dt);
    if (A.bloom > 0) {
      A.bloom -= dt;
      if (F.life < fight.LIFE) F.life = Math.min(fight.LIFE, F.life + dt * 9);
      if (Math.random() < dt * 14)
        fx.burst(high(S.pos, 0.3), {
          n: 1,
          color: MAGIC.root.petal,
          glow: 2,
          speed: 1.2,
          up: 5,
          g: 0,
          life: 1,
          size: 0.7,
        });
    }
    if (A.fire > 0) {
      A.fire -= dt;
      const d = ahead();
      for (let i = 0; i < 3; i++)
        fx.burst(
          v
            .copy(S.pos)
            .addScaledVector(d, 0.9)
            .setY(S.pos.y + 1.35),
          {
            n: 2,
            color: i ? MAGIC.flame.orange : MAGIC.flame.yellow,
            glow: 3.2,
            speed: 3,
            up: 2,
            g: -2,
            life: 0.55,
            size: 1.7,
            dir: { x: d.x * 5, z: d.z * 5 },
          },
        );
      if (tick < 0)
        for (const f of near(10)) {
          const x = f.pos.x - S.pos.x,
            z = f.pos.z - S.pos.z,
            l = Math.hypot(x, z) || 1;
          if ((x * d.x + z * d.z) / l > 0.72) {
            hit(f, 7, 3);
            if (has('finster')) burns.set(f, Math.max(burns.get(f) ?? 0, 2));
          }
        }
    }
    for (const [f, t] of [...burns]) {
      if (f.mode === 'off' || t <= 0) {
        burns.delete(f);
        continue;
      }
      if (!foes.open(f)) {
        burns.delete(f);
        const q = open()
          .filter((k) => !burns.has(k))
          .sort((a, b) => a.pos.distanceTo(f.pos) - b.pos.distanceTo(f.pos))[0];
        if (q && q.pos.distanceTo(f.pos) < 9) burns.set(q, 4);
        continue;
      }
      burns.set(f, t - dt);
      fx.burst(
        v.set(
          f.pos.x + (Math.random() - 0.5) * 0.7,
          f.pos.y + Math.random() * 1.8 * f.big,
          f.pos.z + (Math.random() - 0.5) * 0.7,
        ),
        {
          n: 1,
          color: Math.random() < 0.55 ? MAGIC.blackFire.core : MAGIC.blackFire.edge,
          glow: 2,
          speed: 0.6,
          up: 5,
          g: -3,
          life: 0.7,
          size: 1.5,
        },
      );
      if (tick < 0) hit(f, 3.2, 0.3);
    }
    if (A.line) {
      A.line.t -= dt;
      const d = ahead();
      fx.arc(
        v
          .copy(S.pos)
          .addScaledVector(d, 0.6)
          .setY(S.pos.y + 1),
        S.yaw + Math.random(),
        Math.random() - 0.5,
        1.7,
        MAGIC.thunder.spark,
      );
      for (const f of near(2.3))
        if (!A.line.hits.has(f)) {
          A.line.hits.add(f);
          hit(f, 30, 9);
          props.bolt(f.pos);
        }
      if (A.line.t <= 0) A.line = null;
    }
    const o = A.orb;
    if (o) {
      o.t += dt;
      if (o.f && foes.open(o.f)) {
        w.copy(o.f.pos)
          .setY(o.f.pos.y + 1)
          .sub(o.p)
          .normalize();
        o.d.lerp(w, 1 - Math.exp(-4 * dt)).normalize();
      }
      o.p.addScaledVector(o.d, dt * 17);
      o.p.y = Math.max(o.p.y, solids.top(o.p.x, o.p.z, o.p.y + 1) + 0.9);
      props.orb(o.p, 0.5 + Math.min(0.5, o.t * 1.4));
      for (const f of near(5.5, o.p))
        if (!f.boss) {
          w.copy(o.p).sub(f.pos).setY(0).normalize();
          f.vel.x += w.x * 46 * dt;
          f.vel.z += w.z * 46 * dt;
        }
      if (o.t > 1.5 || foes.around(o.p, 1.1).length) {
        fx.ring(o.p, 9, MAGIC.wind.ring, { life: 0.5, flat: false });
        fx.burst(o.p, { n: 34, color: MAGIC.wind.spray, glow: 2, speed: 9, up: 5, g: 3, life: 0.6 });
        for (const f of near(4.6, o.p)) hit(f, 28, 14, o.p);
        fight.shake(0.4);
        sound.play('wind', { at: o.p });
        sound.play('hitBody', { at: o.p, heavy: true });
        A.orb = null;
        props.orb(null);
      }
    }
    if (A.storm > 0) {
      A.storm -= dt;
      props.storm(S.pos, Math.min(1, A.storm * 2, (5 - A.storm) * 3));
      for (const f of near(10)) {
        const x = S.pos.x - f.pos.x,
          z = S.pos.z - f.pos.z,
          l = Math.hypot(x, z) || 1;
        if (!f.boss) {
          f.vel.x += ((x / l) * 24 + (z / l) * 30) * dt;
          f.vel.z += ((z / l) * 24 - (x / l) * 30) * dt;
        }
        if (tick < 0 && l < 6) hit(f, 4.4, 0.4);
      }
      if (A.storm <= 0) props.storm(null);
    }
    const s = A.star;
    if (s) {
      s.t += dt;
      if (s.f && foes.open(s.f) && s.t < 0.8) {
        s.p.x = damp(s.p.x, s.f.pos.x, 6, dt);
        s.p.z = damp(s.p.z, s.f.pos.z, 6, dt);
      }
      const k = clamp(s.t / 1.25);
      props.rock(v.copy(s.p).add(w.set(18 * (1 - k), 62 * (1 - k * k), 12 * (1 - k))), clock);
      fx.burst(v, { n: 2, color: MAGIC.moon.blue, glow: 3, speed: 2, up: 3, g: 0, life: 0.7, size: 2 });
      if (k >= 1) {
        A.star = null;
        props.rock(null);
        for (const [r, c] of [
          [18, MAGIC.moon.pale],
          [11, MAGIC.shadow.violet],
          [6, MAGIC.moon.white],
        ])
          fx.ring(high(s.p, 0.3), r, c, { life: 0.8 });
        fx.burst(high(s.p, 0.5), { n: 70, color: MAGIC.moon.rock, speed: 13, up: 13, life: 1.4, size: 2 });
        state.flash = calm ? 0.05 : 0.28;
        fight.shake(1);
        for (const f of near(7.5, s.p)) hit(f, 62, 20, s.p);
        sound.play('impact', { at: s.p });
      }
    }
    shapes(dt);
  }
  /** Doubles, ancestor giant and void form: all of them mirror the hero's pose. */
  function shapes(dt) {
    const many = has('tausend') ? 5 : 3;
    if (A.clones > 0) {
      A.clones -= dt;
      const l = near(24);
      A.cloneHit = (A.cloneHit ?? 0) - dt;
      for (let i = 0; i < 5; i++) {
        if (i >= many || A.clones <= 0) {
          doubles.off(i);
          continue;
        }
        const f = l[i % Math.max(1, l.length)],
          a = clock * 0.5 + (i / many) * 6.283,
          d = doubles.list[i];
        if (f) {
          v.set(f.pos.x + Math.sin(a) * 1.7 * f.big, 0, f.pos.z + Math.cos(a) * 1.7 * f.big);
          d.turn = Math.atan2(f.pos.x - v.x, f.pos.z - v.z) - S.yaw;
        } else {
          v.set(S.pos.x + Math.sin(S.yaw + 2.2 + i * 0.95) * 2.6, 0, S.pos.z + Math.cos(S.yaw + 2.2 + i * 0.95) * 2.6);
          d.turn = 0;
        }
        v.y = f || S.state === 'ground' ? solids.top(v.x, v.z, (f ?? S).pos.y + 1.4) : S.pos.y;
        d.spot ??= S.pos.clone();
        d.spot.x = damp(d.spot.x, v.x, 7, dt);
        d.spot.y = damp(d.spot.y, v.y, 9, dt);
        d.spot.z = damp(d.spot.z, v.z, 7, dt);
        doubles.set(i, {
          at: d.spot,
          turn: d.turn,
          glow: PURPLE,
          from: S.pos,
          show: Math.min(1, A.clones * 2),
          fill: 0.85,
        });
      }
      if (A.cloneHit < 0 && l.length) {
        A.cloneHit = 1.5 / many;
        const i = Math.floor(Math.random() * many),
          f = l[i % l.length];
        fx.arc(high(f.pos, 1.1), Math.random() * 6, 0.4, 1.8, PURPLE);
        hit(f, 6, 2.5);
      }
      if (A.clones <= 0) for (const d of doubles.list) d.spot = null;
    }
    if (A.giant > 0) {
      A.giant -= dt;
      doubles.set(5, {
        at: v.copy(S.pos).setY(S.pos.y - 0.15),
        size: GIANT * Math.min(1, (GIANT_TIME - A.giant) * 3),
        glow: MAGIC.ancestor.glow,
        from: S.pos,
        show: Math.min(0.8, A.giant),
        fill: 0.34,
      });
      const act = S.act;
      if (act && act !== A.act && !act.giant) {
        act.giant = true;
        soon(0.14, () => {
          const d = ahead();
          v.copy(S.pos)
            .addScaledVector(d, 3)
            .setY(S.pos.y + 0.3);
          fx.ring(v, 8, MAGIC.ancestor.gold, { life: 0.4 });
          fx.arc(high(S.pos, 2.6), S.yaw, 0.2, 5.4, MAGIC.ancestor.glow);
          for (const f of near(5.6, v)) hit(f, 17, 12);
          fight.shake(0.35);
        });
      }
      A.act = act;
      if (A.giant <= 0) doubles.off(5);
    }
    if (A.phase > 0) {
      A.phase -= dt;
      doubles.set(6, { at: S.pos, glow: MAGIC.moon.blue, from: S.pos, show: 0.8, fill: 0.25 });
      if (A.phase <= 0) doubles.off(6);
    }
  }
  return {
    A,
    cool,
    bar,
    has,
    use,
    slots: SLOTS,
    get sum() {
      return sum;
    },
    get ghostly() {
      return A.phase > 0;
    },
    refresh() {
      sum = total(get().worn);
      gifts = giftsOf(get().worn);
      void mods;
    },
    /** Change of form: with smoke, and with the right gift also with a blast. */
    changed() {
      fx.burst(high(S.pos, 0.9), { n: 60, color: MAGIC.shadow.bind, speed: 5, up: 5, g: 0.5, life: 0.9, size: 1.6 });
      fx.ring(high(S.pos, 0.3), 5, PURPLE, { life: 0.5 });
      state.ghost = Math.max(state.ghost ?? 0, 0.6);
      sound.play('become');
      if (has('wandel') || get().skills.learned.includes('wandel')) {
        fight.heal(12);
        for (const f of near(6)) hit(f, 10, 16);
      }
    },
    burning: (f) => burns.has(f),
    stop() {
      Object.assign(A, {
        fire: 0,
        storm: 0,
        clones: 0,
        giant: 0,
        bloom: 0,
        phase: 0,
        orb: null,
        star: null,
        line: null,
      });
      burns.clear();
      later.length = 0;
      props.clear();
      if (A.anchor) props.anchor(A.anchor);
      for (let i = 0; i < 7; i++) doubles.off(i);
    },
    update(dt) {
      clock += dt;
      tick -= dt;
      for (const k of Object.keys(cool)) cool[k] = Math.max(0, cool[k] - dt);
      for (const q of [...later]) {
        q.t -= dt;
        if (q.t <= 0) {
          later.splice(later.indexOf(q), 1);
          q.fn();
        }
      }
      passives(dt);
      ongoing(dt);
      if (tick < 0) tick = 0.25;
      props.update(dt);
    },
  };
}
