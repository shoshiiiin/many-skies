// Only with ?test: manual time, fixed frames, measuring, a test runner bot.
const G = window.G,
  { S } = G;
G.manual(true);
G.input.s.override = {};
window.shot = (o = {}) => {
  if (S.mode !== 'play') G.start();
  if (o.at) {
    S.pos.set(o.at[0], o.y ?? G.solids.top(o.at[0], o.at[1]), o.at[1]);
    S.state = 'ground';
    G.cam.fresh = true;
  }
  if (o.yaw !== undefined) {
    S.yaw = o.yaw;
    G.cam.yaw = o.cam ?? o.yaw;
  }
  if (o.pitch !== undefined) G.cam.pitch = o.pitch;
  G.input.s.override = { x: o.x ?? 0, y: o.go ?? 0 };
  if (o.speed) S.vel.set(Math.sin(S.yaw) * o.speed, 0, Math.cos(S.yaw) * o.speed);
  for (let i = 0; i < (o.n ?? 40); i++) G.step(1 / 60);
  G.draw(1 / 60);
  return { pos: S.pos.toArray().map((v) => +v.toFixed(1)), state: S.state, breath: +S.breath.toFixed(2) };
};
window.view = (p, t, fov = 55) => {
  G.step(0.001);
  const c = G.camera;
  c.position.set(...p);
  c.fov = fov;
  c.lookAt(...t);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  G.post.render();
  return 1;
};
window.measure = (n = 15) => {
  const gl = G.renderer.getContext(),
    px = new Uint8Array(4),
    wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  G.draw(1 / 60);
  wait();
  const t = performance.now();
  for (let i = 0; i < n; i++) {
    G.draw(1 / 60);
    wait();
  }
  return {
    ms: +((performance.now() - t) / n).toFixed(1),
    calls: G.renderer.info.render.calls,
    tris: G.renderer.info.render.triangles,
  };
};
/** Chases the magpie like a human who thinks in straight lines. */
window.jagd = (limit = 240, gust = true) => {
  let t = 0,
    stuck = 0,
    climbs = 0,
    prev = S.bells,
    was = '';
  const log = [],
    last = S.pos.clone();
  while (t < limit && S.mode === 'play') {
    const d = G.thief.pos.clone().sub(S.pos),
      dist = Math.hypot(d.x, d.z);
    G.cam.yaw = Math.atan2(d.x, d.z);
    G.input.s.override = { x: 0, y: 1 };
    if (gust && dist < 10 && S.breath > 0.3 && Math.random() < 0.05) G.act('gust');
    if (S.state === 'air' && S.vel.y < 0 && S.jumps < 2 && d.y > 1) G.act('jump');
    if (S.state === 'climb' && was !== 'climb') climbs++;
    was = S.state;
    G.step(1 / 60);
    t += 1 / 60;
    if (S.bells !== prev) {
      log.push(+t.toFixed(1));
      prev = S.bells;
    }
    if (Math.round(t * 60) % 120 === 0) {
      if (last.distanceTo(S.pos) < 1.5) stuck++;
      last.copy(S.pos);
    }
  }
  return { mode: S.mode, bells: S.bells, t: +t.toFixed(1), log, stuck, climbs, pos: S.pos.toArray().map(Math.round) };
};
window.boot = true;
