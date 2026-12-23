// What happens on the island: camps, rifts with waves, shrines, cranes, levels. No visuals, only game flow.
import * as THREE from 'three';
import { CAMPS } from './terrain.js';
import { XP, TOUGH, levelOf } from './save.js';
const CAMP_IN = 34,
  CAMP_OUT = 85,
  CAMP_WAIT = 240,
  RIFT_IN = 15,
  DECIDE = 14,
  WAVE_PAUSE = 7;
/**
 * @param {object} o  foes, keeper, arena: enemies and battleground; world: shrines, rifts, cranes; g: callbacks into the game
 */
export function createAdventure({ foes, keeper, arena, solids, world, S, get, keep, g }) {
  const camps = CAMPS.map(([x, z, n]) => ({ x, z, n, on: false, wait: 0 })),
    A = { rift: null, camp: null, wave: 0, pause: 0, rest: 0, mark: null, hold: false },
    far = (o) => Math.hypot(o.x - S.pos.x, o.z - S.pos.z),
    v = new THREE.Vector3();
  const alive = () => foes.pool.filter((f) => foes.open(f) || f.mode === 'rise'),
    level = () => levelOf(get().xp);
  function gain(n) {
    const before = level();
    keep({ xp: get().xp + n });
    if (level() > before) g.levelUp(level());
  }
  function spawn(at, n, body, spread = 8) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random(),
        x = at.x + Math.sin(a) * spread,
        z = at.z + Math.cos(a) * spread;
      foes.spawn([x, solids.top(x, z), z], { body: body + level() * TOUGH, yaw: a + Math.PI });
    }
  }
  function clearRift() {
    g.calm();
    A.rift = null;
    A.wave = 0;
    A.hold = false;
    foes.clear();
    keeper.reset();
    g.banner(null);
  }
  const waves = (r) => (r.last ? (g.story().skipWaves ? [] : [3, 4]) : [2, 3, 'boss']);
  function nextWave() {
    const r = A.rift,
      plan = waves(r),
      w = plan[A.wave];
    for (const f of foes.kneeling) foes.leave(f);
    g.wave(A.wave + 1, plan.length);
    const deep = get().rifts.length;
    if (w === 'boss') {
      arena.at = [r.x, r.y, r.z];
      arena.r = r.r;
      keeper.reset();
      const f = g.legend(r) ?? foes.spawn([r.x, r.y, r.z], { body: 95 + deep * 22, boss: true });
      if (f) {
        f.auto = true;
        g.bossRises(f);
      }
    } else spawn(r, w, 26 + deep * 5, 7);
    A.wave++;
    A.rest = 0;
  }
  function closeRift() {
    const r = A.rift;
    if (!r) return;
    r.open = false;
    A.rift = null;
    A.wave = 0;
    keep({ rifts: [...get().rifts, r.id] });
    gain(XP.boss);
    A.hold = false;
    g.banner(null);
    g.riftClosed(r);
  }
  function rifts(dt) {
    for (const r of world.rifts) r.sealed = r.open && r.id !== g.story().rift;
    if (A.rift) {
      const r = A.rift;
      if (A.hold) return;
      if (far(r) > r.r + 45) {
        clearRift();
        return;
      }
      if (alive().length) {
        A.rest = 0;
        return;
      }
      A.rest += dt;
      const waiting = foes.kneeling.length > 0;
      const over = A.wave >= waves(r).length;
      if (waiting && A.rest < (over ? DECIDE : WAVE_PAUSE)) return;
      if (!over) {
        if (A.rest > 1.6) nextWave();
      } else if (A.rest > 0.8) {
        for (const f of foes.kneeling) foes.leave(f);
        if (r.last) {
          A.hold = true;
          g.banner(null);
        } else closeRift();
      }
      return;
    }
    if (A.camp || g.busy()) return;
    for (const r of world.rifts) {
      if (!r.open || far(r) > RIFT_IN || Math.abs(S.pos.y - r.y) > 5) continue;
      if (r.sealed) {
        g.sealed();
        continue;
      }
      foes.clear();
      A.rift = r;
      A.wave = 0;
      A.rest = 0;
      g.riftOpens(r).then(() => {
        if (A.rift === r) nextWave();
      });
      A.rest = -99;
      return;
    }
  }
  function campsTick(dt) {
    for (const c of camps) c.wait = Math.max(0, c.wait - dt);
    if (A.rift) return;
    if (A.camp) {
      const c = A.camp;
      if (far(c) > CAMP_OUT) {
        foes.clear();
        A.camp = null;
        c.wait = 5;
      } else if (!alive().length) {
        A.rest += dt;
        if (!foes.kneeling.length || A.rest > DECIDE) {
          for (const f of foes.kneeling) foes.leave(f);
          A.camp = null;
          c.wait = CAMP_WAIT;
        }
      } else A.rest = 0;
      return;
    }
    const c = camps.find((q) => q.wait <= 0 && far(q) < CAMP_IN && Math.abs(S.pos.y - solids.ground(q.x, q.z)) < 9);
    if (c && !g.busy()) {
      A.camp = c;
      A.rest = 0;
      spawn(c, c.n, 24, 5 + c.n);
    }
  }
  return {
    A,
    camps,
    gain,
    level,
    close: closeRift,
    down(f) {
      gain(f.boss ? XP.boss / 3 : XP.echo);
    },
    reset() {
      if (A.rift) clearRift();
      else if (A.camp) {
        foes.clear();
        A.camp.wait = 6;
        A.camp = null;
      }
    },
    goal() {
      if (A.rift && !A.hold)
        return {
          key: foes.kneeling.length && !alive().length ? 'choose' : A.wave >= waves(A.rift).length ? 'boss' : 'wave',
          at: null,
        };
      if (A.camp) return { key: foes.kneeling.length && !alive().length ? 'choose' : 'camp', at: null };
      if (A.mark) return { key: 'mark', at: A.mark };
      // between two steps there is no goal; only after the last one the island is free
      return g.story().goal() ?? { key: g.story().step === 'frei' ? 'free' : null, at: null };
    },
    update(dt) {
      rifts(dt);
      campsTick(dt);
      if (A.mark && far(A.mark) < 8) A.mark = null;
      for (const s of world.shrines)
        if (!s.lit && far(s) < 3.4 && Math.abs(S.pos.y - s.y) < 4) {
          s.lit = true;
          keep({ shrines: [...get().shrines, s.id], last: s.id });
          gain(XP.shrine);
          g.shrine(s);
        } else if (s.lit && far(s) < 3.4 && get().last !== s.id) keep({ last: s.id });
      const i = world.cranes.near(S.pos, 2.1);
      if (i >= 0) {
        world.cranes.taken.add(i);
        keep({ cranes: [...world.cranes.taken] });
        gain(XP.crane);
        g.crane(v.set(...world.cranes.spots[i]).clone());
      }
    },
  };
}
