// Only with ?test: manual clock, fixed frames and a test bot that plays through the whole chapter.
const G = window.G,
  { S, F, state, foes, input, world, PLACE } = G,
  DT = 1 / 60;
G.manual(true);
input.s.override = {};
const breathe = () =>
  new Promise((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = r;
    c.port2.postMessage(0);
  });
const pic = async () => {
  for (let i = 0; i < 2; i++) {
    G.render();
    await new Promise((r) => requestAnimationFrame(r));
  }
  G.render();
};
const steer = (x, z) => {
    G.cam.yaw = Math.atan2(x - S.pos.x, z - S.pos.z);
    input.s.override = { x: 0, y: 1 };
  },
  halt = () => {
    input.s.override = {};
  };
window.bot = { good: true, log: [], stuck: 0, deaths: 0, skill: 1 };
let old = S.pos.clone(),
  mark = 0,
  plate = 0;
function think() {
  state.press = null;
  halt();
  const b = window.bot,
    open = foes.pool.filter(foes.open),
    P = S.pos;
  if (S.frozen || state.film || S.down > 0) return;
  const kneel = foes.kneeling[0];
  if (state.prompt || (!open.length && kneel)) {
    const at = state.prompt?.at ?? kneel,
      q = Array.isArray(at) ? { x: at[0], z: at[2] } : at.pos;
    if (Math.hypot(q.x - P.x, q.z - P.z) > Math.min(2.6, (state.prompt?.range ?? 3) * 0.8)) steer(q.x, q.z);
    else state.press = b.good || !(state.prompt?.take || kneel) ? 'give' : 'take';
    return;
  }
  if (open.length) {
    const t = foes.nearest(P, 90),
      d = Math.hypot(t.pos.x - P.x, t.pos.z - P.z),
      needSun = t.rules.body > 0,
      needMoon = t.rules.mind > 0,
      side = state.side;
    if (state.canTurn && ((side === 'sonne' && !needSun) || (side === 'mond' && !needMoon))) G.act('turn');
    const hot = G.keeper.B.heat > 0;
    void hot;
    const danger = foes.pool.some(
      (f) =>
        (f.mode === 'tell' && f.t > 0.42 && f.side === 'sonne') ||
        (f.mode === 'move' && f.move === 'leap' && f.t > 0.7),
    );
    if (danger && Math.random() < 0.35 * b.skill) {
      input.s.override = { x: 1, y: -0.4 };
      G.cam.yaw = Math.atan2(t.pos.x - P.x, t.pos.z - P.z);
      state.lastMove = input.s.override;
      G.act('dash');
      return;
    }
    if (F.energy >= 1) G.act('tech');
    const reach = side === 'sonne' ? 3 : 14;
    if (d > reach) steer(t.pos.x, t.pos.z);
    else G.act('hit');
    return;
  }
  const n = state.save.step;
  if (n === 2 && P.y > 4 && Math.abs(P.z + 38) < 9) {
    const L = window.PLATES_,
      on =
        S.state === 'ground'
          ? L.findIndex(([x, y, z]) => Math.hypot(x - P.x, z - P.z) < 2.3 && Math.abs(P.y - y) < 0.5)
          : -1;
    if (on >= 0) plate = on + 1;
    else if (S.state === 'ground') plate = 0;
    if (plate < L.length) {
      const [x, y, z] = L[plate],
        d = Math.hypot(x - P.x, z - P.z);
      if (d < 1.4 && Math.abs(P.y - y) < 0.5 && S.state === 'ground') {
        plate++;
        return;
      }
      steer(x, z);
      input.s.override.y = Math.min(1, Math.max(0.12, d / 4));
      const want = plate % 2 ? 'mond' : 'sonne';
      if (S.state === 'ground' && (plate > 0 || d < 5)) G.act('jump');
      else if (S.state === 'air' && S.vel.y < 2 && S.jumps < 2 && P.y < y + 1.5) G.act('jump');
      if (S.state === 'air' && state.side !== want) G.act('turn');
      return;
    }
    steer(PLACE.seal2[0], PLACE.seal2[2]);
    if (S.state === 'ground') G.act('jump');
    else if (S.vel.y < 1) G.act('jump');
    return;
  }
  if (n === 3 && state.side !== 'mond') G.act('turn');
  if (n === 3 && state.follow) {
    const c = G.spirits.child.pos;
    if (Math.hypot(c.x - P.x, c.z - P.z) > 9) return;
  }
  const g = state.goal;
  if (!g) return;
  const q = Array.isArray(g) ? { x: g[0], y: g[1], z: g[2] } : g.pos;
  if (Math.hypot(q.x - P.x, q.z - P.z) < 1.2) return;
  steer(q.x, q.z);
  if (n === 0 && P.x > -3 && P.x < 4 && S.state === 'ground' && P.x > -0.6) G.act('jump');
  else if (S.state === 'air' && S.vel.y < -1 && S.jumps < 2 && n === 0) G.act('jump');
  if (state.clock - mark > 1.2) {
    if (old.distanceTo(P) < 1.4) {
      b.stuck++;
      G.act('jump');
      b.side = 1.2;
    }
    old = P.clone();
    mark = state.clock;
  }
  if (b.side > 0) {
    b.side -= DT;
    input.s.override = { x: 0.9, y: 0.5 };
  }
}
/** Plays until the condition or time limit; returns what happened on the way. */
window.play = async (limit, stop = () => false, shot = null) => {
  const t0 = state.clock,
    b = window.bot;
  let step = -1,
    falls = state.save.falls;
  while (state.clock - t0 < limit && !stop() && document.body.dataset.mode !== 'end') {
    if (state.save.step !== step) {
      step = state.save.step;
      plate = 0;
      b.log.push([step, +state.clock.toFixed(1), S.pos.toArray().map(Math.round).join(' ')]);
    }
    if (state.save.falls !== falls) {
      falls = state.save.falls;
      b.deaths++;
    }
    think();
    if (G.ui.talking && !b.listen) G.ui.advance();
    G.step(DT);
    if (shot) shot();
    await breathe();
  }
  halt();
  await pic();
  return {
    t: +(state.clock - t0).toFixed(1),
    step: state.save.step,
    mode: document.body.dataset.mode,
    pos: S.pos.toArray().map((v) => +v.toFixed(1)),
    goal: document.querySelector('#goal').textContent,
    life: Math.round(F.life),
    soul: state.save.soul.value,
    given: state.save.given,
    taken: state.save.taken,
    foes: foes.pool.map((f) => f.mode),
    ...b,
  };
};
window.go = (n) => {
  G.keep({ step: n, ...(n >= 2 ? { tech: { body: 'glut', spirit: 'drache', name: '' } } : {}) });
  G.begin();
};
window.run = async (n) => {
  for (let i = 0; i < n; i++) {
    G.step(DT);
    await breathe();
  }
  await pic();
};
window.view = (p, t, fov = 50) => {
  G.camera.position.set(...p);
  G.camera.up.set(0, 1, 0);
  G.camera.fov = fov;
  G.camera.lookAt(...t);
  G.camera.updateProjectionMatrix();
  G.camera.updateMatrixWorld();
  return pic();
};
window.measure = (n = 20) => {
  const gl = G.renderer.getContext(),
    px = new Uint8Array(4),
    t = performance.now();
  for (let i = 0; i < n; i++) {
    G.step(DT);
    G.render();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  return {
    ms: +((performance.now() - t) / n).toFixed(1),
    calls: G.renderer.info.render.calls,
    tris: G.renderer.info.render.triangles,
  };
};
import('../chapter/stage.js').then((m) => {
  window.PLATES_ = m.PLATES;
});
void world;
