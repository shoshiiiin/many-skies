// The flow of chapter 1 as one readable script. g provides the building blocks (main.js).
import { PLACE, PLATES, ARENA_R } from './stage.js';
import { MOON, SUN } from '../rpg/rules.js';
const dist = (a, b) => Math.hypot(a.x - b[0], a.z - b[2]);
/** Release a rope: walk up, hold, watch. */
async function cutRope(g, i, place) {
  g.goal('cut', place);
  await g.hold({ give: g.L.cut, at: place, range: 3.6 });
  g.world.cut[i] = 1;
  g.cheer(place);
  await g.film({
    dur: 3.2,
    from: [place[0] + 3, place[1] + 1.6, place[2] + 8],
    to: [place[0] + 1.5, place[1] + 2.4, place[2] + 10.5],
    look: [place[0], place[1] + 4, place[2]],
    lookTo: [place[0] + 9, place[1] + 16, place[2] - 26],
    fov: 50,
  });
}
export async function chapter(g) {
  const { S, save, foes, world, spirits, companions } = g,
    P = S.pos,
    near = (p, r) => dist(P, p) < r,
    allDone = () => foes.active.length === 0;
  if (save().step < 1) {
    await g.wait(0.5);
    companions.show('russ', g.above(2));
    await g.say('intro');
    g.goal('run', PLACE.gap);
    g.tip('run', 7);
    await g.until(() => {
      if (P.y < 4.5) {
        g.runner.place(PLACE.start, Math.PI / 2);
        g.blink();
      }
      return P.x > -9 && P.y > 9;
    });
    g.goal('jump', [14, 9.5, 66]);
    g.tip('jump', 6);
    await g.until(() => {
      if (P.y < 4.5) {
        g.runner.place([-6, 11.2, 66], Math.PI / 2);
        g.blink();
        g.tip('jump', 6);
      }
      return P.x > 11 && P.y > 6;
    });
    g.goal('run', PLACE.first);
    await g.until(() => near(PLACE.first, 13));
    g.goal(null);
    g.calm();
    const e = foes.spawn(PLACE.first, { body: 27, yaw: -Math.PI / 2 });
    e.hold = true;
    await g.film({
      dur: 2.6,
      from: [PLACE.first[0] - 5.2, 11.1, 68.6],
      to: [PLACE.first[0] - 4.2, 10.9, 68.2],
      look: [PLACE.first[0], 11.2, 66],
      fov: 42,
    });
    await g.say('echo', { shot: 'foe', foe: e });
    e.hold = false;
    g.goal('first', e);
    g.tip('punch', 6);
    let told = false;
    await g.until(() => {
      if (!told && e.mode === 'tell') {
        told = true;
        g.tip('dash', 5);
      }
      return e.rules.body <= 0;
    });
    g.calm();
    e.hold = true;
    companions.show('kiesel', g.above(3));
    await g.say('rabbit', { foe: e });
    g.state.canTurn = true;
    g.tip('turn', 30);
    await g.until(() => g.state.side === MOON);
    g.untip('turn');
    await g.wait(1.1);
    e.hold = false;
    await g.until(() => e.mode === 'kneel');
    g.goal('choose', e);
    await g.wait(0.5);
    g.state.locked = true;
    await g.say('choice', { shot: 'foe', foe: e });
    g.state.locked = false;
    const before = save().taken;
    await g.until(allDone);
    await g.wait(1);
    await g.say(save().taken > before ? 'took' : 'gave', { shot: 'ropes' });
    g.step(1);
  }
  if (save().step < 2) {
    g.goal('seal1', PLACE.seal1);
    await g.until(() => near(PLACE.seal1, 13) && P.y < 7);
    g.calm();
    const [x, y, z] = PLACE.seal1,
      a = foes.spawn([x + 4, y, z - 1], { body: 32 }),
      b = foes.spawn([x - 4, y, z], { body: 32 });
    a.hold = b.hold = true;
    await g.film({ dur: 1.9, from: [x + 1, y + 1.4, z + 9], to: [x, y + 1.7, z + 8], look: [x, y + 1.6, z], fov: 48 });
    await g.say('seal1', { foe: a });
    a.hold = b.hold = false;
    g.goal('fight', a);
    await g.until(allDone);
    await cutRope(g, 0, PLACE.seal1);
    await g.say('learn');
    await g.forge();
    g.tip('tech', 9);
    g.state.fight.F.energy = 1;
    g.step(2);
  }
  if (save().step < 3) {
    g.goal('path', PLACE.path);
    await g.until(() => near(PLATES[0], 9));
    await g.say('path', { shot: 'plates' });
    g.goal('path', PLACE.seal2);
    g.tip('plates', 9);
    let last = -1;
    await g.until(() => {
      PLATES.forEach(([x, y, z], i) => {
        if (Math.hypot(P.x - x, P.z - z) < 2.4 && Math.abs(P.y - y) < 0.4 && S.state === 'ground')
          last = Math.max(last, i);
      });
      if (last >= 0 && P.y < PLATES[last][1] - 5.5) {
        const side = last % 2 ? MOON : SUN;
        if (g.state.side !== side) g.flip();
        g.runner.place(PLATES[last], Math.PI / 2);
        g.blink();
      }
      return Math.hypot(P.x - PLACE.seal2[0], P.z - PLACE.seal2[2]) < 5.4 && Math.abs(P.y - PLACE.seal2[1]) < 0.6;
    });
    await cutRope(g, 1, PLACE.seal2);
    g.tip('shrine', 7);
    g.step(3);
  }
  if (save().step < 4) {
    const c = spirits.child,
      home = PLACE.home;
    c.on = true;
    c.pos.set(PLACE.wisp[0], PLACE.wisp[1] + 1.1, PLACE.wisp[2]);
    g.goal('wisp', PLACE.wisp);
    await g.until(() => near(PLACE.wisp, 11) && P.y > 9);
    await g.say('wisp', { shot: 'plates' });
    g.tip('wisp', 8);
    await g.until(() => g.state.side === MOON && Math.hypot(P.x - c.pos.x, P.z - c.pos.z) < 3.4);
    g.goal('home', home);
    g.state.follow = true;
    let wave = 0;
    await g.until(() => {
      if (wave === 0 && P.x < 30) {
        wave = 1;
        g.state.hunted = true;
        foes.spawn([P.x - 15, 10, -78], { body: 34 });
      }
      if (wave === 1 && P.x < -6 && allDone()) {
        wave = 2;
        foes.spawn([-20, 10, -76], { body: 34 });
        foes.spawn([-22, 10, -81], { body: 34 });
      }
      return Math.hypot(c.pos.x - home[0], c.pos.z - home[2]) < 6 && allDone() && wave === 2;
    });
    g.state.follow = false;
    g.goal('choose', home);
    await g.say('wispChoice');
    const pick = await g.hold({ give: g.L.give, take: g.L.take, at: home, range: 5 });
    g.wispFate(pick);
    await g.wait(2.2);
    await cutRope(g, 2, home);
    g.step(4);
  }
  if (save().step < 5) {
    world.beam.m.visible = true;
    await g.say('gate', { shot: 'ropes' });
    g.goal('gate', PLACE.gate);
    world.arena.group.visible = true;
    await g.until(() => near(PLACE.gate, 2.6) && P.y > 13);
    await g.ascend();
    g.goal(null);
    const [x, y, z] = PLACE.arena,
      boss = foes.spawn([x + 3.2, y, z - 8], { body: 330, boss: true });
    boss.hold = true;
    boss.echo.uGone.value = 0;
    await g.film({
      dur: 3.6,
      from: [x - 1.5, y + 0.7, z + 1],
      to: [x + 0.9, y + 1.5, z - 3.6],
      look: [x + 3.2, y + 2.4, z - 8],
      lookTo: [x + 3.2, y + 2.25, z - 8],
      fov: 40,
    });
    await g.say('haru', { shot: 'foe', foe: boss });
    boss.hold = false;
    g.goal('boss', null);
    g.state.check = [x, y, z + 12];
    await g.until(() => (boss.rules.body + boss.rules.mind < 350 && boss.mode !== 'move') || boss.mode === 'kneel');
    if (boss.mode !== 'kneel') {
      g.calm();
      boss.hold = true;
      await g.say('haruMid', { shot: 'foe', foe: boss });
      boss.phase = 2;
      boss.hold = false;
      boss.wait = 0.2;
    }
    await g.until(() => boss.mode === 'kneel');
    g.state.locked = true;
    await g.wait(1.2);
    g.calm();
    await g.say('haruDown', { shot: 'foe', foe: boss });
    g.goal('choose', boss);
    const pick = await g.hold({ give: g.L.give, take: g.L.take, at: boss, range: 30 });
    g.goal(null);
    await g.ending(pick, boss);
    g.state.locked = false;
    g.step(5);
    void ARENA_R;
  }
}
